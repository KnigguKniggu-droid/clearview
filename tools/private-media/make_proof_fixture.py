"""Create four deterministic synthetic files for encrypted transport proof only.

No real recording, page, user input, key, browser, or network data is used.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import struct
import sys
import zlib


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def json_bytes(value: object) -> bytes:
    return (json.dumps(value, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def synthetic_png() -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    # A generated 2x2 grayscale pattern. This is not a captured screen.
    pixels = b"\x00\x40\xc0\x00\xc0\x40"
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", 2, 2, 8, 0, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(pixels, level=9))
            + chunk(b"IEND", b""))


def create_fixture(output_dir: Path) -> dict:
    output_dir = Path(os.path.abspath(output_dir))
    for parent in (output_dir.parent, *output_dir.parent.parents):
        info = parent.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError("LINKED_OUTPUT_PARENT")
    if not output_dir.parent.is_dir() or os.path.lexists(output_dir):
        raise ValueError("FRESH_OUTPUT_REQUIRED")
    files = {
        "01-synthetic.png": synthetic_png(),
        "native-recording.bin": b"SYNTHETIC TRANSPORT FIXTURE; NOT A VIDEO RECORDING.\n",
        "motion-observations.jsonl": json_bytes({"syntheticTransportFixture": True, "sample": 1}),
    }
    receipt = {
        "schema": "clearview-media-pilot-v1", "status": "FAILED_PILOT",
        "syntheticTransportFixture": True,
        "failure": {"message": "Intentional synthetic transport fixture, not a real capture result"},
        "finished": {"wallMs": 0, "elapsedMs": 0},
        "views": [{"name": "synthetic", "image": {
            "file": "01-synthetic.png", "bytes": len(files["01-synthetic.png"]),
            "sha256": digest(files["01-synthetic.png"]), "width": 2, "height": 2}}],
        "recording": {"file": "native-recording.bin", "bytes": len(files["native-recording.bin"]),
                      "sha256": digest(files["native-recording.bin"]), "eof": False},
        "motionObservationFile": {"file": "motion-observations.jsonl",
                                  "bytes": len(files["motion-observations.jsonl"]),
                                  "sha256": digest(files["motion-observations.jsonl"])},
    }
    files["receipt.json"] = json_bytes(receipt)
    if len(files) != 4 or sum(map(len, files.values())) > 16 * 1024:
        raise ValueError("SYNTHETIC_FIXTURE_LIMIT")
    output_dir.mkdir(mode=0o700)
    for name, data in files.items():
        with (output_dir / name).open("xb") as stream:
            if stream.write(data) != len(data):
                raise OSError("SHORT_FIXTURE_WRITE")
            stream.flush()
            os.fsync(stream.fileno())
        os.chmod(output_dir / name, 0o600)
    return {"schema": "clearview-synthetic-transport-fixture-v1", "status": "SYNTHETIC_FIXTURE_READY",
            "receiptSha256": digest(files["receipt.json"]), "fileCount": 4,
            "realMedia": False, "totalBytes": sum(map(len, files.values()))}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", required=True, type=Path)
    args = parser.parse_args()
    try:
        result = create_fixture(args.output_dir)
    except (OSError, ValueError):
        print(json.dumps({"status": "SYNTHETIC_FIXTURE_REJECTED"}))
        return 1
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
