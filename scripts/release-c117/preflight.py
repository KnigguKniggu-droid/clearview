"""C117 only. Install at scripts/release-c117/preflight.py; no build or deploy.

Root supplies INPUTS.json, release-inputs.zip and MODE in that same directory.
MODE is exactly local or public. The public origin is fixed; no candidate URL is used.
This hosted-runner adapter preserves the original JS gate. It does not claim the
local Windows Job Object memory monitor runs on Ubuntu. No automatic retry exists.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
from datetime import datetime, timezone
from zipfile import ZipFile

SOURCE = '6dfc6dfcb6e1bb475591965188759b5043c2a80e'
PREVIOUS = '3444f8c71d4594aa01f45b1217a76601a1a4d41d'
BUILD = 'cv-0b57f5dc1970432c'
CI_RUN = 47043055896
ARTIFACT = {'id': 15690250687, 'sha256': '73f47e306a74bc4294991e32f7ac9e1b6c0b1fc9ef496cec6f679e059f3e8b7d'}
EXTENSION_FILE_COUNT = 25
BRANCH = "refs/heads/codex/release-gate-c117"
PUBLIC = "https://clearview-brown.vercel.app"
LOCAL = "http://127.0.0.1:4188"
SUPPORT = "scripts/release-c117/"
NEW_FILES = {".github/workflows/release-c117.yml", *(SUPPORT + name for name in ("preflight.py", "INPUTS.json", "release-inputs.zip", "MODE"))}
VERIFY = ".github/workflows/verify.yml"
HELPERS = {"scripts/package-extension.mjs", "scripts/extension-identity.mjs", "package.json", "package-lock.json"}
GATE = "work/goal-cycle-117/release/release-check.mjs"
GATE_SHA = "4f07e69484d6b1e9ddc3e7bf001d664f9a18ee7e24bc5d3fa77d36701c4a39a3"
PAYLOAD = "work/release-c117-inputs/"
PREFIXES = (PAYLOAD + "candidate/.vercel/output/", PAYLOAD + "previous/.vercel/output/", PAYLOAD + "extension/")
ROOT = Path(__file__).resolve().parents[2]
EVIDENCE = ROOT / "work/release-c117-evidence"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    require(path.is_file() and not path.is_symlink(), f"Not a regular file: {path.relative_to(ROOT)}")
    total, result = 0, hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            total += len(chunk)
            result.update(chunk)
    return {"bytes": total, "sha256": result.hexdigest()}


def raw_sha(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout


def load(path):
    # Reject duplicate keys rather than silently accepting a second binding.
    def pairs(items):
        result = {}
        for key, value in items:
            require(key not in result, f"Duplicate JSON key: {key}")
            result[key] = value
        return result
    return json.loads(path.read_bytes().decode("utf-8"), object_pairs_hook=pairs)


def record_valid(record):
    return (isinstance(record, dict) and set(record) == {"bytes", "sha256"}
            and type(record["bytes"]) is int and record["bytes"] >= 0
            and isinstance(record["sha256"], str) and re.fullmatch(r"[0-9a-f]{64}", record["sha256"]))


def safe_name(name):
    require(isinstance(name, str) and name and not name.startswith("/")
            and not any(ord(c) < 32 or c in "\\:" for c in name)
            and all(part not in ("", ".", "..") for part in name.split("/")), "Unsafe payload path")
    require(name == GATE or name.startswith(PREFIXES), f"Unexpected payload path: {name}")


def source_check(inputs):
    head = git("rev-parse", "HEAD").decode().strip()
    require(os.environ.get("GITHUB_SHA") == head and os.environ.get("GITHUB_REF") == BRANCH,
            "Run must use the exact auxiliary branch push SHA")
    git("merge-base", "--is-ancestor", SOURCE, head)
    entries = git("diff", "--name-status", "-z", "--no-renames", SOURCE, head).decode().split("\0")
    require(entries.pop() == "" and len(entries) % 2 == 0, "Malformed Git diff")
    changes = dict(zip(entries[1::2], entries[0::2]))
    require(changes == {**{name: "A" for name in NEW_FILES}, VERIFY: "M"}, "Auxiliary commit changes more than exact CI support")
    original = git("show", f"{SOURCE}:{VERIFY}")
    require(original.count(b"  push:\n") == 1, "Unexpected original verify push layout")
    expected = original.replace(b"  push:\n", b"  push:\n    branches-ignore:\n      - codex/release-gate-c117\n", 1)
    require(git("show", f"{head}:{VERIFY}") == expected, "verify.yml change is not the exact branch exclusion")
    git("diff", "--exit-code", "HEAD", "--")
    require(not git("ls-files", "--others", "--exclude-standard").strip(), "Unexpected nonignored untracked source files")
    require(set(inputs["sourceHelpers"]) == HELPERS, "Wrong source helper inventory")
    for name, sha in inputs["sourceHelpers"].items():
        committed = git("show", f"{SOURCE}:{name}")
        require(raw_sha(committed) == sha and digest(ROOT / name)["sha256"] == sha, f"Source helper differs: {name}")
    for name in NEW_FILES | {VERIFY}:
        require(git("ls-files", "--stage", "--", name).startswith(b"100644 "), f"CI support is not a plain file: {name}")
        require((ROOT / name).read_bytes() == git("show", f"{head}:{name}"), f"CI support raw bytes differ: {name}")
    return head


def inputs_check():
    require(isinstance(SOURCE, str) and re.fullmatch(r'[0-9a-f]{40}', SOURCE)
            and type(CI_RUN) is int and CI_RUN > 0,
            'C117 source/run bindings are PENDING; draft execution is blocked')
    require(isinstance(BUILD, str) and re.fullmatch(r'cv-[0-9a-f]{16}', BUILD)
            and isinstance(ARTIFACT, dict) and set(ARTIFACT) == {'id', 'sha256'}
            and type(ARTIFACT['id']) is int and ARTIFACT['id'] > 0
            and isinstance(ARTIFACT['sha256'], str) and re.fullmatch(r'[0-9a-f]{64}', ARTIFACT['sha256'])
            and type(EXTENSION_FILE_COUNT) is int and EXTENSION_FILE_COUNT > 0,
            'C117 successful artifact/build/count bindings are not frozen; draft execution is blocked')
    inputs = load(ROOT / SUPPORT / "INPUTS.json")
    require(inputs["version"] == 1 and inputs["sourceRevision"] == SOURCE
            and inputs["predecessorRevision"] == PREVIOUS and inputs["ciRun"] == CI_RUN
            and inputs["ciBuildArtifact"] == ARTIFACT and inputs["extensionBuild"] == BUILD, "Wrong frozen release identity")
    require(isinstance(inputs["scope"], str) and inputs["scope"].strip(), "Missing truthful delivery scope")
    require(inputs["expectedPublicOrigin"] == PUBLIC, "Wrong expected public origin")
    mode_bytes = (ROOT / SUPPORT / "MODE").read_bytes()
    require(mode_bytes in (b"local", b"local\n", b"public", b"public\n"), "MODE must contain local or public")
    mode = mode_bytes.decode().strip()
    archive = inputs["archive"]
    require(set(archive) == {"file", "bytes", "sha256"} and archive["file"] == "release-inputs.zip", "Wrong archive name/fields")
    archive_record = {key: archive[key] for key in ("bytes", "sha256")}
    require(record_valid(archive_record) and digest(ROOT / SUPPORT / archive["file"]) == archive_record, "Archive digest or length differs")
    files = inputs["files"]
    require(isinstance(files, dict) and files, "Missing exact payload inventory")
    for name, record in files.items():
        safe_name(name)
        require(record_valid(record), f"Invalid file binding: {name}")
    require(len({name.casefold() for name in files}) == len(files), "Case-ambiguous payload")
    require(files.get(GATE, {}).get("sha256") == GATE_SHA, "Changed release verifier")
    require(sum(name.startswith(PREFIXES[2]) for name in files) == EXTENSION_FILE_COUNT, "Extension payload count differs from the frozen artifact")
    for prefix in PREFIXES[:2]:
        for suffix in ("config.json", "release-manifest.json", "static/index.html"):
            require(prefix + suffix in files, f"Missing stage entry: {prefix + suffix}")
    head = source_check(inputs)
    return inputs, mode, head


def payload_dirs(files):
    return {str(parent) for name in files for parent in Path(name).parents if str(parent) != "."}


def extract(inputs):
    files, directories = inputs["files"], payload_dirs(inputs["files"])
    roots = (ROOT / PAYLOAD, ROOT / Path(GATE).parent)
    require(all(not path.exists() and not path.is_symlink() for path in roots), "Payload destination already exists")
    # Validate every entry before creating any payload file.
    with ZipFile(ROOT / SUPPORT / inputs["archive"]["file"]) as archive:
        seen, entries = set(), []
        for item in archive.infolist():
            name = item.filename[:-1] if item.is_dir() else item.filename
            require(name and not name.startswith("/") and not any(ord(c) < 32 or c in "\\:" for c in name)
                    and all(p not in ("", ".", "..") for p in name.split("/")), "Unsafe ZIP name")
            require(name.casefold() not in seen, "Duplicate/case-ambiguous ZIP entry")
            seen.add(name.casefold())
            kind = stat.S_IFMT(item.external_attr >> 16)
            require(not item.flag_bits & 1, "Encrypted ZIP entry")
            if item.is_dir():
                require(name in directories and kind in (0, stat.S_IFDIR), "Unexpected ZIP directory/link")
                continue
            require(name in files and kind in (0, stat.S_IFREG), "Unexpected ZIP file/link")
            require(item.file_size == files[name]["bytes"], "ZIP declared size differs")
            entries.append(item)
        require({item.filename for item in entries} == set(files), "ZIP file inventory differs")
        for item in entries:
            target = ROOT / item.filename
            for parent in (target, *target.parents):
                if parent == ROOT:
                    break
                require(not parent.is_symlink(), "Symlink in extraction path")
            require(target.resolve().is_relative_to(ROOT), "Extraction escaped repository")
            target.parent.mkdir(parents=True, exist_ok=True)
            total, sha = 0, hashlib.sha256()
            with archive.open(item) as src, target.open("xb") as dst:
                for chunk in iter(lambda: src.read(1024 * 1024), b""):
                    total += len(chunk)
                    require(total <= files[item.filename]["bytes"], "Expanded payload exceeds binding")
                    sha.update(chunk)
                    dst.write(chunk)
            require({"bytes": total, "sha256": sha.hexdigest()} == files[item.filename], "Extracted bytes differ")


def payload_check(inputs):
    actual, directories = {}, payload_dirs(inputs["files"])
    for root in (ROOT / PAYLOAD, ROOT / Path(GATE).parent):
        require(root.is_dir() and not root.is_symlink(), "Missing/linked extraction root")
        for path in root.rglob("*"):
            require(not path.is_symlink(), "Link in extracted payload")
            name = path.relative_to(ROOT).as_posix()
            if path.is_dir():
                require(name in directories, f"Extra payload directory: {name}")
            else:
                actual[name] = digest(path)
    require(actual == inputs["files"], "Extracted inventory/bytes changed")
    candidate = load(ROOT / PREFIXES[0] / "release-manifest.json")
    previous = load(ROOT / PREFIXES[1] / "release-manifest.json")
    require(candidate["sourceRevision"] == SOURCE and candidate["predecessorRevision"] == PREVIOUS
            and previous["sourceRevision"] == PREVIOUS, "Stage source/predecessor differs")
    require(not set(candidate["currentFiles"]) & set(candidate.get("retainedFiles", {})), "Duplicate current/retained stage entry")
    return len(candidate["currentFiles"]) + len(candidate.get("retainedFiles", {}))


def save(name, value):
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    with (EVIDENCE / name).open("x", encoding="utf-8", newline="\n") as stream:
        json.dump(value, stream, indent=2)
        stream.write("\n")


def context(inputs, mode, head):
    return {"sourceRevision": SOURCE, "predecessorRevision": PREVIOUS, "supportRevision": head,
            "mode": mode, "ciRun": CI_RUN, "ciBuildArtifact": ARTIFACT, "extensionBuild": BUILD,
            "archive": inputs["archive"], "scope": inputs["scope"],
            "expectedPublicOrigin": inputs["expectedPublicOrigin"], "testedOrigin": LOCAL if mode == "local" else PUBLIC,
            "supportBindings": {name: digest(ROOT / name) for name in sorted(NEW_FILES | {VERIFY})},
            "runtimeScope": "GitHub-hosted isolated Chromium; unchanged JS gate; no local Windows Job Object monitor; no owner-browser or deployment action."}


def gate_check(inputs, mode, count):
    gate = load(EVIDENCE / mode / "receipt.json")
    require(gate["status"] == "PASS" and gate["sourceRevision"] == SOURCE
            and gate["predecessorRevision"] == PREVIOUS and gate["extensionRelease"]["buildId"] == BUILD,
            "Release verifier did not pass exact source/build")
    require(gate["origin"] == (LOCAL if mode == "local" else PUBLIC), "Wrong tested origin")
    require(len(gate["files"]) == count and len(gate["routes"]) == 8 and len(gate["missing"]) == 3
            and len(gate["cases"]) == 2 and all(case["status"] == "PASS" for case in gate["cases"]), "Incomplete release gate")
    require(gate["browserClosed"] is True and gate["ownedServerClosed"] is (mode == "local"), "Unclosed browser/server")
    return {"files": count, "routes": 8, "expected404s": 3, "cases": 2,
            "receipt": digest(EVIDENCE / mode / "receipt.json")}


def main():
    phase = sys.argv[1] if len(sys.argv) == 2 else ""
    require(phase in ("prepare", "run", "postflight"), "Expected prepare, run or postflight")
    result = {"phase": phase, "status": "FAIL", "startedAt": datetime.now(timezone.utc).isoformat()}
    try:
        if phase == "prepare":
            require(not EVIDENCE.exists(), "Evidence directory already exists")
        inputs, mode, head = inputs_check()
        result.update(context(inputs, mode, head))
        if phase == "prepare":
            extract(inputs)
        else:
            prepared = load(EVIDENCE / "prepare.json")
            require(prepared["status"] == "PASS" and prepared["supportBindings"] == result["supportBindings"]
                    and prepared["supportRevision"] == head, "Preparation binding changed/missing")
        count = payload_check(inputs)
        if phase == "run":
            require(not (EVIDENCE / mode).exists(), "Gate output already exists")
            args = ["node", GATE, "--stage", PAYLOAD + "candidate", "--previous-static", PREFIXES[1] + "static",
                    "--previous-manifest", PREFIXES[1] + "release-manifest.json", "--extension-dist", PREFIXES[2],
                    "--origin", LOCAL if mode == "local" else PUBLIC, "--output", str((EVIDENCE / mode).relative_to(ROOT))]
            if mode == "local":
                args.append("--serve")
            result["argv"] = args
            with (EVIDENCE / "gate.log").open("xb") as log:
                command = subprocess.run(args, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT, check=False)
            result["commandExit"] = command.returncode
            require(command.returncode == 0, f"Release verifier exit {command.returncode}; see gate.log")
            result["gate"] = gate_check(inputs, mode, count)
        if phase == "postflight":
            ran = load(EVIDENCE / "run.json")
            require(ran["status"] == "PASS" and ran["commandExit"] == 0, "Gate run did not complete successfully")
            result["gate"] = gate_check(inputs, mode, count)
        # Includes raw archive, source/helpers, whole extracted inventory and CI support.
        final_inputs, final_mode, final_head = inputs_check()
        require(final_inputs == inputs and final_mode == mode and final_head == head, "Input identity changed")
        require(context(inputs, mode, head)["supportBindings"] == result["supportBindings"], "Support bytes changed")
        payload_check(inputs)
        result["status"] = "PASS"
    except Exception as error:
        result["error"] = f"{type(error).__name__}: {error}"
    finally:
        result["completedAt"] = datetime.now(timezone.utc).isoformat()
        save(phase + ".json", result)
    print(json.dumps({"phase": phase, "status": result["status"], "error": result.get("error")}))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
