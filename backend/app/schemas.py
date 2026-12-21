"""Bounded input, upstream output, export and on-disk report formats."""

import re
from collections.abc import Iterator
from datetime import datetime
from typing import Annotated, Literal, Self, get_args

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, TypeAdapter, model_validator


Provider = Literal["openai", "gemini", "anthropic", "ollama", "lmstudio", "compatible"]
PROVIDERS = get_args(Provider)
Task = Literal["explain", "document", "refactor", "review"]
MAX_REPORT_CHARS = 65_536


def _text(value: str) -> str:
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ud800-\udfff]", value):
        raise ValueError("Invalid text")
    return value


def _required(value: str) -> str:
    if not value.strip():
        raise ValueError("Empty text")
    return _text(value)


def _label(value: str) -> str:
    if value.strip() != value or not value.isprintable():
        raise ValueError("Invalid label")
    return _required(value)


def _utc(value: str) -> str:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)", value):
        raise ValueError("Expected a UTC timestamp")
    datetime.fromisoformat(value)
    return value


ModelName = Annotated[str, Field(max_length=256), AfterValidator(_label)]
Language = Annotated[str, Field(max_length=64), AfterValidator(_label)]
Snippet = Annotated[str, Field(max_length=12_000), AfterValidator(_text)]
MODEL_LIST = TypeAdapter(Annotated[list[ModelName], Field(max_length=2048)])


class Payload(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", hide_input_in_errors=True)


class Capabilities(Payload):
    history: bool
    providers: list[Provider]


class ModelsRequest(Payload):
    provider: Provider


class ReviewRequest(ModelsRequest):
    model: ModelName
    language: Language
    code: Annotated[str, Field(max_length=12_000), AfterValidator(_required)]
    task: Task
    locale: Literal["en", "it"]


class Suggestion(Payload):
    title: Annotated[str, Field(max_length=256), AfterValidator(_label)]
    detail: Annotated[str, Field(max_length=6000), AfterValidator(_required)]
    before: Snippet
    after: Snippet


class ReviewResult(Payload):
    summary: Annotated[str, Field(max_length=12_000), AfterValidator(_required)]
    suggestions: list[Suggestion] = Field(max_length=24)

    def texts(self) -> Iterator[str]:
        yield self.summary
        for item in self.suggestions:
            yield from (item.title, item.detail, item.before, item.after)

    @model_validator(mode="after")
    def total_size(self) -> Self:
        if sum(map(len, self.texts())) > MAX_REPORT_CHARS:
            raise ValueError("Report too long")
        return self


class Report(ReviewResult):
    id: str = Field(min_length=1, max_length=128, pattern=r"^[a-zA-Z0-9_.-]+$")
    created_at: Annotated[str, Field(max_length=32), AfterValidator(_utc)]
    provider: Provider
    model: ModelName
    language: Language
    task: Task

    def for_history(self, source: str) -> Self:
        """Do not persist a provider's verbatim echo of the complete input."""
        original = source.strip().replace("\r\n", "\n").replace("\r", "\n")

        def redact(text: str) -> str:
            normalized = text.replace("\r\n", "\n").replace("\r", "\n")
            if original not in normalized:
                return text
            # A tiny input such as "a" must not corrupt every word in the report.
            if len(original) < 4 and original.isidentifier():
                return re.sub(rf"(?<!\w){re.escape(original)}(?!\w)", "…", normalized)
            return normalized.replace(original, "…")

        data = self.model_dump()
        for name in ("summary", "language", "model"):
            data[name] = redact(data[name])
        for item in data["suggestions"]:
            for name in item:
                item[name] = redact(item[name])
        return self.model_validate(data)
