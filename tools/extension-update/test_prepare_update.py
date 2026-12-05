"""Offline rejection tests for the reviewed C237-to-C238 update admission.

Run with: python -B -m unittest discover -s tools/extension-update -p test_prepare_update.py
No provider calls, artifact extraction, browser launches or product builds occur.
"""
import copy
import hashlib
import importlib.util
import os
from pathlib import Path
import unittest
from unittest import mock

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
ADMISSION_PATH = 'tools/extension-update/admissions/c239-c237-to-c238.json'
SPEC = importlib.util.spec_from_file_location('clearview_prepare_update', HERE / 'prepare_update.py')
PREPARE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PREPARE)


def admission():
    return PREPARE.parse((REPO / ADMISSION_PATH).read_bytes())


def provider_records(pin):
    """Synthetic provider fixtures; these are not evidence of a live provider check."""
    return {
        'run': {'id': pin['run'], 'run_attempt': pin['attempt'], 'head_sha': pin['source'],
                'workflow_id': pin['workflow'], 'head_branch': pin['branch'],
                'repository': {'full_name': PREPARE.REPO}, 'event': 'push',
                'status': 'completed', 'conclusion': 'success'},
        'job': {'id': pin['job'], 'run_id': pin['run'], 'run_attempt': pin['attempt'],
                'head_sha': pin['source'], 'status': 'completed', 'conclusion': 'success',
                'steps': [{'status': 'completed', 'conclusion': 'success'} for _ in range(pin['steps'])]},
        'artifact': {'id': pin['artifact'], 'name': 'verified-build', 'expired': False,
                     'size_in_bytes': pin['archiveBytes'], 'digest': 'sha256:' + pin['archiveSha256'],
                     'workflow_run': {'id': pin['run'], 'head_sha': pin['source']}},
    }


class AdmissionTests(unittest.TestCase):
    def test_exact_reviewed_transition_is_accepted(self):
        value = admission()
        self.assertIs(PREPARE.validate_admission(value), value)
        self.assertEqual(value['old']['source'], '3e79020d0121ea1a9dbd86e54d79e07df5c6eeec')
        self.assertEqual(value['new']['source'], '085b720145f5b046d3f709609dcfcacd807e6388')
        self.assertEqual(value['old']['buildId'], 'cv-6c01123409f543aa')
        self.assertEqual(value['new']['buildId'], 'cv-d27f446ab59b4531')

    def test_old_record_preserves_complete_prior_reviewed_new_record(self):
        prior = PREPARE.parse((HERE / 'admissions/c237-native-focus-v4.json').read_bytes())
        self.assertEqual(admission()['old'], prior['new'])

    def test_all_tool_hashes_match_current_files(self):
        for name, expected in admission()['tools'].items():
            with self.subTest(name=name):
                self.assertEqual(hashlib.sha256((REPO / name).read_bytes()).hexdigest(), expected)

    def test_each_reviewed_binding_is_exact(self):
        for label in ('old', 'new'):
            for key, original in getattr(PREPARE, label.upper()).items():
                with self.subTest(label=label, key=key):
                    value = admission()
                    if isinstance(original, int):
                        value[label][key] = original + 1
                    else:
                        value[label][key] = original[:-1] + ('0' if original[-1] != '0' else '1')
                    with self.assertRaises(ValueError):
                        PREPARE.validate_admission(value)

    def test_attempt_must_be_reviewed_attempt_one_on_both_sides(self):
        for label, code in (('old', 'OLD_BUILD_NOT_REVIEWED'), ('new', 'C238_TARGET_REQUIRED')):
            with self.subTest(label=label):
                value = admission()
                value[label]['attempt'] = 2
                with self.assertRaisesRegex(ValueError, code):
                    PREPARE.validate_admission(value)

    def test_c235_c237_and_arbitrary_new_sources_are_rejected(self):
        prior = PREPARE.parse((HERE / 'admissions/c237-native-focus-v4.json').read_bytes())
        for candidate in (prior['old'], prior['new']):
            with self.subTest(build=candidate['buildId']):
                value = admission()
                value['new'] = candidate
                with self.assertRaisesRegex(ValueError, 'C238_TARGET_REQUIRED'):
                    PREPARE.validate_admission(value)
        value = admission()
        value['new']['source'] = 'a' * 40
        with self.assertRaisesRegex(ValueError, 'C238_TARGET_REQUIRED'):
            PREPARE.validate_admission(value)

    def test_swapped_transition_is_rejected(self):
        value = admission()
        value['old'], value['new'] = value['new'], value['old']
        with self.assertRaisesRegex(ValueError, 'OLD_BUILD_NOT_REVIEWED'):
            PREPARE.validate_admission(value)

    def test_verify_workflow_branch_and_step_count_are_fixed(self):
        for label in ('old', 'new'):
            for key, replacement in (('workflow', 1), ('branch', 'main'), ('steps', 28)):
                with self.subTest(label=label, key=key):
                    value = admission()
                    value[label][key] = replacement
                    with self.assertRaisesRegex(ValueError, 'VERIFY_IDENTITY_REQUIRED'):
                        PREPARE.validate_admission(value)

    def test_duplicate_inventory_path_is_rejected(self):
        value = admission()
        value['new']['files'].append(copy.deepcopy(value['new']['files'][0]))
        with self.assertRaisesRegex(ValueError, 'INVENTORY_PATH'):
            PREPARE.validate_admission(value)

    def test_missing_required_inventory_file_is_rejected(self):
        value = admission()
        value['new']['files'] = [item for item in value['new']['files'] if item['path'] != 'extension/dist/manifest.json']
        with self.assertRaisesRegex(ValueError, 'INVENTORY_INCOMPLETE'):
            PREPARE.validate_admission(value)

    def test_unsafe_inventory_paths_are_rejected(self):
        for path in ('../manifest.json', '/extension/dist/a', 'extension//dist/a', 'extension/dist/../a', 'extension\\dist\\a'):
            with self.subTest(path=path):
                value = admission()
                value['new']['files'][0]['path'] = path
                with self.assertRaisesRegex(ValueError, 'UNSAFE_MEMBER_PATH'):
                    PREPARE.validate_admission(value)

    def test_inventory_limits_remain_enforced(self):
        for field, size in (('archiveBytes', 8 * PREPARE.MIB + 1), ('zipBytes', 4 * PREPARE.MIB + 1)):
            with self.subTest(field=field):
                value = admission()
                value['new'][field] = size
                with self.assertRaisesRegex(ValueError, 'ARCHIVE_LIMIT'):
                    PREPARE.validate_admission(value)
        value = admission()
        value['new']['files'][0]['bytes'] = 16 * PREPARE.MIB + 1
        with self.assertRaisesRegex(ValueError, 'FILE_LIMIT_OR_HASH'):
            PREPARE.validate_admission(value)
        value = admission()
        for item in value['new']['files'][:5]:
            item['bytes'] = 16 * PREPARE.MIB
        with self.assertRaisesRegex(ValueError, 'INVENTORY_INCOMPLETE'):
            PREPARE.validate_admission(value)

    def test_duplicate_json_keys_and_nonfinite_numbers_are_rejected(self):
        for raw, code in (('{"source":1,"source":2}', 'DUPLICATE_JSON_KEY'), ('{"n":NaN}', 'NONFINITE_JSON')):
            with self.subTest(raw=raw), self.assertRaisesRegex(ValueError, code):
                PREPARE.parse(raw)


class ProviderTests(unittest.TestCase):
    def test_matching_synthetic_provider_records_are_accepted(self):
        for label in ('old', 'new'):
            pin = admission()[label]
            PREPARE.validate_provider(pin, **provider_records(pin))

    def test_run_provenance_and_success_are_required(self):
        pin = admission()['new']
        for key, replacement in (('id', pin['run'] + 1), ('run_attempt', 2), ('head_sha', '0' * 40),
                                 ('workflow_id', 1), ('head_branch', 'main'), ('repository', {'full_name': 'other/repo'}),
                                 ('event', 'workflow_dispatch'), ('status', 'in_progress'), ('conclusion', 'failure')):
            with self.subTest(key=key):
                records = provider_records(pin)
                records['run'][key] = replacement
                with self.assertRaisesRegex(ValueError, 'PROVIDER_RUN_MISMATCH'):
                    PREPARE.validate_provider(pin, **records)

    def test_job_binding_and_every_step_must_succeed(self):
        pin = admission()['new']
        for key, replacement in (('id', pin['job'] + 1), ('run_id', pin['run'] + 1), ('run_attempt', 2),
                                 ('head_sha', '0' * 40), ('status', 'queued'), ('conclusion', 'failure'),
                                 ('steps', [{'status': 'completed', 'conclusion': 'success'}] * 28),
                                 ('steps', [{'status': 'completed', 'conclusion': 'skipped'}] * 29)):
            with self.subTest(key=key, replacement=replacement):
                records = provider_records(pin)
                records['job'][key] = replacement
                with self.assertRaisesRegex(ValueError, 'PROVIDER_JOB_MISMATCH'):
                    PREPARE.validate_provider(pin, **records)

    def test_artifact_identity_digest_and_source_are_required(self):
        pin = admission()['new']
        for key, replacement in (('id', pin['artifact'] + 1), ('name', 'unreviewed-build'), ('expired', True),
                                 ('size_in_bytes', pin['archiveBytes'] + 1), ('digest', 'sha256:' + '0' * 64),
                                 ('workflow_run', {'id': pin['run'] + 1, 'head_sha': pin['source']}),
                                 ('workflow_run', {'id': pin['run'], 'head_sha': '0' * 40})):
            with self.subTest(key=key):
                records = provider_records(pin)
                records['artifact'][key] = replacement
                with self.assertRaisesRegex(ValueError, 'PROVIDER_ARTIFACT_MISMATCH'):
                    PREPARE.validate_provider(pin, **records)


class ContextTests(unittest.TestCase):
    def environment(self):
        return {'GITHUB_ACTIONS': 'true', 'CI': 'true', 'GITHUB_REPOSITORY': PREPARE.REPO,
                'EXPECTED_UPDATE_SHA': '1' * 40, 'GITHUB_SHA': '1' * 40, 'GITHUB_WORKSPACE': str(REPO),
                'UPDATE_ADMISSION': ADMISSION_PATH, 'GITHUB_RUN_ID': '1', 'GITHUB_RUN_ATTEMPT': '1',
                'RUNNER_TEMP': str(REPO)}

    def test_local_execution_is_rejected(self):
        with mock.patch.dict(os.environ, {}, clear=True), self.assertRaisesRegex(ValueError, 'REMOTE_ONLY'):
            PREPARE.context()

    def test_dispatch_sha_must_match(self):
        environment = self.environment()
        environment['EXPECTED_UPDATE_SHA'] = '2' * 40
        with mock.patch.dict(os.environ, environment, clear=True), self.assertRaisesRegex(ValueError, 'HARNESS_COMMIT_REQUIRED'):
            PREPARE.context()

    def test_checkout_sha_must_match(self):
        with mock.patch.dict(os.environ, self.environment(), clear=True), \
                mock.patch.object(PREPARE.subprocess, 'check_output', return_value='2' * 40), \
                self.assertRaisesRegex(ValueError, 'CHECKOUT_MISMATCH'):
            PREPARE.context()

    def test_tool_hash_mismatch_is_rejected(self):
        with mock.patch.dict(os.environ, self.environment(), clear=True), \
                mock.patch.object(PREPARE.subprocess, 'check_output', return_value='1' * 40), \
                mock.patch.object(PREPARE, 'sha', return_value='0' * 64), \
                self.assertRaisesRegex(ValueError, 'TOOL_HASH_MISMATCH'):
            PREPARE.context()


if __name__ == '__main__':
    unittest.main()
