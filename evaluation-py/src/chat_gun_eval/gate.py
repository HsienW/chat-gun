"""Offline threshold gate. Publish both files by one directory rename."""

import json
import tempfile
from decimal import Decimal
from pathlib import Path
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from .bootstrap import Sampling
from .chain import ChainRun, Summary
from .hybrid_gate import VERSION as HYBRID
from .hybrid_gate import read_frozen
from .models import JsonObject, KBRun, KBSummary, Name, Number, json_object
from .parity import recorded
from .reader import InputError, LoadedRun, discover, read_run, safe_path, validation_message
from .report import NOTICE, leaves, safe_report

type Strategy = Literal["vector_only", "vector_rerank"]

DEFAULT_THRESHOLDS = Path(__file__).with_name("c1-threshold-v1.json")
V2 = "c1-threshold-v2"


class Rule(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        allow_inf_nan=False,
        json_schema_extra={
            "allOf": [
                {
                    "if": {"properties": {"evaluation": {"const": "kb-eval"}}},
                    "then": {
                        "required": ["strategy"],
                        "properties": {"strategy": {"type": "string"}},
                    },
                    "else": {"not": {"required": ["strategy"]}},
                },
                {
                    "if": {"properties": {"direction": {"const": "equals"}}},
                    "then": {
                        "required": ["referenceValue"],
                        "properties": {"referenceValue": {"type": "number"}},
                        "not": {"required": ["tolerance"]},
                    },
                    "else": {
                        "required": ["tolerance"],
                        "properties": {"tolerance": {"type": "number"}},
                        "not": {"required": ["referenceValue"]},
                    },
                },
            ]
        },
    )
    evaluation: Literal["kb-eval", "chain-eval"]
    strategy: Strategy | None = None
    split: Literal["dev", "test", "all"]
    metricPath: Name
    direction: Literal["no_decrease", "no_increase", "equals"]
    tolerance: Number | None = Field(default=None, ge=0)
    referenceValue: Number | None = None

    @model_validator(mode="after")
    def check_fields(self) -> Self:
        if (self.evaluation == "kb-eval") != (self.strategy is not None) or (
            "strategy" in self.model_fields_set and self.strategy is None
        ):
            raise ValueError("strategy required only for kb-eval")
        if self.direction == "equals":
            if self.referenceValue is None or "tolerance" in self.model_fields_set:
                raise ValueError("equals requires referenceValue and forbids tolerance")
        elif self.tolerance is None or "referenceValue" in self.model_fields_set:
            raise ValueError("relative rules require tolerance and forbid referenceValue")
        return self


class StatisticalRule(Rule):
    minN: int = Field(gt=0)
    minRuns: int = Field(default=1, gt=0)
    decision: Literal["point", "ci"] = "point"

    @model_validator(mode="after")
    def check_decision(self) -> Self:
        if self.direction == "equals" and self.decision == "ci":
            raise ValueError("equals forbids decision ci")
        return self


class Thresholds(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        json_schema_extra={
            "if": {"properties": {"version": {"const": V2}}},
            "then": {
                "properties": {
                    "rules": {
                        "items": {
                            "required": ["minN"],
                            "not": {
                                "required": ["decision"],
                                "properties": {
                                    "direction": {"const": "equals"},
                                    "decision": {"const": "ci"},
                                },
                            },
                        }
                    }
                }
            },
            "else": {"properties": {"rules": {"items": {"not": {"required": ["minN"]}}}}},
        },
    )
    version: Name
    rules: list[Rule | StatisticalRule] = Field(min_length=1)

    @model_validator(mode="after")
    def version_fields(self) -> Self:
        for i, rule in enumerate(self.rules):
            if (self.version == V2) != isinstance(rule, StatisticalRule):
                raise ValueError(
                    f"rules.{i}: minN required for {V2}; minN/minRuns/decision forbidden on legacy rules"
                )
        return self


def load_group(path: Path) -> dict[str, LoadedRun]:
    group: dict[str, LoadedRun] = {}
    for p in discover([path]):
        item = read_run(p, summary_only=True)
        run = item.run
        if isinstance(run, KBRun):
            key: str = run.strategy
            ok = run.status == "completed"
        elif isinstance(run, ChainRun):
            key = "chain"
            ok = run.publishable
        else:
            raise InputError(f"{p}: unsupported gate evaluation")
        if not ok or key in group:
            raise InputError(f"{p}: unpublished or duplicate run")
        group[key] = item
    if len({(r.kind, r.versions) for r in group.values()}) != 1:
        raise InputError(f"{path}: mixed evaluations or dataset versions")
    return group


def metric(run: LoadedRun, rule: Rule) -> int | float | None:
    key = f"{rule.split}.{rule.metricPath}"
    values = leaves(recorded(run))
    fields = KBSummary.model_fields if isinstance(run.run, KBRun) else Summary.model_fields
    if rule.metricPath.split(".")[0] not in fields or key not in values:
        raise InputError(f"{run.path}: unknown metric {key}")
    value = values[key]
    if value is not None and (isinstance(value, bool) or not isinstance(value, (float, int))):
        raise InputError(f"{run.path}: {key} requires a numeric metric")
    return value


def meets(rule: Rule, base: float, candidate: float) -> bool:
    if rule.direction == "equals":
        return candidate == rule.referenceValue
    assert rule.tolerance is not None
    delta = Decimal(str(candidate)) - Decimal(str(base))
    tolerance = Decimal(str(rule.tolerance))
    return delta >= -tolerance if rule.direction == "no_decrease" else delta <= tolerance


def publish(directory: Path, files: dict[str, str]) -> None:
    directory = safe_path(directory)
    if directory.exists():
        if all(
            (directory / name).is_file() and (directory / name).read_bytes() == content.encode()
            for name, content in files.items()
        ):
            return
        raise InputError(f"{directory}: choose a new gate result directory")
    directory.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=directory.parent) as staging:
        prepared = Path(staging) / "result"
        prepared.mkdir()
        for name, content in files.items():
            (prepared / name).write_text(content, encoding="utf-8", newline="\n")
        prepared.rename(directory)


def candidate_models(item: LoadedRun, expected_model: str) -> tuple[dict[str, str], list[str]]:
    provenance = item.provenance
    if provenance.llmEndpointHost != "dashscope.aliyuncs.com":
        raise InputError("candidate llmEndpointHost: Beijing endpoint required")
    if provenance.thinkingEnabled is not False:
        raise InputError("candidate thinkingEnabled: false required")
    models = provenance.generationModels or {}
    required = {"chat", "tool"} if isinstance(item.run, ChainRun) else {"chat"}
    if not required.issubset(models) or set(models.values()) != {expected_model}:
        raise InputError("candidate generationModels: configured purpose models do not match")
    if isinstance(item.run, ChainRun) and item.run.mode != "live":
        raise InputError("candidate mode: live required")
    return models, provenance.observedProviderModels or []


def gate(
    baseline: Path,
    candidate: Path,
    thresholds: Path,
    output: Path,
    expected_model: str = "qwen3.5-flash",
    extra_baseline: list[Path] | None = None,
    extra_candidate: list[Path] | None = None,
    sampling: Sampling = Sampling(),
    historical: bool = False,
    mapping: list[str] | None = None,
) -> int:
    envelope = json.loads(safe_path(thresholds).read_bytes())
    if (
        thresholds.stem == HYBRID
        or isinstance(envelope, dict)
        and envelope.get("version") == HYBRID
    ):
        from .statistical_gate import evaluate

        if not mapping:
            raise InputError("explicit --mapping required for hybrid gate")
        return evaluate(
            [baseline, *(extra_baseline or [])],
            [candidate, *(extra_candidate or [])],
            read_frozen(thresholds),
            output,
            expected_model,
            sampling,
            historical,
            mapping,
        )
    if mapping:
        raise InputError("--mapping requires hybrid gate")
    try:
        definition = Thresholds.model_validate_json(safe_path(thresholds).read_bytes())
    except ValidationError as error:
        raise InputError(validation_message(thresholds, error)) from error
    if definition.version == V2:
        from .statistical_gate import evaluate

        return evaluate(
            [baseline, *(extra_baseline or [])],
            [candidate, *(extra_candidate or [])],
            definition,
            output,
            expected_model,
            sampling,
            historical,
        )
    if extra_baseline or extra_candidate or historical or sampling != Sampling():
        raise InputError("statistical options require c1-threshold-v2")
    base = load_group(baseline)
    changed = load_group(candidate)
    if base.keys() != changed.keys() or any(base[k].versions != changed[k].versions for k in base):
        raise InputError(
            f"baseline and candidate strategies, evaluation and dataset versions must match: {list((k, r.versions) for k, r in base.items())} vs {list((k, r.versions) for k, r in changed.items())}"
        )
    evaluation = "chain-eval" if "chain" in base else "kb-eval"
    if evaluation == "chain-eval":
        baseline_chain, candidate_chain = base["chain"].run, changed["chain"].run
        assert isinstance(baseline_chain, ChainRun) and isinstance(candidate_chain, ChainRun)
        if baseline_chain.metricDefinitionVersion != candidate_chain.metricDefinitionVersion:
            raise InputError(
                f"metricDefinitionVersion mismatch: baseline {baseline_chain.metricDefinitionVersion}, "
                f"candidate {candidate_chain.metricDefinitionVersion}"
            )
    rows: list[JsonObject] = []
    lines = [
        NOTICE,
        "",
        "費用幣別為 CNY（北京計價）。Faithfulness 未評估。",
        "",
        "| strategy | split | metric | baseline | candidate | delta | split cases (baseline / candidate) | direction | tolerance / reference | result |",
        "|---|---|---|---|---|---|---|---|---|---|",
    ]
    for rule in definition.rules:
        if rule.evaluation != evaluation:
            continue
        key: str = rule.strategy or "chain"
        if key not in base:
            raise InputError(f"missing strategy {key}")
        before = metric(base[key], rule)
        after = metric(changed[key], rule)
        if before is None:
            raise InputError(f"baseline null: {key}.{rule.split}.{rule.metricPath}")
        status = (
            "not_evaluable"
            if after is None
            else ("passed" if meets(rule, before, after) else "failed")
        )
        row: JsonObject = rule.model_dump(exclude_unset=True)
        delta = None if after is None else float(Decimal(str(after)) - Decimal(str(before)))
        before_n = leaves(recorded(base[key]))[f"{rule.split}.cases"]
        after_n = leaves(recorded(changed[key]))[f"{rule.split}.cases"]
        row.update(
            baseline=before,
            candidate=after,
            delta=delta,
            baselineSplitCases=before_n,
            candidateSplitCases=after_n,
            result=status,
        )
        if after is None:
            row["reason"] = "candidate metric is null"
        rows.append(row)
        limit = rule.tolerance if rule.tolerance is not None else rule.referenceValue
        lines.append(
            f"| {key} | {rule.split} | {rule.metricPath} | {before} | {after} | {delta} | {before_n} / {after_n} | {rule.direction} | {limit} | {status}{' (candidate null)' if after is None else ''} |"
        )
    if not rows:
        raise InputError("no applicable rules")
    self_check = all(base[k].path == changed[k].path for k in base)
    observations: list[JsonObject] = []
    mismatch = False
    if not self_check:
        for key, item in changed.items():
            configured, observed = candidate_models(item, expected_model)
            differs = bool(set(observed) - set(configured.values()))
            mismatch |= differs
            observations.append(
                json_object(
                    {
                        "strategy": key,
                        "configured": configured,
                        "observed": observed,
                        "mismatch": differs,
                    }
                )
            )
            lines.append(
                f"\n{key} 設定模型 {configured}，provider 回報 {observed}。"
                + ("模型不一致，待 Master 判斷。" if differs else "")
            )
    verdict = (
        "FAIL"
        if any(r["result"] == "failed" for r in rows)
        else (
            "INCONCLUSIVE"
            if mismatch or any(r["result"] == "not_evaluable" for r in rows)
            else "PASS"
        )
    )
    result = {
        "notice": NOTICE,
        "currency": "CNY",
        "pricingRegion": "北京",
        "faithfulness": "未評估",
        "version": definition.version,
        "evaluation": evaluation,
        "verdict": verdict,
        "rules": rows,
        "baselineSelfCheck": self_check,
        "modelEvidence": observations,
    }
    lines.insert(2, f"## {definition.version} · {evaluation} · {verdict}")
    publish(
        output,
        {
            "gate.json": safe_report(json.dumps(result, ensure_ascii=False, indent=2) + "\n"),
            "gate.md": "\n".join(lines) + "\n",
        },
    )
    print(verdict)
    return {"PASS": 0, "FAIL": 1, "INCONCLUSIVE": 3}[verdict]
