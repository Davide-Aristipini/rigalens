"""Shared, offline privacy checks. Never print data, paths or child diagnostics."""

import argparse
import bisect
import hashlib
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from pathlib import Path
from typing import BinaryIO

ROOT = Path(__file__).resolve().parents[1]
VERSION = b"8.30.1"
CHUNK = 80 * 1024
OVERLAP = 4096
MAX_BYTES = 2 * 1024**3
MAX_ENTRIES = 200_000
WINDOWS_CLI_SHA256 = "17157e2ee8b76fc8b1d8bee607a250e34b8a8023c8bc81822d4b5ee4d78fcb7c"
RULES = """[extend]
useDefault = true
"""


class Blocked(Exception):
    """Only fixed messages and locally generated counters are safe to display."""


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Blocked("Invalid arguments. See --help.")


def run(main):
    try:
        if sys.version_info < (3, 13):
            raise Blocked("Python 3.13 or newer is required.")
        main()
    except Blocked as error:
        print(f"Privacy check blocked: {error}", file=sys.stderr)
        return 1
    except (Exception, KeyboardInterrupt) as error:
        # Tar, JSON, OS and process errors can all contain private inputs.
        print(f"Privacy check incomplete ({type(error).__name__}).", file=sys.stderr)
        return 1
    print("Privacy check passed.")
    return 0


def directory(path: Path):
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or reparse_point(info):
        raise Blocked("Expected a plain directory.")


def reparse_point(info):
    return getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT


PRIVATE_NAMES = {
    ".git", ".git-credentials", ".ssh", ".aws", ".azure", ".docker", ".kube",
    ".gnupg", ".npmrc", ".pypirc", ".netrc", "_netrc", ".envrc", ".secrets", ".auth",
    ".gitleaksignore", ".gitleaks.toml", "secrets", "credentials", "auth.json",
    "tokens.json", "id_rsa", "id_ed25519", "id_ecdsa", "id_dsa",
}
LOCAL_NAMES = {
    ".config", ".venv", "venv", "__pycache__", "node_modules", ".angular",
    ".cache", ".pytest_cache", ".idea", ".vscode", ".history", ".tools", ".ds_store",
    "dist", "build", "coverage", "test-results", "playwright-report",
    "blob-report", "backups", "backup", "exports", "logs", "artifacts",
}
PRIVATE_SUFFIXES = (".key", ".p12", ".pfx", ".jks", ".keystore", ".kdbx")
LOCAL_SUFFIXES = (
    ".pem", ".db", ".sql", ".dump", ".har", ".trace", ".map", ".pyc", ".pyo",
    ".log", ".bak", ".orig", ".tmp", ".swp", "~", ".zip", ".7z", ".rar",
    ".tar", ".gz", ".tgz", ".xz", ".bz2", ".br", ".zst", ".gguf", ".onnx",
    ".safetensors",
)


def check_path(name: str, *, staged=False, system=False):
    """Validate POSIX names without ever resolving an untrusted name on disk."""
    parts = name.casefold().split("/")
    if (len(name) > 4096 or re.search(r"[\x00-\x1f\x7f\\]", name)
            or any(p in {"", ".", ".."} for p in parts)
            or re.match(r"[a-z]:", parts[0])
            or (not system and any(":" in p or p.endswith((" ", ".")) for p in parts))):
        raise Blocked("Unsafe path.")
    if staged and name in {".env.example", ".github/workflows/secrets.yml"}:
        return
    for part in parts:
        if (part in PRIVATE_NAMES or part.startswith((".env", ".yarnrc", "history.json"))
                or re.search(r"\.env(?:\.|$)", part)
                or part.startswith(("credentials.", "client_secret", "secret."))
                or (part.startswith("secrets.") and not (system and part.endswith((".py", ".pyc"))))
                or (part.startswith(("service-account", "service_account")) and part.endswith(".json"))
                or part.endswith(PRIVATE_SUFFIXES)):
            raise Blocked("Private filename.")
        if not system and (part in LOCAL_NAMES or part.startswith(".scan-")
                           or part.endswith(LOCAL_SUFFIXES) or re.search(r"\.(sqlite|log\.|db-)", part)):
            raise Blocked("Generated or local-only file.")
    if staged and (parts[0] in {"data", "reports"} or parts[:2] == ["backend", "data"]):
        raise Blocked("Local data directory.")


# Also catch provider formats without the exact length or entropy expected by
# Gitleaks, and accidental hard-coded local settings in first-party content.
PROVIDER = re.compile(
    rb"sk-(?:proj|svcacct|admin|ant)-[A-Za-z0-9_-]{16,}"
    rb"|(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{20,}"
    rb"|AIza[A-Za-z0-9_-]{30,}"
    rb"|-----BEGIN [A-Z0-9 _-]{0,40}PRIVATE KEY-----\s+[A-Za-z0-9+/]{16,}"
    rb"|(?:OPENAI|ANTHROPIC|GOOGLE|GEMINI)_API_KEY['\"]?\s*[:=]\s*['\"]?[A-Za-z0-9_-]{4,}"
)
LOCAL = re.compile(
    rb"(?i)(?<![\w.-])[a-z]:[/\\]+[\w .-]+[/\\]"
    rb"|/(?:users|home)/[\w.-]+/"
    rb"|https?://[^/\s?#@'\"<>]{1,256}@"
    rb"|[?&](?:key|api[_-]?key|access_token|token|password)=(?:[a-z0-9_+%-]{8,}|\$?\{[a-z_])"
)
WIDE = re.compile(rb"(?:[\x20-\x7e]\x00){6,}")


def printable(data: bytes) -> bytes:
    if b"\0" not in data:
        return data
    # Keep embedded ASCII and UTF-16 strings even in large native binaries.
    strings = re.findall(rb"[\t\x20-\x7e]{4,}", data)
    strings.extend(m[0][::2] for m in WIDE.finditer(data + b"\0"))
    return b"\n".join(strings)


class Scanner:
    """Feed anonymous, overlapping text chunks to an isolated Gitleaks run."""

    def __init__(self, work: Path):
        self.work = work
        self.chunks = work / "chunks"
        self.chunks.mkdir()
        (work / "rules.toml").write_text(RULES, encoding="ascii")
        (work / "locations.tmpl").write_text(
            "{{range .}}{{.File}}:{{.StartLine}}\n{{end}}", encoding="ascii",
        )
        self.buffer = bytearray()
        self.locations = {}
        self.line = 0
        self.count = self.total = self.written = self.files = 0

    def text(self, data: bytes, *, system=False):
        data = printable(data)
        if PROVIDER.search(data) or (not system and LOCAL.search(data)):
            raise Blocked(f"Possible credential or private path near entry {self.count}.")
        if len(self.buffer) + len(data) > 94_000:
            self.flush()
        # A leading newline avoids MIME detection, and the neutral extension
        # avoids default path exclusions for lockfiles, JS bundles and images.
        self.buffer.extend(b"\n" + data + b"\n")
        self.line += data.count(b"\n") + 2
        self.locations.setdefault(self.files + 1, []).append((self.line, self.count))

    def stream(self, source: BinaryIO, size: int, *, system=False, name=None):
        self.count += 1
        self.total += size
        if size < 0 or self.total > MAX_BYTES or self.count > MAX_ENTRIES:
            raise Blocked("Input exceeds the scan budget.")
        if name:
            self.text(name.encode("utf-8"), system=system)
        tail = b""
        while size:
            block = source.read(min(size, CHUNK))
            if not block:
                raise Blocked("Truncated input.")
            size -= len(block)
            window = tail + block
            self.text(window, system=system)
            tail = window[-OVERLAP:]

    def flush(self):
        if self.buffer:
            self.files += 1
            self.written += (self.chunks / f"{self.files}.txt").write_bytes(self.buffer)
            self.buffer.clear()
            self.line = 0

    def finding(self, report):
        # Only numeric positions from our own anonymous chunk names are used.
        match = re.search(rb"(\d+)\.txt:(\d+)", report)
        if match:
            chunk, line = map(int, match.groups())
            positions = self.locations.get(chunk, [])
            index = bisect.bisect_left(positions, (line,))
            if index < len(positions):
                return f"Gitleaks found a possible secret near entry {positions[index][1]}."
        return "Gitleaks found a possible secret."

    def finish(self, executable):
        self.flush()
        if not self.written:
            raise Blocked("Empty scan.")
        result = subprocess.run(
            [executable, "dir", "chunks", "--config=rules.toml", "--redact=100",
             "--ignore-gitleaks-allow", "--no-banner", "--no-color", "--exit-code=23",
             "--report-format=template", "--report-template=locations.tmpl", "--report-path=-"],
            cwd=self.work, stdin=subprocess.DEVNULL, capture_output=True, timeout=600,
        )
        if result.returncode == 23:
            raise Blocked(self.finding(result.stdout or b""))
        # 8.30.1 can skip files without failing. Require the exact byte count.
        scanned = re.findall(rb"scanned ~(\d+) bytes", result.stderr)
        if (result.returncode or scanned != [str(self.written).encode()]
                or re.search(rb"\b(?:WRN|ERR|FTL)\b|partial scan", result.stderr)
                or b"no leaks found" not in result.stderr):
            raise Blocked("Gitleaks failed or did not scan every byte.")


def local_windows_cli():
    """Optional untracked Windows CLI. Never run an unverified checkout binary."""
    local = ROOT / ".tools" / "gitleaks.exe"
    if sys.platform != "win32" or not local.is_file():
        return None
    directory(local.parent)
    info = local.lstat()
    if not stat.S_ISREG(info.st_mode) or reparse_point(info) or info.st_nlink != 1:
        raise Blocked("Unsafe local scanner file.")
    with local.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != WINDOWS_CLI_SHA256:
            raise Blocked("Unexpected Gitleaks CLI digest.")
    return str(local)


@contextmanager
def scan():
    executable = shutil.which("gitleaks") or local_windows_cli()
    if not executable or not Path(executable).is_absolute():
        raise Blocked("Install Gitleaks 8.30.1 on PATH.")
    result = subprocess.run(
        [executable, "version"], stdin=subprocess.DEVNULL, capture_output=True, timeout=15,
    )
    if result.returncode or result.stdout.strip().removeprefix(b"v") != VERSION:
        raise Blocked("Expected Gitleaks 8.30.1.")
    with tempfile.TemporaryDirectory(prefix=".scan-", dir=ROOT / "tools") as temp:
        scanner = Scanner(Path(temp))
        yield scanner
        scanner.finish(executable)
