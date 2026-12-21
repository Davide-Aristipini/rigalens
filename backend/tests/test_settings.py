from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from app.settings import Settings


def test_safe_defaults_without_environment():
    settings = Settings()
    assert settings.history_enabled is False
    assert settings.history_path == Path("/data/history.json")
    assert settings.request_timeout_seconds == 60
    assert settings.local_urls == {
        "ollama": "http://host.docker.internal:11434",
        "lmstudio": "http://host.docker.internal:1234",
        "compatible": "http://host.docker.internal:8001",
    }


def test_loads_only_declared_environment_fields(monkeypatch, tmp_path):
    allowed = {
        "HISTORY_ENABLED": "true",
        "HISTORY_PATH": str(tmp_path / "custom.json"),
        "REQUEST_TIMEOUT_SECONDS": "1.5",
        "OLLAMA_URL": "http://[::1]:8001/",
        "LMSTUDIO_URL": "https://127.0.0.1:8002",
        "COMPATIBLE_URL": "http://localhost:8003",
    }
    getenv = Mock(side_effect=allowed.__getitem__)
    monkeypatch.setattr("app.settings.os", SimpleNamespace(getenv=getenv))
    settings = Settings.from_env()
    assert {call.args[0] for call in getenv.mock_calls} == set(allowed)
    assert settings.history_enabled is True
    assert settings.history_path == tmp_path / "custom.json"
    assert settings.request_timeout_seconds == 1.5
    assert settings.local_urls == {
        "ollama": "http://[::1]:8001",
        "lmstudio": "https://127.0.0.1:8002",
        "compatible": "http://localhost:8003",
    }
    assert not settings.model_extra
    with pytest.raises(ValidationError):
        settings.history_enabled = False


def test_no_environment_key_settings_or_validation_disclosure():
    marker = "synthetic-settings-marker"
    with pytest.raises(ValidationError) as exc:
        Settings.model_validate({"api_key": marker})
    assert marker not in str(exc.value)
    with pytest.raises(ValidationError) as exc:
        Settings(compatible_url=f"http://{marker}" + "@localhost:1234")
    assert marker not in str(exc.value)


@pytest.mark.parametrize("value", ["false", "FALSE", "False", False])
def test_history_off(value):
    assert not Settings(history_enabled=value).history_enabled


@pytest.mark.parametrize("value", ["", "yes", "on", "1", 1, None, "truthy"])
def test_history_requires_explicit_opt_in(value):
    with pytest.raises(ValidationError):
        Settings(history_enabled=value)


@pytest.mark.parametrize("value", [0, -1, "nan", "inf", "unknown", True, 601])
def test_invalid_timeout(value):
    with pytest.raises(ValidationError):
        Settings(request_timeout_seconds=value)


@pytest.mark.parametrize("value", ["", "/", "..", "a\x00b", "//remote/share/data.json"])
def test_invalid_history_paths(value):
    with pytest.raises(ValidationError):
        Settings(history_path=value)


@pytest.mark.parametrize("value", [
    "https://127.0.0.1:8081", "http://localhost:90", "http://host.docker.internal:1234",
    "http://[::1]:122", "http://localhost:8000", "https://host.docker.internal:8000",
])
def test_local_origins(value):
    assert Settings(compatible_url=value).local_urls["compatible"] == value


@pytest.mark.parametrize("value", [
    "", "http://", "ftp://localhost", "localhost:123", "http://localhost:0", "http://localhost:99999",
    "http://localhost/v1", "https://localhost/?test=1", "http://localhost/#fragment",
    "http://user:pass" + "@localhost", "http://localhost//", "http://host.docker.internal.example.test",
    "https://public.example.test", "http://8.8.8.8", "http://169.254.169.254", "http://[::]",
    "http://0.0.0.0", "http://127.1", "http://2130706433", "http://localhost\\" + "@other.test",
    "http://localhost\n", "http://localhost%2Fexample", "http://[::1]other",
    "http://localhost", "http://local-server:8003", "http://[fd00::1]:122",
])
def test_rejects_non_local_or_ambiguous_origins(value):
    for field in ("ollama_url", "lmstudio_url", "compatible_url"):
        with pytest.raises(ValidationError):
            Settings(**{field: value})
