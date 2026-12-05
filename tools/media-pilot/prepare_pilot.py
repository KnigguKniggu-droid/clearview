"""Admit one pinned CI build and restore exact scene files. No product build."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import stat
import sys
import urllib.error
import urllib.request
import zipfile

REPO = "KnigguKniggu-droid/clearview"
SOURCE = "7023aa0834638175b8b6598e1a36b3eba537c5ec"
RUN, JOB, ATTEMPT, WORKFLOW = 47491290491, 145584388695, 1, 432410168
ARTIFACT, ARTIFACT_BYTES = 15920931319, 3366431
ARTIFACT_SHA = "5f168d6f4f9cddc002128bac901d3a2c854d88bee91d92d4808fb0e7328369ce"
ADMISSION_SHA = "2a81f9b8f0af20a851702890c0d3feabba0705a33049ff840c125501ab08abd7"
CAPTURE_SHA = "e8a12c1af998205d3894530085cf3d861aadb30509cc09494197ca2d4f570c8e"
MIB = 1024 * 1024
TEACHING_FIXTURE = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local accessibility teaching sample</title>
<style>body{margin:32px;color:#111827;background:#fff;font:18px/1.65 system-ui,sans-serif}main{max-width:780px;margin:auto}h1{font-size:30px;line-height:1.2}section{margin:24px 0;padding:20px;border:1px solid #374151}input,button{font:inherit;min-height:44px;padding:8px}button{color:#111827;background:#fff;border:1px solid #374151}input{color:#111827;background:#fff;border:1px solid #374151}.sample-note{padding:12px;background:#f6f5f1}.manual-item{cursor:pointer;border:1px dashed #374151;padding:12px}</style>
<main><h1>Local accessibility teaching sample</h1><p class="sample-note">Deliberately contains barriers. Fictional information only. No payment, account or submission is available.</p>
<section><h2>Read the application steps</h2><p id="barrier-copy" data-fixture style="color: rgb(170, 170, 170); background-color: rgb(255, 255, 255);">Read these application steps before you continue.</p></section>
<section><h2>Review the reference field</h2><p>The empty field below has a placeholder but no persistent label.</p><input id="reference-field" data-fixture type="text" name="application_reference" placeholder="Application reference" autocomplete="off"></section>
<section><h2>Check the keyboard order</h2><button id="order-button" data-fixture type="button" tabindex="3">Example control — no action</button><div id="manual-review" data-fixture class="manual-item">This looks clickable, but its behavior is unknown. It needs human review.</div></section></main>
<script>window.fixtureEvents=[];window.fixtureSubmissions=0;for(const type of ['input','change','click','submit'])document.addEventListener(type,event=>{if(window.fixtureEvents.length>=100)throw Error('Fixture event cap');window.fixtureEvents.push({type,id:event.target.id,isTrusted:event.isTrusted});if(type==='submit'){event.preventDefault();window.fixtureSubmissions++;}},true);</script></html>
"""


def require(condition, code):
    if not condition:
        raise ValueError(code)


def reviewed_scene():
    scene = os.environ.get("CLEARVIEW_MEDIA_SCENE", "medical-review")
    kinds = {"medical-review": "built-in-medical-sample", "wide-locate": "built-in-medical-sample", "workspace-export": "built-in-medical-sample",
             "internet-review": "built-in-internet-sample", "extension-review": "owned-local-accessibility-teaching-fixture"}
    require(scene in kinds, "UNREVIEWED_SCENE")
    return scene, kinds[scene]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_regular(path, cap):
    for item in (path, *path.parents):
        require(not item.is_symlink(), "LINKED_INPUT")
    info = path.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and 0 <= info.st_size <= cap, "INPUT_LIMIT_OR_TYPE")
    with path.open("rb") as stream:
        opened = os.fstat(stream.fileno())
        require((info.st_dev, info.st_ino, info.st_size) ==
                (opened.st_dev, opened.st_ino, opened.st_size), "INPUT_CHANGED")
        data = stream.read(cap + 1)
    require(len(data) == info.st_size and len(data) <= cap, "INPUT_CHANGED")
    return data


def parse(data):
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, "DUPLICATE_JSON_KEY")
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("NONFINITE_JSON")))


def write_new(path, value):
    with path.open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, sort_keys=True, separators=(",", ":"))
        stream.write("\n")


def output(name, value):
    require("\n" not in str(value) and "\r" not in str(value), "UNSAFE_STEP_OUTPUT")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as stream:
        stream.write(f"{name}={value}\n")


def context():
    reviewed_scene()  # Reject an unreviewed scene before provider or archive work.
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("CI") == "true", "REMOTE_ONLY")
    capture = os.environ.get("EXPECTED_CAPTURE_SHA", "")
    require(re.fullmatch(r"[a-f0-9]{40}", capture) is not None
            and capture == os.environ.get("GITHUB_SHA"), "CAPTURE_SOURCE_MISMATCH")
    require(os.environ.get("GITHUB_REPOSITORY") == REPO, "REPOSITORY_MISMATCH")
    require(all(re.fullmatch(r"[0-9]+", os.environ.get(k, "")) for k in ("GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT")), "RUN_IDENTITY")
    workspace = Path(os.environ["GITHUB_WORKSPACE"]).absolute()
    root = Path(os.environ["RUNNER_TEMP"]) / f"clearview-media-pilot-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}"
    admission_bytes = read_regular(workspace / "tools/media-pilot/build-admission.json", MIB)
    require(sha(admission_bytes) == ADMISSION_SHA, "ADMISSION_PIN")
    admission = parse(admission_bytes)
    require(admission["schema"] == "clearview-media-build-admission-v1"
            and admission["status"] == "ROOT_REVIEWED_EXACT_BUILD"
            and admission["sourceRevision"] == SOURCE and admission["currentRelease"] is True, "ADMISSION_STATUS")
    require(admission["run"] == {"id": RUN, "jobId": JOB, "attempt": ATTEMPT, "workflowId": WORKFLOW,
                                "branch": "codex/review-command-semantics-c182", "conclusion": "success", "steps": 28}, "ADMISSION_RUN")
    require(admission["artifact"] == {"id": ARTIFACT, "name": "verified-build", "bytes": ARTIFACT_BYTES,
                                     "sha256": ARTIFACT_SHA}, "ADMISSION_ARTIFACT")
    require(admission["limits"] == {"archiveBytes": 8 * MIB, "members": 100, "memberBytes": 32 * MIB,
                                   "aggregateBytes": 64 * MIB}, "ADMISSION_LIMITS")
    transport_pin = os.environ.get("TRANSPORT_REVIEW_SHA256", "")
    require(re.fullmatch(r"[a-f0-9]{64}", transport_pin) is not None, "TRANSPORT_REVIEW_UNBOUND")
    review = read_regular(workspace / "tools/media-pilot/transport-review.json", MIB)
    require(sha(review) == transport_pin, "TRANSPORT_REVIEW_PIN")
    require(sha(read_regular(workspace / "tools/media-pilot/capture-pilot.mjs", MIB)) == CAPTURE_SHA, "CAPTURE_SCRIPT_PIN")
    return workspace, root, admission


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise ValueError("PROVIDER_REDIRECT_REFUSED")


def provider(relative):
    token = os.environ.get("GH_TOKEN")
    require(bool(token), "READ_TOKEN_REQUIRED")
    request = urllib.request.Request("https://api.github.com/repos/" + REPO + relative,
        headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ClearView-exact-media-admission"})
    try:
        with urllib.request.build_opener(NoRedirect).open(request, timeout=20) as response:
            require(response.status == 200, "PROVIDER_STATUS")
            data = response.read(MIB + 1)
    except (urllib.error.URLError, TimeoutError) as error:
        raise ValueError("PROVIDER_REQUEST_FAILED") from None
    require(len(data) <= MIB, "PROVIDER_RESPONSE_LIMIT")
    return parse(data)


def verify_provider(run, job, artifact):
    require(run.get("id") == RUN and run.get("run_attempt") == ATTEMPT
            and run.get("head_sha") == SOURCE and run.get("workflow_id") == WORKFLOW
            and run.get("head_branch") == "codex/review-command-semantics-c182"
            and run.get("status") == "completed" and run.get("conclusion") == "success"
            and run.get("repository", {}).get("full_name") == REPO, "PROVIDER_RUN_BINDING")
    require(job.get("id") == JOB and job.get("run_id") == RUN and job.get("head_sha") == SOURCE
            and job.get("status") == "completed" and job.get("conclusion") == "success"
            and len(job.get("steps", [])) == 28
            and all(s.get("status") == "completed" and s.get("conclusion") == "success" for s in job["steps"]), "PROVIDER_JOB_BINDING")
    require(artifact.get("id") == ARTIFACT and artifact.get("name") == "verified-build"
            and artifact.get("size_in_bytes") == ARTIFACT_BYTES and artifact.get("expired") is False
            and artifact.get("digest") == "sha256:" + ARTIFACT_SHA
            and artifact.get("workflow_run", {}).get("id") == RUN
            and artifact.get("workflow_run", {}).get("head_sha") == SOURCE, "PROVIDER_ARTIFACT_BINDING")


def metadata():
    workspace, root, _ = context()
    root.mkdir(mode=0o700)
    (root / "download").mkdir(mode=0o700)
    media_input = workspace / "work/media-input"
    media_input.mkdir(parents=True, exist_ok=False)
    run = provider(f"/actions/runs/{RUN}")
    job = provider(f"/actions/jobs/{JOB}")
    artifact = provider(f"/actions/artifacts/{ARTIFACT}")
    verify_provider(run, job, artifact)
    # Fixed provider endpoints return no signed download URL or request headers.
    for name, value in (("run", run), ("job", job), ("artifact", artifact)):
        write_new(media_input / f"provider-{name}.json", value)
    output("download_dir", str(root / "download"))
    output("pilot_root", str(root))


def safe_name(name):
    require(type(name) is str and 0 < len(name) <= 512 and "\\" not in name
            and ":" not in name and "\x00" not in name and not name.startswith("/"), "ZIP_PATH")
    parts = name.split("/")
    require(all(p and p not in (".", "..") and not p.endswith((".", " ")) for p in parts), "ZIP_PATH")
    return parts


def validate_zip(raw, admission):
    require(len(raw) == ARTIFACT_BYTES and sha(raw) == ARTIFACT_SHA, "ARCHIVE_PIN")
    expected, web = admission["archiveMembers"], admission["webFiles"]
    require(len(expected) == 64 and len(web) == 39, "ADMITTED_MEMBERS")
    require({n.removeprefix("web-sandbox/dist/"): v for n, v in expected.items()
             if n.startswith("web-sandbox/dist/")} == web, "WEB_INVENTORY_BINDING")
    archive = zipfile.ZipFile(io.BytesIO(raw))
    entries, seen, total = archive.infolist(), set(), 0
    require(len(entries) == len(expected), "ZIP_MEMBER_COUNT")
    for item in entries:
        safe_name(item.filename)
        folded = item.filename.casefold()
        require(folded not in seen and item.filename in expected, "ZIP_DUPLICATE_OR_UNKNOWN")
        seen.add(folded)
        mode = item.external_attr >> 16
        require(not item.is_dir() and stat.S_IFMT(mode) in (0, stat.S_IFREG)
                and not (item.flag_bits & 1) and item.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED), "ZIP_MEMBER_TYPE")
        info = expected[item.filename]
        require(type(info["bytes"]) is int and 0 <= item.file_size == info["bytes"] <= 32 * MIB
                and re.fullmatch(r"[a-f0-9]{64}", info["sha256"]) is not None, "ZIP_MEMBER_SIZE")
        total += item.file_size
        require(total <= 64 * MIB, "ZIP_AGGREGATE_SIZE")
    require({i.filename for i in entries} == set(expected), "ZIP_MEMBERSHIP")
    # Read every member to its CRC/hash boundary before any extraction.
    for item in entries:
        count, digest = 0, hashlib.sha256()
        with archive.open(item) as stream:
            while chunk := stream.read(65536):
                count += len(chunk)
                require(count <= item.file_size, "ZIP_EXPANSION")
                digest.update(chunk)
        require(count == item.file_size and digest.hexdigest() == expected[item.filename]["sha256"], "ZIP_MEMBER_HASH")
    return archive


def extension_files(admission):
    files = {name.removeprefix("extension/dist/"): value for name, value in admission["archiveMembers"].items()
             if name.startswith("extension/dist/")}
    require(len(files) == 25, "EXTENSION_INVENTORY_COUNT")
    for name in files:
        safe_name(name)
    return files


def extract_group(archive, target, files, prefix):
    require(prefix in ("web-sandbox/dist/", "extension/dist/"), "EXTRACTION_PREFIX")
    require(not os.path.lexists(target), "FRESH_DIST_REQUIRED")
    stage = target.with_name("dist.media-incomplete")
    require(not os.path.lexists(stage), "FRESH_STAGE_REQUIRED")
    require(shutil.disk_usage(target.parent).free >= 100 * MIB + sum(v["bytes"] for v in files.values()), "DISK_RESERVE")
    stage.mkdir(mode=0o700)
    for name, expected in files.items():
        path = stage.joinpath(*safe_name(name))
        path.parent.mkdir(parents=True, exist_ok=True)
        count, digest = 0, hashlib.sha256()
        with archive.open(prefix + name) as source, path.open("xb") as destination:
            while chunk := source.read(65536):
                count += len(chunk)
                require(count <= expected["bytes"], "EXTRACTION_EXPANSION")
                destination.write(chunk)
                digest.update(chunk)
        require(count == expected["bytes"] and digest.hexdigest() == expected["sha256"], "EXTRACTED_FILE_HASH")
    require(not os.path.lexists(target), "FRESH_DIST_REQUIRED")
    stage.rename(target)


def extract():
    workspace, root, admission = context()
    directory = root / "download"
    paths = list(directory.iterdir())
    require(len(paths) == 1, "ONE_RAW_ARCHIVE_REQUIRED")
    raw = read_regular(paths[0], 8 * MIB)
    archive = validate_zip(raw, admission)
    scene, source_kind = reviewed_scene()
    extension = extension_files(admission) if scene == "extension-review" else None
    extract_group(archive, workspace / "apps/web-sandbox/dist", admission["webFiles"], "web-sandbox/dist/")
    if extension is not None:
        extract_group(archive, workspace / "apps/extension/dist", extension, "extension/dist/")
    archive.close()
    binding = {"schema": "clearview-media-pilot-v1", "captureSourceRevision": os.environ["GITHUB_SHA"],
        "productSourceRevision": SOURCE, "scene": scene, "sourceKind": source_kind,
        "captureMethod": "remote-owned-chromium-native-page-recording", "url": "http://127.0.0.1:4173/",
        "webDist": "apps/web-sandbox/dist", "webFiles": admission["webFiles"],
        "buildAdmission": {"status": "ROOT_REVIEWED_EXACT_BUILD", "sourceRevision": SOURCE,
            "currentRelease": True, "runId": str(RUN), "receiptPath": "tools/media-pilot/build-admission.json",
            "receiptSha256": ADMISSION_SHA},
        "artifactTransport": {"status": "ROOT_REVIEWED_ENCRYPT_BEFORE_PUBLIC_ARTIFACT_UPLOAD",
            "plaintextPublicUpload": False, "reviewReceiptPath": "tools/media-pilot/transport-review.json",
            "reviewReceiptSha256": os.environ["TRANSPORT_REVIEW_SHA256"]}}
    if extension is not None:
        fixture = TEACHING_FIXTURE.encode("utf-8")
        require(0 < len(fixture) <= 64 * 1024, "FIXTURE_SIZE")
        binding.update({"captureMethod": "remote-owned-chromium-native-browser-window-recording",
            "url": "http://127.0.0.1:4174/extension-teaching.html", "extensionDist": "apps/extension/dist",
            "extensionFiles": extension, "fixture": {"html": TEACHING_FIXTURE, "bytes": len(fixture), "sha256": sha(fixture)}})
    write_new(workspace / "work/media-input/BINDINGS.json", binding)
    write_new(workspace / "work/media-input/extraction.json", {"status": "EXACT_WEB_EXTRACTED", "archiveSha256": sha(raw),
        "allMembersVerified": 64, "webFilesExtracted": 39, "extensionFilesExtracted": len(extension or {}),
        "productSource": SOURCE, "productRebuilt": False})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("metadata", "extract"))
    args = parser.parse_args()
    try:
        {"metadata": metadata, "extract": extract}[args.mode]()
    except (ValueError, OSError, KeyError, TypeError, zipfile.BadZipFile, RuntimeError) as error:
        # Do not print request headers, raw metadata, media content or stack traces.
        print(json.dumps({"status": "PREPARATION_REJECTED", "phase": args.mode,
                          "reason": str(error) if type(error) is ValueError else type(error).__name__}))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
