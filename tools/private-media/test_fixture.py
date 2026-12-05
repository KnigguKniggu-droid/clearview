"""Local synthetic fixture checks. No GPG or workflow execution."""
import hashlib
import json
from pathlib import Path
import struct
import unittest
import uuid
import zlib

import make_proof_fixture as fixture


class FixtureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).parent / ("fixture-check-" + uuid.uuid4().hex)
        cls.root.mkdir()

    def test_four_files_bind_closed_synthetic_failed_receipt(self):
        target = self.root / "four-files"
        result = fixture.create_fixture(target)
        self.assertEqual({p.name for p in target.iterdir()}, {
            "01-synthetic.png", "native-recording.bin", "motion-observations.jsonl", "receipt.json"})
        raw = (target / "receipt.json").read_bytes()
        receipt = json.loads(raw)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), result["receiptSha256"])
        self.assertEqual(receipt["status"], "FAILED_PILOT")
        self.assertIs(receipt["syntheticTransportFixture"], True)
        self.assertIs(receipt["recording"]["eof"], False)
        self.assertEqual(receipt["finished"], {"wallMs": 0, "elapsedMs": 0})
        for entry in (receipt["views"][0]["image"], receipt["recording"], receipt["motionObservationFile"]):
            data = (target / entry["file"]).read_bytes()
            self.assertEqual(entry["bytes"], len(data))
            self.assertEqual(entry["sha256"], hashlib.sha256(data).hexdigest())
        self.assertIn(b"NOT A VIDEO", (target / "native-recording.bin").read_bytes())
        self.assertIs(json.loads((target / "motion-observations.jsonl").read_bytes())["syntheticTransportFixture"], True)
        self.assertEqual(result["totalBytes"], sum(p.stat().st_size for p in target.iterdir()))

    def test_generated_png_has_complete_crc_checked_2x2_pixels(self):
        target = self.root / "png"
        fixture.create_fixture(target)
        data = (target / "01-synthetic.png").read_bytes()
        self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
        offset, parts = 8, []
        while offset < len(data):
            size = struct.unpack(">I", data[offset:offset + 4])[0]
            kind = data[offset + 4:offset + 8]
            payload = data[offset + 8:offset + 8 + size]
            checksum = struct.unpack(">I", data[offset + 8 + size:offset + 12 + size])[0]
            self.assertEqual(zlib.crc32(kind + payload), checksum)
            parts.append((kind, payload))
            offset += 12 + size
        self.assertEqual(offset, len(data))
        self.assertEqual([kind for kind, _ in parts], [b"IHDR", b"IDAT", b"IEND"])
        self.assertEqual(struct.unpack(">IIBBBBB", parts[0][1]), (2, 2, 8, 0, 0, 0, 0))
        self.assertEqual(zlib.decompress(parts[1][1]), b"\x00\x40\xc0\x00\xc0\x40")

    def test_deterministic_files_and_fresh_output_refusal(self):
        a, b = self.root / "first", self.root / "second"
        first = fixture.create_fixture(a)
        second = fixture.create_fixture(b)
        snapshot = {p.name: p.read_bytes() for p in a.iterdir()}
        self.assertEqual(first, second)
        self.assertEqual(snapshot, {p.name: p.read_bytes() for p in b.iterdir()})
        with self.assertRaisesRegex(ValueError, "FRESH_OUTPUT_REQUIRED"):
            fixture.create_fixture(a)
        self.assertEqual(snapshot, {p.name: p.read_bytes() for p in a.iterdir()})


if __name__ == "__main__":
    unittest.main(verbosity=2)
