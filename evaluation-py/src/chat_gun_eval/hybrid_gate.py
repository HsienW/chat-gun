"""Frozen, paired hybrid evaluation. Thresholds are read only from the definition."""

import hashlib
import json
from pathlib import Path
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .models import Number
from .reader import InputError, safe_path

VERSION = "kb-hybrid-gate-v1"


class HybridRule(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    evaluation: Literal["kb-eval"]
    strategy: Literal["hybrid", "hybrid_rerank"]
    split: Literal["dev", "test"]
    metricPath: str = Field(pattern=r"^hand_authored\.([a-z_]+\.)?recallAt5$")
    direction: Literal["increase", "no_decrease"]
    tolerance: Number = Field(ge=0)
    minN: int = Field(gt=0)
    minRuns: int = Field(gt=0)
    decision: Literal["ci"]

    @model_validator(mode="after")
    def validate_direction(self) -> Self:
        if "cross_lingual" in self.metricPath and self.direction != "no_decrease":
            raise ValueError(f"{self.metricPath} requires non-inferiority")
        return self


class HybridDefinition(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    version: Literal["kb-hybrid-gate-v1"]
    rules: list[HybridRule] = Field(min_length=1)


def read_frozen(path: Path) -> HybridDefinition:
    text = safe_path(path).read_text(encoding="utf-8")
    definition = HybridDefinition.model_validate_json(text)
    record = json.loads(safe_path(path.with_suffix(".freeze.json")).read_bytes())
    if (
        not isinstance(record, dict)
        or record.get("version") != VERSION
        or record.get("datasetSha256")
        != "d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d"
        or record.get("sha256") != hashlib.sha256(text.encode()).hexdigest()
    ):
        raise InputError(f"{path}: EVAL_GATE_HASH_MISMATCH")
    return definition
