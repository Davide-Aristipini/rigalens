"""Configuration for the local companion. No dotenv, secrets or provider keys."""

import os
from pathlib import Path
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .origins import local_origin


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, hide_input_in_errors=True)

    history_enabled: bool = False
    history_path: Path = Path("/data/history.json")
    request_timeout_seconds: float = Field(default=60, gt=0, le=600, allow_inf_nan=False)
    ollama_url: str = "http://host.docker.internal:11434"
    lmstudio_url: str = "http://host.docker.internal:1234"
    compatible_url: str = "http://host.docker.internal:8001"

    @classmethod
    def from_env(cls) -> Self:
        # Only read the six declared options; never enumerate the process environment.
        return cls.model_validate({
            name: value
            for name in cls.model_fields
            if (value := os.getenv(name.upper())) is not None
        })

    @field_validator("history_enabled", mode="before")
    @classmethod
    def explicit_opt_in(cls, value: object) -> bool:
        if isinstance(value, bool):
            return value
        if isinstance(value, str) and value.lower() in {"true", "false"}:
            return value.lower() == "true"
        raise ValueError("Expected true or false")

    @field_validator("request_timeout_seconds", mode="before")
    @classmethod
    def numeric_timeout(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("Expected a numeric timeout")
        return value

    @field_validator("history_path")
    @classmethod
    def local_file(cls, path: Path) -> Path:
        if not path.name or path.name == ".." or str(path).startswith(("//", "\\\\")) or "\0" in str(path):
            raise ValueError("Expected a local history file")
        return path

    @field_validator("ollama_url", "lmstudio_url", "compatible_url")
    @classmethod
    def local_base_url(cls, value: str) -> str:
        return local_origin(value)

    @property
    def local_urls(self) -> dict[str, str]:
        return {
            "ollama": self.ollama_url,
            "lmstudio": self.lmstudio_url,
            "compatible": self.compatible_url,
        }
