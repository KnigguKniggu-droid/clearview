# Synthetic encrypted transport proof

The manual `Private media transport proof` workflow checks Linux encryption with a public recipient. The Windows owner then verifies authenticated decryption and exact extracted bytes separately. It captures no webpage or video and does not establish visual, audio or frame-rate quality.

The workflow uploads exactly `media.tar.gpg` and `transport.json`. GitHub repository readers can obtain these ciphertext artifacts. No secret key, passphrase, raw recording or screenshot is supplied to the workflow. The public recipient is pinned by both fingerprint and file hash. Key creation and decryption occur outside this repository.

`pack_media.py` accepts a closed pilot receipt and exact file inventory. It streams an uncompressed USTAR archive into standard GnuPG. Output limits, source hashes, recipient identity and owned process cleanup gate success. A failed pilot remains `FAILED_PILOT` inside the encrypted bundle. Encryption does not turn a failed capture into a successful one.

The current manual workflow only generates a small, explicitly synthetic failed-pilot fixture. Its PNG is a generated 2x2 pattern; its recording file is a text fixture, not video. The job needs existing Python 3.11+ and GPG; it installs no tools. It has read-only repository permission, a five-minute job limit and one-day artifact retention. It has no raw-media failure-upload path.

Reproduce the pure checks with `python -B tools/private-media/test_pack_media.py` and `python -B tools/private-media/test_fixture.py`. These tests retain their synthetic inputs under ignored local directories. They do not run real GPG. Run the manual workflow only after reviewing its pinned source. Check the run source, attempt, artifact size and provider digest before downloading its result. A JSON success statement is not self-authenticating evidence.

This helper is not permission to publish a video. Public video hosting and final hackathon submission remain separate actions.
