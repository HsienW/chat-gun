"""Version 2 decisions from matched sampling units, never from rounded display values."""

from dataclasses import asdict
from pathlib import Path

from .bootstrap import Interval, Sampling
from .gate import StatisticalRule, Thresholds, candidate_models, meets, metric, publish
from .groups import Group, align, load_groups, map_groups
from .hybrid_gate import HybridDefinition, HybridRule
from .reader import InputError
from .report import safe_report
from .statistics import HISTORY, Metric, encode, label, measure


def noninferiority(rule: StatisticalRule | HybridRule, ci: Interval) -> str:
    if ci.unstable or ci.ci95 is None:
        return "inconclusive"
    assert rule.tolerance is not None
    low, high = ci.ci95
    if rule.direction == "increase":
        return "pass" if low > 0 else "fail" if high <= 0 else "inconclusive"
    if rule.direction == "no_increase":
        low, high = -high, -low
    if low >= -rule.tolerance:
        return "pass"
    return "fail" if high < -rule.tolerance else "inconclusive"


def decide(rule: StatisticalRule | HybridRule, result: Metric, runs: int) -> str:
    a, b = result.baseline, result.candidate
    assert b is not None and result.difference is not None
    if a.point is None:
        raise InputError(f"baseline null: {rule.split}.{rule.metricPath}")
    if b.point is None:
        return "not_evaluable"
    if min(a.n, b.n) < rule.minN or runs < rule.minRuns:
        return "insufficient_sample"
    if rule.decision == "ci":
        return noninferiority(rule, result.difference)
    assert isinstance(rule, StatisticalRule)
    return "pass" if meets(rule, a.point, b.point) else "fail"


def validate_slice(side: Group, rule: StatisticalRule, baseline: bool) -> None:
    path = f"{rule.split}.{rule.metricPath}"
    for u in side.runs:
        value = metric(u.item, rule)
        if not u.ids(path):
            raise InputError(f"{u.item.name}: results.{rule.split} missing")
        if path not in u.ratios and rule.metricPath != "prohibitedOutcomeViolations":
            raise InputError(f"{u.item.name}: unsupported statistical metric {path}")
        if baseline and len(side.runs) == 1 and value is None:
            raise InputError(f"{u.item.name}: baseline null: {path}")


def evaluate(
    baseline: list[Path],
    candidate: list[Path],
    definition: Thresholds | HybridDefinition,
    output: Path,
    expected_model: str,
    sampling: Sampling,
    historical: bool,
    mapping: list[str] | None = None,
) -> int:
    if output.exists():
        raise InputError(f"{output}: choose a new result directory")
    base, changed = load_groups(baseline), load_groups(candidate)
    if mapping:
        base = map_groups(base, changed, mapping)
        if not changed.keys() <= {"hybrid", "hybrid_rerank"}:
            raise InputError("bm25_only is diagnostic only")
    if base.keys() != changed.keys() or "research" in base:
        raise InputError("expected matching kb or chain evaluation strategies")
    evaluation = "chain-eval" if "chain" in base else "kb-eval"
    sides = {}
    for k, left in base.items():
        right = changed[k]
        alignment = align(left, right, historical)
        evidence = []
        if not mapping and [r.item.path for r in left.runs] != [r.item.path for r in right.runs]:
            for u in right.runs:
                configured, observed = candidate_models(u.item, expected_model)
                evidence.append(
                    dict(
                        configured=configured,
                        observed=observed,
                        mismatch=bool(set(observed) - set(configured.values())),
                    )
                )
        sides[k] = dict(
            baseline=left.info(),
            candidate=right.info(),
            alignment=alignment,
            modelEvidence=evidence,
        )
    rows = []
    note = label(next(iter(base.values())))
    lines = [
        HISTORY if historical else "",
        note,
        "",
        "| 策略 | split | 指標 | 基準 (n) 與 95% CI | 候選 (n) 與 95% CI | 差異 | 差異 95% CI | 方向 | 容差或參考值 | minN | 判定 |",
        "|---|---|---|---|---|---|---|---|---|---|---|",
    ]
    for rule in definition.rules:
        if rule.evaluation != evaluation:
            continue
        assert isinstance(rule, (StatisticalRule, HybridRule))
        if isinstance(rule, HybridRule) and rule.strategy not in changed:
            continue
        k = rule.strategy or "chain"
        if k not in base:
            raise InputError(f"missing strategy {k}")
        left, right = base[k], changed[k]
        if isinstance(rule, StatisticalRule):
            validate_slice(left, rule, True)
            validate_slice(right, rule, False)
        path = f"{rule.split}.{rule.metricPath}"
        r = measure(left, right, path, sampling, definition.version, rule.minN)
        a, b = r.baseline, r.candidate
        assert b and r.difference
        status = decide(rule, r, min(len(left.runs), len(right.runs)))
        row = rule.model_dump(exclude_none=True)
        row.update(
            asdict(r), baselineRuns=len(left.runs), candidateRuns=len(right.runs), result=status
        )
        if rule.metricPath == "citationAccuracy" and k == "chain" and note:
            row["interpretation"] = note
        rows.append(row)
        limit = rule.tolerance if rule.tolerance is not None else rule.referenceValue
        ci = display_interval(r.difference)
        if min(a.n, b.n) < rule.minN:
            ci += " 區間僅供參考"
        lines.append(
            f"| {k} | {rule.split} | {rule.metricPath} | {encode(a.point).strip()} ({a.n}) {display_interval(a.interval)} | {encode(b.point).strip()} ({b.n}) {display_interval(b.interval)} | {encode(r.delta).strip()} | {ci} | {rule.direction} | {limit} | {rule.minN} | {status} |"
        )
    if not rows:
        raise InputError("no applicable rules")
    statuses = {row["result"] for row in rows}
    verdict = "FAIL" if "fail" in statuses else "PASS" if statuses == {"pass"} else "INCONCLUSIVE"
    lines.insert(
        1,
        f"## {definition.version} · {evaluation} · {verdict}（{len(rows)} 條規則，未做多重比較校正）",
    )
    for strategy in sides:
        lines.append(
            f"\n{strategy} 基準／候選 run 數為 {len(base[strategy].runs)}／{len(changed[strategy].runs)}，B={sampling.draws}。{align(base[strategy], changed[strategy], historical)['hashCheck']}。各規則的種子與略過次數見 gate.json。"
        )
    result = dict(
        notice=lines[0],
        note=note,
        version=definition.version,
        evaluation=evaluation,
        verdict=verdict,
        ruleCount=len(rows),
        groups=sides,
        rules=rows,
    )
    publish(output, {"gate.json": encode(result), "gate.md": safe_report("\n".join(lines) + "\n")})
    print(verdict)
    return {"PASS": 0, "FAIL": 1, "INCONCLUSIVE": 3}[verdict]


def display_interval(ci: Interval) -> str:
    if ci.ci95 is None:
        return "不適用"
    low, high = ci.ci95
    return f"[{low:.6f}, {high:.6f}]" + (" 不穩定" if ci.unstable else "")
