"""Synthetic guard tests. No repository discovery, Git refs, daemon or network."""

import contextlib
import functools
import gzip
import hashlib
import io
import json
import os
import shutil
import subprocess
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import image_layers
import privacy
import scan_build
import scan_staged
from privacy import Blocked, CHUNK, Scanner


def marker():
    return b"sk-" + b"SYNTHETIC" * 4


def archive(files):
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w") as tar:
        for name, value in files:
            info = tarfile.TarInfo(name)
            if isinstance(value, str):
                info.type = tarfile.SYMTYPE
                info.linkname = value
                tar.addfile(info)
            else:
                info.size = len(value)
                tar.addfile(info, io.BytesIO(value))
    return buffer.getvalue()


def saved_image(*layers, env=None, extra=()):
    names = [f"blobs/sha256/{i}" for i in range(len(layers))]
    digests = ["sha256:" + hashlib.sha256(layer).hexdigest() for layer in layers]
    manifest = [{"Config": "config.json", "Layers": names}]
    config = {"rootfs": {"type": "layers", "diff_ids": digests}, "config": {"Env": env or []}}
    files = [
        ("manifest.json", json.dumps(manifest).encode()),
        ("config.json", json.dumps(config).encode()),
    ]
    for i, layer in enumerate(layers):
        files.append((names[i], layer if i % 2 else gzip.compress(layer)))
    return archive([*files, *extra])


class Fixture(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(dir=Path(__file__).parent, prefix=".scan-")
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.scanner = Scanner(self.work)


class PrivacyTests(Fixture):
    def test_denied_names_even_if_force_added(self):
        for name in (
            ".env", "app/.ENV.local", "app/.env.example", "logs/file", "deploy/.npmrc",
            "secret.json", "key.pem", "keystore.p12", "data/input", "frontend/dist/x",
            ".gitleaksignore", "../other", "/absolute", "C:/outside", "a\\b", "a\nb",
        ):
            with self.assertRaises(Blocked):
                privacy.check_path(name, staged=True)
        privacy.check_path(".env.example", staged=True)
        privacy.check_path(".github/workflows/secrets.yml", staged=True)

    def test_binary_boundaries_and_tail(self):
        for prefix in (CHUNK - 2, CHUNK * 22 + 15):
            data = b"\x00" * prefix + marker() + b"\x00"
            with self.assertRaises(Blocked):
                self.scanner.stream(io.BytesIO(data), len(data))
        with self.assertRaises(Blocked):
            self.scanner.text(marker().decode().encode("utf-16"))
        with self.assertRaises(Blocked):
            self.scanner.stream(io.BytesIO(b""), 1)

    def test_hard_coded_local_values(self):
        for value in (b"/home/" + b"fixture/src", b"OPENAI_API_" + b"KEY=TEST",
                      b"X:" + b"\\work\\src", b"?api_" + b"key=${value}"):
            with self.assertRaises(Blocked):
                self.scanner.text(value)

    def test_missing_tool_and_partial_scans_block(self):
        with (patch("privacy.shutil.which", return_value=None),
              patch("privacy.local_windows_cli", return_value=None), self.assertRaises(Blocked)):
            with privacy.scan():
                self.fail("Missing scanner accepted")
        version = subprocess.CompletedProcess([], 0, stdout=b"0.0.0")
        with (patch("privacy.shutil.which", return_value=str(self.work / "stub")),
              patch("privacy.subprocess.run", return_value=version), self.assertRaises(Blocked)):
            with privacy.scan():
                self.fail("Wrong CLI version accepted")
        self.scanner.text(b"ok")
        for code in (0, 1, 23):
            response = subprocess.CompletedProcess([], code, stderr=b"scanned ~1 bytes\nno leaks found")
            with patch("privacy.subprocess.run", return_value=response), self.assertRaises(Blocked):
                self.scanner.finish("unused")

    def test_errors_do_not_echo_inputs(self):
        output = io.StringIO()
        with contextlib.redirect_stderr(output):
            code = privacy.run(lambda: int(marker()))
        self.assertNotEqual(code, 0)
        self.assertNotIn(marker().decode(), output.getvalue())

    def test_untrusted_windows_executable_rejected(self):
        tools = self.work / ".tools"
        tools.mkdir()
        (tools / "gitleaks.exe").write_bytes(b"fixture")
        with (patch("privacy.ROOT", self.work), patch("privacy.sys.platform", "win32"),
              self.assertRaisesRegex(Blocked, "digest")):
            privacy.local_windows_cli()

    @unittest.skipUnless(shutil.which("gitleaks") or privacy.local_windows_cli(), "real CLI smoke test requires Gitleaks 8.30.1")
    def test_real_cli_including_binary_and_inline_allow_comment(self):
        with privacy.scan() as scanner:
            scanner.text(b"safe contents")
        with self.assertRaisesRegex(Blocked, "Gitleaks found"):
            with privacy.scan() as scanner:
                scanner.text(b'"GPG_KEY=' + hashlib.sha256(b"fixture").hexdigest().encode() + b'"')
        dummy = b"ghp" + b"_" + b"01AbCdEfGHijKlMnOp" * 2
        data = b"\x7fELF\x00" + b"\x00" * (CHUNK - 10) + dummy + b" # gitleaks:allow\n"
        with self.assertRaisesRegex(Blocked, "Gitleaks found .*entry 2"):
            with privacy.scan() as scanner:
                scanner.stream(io.BytesIO(b"ok"), 2)
                scanner.stream(io.BytesIO(data), len(data))


class IndexTests(Fixture):
    def test_index_only_even_on_unborn_branch_and_alternate_index(self):
        # An empty synthetic object store and private index. Never run init,
        # checkout, add or commit, or inherit the caller's repository settings.
        root = self.work / "fixture"
        dotgit = root / ".git"
        (dotgit / "objects").mkdir(parents=True)
        (dotgit / "refs").mkdir()
        (dotgit / "HEAD").write_bytes(b"ref: refs/heads/fixture\n")
        git_env = {
            "GIT_INDEX_FILE": str(root / "test.index"), "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": os.devnull, "GIT_TERMINAL_PROMPT": "0",
        }

        def stage(name, value):
            oid = subprocess.run(
                [*scan_staged.GIT, "hash-object", "-w", "--stdin"], input=value, cwd=root,
                check=True, capture_output=True,
            ).stdout.strip().decode("ascii")
            scan_staged.git(root, "update-index", "--add", "--cacheinfo", f"100644,{oid},{name}")

        with patch.object(subprocess, "Popen", functools.partial(subprocess.Popen, env=git_env)):
            path = root / "two words"
            stage(path.name, b"clean")
            path.write_bytes(marker())
            scan_staged.scan_index(root, self.scanner)
            stage(path.name, marker())
            path.write_bytes(b"clean")
            with self.assertRaisesRegex(Blocked, "credential"):
                scan_staged.scan_index(root, self.scanner)
            stage(path.name, b"clean")
            stage(".env.example", b"EXTRA=1\n")
            with self.assertRaisesRegex(Blocked, "defaults"):
                scan_staged.scan_index(root, self.scanner)
            stage(".env.example", b"\n".join(sorted(scan_staged.EXAMPLE)))
            scan_staged.scan_index(root, self.scanner)

    def test_unsupported_git_entries(self):
        oid = b"1" * 40
        for mode, stage in ((b"120000", b"0"), (b"160000", b"0"), (b"100644", b"3")):
            row = mode + b" " + oid + b" " + stage + b"\tfile\0"
            with self.assertRaises(Blocked):
                list(scan_staged.index_records(row))
        with self.assertRaises(Blocked):
            list(scan_staged.index_records(b""))

    def test_history_includes_deleted_objects_and_rejects_shallow_checkout(self):
        oid = b"1" * 40
        listing = b"100644 " + oid + b" 0\tfile\0"
        historical = b"2" * 40
        with patch("scan_staged.git", side_effect=[b"false\n", historical + b"\n"]):
            self.assertIn((historical, None), list(scan_staged.objects(self.work, listing, True)))
        with patch("scan_staged.git", return_value=b"true\n"), self.assertRaises(Blocked):
            list(scan_staged.objects(self.work, listing, True))


class BuildTests(Fixture):
    def test_dist_rejects_traversal_links_and_local_mode(self):
        root = self.work / "browser"
        root.mkdir()
        with self.assertRaises(Blocked):
            scan_build.scan_dist(Path(".."), self.scanner)
        with self.assertRaises(Blocked):
            scan_build.scan_dist(root, self.scanner)
        (root / "index.html").write_bytes(b"<!doctype html>")
        setting = root / "local.json"
        setting.write_bytes(b'{"local":false}')
        scan_build.scan_dist(root, self.scanner)
        setting.write_bytes(b'{"local":true}')
        with self.assertRaises(Blocked):
            scan_build.scan_dist(root, self.scanner)
        setting.unlink()
        with self.assertRaisesRegex(Blocked, "local.json"):
            scan_build.scan_dist(root, self.scanner)
        setting.write_bytes(b'{"local":false}')
        outside = self.work / "outside"
        outside.write_bytes(b"clean")
        (root / "alias").hardlink_to(outside)
        with self.assertRaises(Blocked):
            scan_build.scan_dist(root, self.scanner)

    def test_dist_does_not_follow_symlinks(self):
        root = self.work / "browser"
        root.mkdir()
        (root / "index.html").write_bytes(b"html")
        (root / "local.json").write_bytes(b'{"local":false}')
        try:
            (root / "link").symlink_to(self.work, target_is_directory=True)
        except OSError as error:
            if getattr(error, "winerror", None) != 1314:
                raise
            # Unprivileged Windows runs can still exercise the junction guard.
            with patch("privacy.reparse_point", return_value=True), self.assertRaises(Blocked):
                scan_build.scan_dist(root, self.scanner)
            return
        with self.assertRaises(Blocked):
            scan_build.scan_dist(root, self.scanner)
        with self.assertRaises(Blocked):
            scan_build.dist_directory(root / "link")

    def check_archive(self, contents):
        path = self.work / "image.tar"
        path.write_bytes(contents)
        return image_layers.scan_archive(path, self.scanner)

    def test_ordinary_and_compressed_layers_and_linux_symlinks(self):
        base = archive([
            ("usr/lib/link", "../../etc/safe"), ("etc/ssl/certs/public.pem", b"public"),
            ("usr/local/lib/python3.13/secrets.py", b"source"),
        ])
        last = archive([("app/main.py", b"print()")])
        self.assertEqual(self.check_archive(saved_image(base, last)), 2)

    def test_whiteout_and_metadata_and_additional_blobs(self):
        old = archive([("app/old", marker())])
        new = archive([("app/.wh.old", b"")])
        for image in (
            saved_image(old, new),
            saved_image(new, env=[marker().decode()]),
            saved_image(new, extra=[("blobs/sha256/extra", gzip.compress(old))]),
        ):
            with self.assertRaisesRegex(Blocked, "credential"):
                self.check_archive(image)

    def test_unsafe_incomplete_and_duplicate_tars(self):
        layer = archive([("app/ok", b"safe")])
        for image in (
            saved_image(archive([("../outside", b"safe")])),
            saved_image(archive([("/etc/data", b"safe")])),
            saved_image(archive([("app/.env", b"safe")])),
            saved_image(layer, extra=[("manifest.json", b"[]")]),
            saved_image(layer, extra=[("bad", "target")]),
            saved_image(layer).replace(hashlib.sha256(layer).hexdigest().encode(), b"0" * 64),
            saved_image(layer[:1024]),
            saved_image(layer)[:1024],
            saved_image(layer) + b"trailing",
        ):
            with self.assertRaises((Blocked, tarfile.TarError)):
                self.check_archive(image)

    def test_docker_save_and_failure(self):
        image = saved_image(archive([("app/main.py", b"print()")]))

        def save(command, **kwargs):
            self.assertEqual(command[:4], ["docker", "image", "save", "--output"])
            self.assertEqual(command[5:], ["--", "ui:local"])
            self.assertEqual(kwargs["stderr"], subprocess.DEVNULL)
            Path(command[4]).write_bytes(image)
            return subprocess.CompletedProcess(command, 0)

        with patch("scan_build.subprocess.run", side_effect=save):
            self.assertEqual(scan_build.scan_image("ui:local", self.scanner), 1)
        failure = subprocess.CompletedProcess([], 1)
        with patch("scan_build.subprocess.run", return_value=failure), self.assertRaises(Blocked):
            scan_build.scan_image("ui:local", self.scanner)

    def test_no_docker_on_invalid_reference(self):
        with patch("scan_build.subprocess.run") as command, self.assertRaises(Blocked):
            scan_build.scan_image("--help", self.scanner)
        command.assert_not_called()


if __name__ == "__main__":
    unittest.main()
