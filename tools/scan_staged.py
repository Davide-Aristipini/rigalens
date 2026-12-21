"""Scan the entire Git index, including unchanged files and partial commits."""

import io
import os
import re
import subprocess
from pathlib import Path

from privacy import Blocked, Parser, ROOT, check_path, directory, run, scan

# Explicit worktree and gitdir prevent discovery of a parent repository. Keep
# Git's inherited index selection (including a hook's temporary index).
GIT = [
    "git", "--git-dir=.git", "--work-tree=.", "--no-replace-objects",
    "-c", "core.fsmonitor=false", "-c", "protocol.allow=never",
]
OID = re.compile(rb"(?:[a-f0-9]{40}|[a-f0-9]{64})")
EXAMPLE = {
    b"HISTORY_ENABLED=false",
    b"HISTORY_PATH=/data/history.json",
    b"REQUEST_TIMEOUT_SECONDS=60",
    b"OLLAMA_URL=http://host.docker.internal:11434",
    b"LMSTUDIO_URL=http://host.docker.internal:1234",
    b"COMPATIBLE_URL=http://host.docker.internal:8001",
}


def git(root: Path, *args):
    return subprocess.run(
        [*GIT, *args], cwd=root, stdin=subprocess.DEVNULL, capture_output=True,
        check=True, timeout=90,
    ).stdout


def index_records(listing: bytes):
    if not listing or not listing.endswith(b"\0"):
        raise Blocked("Missing or incomplete Git index.")
    names = set()
    for number, line in enumerate(listing[:-1].split(b"\0"), start=1):
        header, _, path = line.partition(b"\t")
        mode, oid, stage = header.split()
        if (mode not in {b"100644", b"100755"} or stage != b"0"
                or not OID.fullmatch(oid) or not oid.strip(b"0")):
            raise Blocked(f"Unsupported Git index entry {number}.")
        name = path.decode("utf-8")
        try:
            check_path(name, staged=True)
        except Blocked as error:
            raise Blocked(f"Index entry {number}: {error}") from None
        if name.casefold() in names:
            raise Blocked("Ambiguous paths in the Git index.")
        names.add(name.casefold())
        yield oid, name


def objects(root: Path, listing: bytes, history: bool):
    staged = set()
    for oid, name in index_records(listing):
        staged.add(oid)
        yield oid, name
    if history:
        if git(root, "rev-parse", "--is-shallow-repository").strip() != b"false":
            raise Blocked("History scan requires a complete checkout.")
        # Include deleted files, binary blobs, commit messages and annotated
        # tags without relying on diff drivers or reading a remote URL.
        ids = git(root, "rev-list", "--objects", "--all", "--no-object-names", "HEAD")
        if not ids:
            raise Blocked("Empty Git history.")
        for oid in ids.splitlines():
            if not OID.fullmatch(oid):
                raise Blocked("Invalid Git object list.")
            if oid not in staged:
                yield oid, None


def scan_index(root: Path, scanner, history=False):
    directory(root / ".git")
    listing = git(root, "ls-files", "--stage", "-z")
    with subprocess.Popen(
        [*GIT, "cat-file", "--batch"], cwd=root, stdin=subprocess.PIPE,
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    ) as batch:
        try:
            for oid, name in objects(root, listing, history):
                batch.stdin.write(oid + b"\n")
                batch.stdin.flush()
                found, kind, length = batch.stdout.readline(128).split()
                if found != oid or (name and kind != b"blob"):
                    raise Blocked("Unexpected Git object.")
                size = int(length)
                if name == ".env.example":
                    if not 0 < size <= 4096:
                        raise Blocked("Invalid environment template.")
                    data = batch.stdout.read(size)
                    settings = [v for v in data.splitlines() if v and not v.startswith(b"#")]
                    if len(data) != size or set(settings) != EXAMPLE or len(settings) != len(EXAMPLE):
                        raise Blocked("Only public defaults belong in the environment template.")
                    scanner.stream(io.BytesIO(data), size, name=name)
                else:
                    scanner.stream(batch.stdout, size, name=name)
                if batch.stdout.read(1) != b"\n":
                    raise Blocked("Truncated Git object.")
            batch.stdin.close()
            if batch.wait(timeout=15):
                raise Blocked("Git could not read the full snapshot.")
        finally:
            if batch.poll() is None:
                batch.kill()
    return listing


def main():
    parser = Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--history", action="store_true", help="also scan all reachable Git objects")
    args = parser.parse_args()
    os.environ.update(
        GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT="0",
        GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="",
    )
    with scan() as scanner:
        listing = scan_index(ROOT, scanner, args.history)
    if git(ROOT, "ls-files", "--stage", "-z") != listing:
        raise Blocked("Git index changed during the scan. Retry.")


if __name__ == "__main__":
    raise SystemExit(run(main))
