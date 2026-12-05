"""Synthetic filesystem/tar/process-double checks. Never invoke GPG or crypto."""

import contextlib
import hashlib
import io
import json
import os
from pathlib import Path
import struct
import tarfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import uuid
import zlib

import pack_media as pack


def sha(data):
    return hashlib.sha256(data).hexdigest()


def png():
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 6, 0, 0, 0)) \
        + chunk(b"IDAT", zlib.compress(b"\x00\xff\x00\x00\xff")) + chunk(b"IEND", b"")


class PackTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).parent / "synthetic-fixtures" / uuid.uuid4().hex
        cls.root.mkdir(parents=True)

    def setUp(self):
        self.folder = self.root / self._testMethodName
        self.folder.mkdir()
        # Any accidental real subprocess is a test failure.
        self.no_process = patch.object(pack.subprocess, "Popen", side_effect=AssertionError("No subprocess in pure tests"))
        self.no_process.start()
        self.addCleanup(self.no_process.stop)  # Restores the mock; deletes no files.

    def fixture(self, failed=False, images=1):
        folder = self.folder / "producer"
        folder.mkdir()
        receipt = {"schema": "clearview-media-pilot-v1", "status": "FAILED_PILOT" if failed else "CAPTURED_PENDING_DECODE_AND_VISUAL_REVIEW",
                   "finished": {"wallMs": 1000, "elapsedMs": 500}, "views": []}
        for number in range(1, images + 1):
            name = f"{number:02d}-synthetic-view.png"
            data = png()
            (folder / name).write_bytes(data)
            receipt["views"].append({"name": "synthetic-view", "image": {"file": name, "bytes": len(data), "sha256": sha(data), "width": 1, "height": 1}})
        if not failed:
            for name, key, data in [("native-recording.bin", "recording", b"SYNTHETIC-NOT-VIDEO"),
                                    ("motion-observations.jsonl", "motionObservationFile", b'{"synthetic":true}\n')]:
                (folder / name).write_bytes(data)
                receipt[key] = {"file": name, "bytes": len(data), "sha256": sha(data)}
            receipt["recording"]["eof"] = True
        return folder, receipt

    def save(self, folder, receipt):
        data = json.dumps(receipt, separators=(",", ":")).encode()
        (folder / "receipt.json").write_bytes(data)
        return sha(data)

    def test_real_tar_roundtrip_exact_manifest_bytes_hashes_and_headers(self):
        folder, receipt = self.fixture()
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        sink = io.BytesIO()
        count = pack.write_tar(bundle, sink)
        self.assertEqual(count, len(sink.getvalue()))
        with tarfile.open(fileobj=io.BytesIO(sink.getvalue()), mode="r:") as archive:
            members = archive.getmembers()
            self.assertEqual(len(members), 5)
            self.assertTrue(all(member.isfile() and member.uid == member.gid == member.mtime == 0 and member.mode == 0o600 for member in members))
            manifest = json.load(archive.extractfile(pack.MANIFEST))
            self.assertEqual(manifest["producerStatus"], receipt["status"])
            self.assertEqual(manifest["receiptSha256"], sha((folder / "receipt.json").read_bytes()))
            for entry in manifest["files"]:
                data = archive.extractfile(entry["name"]).read()
                self.assertEqual(len(data), entry["bytes"])
                self.assertEqual(sha(data), entry["sha256"])

    def test_maximum_18_pngs_produces_exact_22_regular_members(self):
        folder, receipt = self.fixture(images=18)
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        sink = io.BytesIO()
        pack.write_tar(bundle, sink)
        with tarfile.open(fileobj=io.BytesIO(sink.getvalue()), mode="r:") as archive:
            self.assertEqual(len(archive.getmembers()), 22)
            self.assertTrue(all(member.isfile() for member in archive.getmembers()))

    def test_failed_capture_without_media_remains_failed(self):
        folder, receipt = self.fixture(failed=True, images=0)
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        self.assertEqual(bundle.producer_status, "FAILED_PILOT")
        self.assertEqual(len(bundle.members), 1)

    def test_failed_partial_trace_and_video_without_metadata_are_retained(self):
        folder, receipt = self.fixture(failed=True, images=0)
        (folder / "native-recording.bin").write_bytes(b"PARTIAL")
        (folder / "motion-observations.jsonl").write_bytes(b"PARTIAL")
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        self.assertEqual(len(bundle.members), 3)
        self.assertEqual(json.loads(bundle.manifest_bytes)["producerStatus"], "FAILED_PILOT")

    def test_failed_unfinished_view_without_file_is_allowed(self):
        folder, receipt = self.fixture(failed=True, images=0)
        receipt["views"].append({"name": "failed-before-image"})
        self.assertEqual(len(pack.validate_bundle(folder, self.save(folder, receipt)).members), 1)

    def test_failed_partial_hash_disagreement_is_refused(self):
        folder, receipt = self.fixture(failed=True, images=0)
        (folder / "native-recording.bin").write_bytes(b"PARTIAL")
        receipt["recording"] = {"file": "native-recording.bin", "bytes": 0}
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_SIZE_MISMATCH"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_in_progress_receipt_refused(self):
        folder, receipt = self.fixture()
        receipt["status"] = "FLOW_COMPLETE_CLEANUP_PENDING"
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_NOT_TERMINAL"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_finished_stamp_required(self):
        for value in (None, {}, {"wallMs": True, "elapsedMs": 2}, {"wallMs": 10**100, "elapsedMs": 2}):
            folder = self.folder / uuid.uuid4().hex
            folder.mkdir()
            receipt = {"schema": "clearview-media-pilot-v1", "status": "FAILED_PILOT", "views": [], "finished": value}
            with self.assertRaisesRegex(pack.PackError, "CLOSED_PRODUCER_REQUIRED"):
                pack.validate_bundle(folder, self.save(folder, receipt))

    def test_wrong_receipt_pin(self):
        folder, receipt = self.fixture()
        self.save(folder, receipt)
        with self.assertRaisesRegex(pack.PackError, "RECEIPT_HASH_MISMATCH"):
            pack.validate_bundle(folder, "0" * 64)

    def test_duplicate_json_keys_rejected(self):
        with self.assertRaisesRegex(pack.PackError, "DUPLICATE_JSON_KEY"):
            pack.parse_json(b'{"status":"FAILED_PILOT","status":"PASS"}')

    def test_extra_raw_log_or_directory_refused(self):
        folder, receipt = self.fixture()
        (folder / "raw-secret.log").write_bytes(b"DO-NOT-PUBLISH")
        with self.assertRaisesRegex(pack.PackError, "UNEXPECTED_PRODUCER_FILE"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_missing_referenced_png_refused(self):
        folder, receipt = self.fixture(failed=True, images=0)
        receipt["views"] = [{"name": "missing", "image": {"file": "01-missing.png", "bytes": 12, "sha256": "0" * 64, "width": 1, "height": 1}}]
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_FILE_MISSING"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_traversal_and_wrong_index_image_names_refused(self):
        folder, receipt = self.fixture()
        for name in ("../01-synthetic-view.png", "/01-synthetic-view.png", "02-synthetic-view.png", "01\\synthetic-view.png"):
            receipt["views"][0]["image"]["file"] = name
            with self.assertRaisesRegex(pack.PackError, "IMAGE_BINDING_MISMATCH"):
                pack.validate_bundle(folder, self.save(folder, receipt))

    def test_png_digest_mismatch_refused(self):
        folder, receipt = self.fixture()
        receipt["views"][0]["image"]["sha256"] = "0" * 64
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_HASH_MISMATCH"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_png_dimensions_mismatch_refused(self):
        folder, receipt = self.fixture()
        receipt["views"][0]["image"]["width"] = 2
        with self.assertRaisesRegex(pack.PackError, "PNG_DIMENSION_MISMATCH"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_claimed_success_requires_eof(self):
        folder, receipt = self.fixture()
        receipt["recording"]["eof"] = False
        with self.assertRaisesRegex(pack.PackError, "CAPTURE_STREAM_INCOMPLETE"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_zero_trace_is_preserved_without_media_quality_acceptance(self):
        folder, receipt = self.fixture()
        (folder / "motion-observations.jsonl").write_bytes(b"")
        receipt["motionObservationFile"].update(bytes=0, sha256=sha(b""))
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        trace = next(member for member in bundle.members if member.kind == "trace")
        self.assertEqual(trace.size, 0)
        self.assertEqual(trace.sha256, sha(b""))
        self.assertEqual(bundle.producer_status, receipt["status"])

    def test_file_byte_cap_enforced_without_large_fixture(self):
        folder, receipt = self.fixture()
        with patch.dict(pack.FILE_CAPS, {"recording": 3}):
            with self.assertRaisesRegex(pack.PackError, "MEMBER_SIZE_LIMIT"):
                pack.validate_bundle(folder, self.save(folder, receipt))

    def test_png_aggregate_cap_rejects_stat_sizes_before_large_reads(self):
        folder, receipt = self.fixture(images=7)
        pin = self.save(folder, receipt)
        real_lstat = os.lstat
        def sized_lstat(path, *args, **kwargs):
            info = real_lstat(path, *args, **kwargs)
            if str(path).endswith('.png'):
                return SimpleNamespace(st_mode=info.st_mode, st_nlink=info.st_nlink, st_size=8 * pack.MIB)
            return info
        with patch.object(pack.os, "lstat", side_effect=sized_lstat):
            with self.assertRaisesRegex(pack.PackError, "PNG_TOTAL_LIMIT"):
                pack.validate_bundle(folder, pin)

    def test_nineteenth_view_rejected(self):
        folder, receipt = self.fixture(images=19)
        with self.assertRaisesRegex(pack.PackError, "VIEW_LIMIT"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_directory_cannot_replace_referenced_png(self):
        folder, receipt = self.fixture(failed=True, images=0)
        (folder / "01-directory.png").mkdir()
        receipt["views"] = [{"name": "directory", "image": {"file": "01-directory.png", "bytes": 0, "sha256": sha(b""), "width": 1, "height": 1}}]
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_LINK_OR_TYPE"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_hardlink_rejected(self):
        folder, receipt = self.fixture()
        os.link(folder / "native-recording.bin", self.folder / "outside-hardlink.bin")
        with self.assertRaisesRegex(pack.PackError, "PRODUCER_LINK_OR_TYPE"):
            pack.validate_bundle(folder, self.save(folder, receipt))

    def test_reparse_flag_rejected(self):
        class FakeStat:
            st_mode = 0o100600
            st_file_attributes = 0x400
        self.assertFalse(pack.no_link(FakeStat()))

    def test_changed_input_after_validation_never_finishes_tar(self):
        folder, receipt = self.fixture()
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        (folder / "native-recording.bin").write_bytes(b"ALTERED")
        with self.assertRaisesRegex(pack.PackError, "SOURCE_FILE_CHANGED"):
            pack.write_tar(bundle, io.BytesIO())

    def test_same_size_same_mtime_content_change_is_caught_by_tar_hash(self):
        folder, receipt = self.fixture()
        bundle = pack.validate_bundle(folder, self.save(folder, receipt))
        path = folder / "native-recording.bin"
        before = path.stat()
        path.write_bytes(b"X" * before.st_size)
        os.utime(path, ns=(before.st_atime_ns, before.st_mtime_ns))
        with self.assertRaisesRegex(pack.PackError, "SOURCE_CHANGED_DURING_PACK"):
            pack.write_tar(bundle, io.BytesIO())

    def test_tar_writer_cap_and_short_write(self):
        writer = pack.CappedWriter(io.BytesIO(), 3)
        writer.write(b"abc")
        with self.assertRaisesRegex(pack.PackError, "STREAM_SIZE_LIMIT"):
            writer.write(b"d")
        class ShortWriter:
            def write(self, data):
                return len(data) - 1
        with self.assertRaisesRegex(pack.PackError, "SHORT_OUTPUT_WRITE"):
            pack.CappedWriter(ShortWriter(), 10).write(b"abc")

    def test_msys_explicit_conversion_spaces_and_rejections(self):
        self.assertEqual(pack.gpg_path(r"C:\Users\Sample User\key.asc", "msys"), "/c/Users/Sample User/key.asc")
        self.assertEqual(pack.gpg_path("D:/Owner Workspace/home", "msys"), "/d/Owner Workspace/home")
        for value in (r"\\server\share\key.asc", "//server/share/key.asc", "relative/key.asc", "C:key.asc", "C:/a/../key.asc", "/c/Users/key.asc"):
            with self.assertRaises(pack.PackError):
                pack.gpg_path(value, "msys")

    def test_native_path_is_not_guessed_from_executable_name(self):
        home = self.folder.absolute()
        args = pack.gpg_base(Path("gpg.exe"), home)
        self.assertEqual(args[args.index("--homedir") + 1], str(home))
        self.assertIn("--no-options", args)
        self.assertIn("--no-autostart", args)
        self.assertIn("--no-auto-key-retrieve", args)

    def key_fixture(self):
        key = self.folder / "fake-public.asc"
        data = b"-----BEGIN PGP PUBLIC KEY BLOCK-----\nSYNTHETIC-NOT-A-KEY\n-----END PGP PUBLIC KEY BLOCK-----\n"
        key.write_bytes(data)
        executable = self.folder / "fake-gpg.exe"
        executable.write_bytes(b"SYNTHETIC-NOT-EXECUTABLE")
        return key, data, executable

    def test_public_key_pin_and_secret_armor_rejection(self):
        key, data, _ = self.key_fixture()
        self.assertEqual(pack.public_key_bytes(key, sha(data)), data)
        with self.assertRaisesRegex(pack.PackError, "PUBLIC_KEY_HASH_MISMATCH"):
            pack.public_key_bytes(key, "0" * 64)
        secret = data.replace(b"PUBLIC", b"PRIVATE")
        key.write_bytes(secret)
        with self.assertRaisesRegex(pack.PackError, "ARMORED_PUBLIC_KEY_REQUIRED"):
            pack.public_key_bytes(key, sha(secret))

    def test_fingerprint_exact_primary_not_subkey_or_second_key(self):
        fingerprint = "A" * 40
        colon = f"pub:-:3072:1:KEY:0:0:::::e:\nfpr:::::::::{fingerprint}:\nsub:-:3072:1:SUB:0:0:::::e:\nfpr:::::::::{'B' * 40}:\n".encode()
        pack.verify_fingerprint(colon, fingerprint)
        for other in (colon.replace(fingerprint.encode(), b"C" * 40), colon + colon, colon.replace(b"pub:", b"sec:")):
            with self.assertRaises(pack.PackError):
                pack.verify_fingerprint(other, fingerprint)

    def test_mocked_gpg_pack_public_receipt_excludes_capture_details(self):
        folder, receipt = self.fixture(failed=True, images=0)
        receipt["privateDetail"] = "DO-NOT-PUBLISH"
        key, data, executable = self.key_fixture()
        calls = []
        def fake_gpg(command, **kwargs):
            calls.append(command)
            if "--show-keys" in command:
                return ("pub:-:3072:1:KEY:0:0:::::e:\nfpr:::::::::" + "A" * 40 + ":\n").encode()
            tar_sink = io.BytesIO()
            kwargs["writer"](tar_sink)
            with tarfile.open(fileobj=io.BytesIO(tar_sink.getvalue()), mode="r:") as archive:
                self.assertEqual(json.load(archive.extractfile(pack.MANIFEST))["producerStatus"], "FAILED_PILOT")
            kwargs["sink"].write(b"SYNTHETIC-CIPHER-NOT-ENCRYPTED")
            return b""
        output = self.folder / "synthetic-output"
        with patch.object(pack, "run_gpg", side_effect=fake_gpg):
            result = pack.pack(folder, self.save(folder, receipt), key, sha(data), "A" * 40, executable, output)
        self.assertEqual(set(result), {"schema", "status", "cipherFile", "bytes", "sha256"})
        public = (output / "public/transport.json").read_text()
        for forbidden in ("FAILED_PILOT", "DO-NOT-PUBLISH", "receipt.json", "synthetic-view", str(folder)):
            self.assertNotIn(forbidden, public)
        self.assertEqual(len(calls), 2)
        self.assertIn("--recipient-file", calls[1])
        self.assertEqual(calls[1][calls[1].index("-z") + 1], "0")
        self.assertNotIn("--force-aead", calls[1])

    def test_mocked_encryption_failure_has_no_public_output(self):
        folder, receipt = self.fixture(failed=True, images=0)
        key, data, executable = self.key_fixture()
        output = self.folder / "failed-output"
        def fake_gpg(command, **_kwargs):
            if "--show-keys" in command:
                return ("pub:-:3072:1:KEY:0:0:::::e:\nfpr:::::::::" + "A" * 40 + ":\n").encode()
            raise pack.PackError("GPG_FAILED")
        with patch.object(pack, "run_gpg", side_effect=fake_gpg):
            with self.assertRaisesRegex(pack.PackError, "GPG_FAILED"):
                pack.pack(folder, self.save(folder, receipt), key, sha(data), "A" * 40, executable, output)
        self.assertFalse((output / "public").exists())

    def test_existing_output_is_not_replaced(self):
        folder, receipt = self.fixture(failed=True, images=0)
        key, data, executable = self.key_fixture()
        output = self.folder / "existing"
        output.mkdir()
        (output / "preserve.txt").write_bytes(b"KEEP")
        with self.assertRaisesRegex(pack.PackError, "OUTPUT_EXISTS"):
            pack.pack(folder, self.save(folder, receipt), key, sha(data), "A" * 40, executable, output)
        self.assertEqual((output / "preserve.txt").read_bytes(), b"KEEP")

    def fake_process(self, stdout=b"", stderr=b"", pending=False):
        class Process:
            def __init__(self):
                self.stdout = io.BytesIO(stdout)
                self.stderr = io.BytesIO(stderr)
                self.stdin = io.BytesIO()
                self.returncode = None if pending else 0
                self.killed = False
            def poll(self):
                return self.returncode
            def kill(self):
                self.killed = True
                self.returncode = -9
            def wait(self, timeout):
                self.asserted_wait_timeout = timeout
                return self.returncode
        return Process()

    def test_process_double_collects_only_bounded_output(self):
        process = self.fake_process(stdout=b"PUBLIC-KEY-LIST", stderr=b"private diagnostic")
        with patch.object(pack.subprocess, "Popen", return_value=process) as launch:
            self.assertEqual(pack.run_gpg(["SYNTHETIC-NO-EXEC"], timeout=1, stdout_limit=64), b"PUBLIC-KEY-LIST")
        kwargs = launch.call_args.kwargs
        self.assertFalse(kwargs["shell"])
        self.assertNotIn("GNUPGHOME", kwargs["env"])
        self.assertNotIn("GPG_AGENT_INFO", kwargs["env"])

    def test_process_double_refuses_stdout_and_stderr_overflow(self):
        for stdout, stderr, limit in [(b"too much", b"", 3), (b"", b"x" * (64 * 1024 + 1), 10)]:
            process = self.fake_process(stdout, stderr)
            with patch.object(pack.subprocess, "Popen", return_value=process):
                with self.assertRaises(pack.PackError):
                    pack.run_gpg(["SYNTHETIC-NO-EXEC"], timeout=1, stdout_limit=limit)

    def test_process_double_deadline_kills_owned_process(self):
        process = self.fake_process(pending=True)
        ticks = iter(range(20))
        with patch.object(pack.subprocess, "Popen", return_value=process), patch.object(pack.time, "monotonic", side_effect=lambda: next(ticks)):
            with self.assertRaisesRegex(pack.PackError, "GPG_DEADLINE"):
                pack.run_gpg(["SYNTHETIC-NO-EXEC"], timeout=.5, stdout_limit=64)
        self.assertTrue(process.killed)
        self.assertEqual(process.asserted_wait_timeout, 5)

    def test_process_double_input_failure_stays_quiet_and_fails(self):
        process = self.fake_process()
        def broken_writer(_sink):
            raise ValueError("PRIVATE-SOURCE-DETAIL-MUST-NOT-PRINT")
        diagnostics = io.StringIO()
        with patch.object(pack.subprocess, "Popen", return_value=process), contextlib.redirect_stderr(diagnostics):
            with self.assertRaises(pack.PackError):
                pack.run_gpg(["SYNTHETIC-NO-EXEC"], timeout=1, stdout_limit=64, writer=broken_writer)
        self.assertEqual(diagnostics.getvalue(), "")

    def assert_worker_start_failure_is_owned(self, fail_at):
        folder, receipt = self.fixture(failed=True, images=0)
        key, data, executable = self.key_fixture()
        output = self.folder / "startup-failure-output"
        process = self.fake_process(pending=True)
        made = []
        class Worker:
            def __init__(self, **_kwargs):
                self.started = False
                self.joined = False
                made.append(self)
            def start(self):
                if len(made) == fail_at:
                    raise RuntimeError("SYNTHETIC_WORKER_START_FAILURE")
                self.started = True
            def is_alive(self):
                return self.started and not self.joined
            def join(self, timeout):
                if not self.started:
                    raise AssertionError("Never join an unstarted worker")
                self.joined = True
        with patch.object(pack.subprocess, "Popen", return_value=process), patch.object(pack.threading, "Thread", Worker):
            with self.assertRaisesRegex(RuntimeError, "SYNTHETIC_WORKER_START_FAILURE"):
                pack.pack(folder, self.save(folder, receipt), key, sha(data), "A" * 40, executable, output)
        self.assertTrue(process.killed)
        self.assertEqual(process.asserted_wait_timeout, 5)
        self.assertTrue(all(worker.joined for worker in made if worker.started))
        self.assertTrue(all(not worker.joined for worker in made if not worker.started))
        self.assertFalse((output / "public").exists())

    def test_first_worker_start_failure_kills_and_waits_without_public_output(self):
        self.assert_worker_start_failure_is_owned(1)

    def test_second_worker_start_failure_cleans_started_worker_without_masking(self):
        self.assert_worker_start_failure_is_owned(2)


if __name__ == "__main__":
    # Tests retain tiny synthetic fixtures. No cleanup or deletion is performed.
    with contextlib.redirect_stderr(__import__("sys").stdout):
        unittest.main(verbosity=2)
