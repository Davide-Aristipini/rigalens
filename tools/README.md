# Local privacy checks

Use Python 3.13, Git and the **Gitleaks 8.30.1 CLI**
on `PATH`. Verify the archive checksum against the [official release](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1).
Alternatively, on Windows x64, put the verified extracted executable in
`.tools/gitleaks.exe` in this checkout. The offline fallback checks the binary digest.
The scans run locally. They never install software or upload findings.

Run these commands in the repository root:

```sh
python -m unittest discover -s tools
python tools/scan_staged.py
python tools/scan_staged.py --history
```

The default scan reads all blobs in the current Git index. It keeps Git's
temporary index selection during partial commits. It requires a regular `.git`
directory and a populated index. The history option also reads every object
reachable from the local refs and HEAD. It requires a full checkout.

To enable the hook in this checkout, review any existing hooks first, then run
`git config --local core.hooksPath .githooks`. On Unix the pre-commit file must
be executable. When adding the hook to Git for the first time, preserve that
mode with `git add --chmod=+x .githooks/pre-commit`, including on Windows.
CI runs the scan independently of local hooks.

For a completed browser build and already built images in a **local** Docker
daemon, replace the example tags with the actual image names:

```sh
python tools/scan_build.py --dist frontend/dist/rigalens/browser --image rigalens-frontend --image rigalens-backend
```

`--dist` and `--image` can also run separately. Use a stable directory under
this checkout. The browser scan requires the static `local.json` marker and
rejects links and source maps. Image checks
read `docker image save`, verify layer DiffIDs and examine all saved layers,
including files removed by later layers. They support plain and gzip layers
in archives with a Docker `manifest.json`. Unsupported formats fail the scan.
No archive path is extracted. Keep free disk space for the saved image, the
largest uncompressed layer and the temporary scan data under `tools/.scan-*`.
The checks stop on incomplete input or when the budget is exceeded (2 GiB
and 200,000 entries per scan). An abrupt process kill can leave temporary
files; remove them locally once no check is running.

Diagnostics omit paths, matches and child-process logs. Index entry numbers
are one-based in `git ls-files --stage -z` order. Inspect the corresponding
input privately. Remove sensitive material and rotate any exposed credentials.
Do not paste suspected values into issue reports.

Gitleaks uses its built-in rules with inline suppressions disabled. The
checks include overlapping chunks of text and
printable strings in binary data. They cannot establish the absence of private
information or reliably identify obfuscated, encrypted or nested compressed
content. Review changes and build inputs before sharing them.
