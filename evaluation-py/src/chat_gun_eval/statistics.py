"""Statistical reports shared by the offline CLI and v2 gate."""

import json
from dataclasses import asdict, dataclass
from pathlib import Path

from .bootstrap import Interval, Sample, Sampling, Unit, bootstrap, estimate
from .chain import ChainRun
from .discordance import discordance
from .groups import Group, align, identity, load_groups, map_groups
from .parity import recorded
from .reader import InputError
from .report import atomic_write, leaves, safe_report

HISTORY = "事後套用新定義的分析，不改變當時決策。qwen-plus／qwen3.7-plus 僅作歷史紀錄，未來基準以 qwen3.5-flash 量測。"
KB_NOTE = "共用來源的題目可能相關，依題目重抽可能低估變異。"


def encode(data: object) -> str:
    def rounded(v: object) -> object:
        if isinstance(v, float):
            return round(v, 6)
        if isinstance(v, dict):
            return {k: rounded(x) for k, x in v.items()}
        if isinstance(v, (tuple, list)):
            return [rounded(x) for x in v]
        return v

    return safe_report(
        json.dumps(rounded(data), ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    )


def combine(values: list[Unit]) -> Unit:
    valid = [(x, d) for x, d in values if d]
    if not valid:
        return (0, 0)
    # Average additive contributions over scorable repeats only. Preserve turn weights.
    return sum(x for x, _ in valid) / len(valid), sum(d for _, d in valid) / len(valid)


@dataclass
class Point:
    point: float | None
    n: int
    runRange: dict[str, float] | None
    interval: Interval
    note: str


@dataclass
class Metric:
    baseline: Point
    candidate: Point | None
    delta: float | None
    difference: Interval | None
    common: int
    seed: int
    B: int


def measure(
    left: Group,
    right: Group | None,
    path: str,
    sampling: Sampling,
    version: str = "none",
    minimum: int = 30,
) -> Metric:
    groups = [left] if right is None else [left, right]
    common = sorted(set.intersection(*(g.first.ids(path) for g in groups)))
    names = [r for g in groups for r in g.names]
    seed = sampling.for_metric(names, path, version)
    count = path.endswith(".prohibitedOutcomeViolations")
    samples: list[Sample] = []
    ranges: list[dict[str, float] | None] = []

    def point(sample: Sample) -> float | None:
        return sum(x for x, _ in sample) if count else estimate(sample)

    for g in groups:
        runs = [[r.contribution(k, path) for k in common] for r in g.runs]
        samples.append([combine(list(values)) for values in zip(*runs)])
        points = [v for run in runs if (v := point(run)) is not None]
        ranges.append(
            dict(min=min(points), max=max(points), range=max(points) - min(points))
            if len(runs) > 1 and points
            else None
        )
    intervals = (
        [Interval(None, 0, False)] * 3
        if count
        else bootstrap(samples[0], samples[1] if right else None, seed, sampling.draws)
    )
    points_out: list[Point] = []
    for sample, spread, ci in zip(samples, ranges, intervals):
        n = sum(d > 0 for _, d in sample)
        note = "區間不適用" if count or not n or not sampling.draws else ""
        if n < minimum:
            note += " 區間僅供參考"
        points_out.append(Point(point(sample), n, spread, ci, note.strip()))
    a = points_out[0]
    b = points_out[1] if right else None
    delta = None if a.point is None or b is None or b.point is None else b.point - a.point
    return Metric(a, b, delta, intervals[2] if right else None, len(common), seed, sampling.draws)


def label(g: Group) -> str:
    run = g.first.item.run
    if isinstance(run, ChainRun) and run.metricDefinitionVersion == "chain-metric-v1":
        return "舊定義 citationAccuracy 為 evidence precision。"
    return KB_NOTE if g.first.item.kind == "kb" else ""


def statistics(
    left: list[Path],
    right: list[Path] | None,
    output: Path,
    sampling: Sampling,
    historical: bool = False,
    mapping: list[str] | None = None,
) -> int:
    if historical and output.exists():
        raise InputError(f"{output}: choose a new historical report path")
    groups = load_groups(left)
    others = load_groups(right) if right else {}
    if right:
        groups = map_groups(groups, others, mapping)
    reports: dict[str, object] = {}
    protected: list[Path] = []
    for k, g in groups.items():
        other = others.get(k)
        report: dict[str, object] = dict(note=label(g), baseline=g.info())
        for side in [g, other]:
            if side:
                protected.extend(
                    p for u in side.runs for p in (u.item.path, u.item.provenance_path)
                )
        paths = g.first.ratios
        if other:
            report.update(
                candidate=other.info(),
                alignment=align(g, other, historical),
                binary=discordance(g, other),
            )
            paths = paths & other.first.ratios
            if mapping:
                paths = {f"{split}.hand_authored.recallAt5" for split in ("dev", "test")}
                report["lexical"] = {
                    name: identity(other.first.item).get(name)
                    for name in ("tokenizerVersion", "fusion", "configVersion", "thresholdVersion")
                }
                report["cross_lingual"] = "僅判定非劣性"
                report["mapping"] = dict(baseline=g.info()["arm"], candidate=other.info()["arm"])
        else:
            # Emit only numeric summary leaves, never arbitrary input text.
            totals = [leaves(recorded(u.item)) for u in g.runs]
            report["區間不適用"] = {
                p: [t.get(p) for t in totals]
                for p in sorted(totals[0])
                if p not in paths
                and all(t.get(p) is None or isinstance(t.get(p), (float, int)) for t in totals)
            }
        metrics = {}
        for p in sorted(paths):
            result = asdict(measure(g, other, p, sampling))
            if not other:
                result = dict(**result["baseline"], B=result["B"], seed=result["seed"])
            metrics[p] = result
        report["metrics"] = metrics
        reports[k] = report
    atomic_write(
        output, encode(dict(notice=HISTORY if historical else "", reports=reports)), protected
    )
    return 0
