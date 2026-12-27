"""Versioned provider facts. No estimates or currency conversion."""

import hashlib
import json
import re
from typing import Annotated, Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    TypeAdapter,
    field_validator,
    model_validator,
)

Count = Annotated[int, Field(ge=0, le=2**53 - 1)]
DecimalPrice = Annotated[str, Field(pattern=r"^[0-9]+(?:\.[0-9]{1,12})?$")]
Currency = Annotated[str, Field(pattern="^[A-Z]{3}$")]
Digest = Annotated[str, Field(pattern="^[a-f0-9]{64}$")]


class Strict(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)


class Key(Strict):
    provider: str = Field(min_length=1)
    model: str = Field(min_length=1)
    callKind: Literal["chat", "vision", "embedding", "rerank"]

    @property
    def key(self) -> tuple[str, str, str]:
        return self.provider, self.model, self.callKind


class Price(Key):
    provider: str = Field(min_length=1, max_length=128)
    model: str = Field(min_length=1, max_length=256)
    inputPerMillion: DecimalPrice
    outputPerMillion: DecimalPrice
    currency: Currency
    source: str
    verifiedAt: str = Field(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
    missingUsageEstimateMicros: int | None = Field(None, gt=0, le=2**53 - 1)

    @model_validator(mode="after")
    def validate_entry(self) -> Self:
        if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:\S+", self.source):
            raise ValueError("source: invalid URL")
        TypeAdapter(AwareDatetime).validate_python(self.verifiedAt + "T00:00:00Z")
        if (
            "missingUsageEstimateMicros" in self.model_fields_set
            and self.missingUsageEstimateMicros is None
        ):
            raise ValueError("missingUsageEstimateMicros: expected a positive integer")
        return self


class Snapshot(Strict):
    entries: list[Price]
    currency: Currency | None
    sha256: Digest

    @staticmethod
    def digest(entries: list[Price]) -> str:
        ordered = [p.model_dump(exclude_unset=True) for p in sorted(entries, key=lambda p: p.key)]
        data = json.dumps(ordered, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        return hashlib.sha256(data.encode()).hexdigest()

    @classmethod
    def from_entries(cls, entries: list[Price]) -> Self:
        return cls(
            entries=entries,
            currency=entries[0].currency if entries else None,
            sha256=cls.digest(entries),
        )

    @model_validator(mode="after")
    def consistent(self) -> Self:
        if len({p.key for p in self.entries}) != len(self.entries):
            raise ValueError("entries: duplicate price")
        if {p.currency for p in self.entries} != ({self.currency} if self.currency else set()):
            raise ValueError("currency: inconsistent table")
        if self.digest(self.entries) != self.sha256:
            raise ValueError("sha256: price table fingerprint differs")
        return self


class Call(Key):
    role: Literal["subject", "judge", "setup"]
    inputTokens: Count | None
    outputTokens: Count | None
    usageMissingReason: Literal["stream_aborted", "usage_frame_missing"] | None = None
    status: Literal["priced", "unmeasured", "unpriced"]
    amountMicros: Count | None
    late: bool


class Failures(Strict):
    subject: Count
    judge: Count


class Totals(Strict):
    calls: Count
    observationFailures: Count
    unmeasured: Count
    unpriced: Count
    inputTokens: Count
    outputTokens: Count
    amountMicros: Count


class Subject(Totals):
    meanMicros: float | None
    p50Micros: Count | None
    p95Micros: Count | None


class GroupUsage(Strict):
    cases: Count
    completeCases: Count
    subject: Subject
    judge: Totals


class UsageSummary(Strict):
    version: Literal["evaluation-usage@1"]
    currency: Currency | None
    priceTableSha256: Digest
    setup: Totals
    lateCalls: Count
    groups: dict[Literal["all", "dev", "test"], GroupUsage]


class OptionalUsage(BaseModel):
    @field_validator(
        "usage",
        "usageSummary",
        "setupUsage",
        "setupObservationFailures",
        "observationFailures",
        "summaryDefinitionVersion",
        "priceTable",
        "priceTablesByRanking",
        check_fields=False,
    )
    @classmethod
    def nonnull(cls, v: object) -> object:
        if v is None:
            raise ValueError("omit unrecorded fields instead of null")
        return v
