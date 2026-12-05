"""Pure helper tests. No capture, GPG, provider request or artifact download."""
import contextlib
import ast
import copy
import io
import json
import os
import re
from pathlib import Path
import stat
import sys
import unittest
from unittest import mock
import uuid
import zipfile

import prepare_pilot as p
import close_pilot as c


def assert_capture_hash_chain(capture_bytes, preparer_bytes, workflow_text):
    """Check actual byte digests at all three executable capture admission gates."""
    assignments = [node for node in ast.parse(preparer_bytes).body
                   if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id == "CAPTURE_SHA" for target in node.targets)]
    assert len(assignments) == 1, "Exactly one preparer capture pin"
    capture_pin = ast.literal_eval(assignments[0].value)
    capture_hash = p.sha(capture_bytes)
    assert capture_pin == capture_hash, "Actual capture bytes must match preparer CAPTURE_SHA"
    preparer_pins = re.findall(r"^\s+PREPARER_SHA256: ([a-f0-9]{64})\s*$", workflow_text, re.MULTILINE)
    assert len(preparer_pins) == 1, "Exactly one workflow preparer pin"
    assert preparer_pins[0] == p.sha(preparer_bytes), "Actual preparer bytes must match workflow PREPARER_SHA256"
    inline_pins = re.findall(r"'([a-f0-9]{64})' tools/media-pilot/capture-pilot\.mjs \| sha256sum --check --strict -", workflow_text)
    assert len(inline_pins) == 1, "Exactly one inline capture checksum gate"
    assert inline_pins[0] == capture_hash, "Actual capture bytes must match workflow inline checksum gate"


def fixture_zip(changes=None, extra=None, symlink=False):
    content = {**{f"web-sandbox/dist/file-{i}.txt": f"synthetic-web-{i}".encode() for i in range(39)},
               **{f"extension/dist/file-{i}.txt": f"synthetic-extension-{i}".encode() for i in range(25)}}
    admitted = {name: {"bytes": len(data), "sha256": p.sha(data)} for name, data in content.items()}
    web = {name.removeprefix("web-sandbox/dist/"): value for name, value in admitted.items() if name.startswith("web-sandbox/dist/")}
    content.update(changes or {})
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for index, (name, data) in enumerate(content.items()):
            info = zipfile.ZipInfo(name)
            info.external_attr = ((stat.S_IFLNK if symlink and index == 0 else stat.S_IFREG) | 0o600) << 16
            archive.writestr(info, data)
        if extra:
            archive.writestr(*extra)
    return out.getvalue(), {"archiveMembers": admitted, "webFiles": web}


def validate_fixture(raw, admission):
    with mock.patch.object(p, "ARTIFACT_BYTES", len(raw)), mock.patch.object(p, "ARTIFACT_SHA", p.sha(raw)):
        return p.validate_zip(raw, admission)


class Helpers(unittest.TestCase):
    def test_actual_capture_hash_chain_covers_every_executable_link(self):
        root = Path(__file__).resolve().parents[2]
        assert_capture_hash_chain((root / "tools/media-pilot/capture-pilot.mjs").read_bytes(),
                                  (root / "tools/media-pilot/prepare_pilot.py").read_bytes(),
                                  (root / ".github/workflows/private-media-pilot.yml").read_text(encoding="utf-8"))

    def test_capture_hash_chain_rejects_stale_missing_and_duplicate_links(self):
        capture = b"// Isolated synthetic capture bytes.\n"
        preparer = ('CAPTURE_SHA = "' + p.sha(capture) + '"\n').encode()
        inline = "'" + p.sha(capture) + "' tools/media-pilot/capture-pilot.mjs | sha256sum --check --strict -"
        workflow = "      PREPARER_SHA256: " + p.sha(preparer) + "\n          " + inline + "\n"
        assert_capture_hash_chain(capture, preparer, workflow)
        for label, actual_capture, actual_preparer, actual_workflow in [
            ("capture", capture + b"changed", preparer, workflow),
            ("preparer", capture, preparer + b"\n", workflow),
            ("inline", capture, preparer, workflow.replace(inline, inline.replace(p.sha(capture), "0" * 64))),
            ("missing inline", capture, preparer, workflow.replace(inline, "")),
            ("duplicate inline", capture, preparer, workflow + "          " + inline + "\n"),
            ("duplicate preparer", capture, preparer, workflow + "      PREPARER_SHA256: " + p.sha(preparer) + "\n"),
        ]:
            with self.subTest(label=label), self.assertRaises(AssertionError):
                assert_capture_hash_chain(actual_capture, actual_preparer, actual_workflow)

    def test_workspace_export_is_exact_admitted_medical_scene(self):
        with mock.patch.dict(os.environ, {"CLEARVIEW_MEDIA_SCENE": "workspace-export"}):
            self.assertEqual(p.reviewed_scene(), ("workspace-export", "built-in-medical-sample"))

    def extraction_root(self):
        root = Path(__file__).resolve().parents[2] / "work/media-pilot-helper-tests" / ("extraction-fixture-" + uuid.uuid4().hex)
        root.mkdir(parents=True)
        return root

    def test_extension_subset_is_exact_and_missing_extra_or_unsafe_members_fail(self):
        _, admission = fixture_zip()
        selected = p.extension_files(admission)
        self.assertEqual(len(selected), 25)
        self.assertEqual(sum(v["bytes"] for v in selected.values()), sum(v["bytes"] for k, v in admission["archiveMembers"].items() if k.startswith("extension/dist/")))
        for mode in ("missing", "extra", "unsafe"):
            changed = copy.deepcopy(admission)
            if mode == "missing": del changed["archiveMembers"]["extension/dist/file-0.txt"]
            if mode == "extra": changed["archiveMembers"]["extension/dist/extra.txt"] = {"bytes": 0, "sha256": p.sha(b"")}
            if mode == "unsafe": changed["archiveMembers"]["extension/dist/../escape"] = changed["archiveMembers"].pop("extension/dist/file-0.txt")
            with self.subTest(mode=mode), self.assertRaises(ValueError): p.extension_files(changed)

    def test_extension_extraction_promotes_only_all_exact_files(self):
        raw, admission = fixture_zip(); root = self.extraction_root(); target = root / "dist"
        with validate_fixture(raw, admission) as archive:
            selected = p.extension_files(admission)
            p.extract_group(archive, target, selected, "extension/dist/")
        actual = {str(path.relative_to(target)).replace("\\", "/"): {"bytes": path.stat().st_size, "sha256": p.sha(path.read_bytes())} for path in target.rglob("*") if path.is_file()}
        self.assertEqual(actual, selected)
        self.assertFalse(target.with_name("dist.media-incomplete").exists())
        self.assertFalse(any("web" in name for name in actual))

    def test_existing_dist_stage_or_wrong_prefix_is_not_overwritten(self):
        raw, admission = fixture_zip()
        for mode in ("dist", "stage", "prefix"):
            root = self.extraction_root(); target = root / "dist"
            occupied = target if mode == "dist" else target.with_name("dist.media-incomplete")
            if mode != "prefix": occupied.mkdir(); (occupied / "keep.txt").write_bytes(b"keep")
            with validate_fixture(raw, admission) as archive, self.assertRaises(ValueError):
                p.extract_group(archive, target, p.extension_files(admission), "other/" if mode == "prefix" else "extension/dist/")
            if mode != "prefix": self.assertEqual((occupied / "keep.txt").read_bytes(), b"keep")

    def test_bad_extracted_hash_retains_partial_stage_without_promotion(self):
        raw, admission = fixture_zip(); selected = copy.deepcopy(p.extension_files(admission))
        selected["file-0.txt"]["sha256"] = "0" * 64
        target = self.extraction_root() / "dist"
        with validate_fixture(raw, admission) as archive, self.assertRaisesRegex(ValueError, "EXTRACTED_FILE_HASH"):
            p.extract_group(archive, target, selected, "extension/dist/")
        self.assertFalse(target.exists()); self.assertTrue(target.with_name("dist.media-incomplete").exists())

    def test_extension_scene_and_small_owned_fixture(self):
        with mock.patch.dict(os.environ, {"CLEARVIEW_MEDIA_SCENE": "extension-review"}):
            self.assertEqual(p.reviewed_scene(), ("extension-review", "owned-local-accessibility-teaching-fixture"))
        html = p.TEACHING_FIXTURE
        self.assertLess(len(html.encode("utf-8")), 65536)
        self.assertIn("Deliberately contains barriers", html)
        self.assertIn("No payment, account or submission", html)
        for forbidden in ("https://", "<form", "src=", "href="):
            self.assertNotIn(forbidden, html)
        self.assertEqual(html.count(" data-fixture"), 4)

    def test_valid_64_members_and_39_web_hashes(self):
        raw, admission = fixture_zip()
        with validate_fixture(raw, admission) as archive:
            self.assertEqual(len(archive.infolist()), 64)
        self.assertEqual(len(admission["webFiles"]), 39)

    def test_outer_bytes_and_hash_are_not_optional(self):
        raw, admission = fixture_zip()
        with self.assertRaisesRegex(ValueError, "ARCHIVE_PIN"):
            p.validate_zip(raw, admission)

    def test_member_content_hash_rejection(self):
        raw, admission = fixture_zip({"web-sandbox/dist/file-0.txt": b"synthetic-web-X"})
        with self.assertRaisesRegex(ValueError, "ZIP_MEMBER_HASH"):
            validate_fixture(raw, admission)

    def test_zip_membership_duplicates_and_links_rejected(self):
        for extra in (("../escape", b"x"), ("web-sandbox/dist/file-0.txt", b"duplicate")):
            with self.subTest(extra=extra):
                raw, admission = fixture_zip(extra=extra)
                with self.assertRaisesRegex(ValueError, "ZIP_MEMBER_COUNT"):
                    validate_fixture(raw, admission)
        raw, admission = fixture_zip(symlink=True)
        with self.assertRaisesRegex(ValueError, "ZIP_MEMBER_TYPE"):
            validate_fixture(raw, admission)

    def test_untrusted_paths_rejected(self):
        for name in ("../escape", "/absolute", "C:/escape", "back\\slash", "a//b", "a/./b", "a/../b", "a:stream"):
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, "ZIP_PATH"):
                p.safe_name(name)

    def test_web_inventory_mismatch_rejected(self):
        raw, admission = fixture_zip()
        admission["webFiles"]["file-0.txt"]["sha256"] = "0" * 64
        # Fixture dict values share references; separate the full archive oracle.
        _, original = fixture_zip()
        admission["archiveMembers"] = original["archiveMembers"]
        with self.assertRaisesRegex(ValueError, "WEB_INVENTORY_BINDING"):
            validate_fixture(raw, admission)

    def test_provider_exact_binding_and_wrong_identity_rejection(self):
        run = {"id": p.RUN, "run_attempt": 1, "head_sha": p.SOURCE, "workflow_id": p.WORKFLOW,
               "head_branch": "codex/review-command-semantics-c182", "status": "completed", "conclusion": "success",
               "repository": {"full_name": p.REPO}}
        job = {"id": p.JOB, "run_id": p.RUN, "head_sha": p.SOURCE, "status": "completed", "conclusion": "success",
               "steps": [{"status": "completed", "conclusion": "success"} for _ in range(28)]}
        artifact = {"id": p.ARTIFACT, "name": "verified-build", "size_in_bytes": p.ARTIFACT_BYTES, "expired": False,
                    "digest": "sha256:" + p.ARTIFACT_SHA, "workflow_run": {"id": p.RUN, "head_sha": p.SOURCE}}
        p.verify_provider(run, job, artifact)
        for index, key, value in ((0, "run_attempt", 2), (0, "head_sha", "0" * 40), (1, "run_id", 1),
                                  (1, "conclusion", "failure"), (2, "expired", True), (2, "id", 1),
                                  (2, "digest", "sha256:" + "0" * 64), (2, "size_in_bytes", 1)):
            args = copy.deepcopy([run, job, artifact]);args[index][key] = value
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, "PROVIDER_"):
                p.verify_provider(*args)

    def test_manual_capture_sha_mismatch_precedes_file_reads(self):
        with mock.patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "CI": "true", "EXPECTED_CAPTURE_SHA": "a" * 40,
                                         "GITHUB_SHA": "b" * 40}), mock.patch.object(p, "read_regular") as read:
            with self.assertRaisesRegex(ValueError, "CAPTURE_SOURCE_MISMATCH"):
                p.context()
            read.assert_not_called()

    def test_json_duplicate_keys_rejected(self):
        with self.assertRaisesRegex(ValueError, "DUPLICATE_JSON_KEY"):
            p.parse(b'{"status":1,"status":2}')

    def test_closed_failed_receipt_is_bound_without_becoming_success(self):
        binding = b'{"synthetic":true}'
        receipt = {"schema": "clearview-media-pilot-v1", "status": "FAILED_PILOT",
                   "captureSourceRevision": "a" * 40, "productSourceRevision": p.SOURCE,
                   "runId": "123", "attempt": "1", "scriptSha256": p.CAPTURE_SHA,
                   "bindingsSha256": p.sha(binding), "finished": {"wallMs": 1, "elapsedMs": 2},
                   "visualAcceptance": False, "fullFilmAcceptance": False}
        c.closed_receipt(receipt, binding, "123", "1", "a" * 40)
        self.assertEqual(receipt["status"], "FAILED_PILOT")
        for key, value in (("status", "RUNNING"), ("finished", None), ("runId", "124"),
                           ("scriptSha256", "0" * 64), ("visualAcceptance", True)):
            altered = {**receipt, key: value}
            with self.subTest(key=key), self.assertRaises(ValueError):
                c.closed_receipt(altered, binding, "123", "1", "a" * 40)

    def test_failed_capture_remains_nonzero_after_packable_closure(self):
        root = Path(__file__).parent / ("final-result-fixture-" + uuid.uuid4().hex)
        target = root / "work/media-input";target.mkdir(parents=True)
        result = {"status": "CLOSED_RECEIPT_PACKABLE", "previewClosed": True, "captureSource": "a" * 40,
                  "captureExitCode": 1, "producerStatus": "FAILED_PILOT"}
        p.write_new(target / "closure.json", result)
        before = (target / "closure.json").read_bytes()
        with mock.patch.dict(os.environ, {"GITHUB_WORKSPACE": str(root), "GITHUB_SHA": "a" * 40}), \
             mock.patch.object(sys, "argv", ["close_pilot.py", "final"]), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(c.main(), 1)
        self.assertEqual((target / "closure.json").read_bytes(), before)


if __name__ == "__main__":
    unittest.main(verbosity=2)
