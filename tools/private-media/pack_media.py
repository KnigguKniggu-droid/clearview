"""Bounded private-media packaging through standard GPG. No crypto implementation."""

from __future__ import annotations

import argparse
from dataclasses import dataclass
import hashlib
import io
import json
import math
import os
from pathlib import Path
import queue
import re
import stat
import struct
import subprocess
import sys
import tarfile
import threading
import time
from typing import BinaryIO, Callable

MIB = 1024 * 1024
OUTER_CAP = 512 * MIB
FILE_CAPS = {"receipt": 6 * MIB, "recording": 128 * MIB, "trace": 2 * MIB, "png": 8 * MIB}
TERMINAL = {"FAILED_PILOT", "CAPTURED_PENDING_DECODE_AND_VISUAL_REVIEW"}
SHA = re.compile(r"[0-9a-f]{64}\Z")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
MANIFEST = "transport-manifest.json"
READ_SIZE = 64 * 1024


class PackError(Exception):
    """Only this closed code, never raw source/GPG details, reaches stdout."""


def require(condition: bool, code: str) -> None:
    if not condition:
        raise PackError(code)


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def finite_stamp(value: object) -> bool:
    return type(value) in (int, float) and 0 <= value <= 2**53 - 1 and math.isfinite(value)


def identity(info: os.stat_result) -> tuple[int, int, int, int]:
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns


def no_link(info: os.stat_result) -> bool:
    return not stat.S_ISLNK(info.st_mode) and not (getattr(info, "st_file_attributes", 0) & 0x400)


def checked_path(path: Path, *, directory: bool) -> Path:
    path = Path(os.path.abspath(path))
    for item in [*reversed(path.parents), path]:
        info = item.lstat()
        require(no_link(info), "LINK_REJECTED")
        if item != path or directory:
            require(stat.S_ISDIR(info.st_mode), "DIRECTORY_REQUIRED")
    if not directory:
        info = path.lstat()
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "REGULAR_SINGLE_LINK_FILE_REQUIRED")
    return path


def unique_json(pairs: list[tuple[str, object]]) -> dict:
    result = {}
    for key, value in pairs:
        require(key not in result, "DUPLICATE_JSON_KEY")
        result[key] = value
    return result


def parse_json(data: bytes) -> dict:
    try:
        value = json.loads(data.decode("utf-8"), object_pairs_hook=unique_json,
                           parse_constant=lambda _value: (_ for _ in ()).throw(PackError("NONFINITE_JSON")))
    except (UnicodeError, json.JSONDecodeError, RecursionError) as error:
        raise PackError("INVALID_JSON") from error
    require(isinstance(value, dict), "JSON_OBJECT_REQUIRED")
    return value


@dataclass(frozen=True)
class Member:
    path: Path
    name: str
    kind: str
    size: int
    sha256: str
    file_identity: tuple[int, int, int, int]

    def public_to_encrypted_manifest(self) -> dict:
        return {"name": self.name, "kind": self.kind, "bytes": self.size, "sha256": self.sha256}


@dataclass(frozen=True)
class Bundle:
    members: tuple[Member, ...]
    manifest_bytes: bytes
    producer_status: str


def open_bound(path: Path, expected_identity: tuple[int, int, int, int]) -> BinaryIO:
    descriptor = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0))
    stream = os.fdopen(descriptor, "rb")
    try:
        info = os.fstat(stream.fileno())
        require(no_link(info) and stat.S_ISREG(info.st_mode) and info.st_nlink == 1
                and identity(info) == expected_identity, "SOURCE_FILE_CHANGED")
        return stream
    except BaseException:
        stream.close()
        raise


def inspect_member(path: Path, name: str, kind: str) -> tuple[Member, bytes]:
    checked_path(path, directory=False)
    info = path.lstat()
    require(0 <= info.st_size <= FILE_CAPS[kind], "MEMBER_SIZE_LIMIT")
    checksum = hashlib.sha256()
    prefix = bytearray()
    total = 0
    with open_bound(path, identity(info)) as stream:
        while chunk := stream.read(min(READ_SIZE, info.st_size - total + 1)):
            total += len(chunk)
            require(total <= info.st_size, "SOURCE_FILE_GREW")
            checksum.update(chunk)
            prefix.extend(chunk[:max(0, 32 - len(prefix))])
        require(total == info.st_size and identity(os.fstat(stream.fileno())) == identity(info), "SOURCE_FILE_CHANGED")
    return Member(path, name, kind, total, checksum.hexdigest(), identity(info)), bytes(prefix)


def validate_bundle(input_dir: Path, receipt_sha256: str) -> Bundle:
    require(bool(SHA.fullmatch(receipt_sha256)), "RECEIPT_PIN_REQUIRED")
    input_dir = checked_path(input_dir, directory=True)
    receipt_member, _ = inspect_member(input_dir / "receipt.json", "receipt.json", "receipt")
    require(receipt_member.sha256 == receipt_sha256, "RECEIPT_HASH_MISMATCH")
    with open_bound(receipt_member.path, receipt_member.file_identity) as stream:
        receipt_bytes = stream.read(FILE_CAPS["receipt"] + 1)
    require(len(receipt_bytes) == receipt_member.size and digest(receipt_bytes) == receipt_sha256, "RECEIPT_CHANGED")
    receipt = parse_json(receipt_bytes)
    require(receipt.get("schema") == "clearview-media-pilot-v1" and receipt.get("status") in TERMINAL, "PRODUCER_NOT_TERMINAL")
    finished = receipt.get("finished")
    require(isinstance(finished, dict) and all(finite_stamp(finished.get(key))
            for key in ("wallMs", "elapsedMs")), "CLOSED_PRODUCER_REQUIRED")
    failed = receipt["status"] == "FAILED_PILOT"
    views = receipt.get("views")
    require(isinstance(views, list) and len(views) <= 18, "VIEW_LIMIT")
    expected: dict[str, tuple[str, dict | None]] = {"receipt.json": ("receipt", None)}
    for index, view in enumerate(views, 1):
        require(isinstance(view, dict), "INVALID_VIEW")
        image = view.get("image")
        if image is None:
            require(failed, "CAPTURE_IMAGE_MISSING")
            continue
        require(isinstance(image, dict) and isinstance(view.get("name"), str)
                and len(view["name"]) <= 70 and bool(SLUG.fullmatch(view["name"])), "UNSAFE_IMAGE_NAME")
        name = f"{index:02d}-{view['name']}.png"
        require(image.get("file") == name and name not in expected, "IMAGE_BINDING_MISMATCH")
        require(isinstance(image.get("bytes"), int) and not isinstance(image["bytes"], bool)
                and isinstance(image.get("sha256"), str) and bool(SHA.fullmatch(image["sha256"])), "IMAGE_HASH_REQUIRED")
        expected[name] = ("png", image)
    for name, kind, key in [("native-recording.bin", "recording", "recording"),
                            ("motion-observations.jsonl", "trace", "motionObservationFile")]:
        metadata = receipt.get(key)
        require(metadata is None or isinstance(metadata, dict), "INVALID_MEDIA_METADATA")
        if metadata is not None:
            require(metadata.get("file") == name, "MEDIA_NAME_MISMATCH")
            if "bytes" in metadata:
                require(type(metadata["bytes"]) is int and metadata["bytes"] >= 0, "INVALID_MEDIA_BYTES")
            if "sha256" in metadata:
                require(isinstance(metadata["sha256"], str) and bool(SHA.fullmatch(metadata["sha256"])), "INVALID_MEDIA_HASH")
        if not failed:
            require(metadata is not None and "bytes" in metadata and "sha256" in metadata, "CAPTURE_MEDIA_METADATA_MISSING")
            if kind == "recording":
                require(metadata.get("eof") is True and metadata["bytes"] > 0, "CAPTURE_STREAM_INCOMPLETE")
        if metadata is not None or (input_dir / name).exists():
            expected[name] = (kind, metadata)
    actual = []
    png_bytes = 0
    total_bytes = 0
    # Admit all actual paths/types/stat sizes before reading media content.
    with os.scandir(input_dir) as entries:
        for entry in entries:
            require(len(actual) < 21 and entry.name in expected, "UNEXPECTED_PRODUCER_FILE")
            # Windows DirEntry's cached stat can omit inode/link counts. Read actual metadata.
            info = os.lstat(input_dir / entry.name)
            require(no_link(info) and stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "PRODUCER_LINK_OR_TYPE")
            kind, _ = expected[entry.name]
            require(0 <= info.st_size <= FILE_CAPS[kind], "MEMBER_SIZE_LIMIT")
            total_bytes += info.st_size
            require(total_bytes <= 184 * MIB, "PRODUCER_TOTAL_LIMIT")
            if kind == "png":
                png_bytes += info.st_size
                require(png_bytes <= 48 * MIB, "PNG_TOTAL_LIMIT")
            actual.append(entry.name)
    require(set(actual) == set(expected), "PRODUCER_FILE_MISSING")
    members = []
    for name in sorted(actual):
        kind, metadata = expected[name]
        member, prefix = inspect_member(input_dir / name, name, kind)
        if name == "receipt.json":
            require(member.sha256 == receipt_sha256, "RECEIPT_CHANGED")
        if metadata is not None:
            if "bytes" in metadata:
                require(member.size == metadata["bytes"], "PRODUCER_SIZE_MISMATCH")
            if "sha256" in metadata:
                require(member.sha256 == metadata["sha256"], "PRODUCER_HASH_MISMATCH")
        if kind == "png":
            require(len(prefix) >= 24 and prefix[:8] == b"\x89PNG\r\n\x1a\n" and prefix[12:16] == b"IHDR", "INVALID_PNG_HEADER")
            width, height = struct.unpack(">II", prefix[16:24])
            require(width > 0 and height > 0 and (metadata.get("width"), metadata.get("height")) == (width, height), "PNG_DIMENSION_MISMATCH")
        members.append(member)
    manifest = {"schema": "clearview-media-bundle-v1", "producerStatus": receipt["status"],
                "receiptSha256": receipt_sha256, "files": [member.public_to_encrypted_manifest() for member in members]}
    manifest_bytes = json.dumps(manifest, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8") + b"\n"
    require(len(manifest_bytes) <= MIB and len(members) + 1 <= 22, "MANIFEST_LIMIT")
    return Bundle(tuple(members), manifest_bytes, receipt["status"])


class CappedWriter:
    def __init__(self, sink: BinaryIO, limit: int):
        self.sink, self.limit, self.count = sink, limit, 0

    def write(self, data: bytes) -> int:
        require(self.count + len(data) <= self.limit, "STREAM_SIZE_LIMIT")
        count = self.sink.write(data)
        require(count == len(data), "SHORT_OUTPUT_WRITE")
        self.count += count
        return count

    def flush(self) -> None:
        self.sink.flush()


class VerifiedReader:
    def __init__(self, stream: BinaryIO, member: Member):
        self.stream, self.member = stream, member
        self.count, self.checksum = 0, hashlib.sha256()

    def read(self, count: int) -> bytes:
        require(0 <= count <= self.member.size - self.count, "TAR_READ_BOUND")
        data = self.stream.read(count)
        self.count += len(data)
        self.checksum.update(data)
        return data

    def finish(self) -> None:
        require(self.count == self.member.size and self.stream.read(1) == b""
                and self.checksum.hexdigest() == self.member.sha256
                and identity(os.fstat(self.stream.fileno())) == self.member.file_identity, "SOURCE_CHANGED_DURING_PACK")


def tar_info(name: str, size: int) -> tarfile.TarInfo:
    info = tarfile.TarInfo(name)
    info.size, info.mode, info.mtime = size, 0o600, 0
    info.uid = info.gid = 0
    info.uname = info.gname = ""
    return info


def write_tar(bundle: Bundle, sink: BinaryIO) -> int:
    writer = CappedWriter(sink, OUTER_CAP)
    with tarfile.open(fileobj=writer, mode="w|", format=tarfile.USTAR_FORMAT) as archive:
        for member in bundle.members:
            with open_bound(member.path, member.file_identity) as source:
                checked = VerifiedReader(source, member)
                archive.addfile(tar_info(member.name, member.size), checked)
                checked.finish()
        archive.addfile(tar_info(MANIFEST, len(bundle.manifest_bytes)), io.BytesIO(bundle.manifest_bytes))
    writer.flush()
    return writer.count


def gpg_path(path: Path | str, style: str) -> str:
    text = str(path)
    if style == "native":
        require(Path(text).is_absolute(), "ABSOLUTE_GPG_PATH_REQUIRED")
        return text
    require(style == "msys", "UNKNOWN_GPG_PATH_STYLE")
    matched = re.fullmatch(r"([A-Za-z]):[\\/](.+)", text)
    require(matched is not None, "MSYS_LOCAL_DRIVE_PATH_REQUIRED")
    tail = matched[2].replace("\\", "/")
    require(all(part and part not in {".", ".."} for part in tail.split("/")), "UNSAFE_MSYS_PATH")
    return f"/{matched[1].lower()}/{tail}"


def gpg_base(executable: Path, home: Path, path_style: str = "native") -> list[str]:
    return [str(executable), "--no-options", "--homedir", gpg_path(home, path_style), "--batch", "--no-tty", "--quiet",
            "--no-autostart", "--no-auto-key-retrieve", "--auto-key-locate", "clear", "--no-encrypt-to"]


def run_gpg(command: list[str], *, timeout: float, stdout_limit: int,
            writer: Callable[[BinaryIO], object] | None = None, sink: BinaryIO | None = None) -> bytes:
    """Run standard GPG with bounded pipes. Never print its output or exceptions."""
    require(0 < timeout <= 180 and 0 < stdout_limit <= OUTER_CAP, "INVALID_SUBPROCESS_BUDGET")
    output = io.BytesIO() if sink is None else sink
    errors: queue.SimpleQueue[str] = queue.SimpleQueue()
    clean_env = {key: os.environ[key] for key in ("SYSTEMROOT", "WINDIR", "PATH", "TEMP", "TMP", "LANG", "LC_ALL") if key in os.environ}
    threads = []
    pipe_workers = {}

    def drain(pipe: BinaryIO, destination: BinaryIO | None, limit: int) -> None:
        total = 0
        try:
            while chunk := pipe.read(READ_SIZE):
                total += len(chunk)
                require(total <= limit, "GPG_PIPE_LIMIT")
                if destination is not None:
                    require(destination.write(chunk) == len(chunk), "SHORT_OUTPUT_WRITE")
        except BaseException:
            errors.put("GPG_PIPE_FAILED")
        finally:
            try:
                pipe.close()
            except BaseException:
                errors.put("GPG_PIPE_CLOSE_FAILED")

    def feed() -> None:
        try:
            writer(process.stdin)
        except BaseException:
            errors.put("GPG_INPUT_FAILED")
        finally:
            try:
                process.stdin.close()
            except BaseException:
                errors.put("GPG_INPUT_CLOSE_FAILED")

    process = subprocess.Popen(command, stdin=subprocess.PIPE if writer else subprocess.DEVNULL,
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=clean_env, shell=False)
    try:
        end = time.monotonic() + timeout
        failed = None
        for target, args in [(drain, (process.stdout, output, stdout_limit)), (drain, (process.stderr, None, 64 * 1024))]:
            thread = threading.Thread(target=target, args=args, daemon=True)
            thread.start()
            threads.append(thread)
            pipe_workers[args[0]] = thread
        if writer:
            thread = threading.Thread(target=feed, daemon=True)
            thread.start()
            threads.append(thread)
            pipe_workers[process.stdin] = thread
        while process.poll() is None:
            if not errors.empty():
                failed = "GPG_PIPE_FAILED"
                break
            if time.monotonic() >= end:
                failed = "GPG_DEADLINE"
                break
            time.sleep(0.02)
        if failed is not None:
            process.kill()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired as error:
            process.kill()
            raise PackError("GPG_SHUTDOWN_FAILED") from error
        for thread in threads:
            thread.join(timeout=max(0.01, min(2, end - time.monotonic())))
        require(not any(thread.is_alive() for thread in threads), "GPG_PIPE_NOT_CLOSED")
        require(failed is None, failed or "GPG_FAILED")
        require(errors.empty() and process.returncode == 0, "GPG_FAILED")
        output.flush()
        return output.getvalue() if sink is None else b""
    finally:
        active_error = sys.exc_info()[0] is not None
        cleanup_failed = False
        try:
            if process.poll() is None:
                process.kill()
            process.wait(timeout=5)
        except (OSError, subprocess.TimeoutExpired):
            cleanup_failed = True
        for thread in threads:  # Only a successful start enters this list.
            try:
                if thread.is_alive():
                    thread.join(timeout=2)
                cleanup_failed = cleanup_failed or thread.is_alive()
            except RuntimeError:
                cleanup_failed = True
        for pipe in (process.stdin, process.stdout, process.stderr):
            if pipe is None:
                continue
            owner = pipe_workers.get(pipe)
            if owner is not None and owner.is_alive():
                continue  # Closing a reader still blocked in another thread can itself block.
            try:
                pipe.close()
            except OSError:
                cleanup_failed = True
        if cleanup_failed and not active_error:
            raise PackError("GPG_CLEANUP_FAILED")


def verify_fingerprint(colon_output: bytes, fingerprint: str) -> None:
    require(bool(re.fullmatch(r"(?:[0-9A-F]{40}|[0-9A-F]{64})", fingerprint)), "FINGERPRINT_PIN_REQUIRED")
    try:
        rows = [line.split(":") for line in colon_output.decode("utf-8").splitlines()]
    except UnicodeError as error:
        raise PackError("INVALID_GPG_KEY_LIST") from error
    require(sum(row[0] == "pub" for row in rows) == 1 and not any(row[0] in {"sec", "ssb"} for row in rows), "ONE_PUBLIC_KEY_REQUIRED")
    primary = next(index for index, row in enumerate(rows) if row[0] == "pub")
    require(len(rows[primary]) > 1 and rows[primary][1] not in {"r", "e", "d"}, "UNUSABLE_RECIPIENT")
    following = rows[primary + 1:]
    first = next((row for row in following if row[0] in {"fpr", "sub", "pub"}), None)
    require(first is not None and first[0] == "fpr" and len(first) > 9 and first[9] == fingerprint, "FINGERPRINT_MISMATCH")


def public_key_bytes(path: Path, expected_sha: str) -> bytes:
    require(bool(SHA.fullmatch(expected_sha)), "PUBLIC_KEY_HASH_REQUIRED")
    path = checked_path(path, directory=False)
    info = path.lstat()
    require(0 < info.st_size <= 256 * 1024, "PUBLIC_KEY_SIZE_LIMIT")
    with open_bound(path, identity(info)) as stream:
        data = stream.read(256 * 1024 + 1)
    require(len(data) == info.st_size and digest(data) == expected_sha, "PUBLIC_KEY_HASH_MISMATCH")
    require(data.strip().startswith(b"-----BEGIN PGP PUBLIC KEY BLOCK-----")
            and data.strip().endswith(b"-----END PGP PUBLIC KEY BLOCK-----")
            and data.count(b"-----BEGIN PGP PUBLIC KEY BLOCK-----") == 1
            and b"PRIVATE KEY" not in data and b"SECRET KEY" not in data, "ARMORED_PUBLIC_KEY_REQUIRED")
    return data


def pack(input_dir: Path, receipt_sha: str, public_key: Path, public_key_sha: str,
         fingerprint: str, gpg: Path, output_dir: Path, gpg_path_style: str = "native") -> dict:
    bundle = validate_bundle(input_dir, receipt_sha)
    key_bytes = public_key_bytes(public_key, public_key_sha)
    gpg = checked_path(gpg, directory=False)
    output_dir = Path(os.path.abspath(output_dir))
    checked_path(output_dir.parent, directory=True)
    require(not output_dir.exists() and not output_dir.is_symlink(), "OUTPUT_EXISTS")
    output_dir.mkdir(mode=0o700)
    private = output_dir / "private"
    private.mkdir(mode=0o700)
    home = private / "gnupg"
    home.mkdir(mode=0o700)
    pinned_key = private / "recipient.asc"
    with pinned_key.open("xb") as stream:
        stream.write(key_bytes)
    base = gpg_base(gpg, home, gpg_path_style)
    recipient_path = gpg_path(pinned_key, gpg_path_style)
    listed = run_gpg(base + ["--with-colons", "--fixed-list-mode", "--show-keys", recipient_path], timeout=20, stdout_limit=64 * 1024)
    verify_fingerprint(listed, fingerprint)
    require(digest(pinned_key.read_bytes()) == public_key_sha, "PINNED_KEY_CHANGED")
    partial = private / "ciphertext.part"
    with partial.open("xb") as sink:
        run_gpg(base + ["--recipient-file", recipient_path, "-z", "0", "--output", "-", "--encrypt"],
                timeout=180, stdout_limit=OUTER_CAP, writer=lambda target: write_tar(bundle, target), sink=sink)
        sink.flush()
        os.fsync(sink.fileno())
    require(digest(pinned_key.read_bytes()) == public_key_sha, "PINNED_KEY_CHANGED")
    info = partial.lstat()
    require(0 < info.st_size <= OUTER_CAP, "CIPHERTEXT_SIZE_LIMIT")
    checksum = hashlib.sha256()
    with open_bound(partial, identity(info)) as stream:
        hashed = 0
        while chunk := stream.read(min(READ_SIZE, info.st_size - hashed + 1)):
            hashed += len(chunk)
            require(hashed <= info.st_size, "CIPHERTEXT_CHANGED")
            checksum.update(chunk)
        require(hashed == info.st_size and identity(os.fstat(stream.fileno())) == identity(info), "CIPHERTEXT_CHANGED")
    public = output_dir / "public"
    public.mkdir(mode=0o700)
    cipher = public / "media.tar.gpg"
    # Exclusive final creation avoids replacing a concurrently introduced destination.
    with cipher.open("xb") as destination, open_bound(partial, identity(info)) as source:
        copied = 0
        copied_hash = hashlib.sha256()
        while chunk := source.read(min(READ_SIZE, info.st_size - copied + 1)):
            copied += len(chunk)
            require(copied <= info.st_size, "CIPHERTEXT_CHANGED")
            require(destination.write(chunk) == len(chunk), "SHORT_OUTPUT_WRITE")
            copied_hash.update(chunk)
        require(copied == info.st_size and copied_hash.digest() == checksum.digest()
                and identity(os.fstat(source.fileno())) == identity(info), "CIPHERTEXT_CHANGED")
        destination.flush()
        os.fsync(destination.fileno())
    transport = {"schema": "clearview-media-transport-v1", "status": "ENCRYPTED_TRANSPORT_ONLY",
                 "cipherFile": "media.tar.gpg", "bytes": info.st_size, "sha256": checksum.hexdigest()}
    with (public / "transport.json").open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(transport, stream, sort_keys=True, separators=(",", ":"))
        stream.write("\n")
    return transport


def main() -> int:
    parser = argparse.ArgumentParser(description="Package closed pilot evidence using a pinned public GPG recipient.")
    for flag in ("input-dir", "receipt-sha256", "public-key", "public-key-sha256", "recipient-fingerprint", "gpg", "output-dir"):
        parser.add_argument("--" + flag, required=True)
    parser.add_argument("--gpg-path-style", choices=("native", "msys"), default="native")
    args = parser.parse_args()
    try:
        result = pack(Path(args.input_dir), args.receipt_sha256, Path(args.public_key), args.public_key_sha256,
                      args.recipient_fingerprint, Path(args.gpg), Path(args.output_dir), args.gpg_path_style)
    except PackError as error:
        print(json.dumps({"status": "FAILED", "code": str(error)}))
        return 1
    except (OSError, ValueError, TypeError, KeyError, RuntimeError, tarfile.TarError):
        print(json.dumps({"status": "FAILED", "code": "TRANSPORT_FAILED"}))
        return 1
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
