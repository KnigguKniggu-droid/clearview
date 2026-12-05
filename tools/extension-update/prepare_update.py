"""Read-only provider admission and bounded extraction for one remote update study."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import urllib.error
import urllib.request
import zipfile

REPO = 'KnigguKniggu-droid/clearview'
MIB = 1024 * 1024
TOOLS = ('tests/browser/extension-update-runtime.mjs', 'tools/extension-update/prepare_update.py',
         'scripts/extension-identity.mjs', 'scripts/package-extension.mjs', 'package-lock.json')
OLD = {'source': '3e79020d0121ea1a9dbd86e54d79e07df5c6eeec', 'run': 47525352241, 'job': 145690599865,
       'artifact': 15935142984, 'archiveBytes': 3371363,
       'archiveSha256': '9f8fc4b240fb33cc2d988d03f7cacd61c87893708f49baa506ccbe1207841601',
       'buildId': 'cv-6c01123409f543aa', 'payloadSha256': '6c01123409f543aa272667d111e9e67f49028d4a586974d7bb088e59aa35e65c',
       'zipBytes': 472016, 'zipSha256': '45ebb3d20da31dc1e333d945dc4320ff3fe6f77988506885b1bad89dff7860a0'}
NEW = {'source': '085b720145f5b046d3f709609dcfcacd807e6388', 'run': 47531307239, 'job': 145708896304,
       'artifact': 15938086432, 'archiveBytes': 3371034,
       'archiveSha256': '999ebc3e6893f45a3281eb0d2451614a611ea7987ba614262da21e0d91df4df3',
       'buildId': 'cv-d27f446ab59b4531', 'payloadSha256': 'd27f446ab59b4531ef25f9251252ca26ddaae14796cbb30da28a702d0500928c',
       'zipBytes': 471911, 'zipSha256': '27ac4355226e7a30d2bce3cfb09587fefdb9672ad4d3db19c2d74d54515e112a'}


def require(value, code):
    if not value:
        raise ValueError(code)


def sha(value):
    return hashlib.sha256(value).hexdigest()


def parse(data):
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, 'DUPLICATE_JSON_KEY')
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError('NONFINITE_JSON')))


def hex_value(value, size):
    return isinstance(value, str) and re.fullmatch(r'[a-f0-9]{' + str(size) + r'}', value) is not None


def positive(value, cap=2**53 - 1):
    return type(value) is int and 0 < value <= cap


def member_path(value):
    require(isinstance(value, str) and len(value) <= 240 and re.fullmatch(r'[A-Za-z0-9._/-]+', value)
            and not value.startswith('/') and all(p not in ('', '.', '..') for p in value.split('/')), 'UNSAFE_MEMBER_PATH')
    require(str(PurePosixPath(value)) == value, 'NONCANONICAL_MEMBER_PATH')
    return value


def validate_admission(value):
    require(isinstance(value, dict) and set(value) == {'schema', 'repository', 'tools', 'old', 'new'}, 'ADMISSION_KEYS')
    require(value['schema'] == 'clearview-unpacked-update-v1' and value['repository'] == REPO, 'ADMISSION_SCHEMA')
    require(isinstance(value['tools'], dict) and set(value['tools']) == set(TOOLS)
            and all(hex_value(pin, 64) for pin in value['tools'].values()), 'TOOL_PINS_REQUIRED')
    keys = {'source', 'run', 'job', 'attempt', 'workflow', 'branch', 'steps', 'artifact', 'archiveBytes', 'archiveSha256',
            'buildId', 'payloadSha256', 'zipBytes', 'zipSha256', 'files'}
    for label in ('old', 'new'):
        item = value[label]
        require(isinstance(item, dict) and set(item) == keys, 'BUILD_KEYS')
        require(hex_value(item['source'], 40) and all(hex_value(item[key], 64) for key in ('archiveSha256', 'payloadSha256', 'zipSha256')), 'BUILD_HASH_REQUIRED')
        require(item['buildId'] == 'cv-' + item['payloadSha256'][:16], 'BUILD_STAMP_BINDING')
        require(all(positive(item[key]) for key in ('run', 'job', 'attempt', 'artifact')) and item['workflow'] == 432410168
                and type(item['workflow']) is int and item['branch'] == 'codex/review-command-semantics-c182'
                and type(item['steps']) is int and item['steps'] == 29, 'VERIFY_IDENTITY_REQUIRED')
        require(positive(item['archiveBytes'], 8 * MIB) and positive(item['zipBytes'], 4 * MIB), 'ARCHIVE_LIMIT')
        files = item['files']
        require(isinstance(files, list) and 1 <= len(files) <= 160, 'INVENTORY_REQUIRED')
        names = set()
        total = 0
        for file in files:
            require(isinstance(file, dict) and set(file) == {'path', 'bytes', 'sha256'}, 'FILE_KEYS')
            name = member_path(file['path'])
            require(name.startswith(('extension/dist/', 'web-sandbox/dist/')) and name not in names, 'INVENTORY_PATH')
            require(type(file['bytes']) is int and 0 <= file['bytes'] <= 16 * MIB and hex_value(file['sha256'], 64), 'FILE_LIMIT_OR_HASH')
            names.add(name)
            total += file['bytes']
        require(total <= 64 * MIB and {'extension/dist/manifest.json', 'extension/dist/index.html',
                'extension/dist/background.js', 'extension/dist/contentScript.js', 'web-sandbox/dist/index.html',
                'web-sandbox/dist/downloads/clearview-extension.zip',
                'web-sandbox/dist/downloads/clearview-extension-release.json'} <= names, 'INVENTORY_INCOMPLETE')
    require(all(value['old'][key] == expected for key, expected in OLD.items()) and value['old']['attempt'] == 1, 'OLD_BUILD_NOT_REVIEWED')
    require(all(value['new'][key] == expected for key, expected in NEW.items()) and value['new']['attempt'] == 1
            and value['new']['run'] != value['old']['run'] and value['new']['artifact'] != value['old']['artifact'], 'C238_TARGET_REQUIRED')
    return value


def regular(path, cap):
    for part in (path, *path.parents):
        require(not part.is_symlink(), 'LINKED_INPUT')
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and 0 <= info.st_size <= cap, 'INPUT_TYPE_OR_SIZE')
    with path.open('rb') as stream:
        opened = os.fstat(stream.fileno())
        require((info.st_dev, info.st_ino, info.st_size) == (opened.st_dev, opened.st_ino, opened.st_size), 'INPUT_CHANGED')
        data = stream.read(cap + 1)
    require(len(data) == info.st_size, 'INPUT_CHANGED')
    return data


def write_new(path, value):
    with path.open('x', encoding='utf-8', newline='\n') as stream:
        json.dump(value, stream, sort_keys=True, separators=(',', ':'))
        stream.write('\n')


def context():
    require(os.environ.get('GITHUB_ACTIONS') == 'true' and os.environ.get('CI') == 'true', 'REMOTE_ONLY')
    require(os.environ.get('GITHUB_REPOSITORY') == REPO, 'REPOSITORY_MISMATCH')
    expected = os.environ.get('EXPECTED_UPDATE_SHA', '')
    require(hex_value(expected, 40) and expected == os.environ.get('GITHUB_SHA'), 'HARNESS_COMMIT_REQUIRED')
    workspace = Path(os.environ['GITHUB_WORKSPACE']).absolute()
    require(subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=workspace, text=True, timeout=10).strip() == expected, 'CHECKOUT_MISMATCH')
    name = os.environ.get('UPDATE_ADMISSION', '')
    require(re.fullmatch(r'tools/extension-update/admissions/[a-z0-9-]+\.json', name) is not None, 'ADMISSION_PATH_REQUIRED')
    raw = regular(workspace / name, MIB)
    admission = validate_admission(parse(raw))
    for name, pin in admission['tools'].items():
        require(sha(regular(workspace / name, 4 * MIB)) == pin, 'TOOL_HASH_MISMATCH')
    require(all(re.fullmatch(r'[1-9][0-9]*', os.environ.get(key, '')) for key in ('GITHUB_RUN_ID', 'GITHUB_RUN_ATTEMPT')), 'RUN_IDENTITY_REQUIRED')
    temp = Path(os.environ['RUNNER_TEMP']).resolve(strict=True)
    root = temp / ('clearview-update-' + os.environ['GITHUB_RUN_ID'] + '-' + os.environ['GITHUB_RUN_ATTEMPT'])
    require(not root.is_symlink() and root.parent == temp, 'OWNED_ROOT_REQUIRED')
    return workspace, root, admission, sha(raw)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError('PROVIDER_REDIRECT_REFUSED')


def provider(relative):
    token = os.environ.get('GH_TOKEN')
    require(bool(token), 'READ_TOKEN_REQUIRED')
    request = urllib.request.Request('https://api.github.com/repos/' + REPO + relative,
        headers={'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
                 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'ClearView-owned-update-study'})
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=20) as response:
            require(response.status == 200, 'PROVIDER_STATUS')
            data = response.read(MIB + 1)
    except (urllib.error.URLError, TimeoutError):
        raise ValueError('PROVIDER_REQUEST_FAILED') from None
    require(len(data) <= MIB, 'PROVIDER_RESPONSE_LIMIT')
    return parse(data)


def validate_provider(pin, run, job, artifact):
    require(run.get('id') == pin['run'] and run.get('run_attempt') == pin['attempt'] and run.get('head_sha') == pin['source']
            and run.get('workflow_id') == pin['workflow'] and run.get('head_branch') == pin['branch']
            and run.get('repository', {}).get('full_name') == REPO and run.get('event') == 'push' and run.get('status') == 'completed'
            and run.get('conclusion') == 'success', 'PROVIDER_RUN_MISMATCH')
    require(job.get('id') == pin['job'] and job.get('run_id') == pin['run'] and job.get('run_attempt') == pin['attempt']
            and job.get('head_sha') == pin['source'] and job.get('status') == 'completed' and job.get('conclusion') == 'success'
            and len(job.get('steps', [])) == pin['steps']
            and all(step.get('status') == 'completed' and step.get('conclusion') == 'success' for step in job['steps']), 'PROVIDER_JOB_MISMATCH')
    require(artifact.get('id') == pin['artifact'] and artifact.get('name') == 'verified-build' and artifact.get('expired') is False
            and artifact.get('size_in_bytes') == pin['archiveBytes'] and artifact.get('digest') == 'sha256:' + pin['archiveSha256']
            and artifact.get('workflow_run', {}).get('id') == pin['run'] and artifact.get('workflow_run', {}).get('head_sha') == pin['source'], 'PROVIDER_ARTIFACT_MISMATCH')


def output(key, value):
    require('\n' not in str(value) and '\r' not in str(value), 'UNSAFE_OUTPUT')
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as stream:
        stream.write(f'{key}={value}\n')


def admit():
    _, root, admission, admission_sha = context()
    root.mkdir(mode=0o700)
    (root / 'evidence').mkdir()
    write_new(root / 'evidence/admission.json', {'admissionSha256': admission_sha, 'admission': admission,
        'harnessSource': os.environ['GITHUB_SHA'], 'run': os.environ['GITHUB_RUN_ID'], 'attempt': os.environ['GITHUB_RUN_ATTEMPT']})
    for label in ('old', 'new'):
        pin = admission[label]
        records = {'run': provider(f"/actions/runs/{pin['run']}"), 'job': provider(f"/actions/jobs/{pin['job']}"),
                   'artifact': provider(f"/actions/artifacts/{pin['artifact']}")}
        write_new(root / ('evidence/' + label + '-provider.json'), records)
        validate_provider(pin, **records)
        (root / ('download-' + label)).mkdir()
        output(label + '_run', pin['run'])
        output(label + '_artifact', pin['artifact'])
        output(label + '_download', root / ('download-' + label))
    output('root', root)


def extract_archive(archive, destination, pin):
    data = regular(archive, 8 * MIB)
    require(len(data) == pin['archiveBytes'] and sha(data) == pin['archiveSha256'], 'ARCHIVE_PIN_MISMATCH')
    expected = {item['path']: item for item in pin['files']}
    with zipfile.ZipFile(archive) as source:
        infos = source.infolist()
        require(1 <= len(infos) <= 200, 'ARCHIVE_MEMBER_LIMIT')
        files, seen = [], set()
        for info in infos:
            name = member_path(info.filename.rstrip('/') if info.is_dir() else info.filename)
            require(name not in seen and not info.flag_bits & 1, 'DUPLICATE_OR_ENCRYPTED_MEMBER')
            seen.add(name)
            kind = stat.S_IFMT(info.external_attr >> 16)
            require(kind in (0, stat.S_IFREG, stat.S_IFDIR), 'LINK_OR_SPECIAL_MEMBER')
            if info.is_dir():
                require(info.file_size == 0 and any(path.startswith(name + '/') for path in expected), 'EXTRA_DIRECTORY')
                continue
            require(name in expected and kind != stat.S_IFDIR and info.file_size == expected[name]['bytes'], 'MEMBER_INVENTORY_MISMATCH')
            files.append((name, info))
        require({name for name, _ in files} == set(expected), 'ARCHIVE_FILESET_MISMATCH')
        destination.mkdir()
        for name, info in files:
            content = source.read(info)
            require(len(content) == expected[name]['bytes'] and sha(content) == expected[name]['sha256'], 'MEMBER_HASH_MISMATCH')
            path = destination / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with path.open('xb') as stream:
                stream.write(content)


def extract():
    _, root, admission, admission_sha = context()
    prior = parse(regular(root / 'evidence/admission.json', MIB))
    require(prior['admissionSha256'] == admission_sha and prior['admission'] == admission, 'ADMISSION_CHANGED')
    for label in ('old', 'new'):
        records = parse(regular(root / ('evidence/' + label + '-provider.json'), 3 * MIB))
        validate_provider(admission[label], **records)
        paths = list((root / ('download-' + label)).iterdir())
        require(len(paths) == 1 and paths[0].suffix == '.zip', 'ONE_RAW_ARCHIVE_REQUIRED')
        extract_archive(paths[0], root / label, admission[label])
    binding = {'schema': 'clearview-unpacked-update-bindings-v1', 'root': str(root), 'harnessSource': os.environ['GITHUB_SHA'],
               'admissionSha256': admission_sha, 'admission': admission}
    write_new(root / 'BINDINGS.json', binding)
    output('bindings', root / 'BINDINGS.json')
    output('bindings_sha256', sha(regular(root / 'BINDINGS.json', MIB)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=('admit', 'extract'))
    args = parser.parse_args()
    try:
        {'admit': admit, 'extract': extract}[args.mode]()
    except (ValueError, OSError, KeyError, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        # Deliberately omit URL/token/remote response bodies from error output.
        print('UPDATE_PREPARATION_FAILED: ' + (str(error) if isinstance(error, ValueError) else type(error).__name__))
        raise SystemExit(1) from None
