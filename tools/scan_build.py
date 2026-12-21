"""Scan browser output and/or local Docker images, including every saved layer."""

import json
import os
import re
import stat
import subprocess
from pathlib import Path

from image_layers import scan_archive
from privacy import Blocked, Parser, ROOT, check_path, directory, reparse_point, run, scan


def dist_directory(path: Path):
    if path.is_absolute():
        path = path.relative_to(ROOT)
    if (path.anchor or not path.parts or ".." in path.parts
            or any(p.casefold() == ".git" or ":" in p for p in path.parts)):
        raise Blocked("Expected a build directory inside this repository.")
    current = ROOT
    for part in path.parts:
        current /= part
        directory(current)
    return current


def scan_dist(path: Path, scanner):
    root = dist_directory(path)
    pending = [root]
    has_index = False
    has_marker = False
    while pending:
        parent = pending.pop()
        directory(parent)
        for child in parent.iterdir():
            name = child.relative_to(root).as_posix()
            check_path(name)
            info = child.lstat()
            if reparse_point(info) or stat.S_ISLNK(info.st_mode):
                raise Blocked("Links are forbidden in browser builds.")
            if stat.S_ISDIR(info.st_mode):
                pending.append(child)
                continue
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise Blocked("Expected a plain, unlinked build file.")
            flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
            with open(child, "rb", opener=lambda p, f: os.open(p, flags | f)) as source:
                if not os.path.samestat(info, os.fstat(source.fileno())):
                    raise Blocked("Build changed while opening a file.")
                if name == "local.json":
                    setting = json.load(source) if info.st_size <= 1024 else None
                    if setting != {"local": False} or setting["local"] is not False:
                        raise Blocked("The static build must disable local mode.")
                    has_marker = True
                    source.seek(0)
                scanner.stream(source, info.st_size, name=name)
                if source.read(1) or os.fstat(source.fileno()).st_mtime_ns != info.st_mtime_ns:
                    raise Blocked("Build changed during the scan.")
            if name == "index.html" and info.st_size:
                has_index = True
    if not has_index:
        raise Blocked("Browser build needs a nonempty index.html.")
    if not has_marker:
        raise Blocked("Browser build requires the static local.json marker.")


def scan_image(name: str, scanner):
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,255}(?:@sha256:[a-f0-9]{64})?", name):
        raise Blocked("Invalid local image reference.")
    path = scanner.work / "image.tar"
    result = subprocess.run(
        ["docker", "image", "save", "--output", str(path), "--", name],
        stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        timeout=300,
    )
    if result.returncode:
        raise Blocked("Docker could not save the requested local image.")
    return scan_archive(path, scanner)


def main():
    parser = Parser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--dist", type=Path, help="directory containing browser index.html")
    parser.add_argument("--image", action="append", default=[], help="local image; repeat for each image")
    args = parser.parse_args()
    if not args.dist and not args.image:
        raise Blocked("Specify --dist and/or --image.")
    if args.dist:
        print("Checking browser build...", flush=True)
        with scan() as scanner:
            scan_dist(args.dist, scanner)
    for number, name in enumerate(args.image, 1):
        print(f"Checking image {number}...", flush=True)
        with scan() as scanner:
            layers = scan_image(name, scanner)
        print(f"Verified {layers} image layers.", flush=True)


if __name__ == "__main__":
    raise SystemExit(run(main))
