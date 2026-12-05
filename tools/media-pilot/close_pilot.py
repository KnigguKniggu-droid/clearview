"""Bind one closed pilot receipt to this run; preserve its original failure."""
import argparse
import json
import math
import os
from pathlib import Path
import re
import sys

from prepare_pilot import CAPTURE_SHA, MIB, SOURCE, output, parse, read_regular, require, sha, write_new


def closed_receipt(receipt, binding_bytes, run_id, attempt, source):
    require(type(receipt) is dict and receipt.get("schema") == "clearview-media-pilot-v1"
            and receipt.get("status") in ("FAILED_PILOT", "CAPTURED_PENDING_DECODE_AND_VISUAL_REVIEW"), "CLOSED_STATUS_REQUIRED")
    require(receipt.get("captureSourceRevision") == source and receipt.get("productSourceRevision") == SOURCE
            and receipt.get("runId") == run_id and receipt.get("attempt") == attempt
            and receipt.get("scriptSha256") == CAPTURE_SHA
            and receipt.get("bindingsSha256") == sha(binding_bytes), "CLOSED_SOURCE_BINDING")
    finished = receipt.get("finished")
    require(type(finished) is dict, "FINISHED_REQUIRED")
    for key in ("wallMs", "elapsedMs"):
        value = finished.get(key)
        try:
            valid = type(value) in (int, float) and value >= 0 and math.isfinite(value)
        except OverflowError:
            valid = False
        require(valid, "FINISHED_REQUIRED")
    require(receipt.get("visualAcceptance") is False and receipt.get("fullFilmAcceptance") is False,
            "MEDIA_ACCEPTANCE_NOT_ALLOWED")


def close(capture_exit, preview_pid):
    require(os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("CI") == "true", "REMOTE_ONLY")
    require(0 <= capture_exit <= 255 and preview_pid > 0, "PROCESS_RESULT_REQUIRED")
    try:
        os.kill(preview_pid, 0)
    except ProcessLookupError:
        pass
    else:
        raise ValueError("PREVIEW_STILL_PRESENT")
    workspace = Path(os.environ["GITHUB_WORKSPACE"])
    run_id, attempt = os.environ["GITHUB_RUN_ID"], os.environ["GITHUB_RUN_ATTEMPT"]
    require(re.fullmatch(r"[0-9]+", run_id) and re.fullmatch(r"[0-9]+", attempt), "RUN_IDENTITY")
    root = workspace / "work/media-capture-pilot"
    entries = list(root.iterdir())
    require(len(entries) == 1 and entries[0].is_dir() and not entries[0].is_symlink()
            and re.fullmatch(re.escape(f"{run_id}-{attempt}-") + r"[0-9]+", entries[0].name), "ONE_CURRENT_CAPTURE_REQUIRED")
    data = read_regular(entries[0] / "receipt.json", 6 * MIB)
    receipt = parse(data)
    bindings = read_regular(workspace / "work/media-input/BINDINGS.json", MIB)
    closed_receipt(receipt, bindings, run_id, attempt, os.environ["GITHUB_SHA"])
    result = {"schema": "clearview-media-pilot-closure-v1", "status": "CLOSED_RECEIPT_PACKABLE",
              "captureExitCode": capture_exit, "producerStatus": receipt["status"],
              "receiptSha256": sha(data), "previewClosed": True,
              "captureDirectory": entries[0].name, "captureSource": os.environ["GITHUB_SHA"],
              "productSource": SOURCE, "mediaAcceptance": False}
    write_new(workspace / "work/media-input/closure.json", result)
    output("capture_dir", str(entries[0]))
    output("receipt_sha256", sha(data))
    output("pack_eligible", "true")
    # Fixed statuses/exit code only. Never echo receipt details or page content.
    print(json.dumps({"status": result["status"], "captureExitCode": capture_exit,
                      "producerStatus": receipt["status"], "previewClosed": True}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("close", "final"))
    parser.add_argument("--capture-exit", type=int)
    parser.add_argument("--preview-pid", type=int)
    args = parser.parse_args()
    try:
        if args.mode == "close":
            require(args.capture_exit is not None and args.preview_pid is not None, "PROCESS_RESULT_REQUIRED")
            close(args.capture_exit, args.preview_pid)
        else:
            result = parse(read_regular(Path(os.environ["GITHUB_WORKSPACE"]) / "work/media-input/closure.json", 16384))
            require(result.get("status") == "CLOSED_RECEIPT_PACKABLE" and result.get("previewClosed") is True,
                    "CLOSURE_REQUIRED")
            require(result.get("captureSource") == os.environ["GITHUB_SHA"], "CLOSURE_SOURCE")
            require(result.get("captureExitCode") == 0
                    and result.get("producerStatus") == "CAPTURED_PENDING_DECODE_AND_VISUAL_REVIEW", "PILOT_FAILED_ENCRYPTED_EVIDENCE_RETAINED")
            print(json.dumps({"status": "PILOT_CAPTURED_REVIEW_PENDING", "mediaAcceptance": False}))
    except (ValueError, OSError, KeyError, TypeError) as error:
        print(json.dumps({"status": "PILOT_NOT_ACCEPTED",
                          "reason": str(error) if type(error) is ValueError else type(error).__name__}))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
