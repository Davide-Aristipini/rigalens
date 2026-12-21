"""Optional, bounded report history for a single local companion process."""

import os
import stat
import tempfile
from pathlib import Path
from threading import Lock
from typing import Annotated

from pydantic import Field, TypeAdapter

from .schemas import Report


MAX_REPORTS = 50
MAX_BYTES = 8 * 1024 * 1024
_REPORTS = TypeAdapter(Annotated[list[Report], Field(max_length=MAX_REPORTS)])


class History:
    def __init__(self, path: Path | None) -> None:
        self.path = path
        self._lock = Lock()

    @staticmethod
    def _read(path: Path) -> list[Report]:
        try:
            info = path.lstat()
        except FileNotFoundError:
            return []
        if not stat.S_ISREG(info.st_mode) or info.st_size > MAX_BYTES:
            raise ValueError("Invalid history file")
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
        with os.fdopen(os.open(path, flags), "rb") as file:
            data = file.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError("Invalid history file")
        return _REPORTS.validate_json(data, strict=True)

    def get(self) -> list[Report]:
        with self._lock:
            return [] if self.path is None else self._read(self.path)

    def save(self, report: Report) -> None:
        path = self.path
        if path is None:
            return
        with self._lock:
            reports = [report, *self._read(path)[: MAX_REPORTS - 1]]
            data = _REPORTS.dump_json(reports)
            while len(data) > MAX_BYTES and len(reports) > 1:
                reports.pop()
                data = _REPORTS.dump_json(reports)
            if len(data) > MAX_BYTES:
                raise ValueError("Report too large")
            path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
            fd, temp = tempfile.mkstemp(prefix=".history-", dir=path.parent)
            try:
                with os.fdopen(fd, "wb") as file:
                    file.write(data)
                    file.flush()
                    os.fsync(file.fileno())
                os.replace(temp, path)
            finally:
                Path(temp).unlink(missing_ok=True)

    def clear(self) -> None:
        with self._lock:
            if self.path is not None:
                self.path.unlink(missing_ok=True)
