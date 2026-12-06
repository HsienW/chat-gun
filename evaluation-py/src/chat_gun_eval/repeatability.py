"""Offline repeated-run noise report for kb-eval. Counts only; no new metric definitions."""

import json
from collections import Counter
from decimal import Decimal
from pathlib import Path

from pydantic import JsonValue, ValidationError

from .gate import Thresholds, metric
from .models import JsonObject, KBCompleted, KBFailed, KBRun, json_object
from .parity import RATIO_LEAVES, check, recorded
from .reader import InputError, LoadedRun, discover, read_run, safe_path, validation_message
from .report import atomic_write, leaves, safe_report, sample_size

SPLITS = ("dev", "test")
RETRIEVAL_LEAVES = frozenset({"recallAt5", "mrr", "degradedCases"})
CASE_FIELDS = ("status", "abstained", "recallAt5", "reciprocalRank", "citationAccuracy")
# Execution identity (design D-1). Strategy comes from the run file, not provenance.
IDENTITY_FIELDS = (
    "datasetVersion",
    "datasetSha256",
    "queryMode",
    "corpusVersion",
    "embeddingModel",
    "embeddingSpaceId",
    "generationModels",
    "observedProviderModels",
    "thinkingEnabled",
    "llmProvider",
    "llmEndpointHost",
    "answerPromptVersion",
    "thresholdVersion",
    "configVersion",
    "judgeModel",
)
MISSING = "<未記錄>"


def identity(item: LoadedRun) -> dict[str, JsonValue]:
    """Absent fields stay distinguishable from null; an absent field never matches."""
    recorded_fields = json_object(item.provenance.model_dump(mode="json", exclude_unset=True))
    assert isinstance(item.run, KBRun)
    fields = IDENTITY_FIELDS + (("rerankModel",) if item.run.strategy == "vector_rerank" else ())
    return {key: recorded_fields.get(key, MISSING) for key in fields}


def load(paths: list[Path]) -> dict[str, list[LoadedRun]]:
    groups: dict[str, list[LoadedRun]] = {}
    versions: set[str] = set()
    for path in discover(paths):
        item = read_run(path)
        if not isinstance(item.run, KBRun):
            raise InputError(f"{item.name}: repeatability supports kb-eval runs only")
        if item.run.status != "completed" or item.run.failedCases:
            raise InputError(f"{item.name}: run is not completed and publishable")
        result = check(item)
        if result.differences:
            raise InputError(f"{item.name}: parity failed: {result.differences[0]}")
        versions.add(item.provenance.datasetVersion)
        groups.setdefault(item.run.strategy, []).append(item)
    if len(versions) != 1:
        raise InputError(f"datasetVersion: one dataset version required, got {sorted(versions)}")
    for strategy, items in groups.items():
        if len(items) < 2:
            raise InputError(f"{strategy}: at least two runs are required per strategy")
        reference = identity(items[0])
        for item in items[1:]:
            current = identity(item)
            differing = [
                key
                for key in reference
                if reference[key] != current[key] or MISSING in (reference[key], current[key])
            ]
            if differing:
                raise InputError(
                    f"{strategy}: execution identity differs between {items[0].name} and "
                    f"{item.name}: {', '.join(differing)}"
                )
    return groups


def numeric(value: JsonValue) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def stats(values: list[JsonValue]) -> JsonObject:
    if not all(numeric(v) for v in values):
        return json_object({"min": None, "max": None, "range": None, "mean": None})
    exact = [Decimal(str(v)) for v in values]
    return json_object(
        {
            "min": float(min(exact)),
            "max": float(max(exact)),
            "range": float(max(exact) - min(exact)),
            "mean": float(sum(exact) / len(exact)),
        }
    )


def metrics(items: list[LoadedRun]) -> dict[str, JsonObject]:
    summaries = [leaves(recorded(item)) for item in items]
    keys = sorted({k for summary in summaries for k in summary if k.split(".")[0] in SPLITS})
    result: dict[str, JsonObject] = {}
    for key in keys:
        values = [summary.get(key) for summary in summaries]
        entry: JsonObject = {"values": values, **stats(values)}
        leaf = key.rsplit(".", 1)[-1]
        if leaf in RATIO_LEAVES:
            n = [sample_size(item, key) for item in items]
            entry["n"] = list[JsonValue](n)
            entry["resolution"] = [1 / count if count else None for count in n]
        if leaf in RETRIEVAL_LEAVES:
            entry["retrievalUncertainty"] = entry["range"] is not None and entry["range"] != 0
        result[key] = json_object(entry)
    return result


def case_value(case: KBCompleted | KBFailed, field: str) -> JsonValue:
    if field == "status":
        return case.status
    if not isinstance(case, KBCompleted):
        return MISSING
    value = getattr(case, field)
    return MISSING if value is None else value


def unstable(items: list[LoadedRun]) -> JsonObject:
    by_case: dict[str, list[KBCompleted | KBFailed]] = {}
    for item in items:
        assert isinstance(item.run, KBRun)
        for case in item.run.results:
            by_case.setdefault(case.caseId, []).append(case)
    rows: list[JsonObject] = []
    origins: Counter[str] = Counter()
    tags: Counter[str] = Counter()
    for case_id in sorted(by_case):
        cases = by_case[case_id]
        if len(cases) != len(items):
            raise InputError(f"{case_id}: case set differs between runs")
        fields = [f for f in CASE_FIELDS if len({json.dumps(case_value(c, f)) for c in cases}) > 1]
        if not fields:
            continue
        extra = cases[0].model_extra or {}
        origin = extra.get("origin")
        case_tags = extra.get("tags")
        origin_name = origin if isinstance(origin, str) else MISSING
        tag_names = (
            sorted(t for t in case_tags if isinstance(t, str))
            if isinstance(case_tags, list)
            else []
        )
        origins[origin_name] += 1
        tags.update(tag_names)
        rows.append(
            json_object(
                {
                    "caseId": case_id,
                    "split": cases[0].split,
                    "origin": origin_name,
                    "tags": tag_names,
                    "fields": fields,
                }
            )
        )
    return json_object(
        {
            "unstableCases": rows,
            "countsByOrigin": dict(sorted(origins.items())),
            "countsByTag": dict(sorted(tags.items())),
        }
    )


def compare_rules(
    path: Path, groups: dict[str, list[LoadedRun]], reports: JsonObject
) -> list[JsonObject]:
    try:
        definition = Thresholds.model_validate_json(safe_path(path).read_bytes())
    except ValidationError as error:
        raise InputError(validation_message(path, error)) from error
    rows: list[JsonObject] = []
    for rule in definition.rules:
        if rule.evaluation != "kb-eval":
            continue
        row: JsonObject = json_object(rule.model_dump(mode="json", exclude_unset=True))
        strategy = rule.strategy
        if strategy not in groups or rule.split not in SPLITS:
            row["status"] = "not_covered"
            rows.append(row)
            continue
        for item in groups[strategy]:
            metric(item, rule)  # unknown or non-numeric metric is an input error
        if rule.direction == "equals":
            row["status"] = "not_applicable"
            rows.append(row)
            continue
        strategy_report = reports[strategy]
        assert isinstance(strategy_report, dict)
        observed = strategy_report["metrics"]
        assert isinstance(observed, dict)
        entry = observed[f"{rule.split}.{rule.metricPath}"]
        assert isinstance(entry, dict)
        spread = entry["range"]
        row["range"] = spread
        row["resolution"] = entry.get("resolution")
        if not numeric(spread):
            row["status"] = "not_evaluable"
            row["reason"] = "metric is null in at least one run"
        else:
            assert rule.tolerance is not None and isinstance(spread, (int, float))
            below = Decimal(str(rule.tolerance)) < Decimal(str(spread))
            row["status"] = (
                "tolerance_below_observed_noise" if below else "tolerance_covers_observed_noise"
            )
        rows.append(row)
    return rows


def repeatability(paths: list[Path], output: Path, thresholds: Path | None = None) -> int:
    groups = load(paths)
    reports: JsonObject = {}
    for strategy in sorted(groups):
        items = groups[strategy]
        reports[strategy] = json_object(
            {
                "runs": [
                    {"run": item.name, "date": item.provenance.date or MISSING} for item in items
                ],
                "runCount": len(items),
                "metrics": metrics(items),
                **unstable(items),
            }
        )
    result: JsonObject = {
        "datasetVersion": groups[next(iter(groups))][0].provenance.datasetVersion,
        "notes": [
            "範圍是觀測到的最小波動，不是波動上界；N 很小時會低估雜訊。",
            "重複執行時間相近，provider 端快取或批次行為可能使雜訊被低估。",
            "分層只計算不穩定題目數，不計算分層指標。",
        ],
        "strategies": reports,
    }
    if thresholds is not None:
        result["thresholds"] = list[JsonValue](compare_rules(thresholds, groups, reports))
    content = safe_report(json.dumps(result, ensure_ascii=False, indent=2, sort_keys=True) + "\n")
    inputs = [
        p for items in groups.values() for item in items for p in (item.path, item.provenance_path)
    ]
    atomic_write(output / "report.json", content, inputs)
    print(f"Wrote {output / 'report.json'}")
    return 0
