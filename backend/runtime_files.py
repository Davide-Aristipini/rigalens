"""Assemble the Python 3.13 Linux runtime from pinned, trusted build inputs.

Run only in the image builder. Do not copy package managers, build caches,
unrelated system utilities or any local configuration into the final image.
"""

import os
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path("/runtime")
PYTHON = Path("/usr/local/bin/python3.13")
STDLIB = Path("/usr/local/lib/python3.13")


def install(source: Path, dest: Path | None = None) -> None:
    target = ROOT / (dest or source).relative_to("/")
    if not target.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)


def main() -> None:
    if ROOT.exists() or not PYTHON.is_file():
        raise SystemExit("Expected a fresh Python 3.13 Docker build stage")
    install(PYTHON, Path("/usr/local/bin/python"))
    shutil.copytree(
        STDLIB, ROOT / STDLIB.relative_to("/"),
        ignore=shutil.ignore_patterns(
            "__pycache__", "ensurepip", "pip", "pip-*.dist-info", "config-3.13-*",
            "tkinter", "_tkinter.*.so", "idlelib", "turtledemo",
        ),
    )
    # ldd includes transitive dependencies and the platform's ELF interpreter.
    # Respect the loader paths, including /lib64 on x86_64.
    # The slim distribution ships a Tk extension without the desktop libraries.
    # Check only modules present in the headless runtime we actually assemble.
    libs = [PYTHON, *(p for p in STDLIB.rglob("*.so*")
                      if p.is_file() and (ROOT / p.relative_to("/")).is_file()
                      and re.search(r"\.so(?:\.[\d.]+)?$", p.name))]
    result = subprocess.run(
        ["ldd", *map(str, libs)], check=True, capture_output=True, text=True,
    )
    if "not found" in result.stdout:
        raise SystemExit("Unresolved Python shared library")
    for path in set(re.findall(r"(?:=> |\t)(/[^ \n]+) \(0x", result.stdout)):
        install(Path(path))
    for notice in Path("/usr/share/doc").glob("*/copyright"):
        install(notice)
    for name in ("etc", "tmp", "data"):
        (ROOT / name).mkdir(exist_ok=True)
    (ROOT / "tmp").chmod(0o1777)
    (ROOT / "data").chmod(0o700)
    os.chown(ROOT / "data", 10001, 10001)
    (ROOT / "etc/passwd").write_text("companion:x:10001:10001::/tmp:/sbin/nologin\n")
    (ROOT / "etc/group").write_text("companion:x:10001:\n")
    (ROOT / "etc/nsswitch.conf").write_text("hosts: files dns\n")


if __name__ == "__main__":
    main()
