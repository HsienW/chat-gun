"""Diagnostic paired intervals over design strata of recorded KB runs."""

from collections import defaultdict
from dataclasses import asdict, dataclass
from pathlib import Path

from .bootstrap import Interval, Sample, Sampling, bootstrap, estimate
from .gate import publish
from .groups import Group, align, load_groups, map_groups
from .models import KBCase, KBRun
from .reader import InputError, LoadedRun, discover, read_run, safe_path
from .report import cell, safe_report
from .statistics import KB_NOTE, combine, encode


def _attributes(items: list[LoadedRun]) -> dict[str, KBCase]:
    cases: dict[str, KBCase] = {}
    for item in items:
        if not isinstance(item.run, KBRun):
            raise InputError("slices 只支援 kb-eval")
        for case in item.run.results:
            ref = cases.setdefault(case.caseId, case)
            for field in ("split", "expectedKind", "origin", "tags"):
                if getattr(ref, field) != getattr(case, field):
                    raise InputError(f"{item.name}: {case.caseId} {field} 不一致")
    return cases


def _load(paths: list[Path]) -> dict[str, Group]:
    try:
        return load_groups(paths)
    except InputError:
        # Group validation can reject split mismatches before naming the case.
        _attributes([read_run(p) for p in discover(paths)])
        raise


@dataclass(frozen=True, order=True)
class Slice:
    split: str
    family: int
    origin: str = ""
    tag: str = ""

    @property
    def key(self) -> str:
        parts = (
            "overall",
            f"origin:{self.origin}",
            f"tag:{self.tag}",
            f"origin:{self.origin}+tag:{self.tag}",
        )
        return f"{self.split}/{parts[self.family]}"


def _slices(cases: dict[str, KBCase], common: set[str]) -> dict[Slice, list[str]]:
    buckets: dict[Slice, list[str]] = defaultdict(list)
    for key in sorted(common):
        case = cases[key]
        split = case.split
        if split not in ("dev", "test"):
            continue
        origin = case.origin if case.origin is not None else "unclassified"
        buckets[Slice(split, 0)].append(key)
        buckets[Slice(split, 1, origin)].append(key)
        for tag in set(case.tags):
            buckets[Slice(split, 2, tag=tag)].append(key)
            buckets[Slice(split, 3, origin, tag)].append(key)
    return dict(sorted(buckets.items()))


@dataclass
class Side:
    point: float | None
    n: int
    interval: Interval | None
    note: str


def _side(sample: Sample, ci: Interval, minimum: int) -> Side:
    n = sum(d > 0 for _, d in sample)
    if not n:
        return Side(None, 0, None, "不適用")
    notes = ["區間僅供參考"] if n < minimum else []
    if ci.unstable:
        notes.append("不穩定")
    return Side(estimate(sample), n, ci, "、".join(notes))


@dataclass
class Result:
    baseline: Side
    candidate: Side
    delta: float | None
    difference: Interval | None
    seed: int
    B: int
    note: str


def _metric(
    left: Group, right: Group, ids: list[str], key: str, path: str, sampling: Sampling, minimum: int
) -> Result:
    def sample(group: Group) -> Sample:
        return [combine([run.contribution(i, path) for run in group.runs]) for i in ids]

    seed = sampling.for_metric(left.names + right.names, f"{key}|{path}", "kb-slice-report-v1")
    base, candidate = sample(left), sample(right)
    a, b, diff = bootstrap(base, candidate, seed, sampling.draws)
    x, y = _side(base, a, minimum), _side(candidate, b, minimum)
    notes = ["區間僅供參考"] if min(x.n, y.n) < minimum else []
    if x.point is None or y.point is None:
        notes.append("不適用")
        delta = None
    else:
        delta = y.point - x.point
        if diff.unstable:
            notes.append("不穩定")
    return Result(
        x, y, delta, diff if delta is not None else None, seed, sampling.draws, "、".join(notes)
    )


def _bounds(ci: Interval | None) -> str:
    if ci is None:
        return "—"
    bounds = "—" if ci.ci95 is None else f"[{ci.ci95[0]:.6f}, {ci.ci95[1]:.6f}]"
    return f"{bounds}（略過 {ci.skipped}）"


def _value(point: float | None, ci: Interval | None) -> str:
    return "—" if point is None else f"{point:.6f} {_bounds(ci)}"


def _row(metric: str, result: Result) -> str:
    def side(s: Side) -> str:
        return f"{s.n} | {_value(s.point, s.interval)} {s.note}"

    return (
        f"| {cell(metric)} | {side(result.baseline)} | {side(result.candidate)} | "
        f"{_value(result.delta, result.difference)} | {result.seed} | {result.note} |"
    )


def _report(
    left: Group,
    right: Group,
    cases: dict[str, KBCase],
    sampling: Sampling,
    minimum: int,
    mapped: bool,
    lines: list[str],
) -> tuple[dict[str, object], int]:
    alignment = align(left, right)
    common = left.first.splits.keys() & right.first.splits.keys()
    alignment.update(
        baselineOnly=len(left.first.splits) - len(common),
        candidateOnly=len(right.first.splits) - len(common),
    )
    base, candidate = left.info(), right.info()
    slices: dict[str, object] = {}
    report: dict[str, object] = dict(
        baseline=base, candidate=candidate, alignment=alignment, slices=slices
    )
    if mapped:
        report["mapping"] = dict(baseline=base["arm"], candidate=candidate["arm"])
    lines.extend(["", f"## {cell(str(base['arm']))} → {cell(str(candidate['arm']))}", ""])
    for label, info in (("基準", base), ("候選", candidate)):
        lines.append(
            f"- {label} N={info['N']}（{info['label']}） {cell(str(info['runs']))}，"
            f"資料集 {cell(str(info['datasetVersion']))}，SHA-256 {cell(str(info['datasetSha256']))}"
        )
    lines.append(
        f"- 共同 {len(common)} 題，僅基準 {alignment['baselineOnly']} 題，"
        f"僅候選 {alignment['candidateOnly']} 題，雜湊 {alignment['hashCheck']}"
    )
    paths = sorted(left.first.ratios & right.first.ratios)
    count = 0
    previous: Slice | None = None
    for bucket, ids in _slices(cases, common).items():
        if bucket.key in slices:
            raise InputError(f"ambiguous slice key: {bucket.key}")
        if previous is None or previous.split != bucket.split:
            lines.extend(["", f"### {bucket.split}"])
        if previous is None or (previous.split, previous.family) != (bucket.split, bucket.family):
            family = ("overall", "origin", "tag", "origin+tag")[bucket.family]
            lines.extend(["", f"#### {family}"])
        previous = bucket
        answerable = sum(cases[i].expectedKind == "answerable" for i in ids)
        metrics: dict[str, object] = {}
        section: dict[str, object] = dict(
            cases=len(ids),
            answerableCases=answerable,
            abstainCases=len(ids) - answerable,
            metrics=metrics,
        )
        slices[bucket.key] = section
        lines.extend(
            [
                "",
                f"##### {cell(bucket.key)}",
                "",
                f"共同 {len(ids)} 題，可回答 {answerable} 題，拒答 {len(ids) - answerable} 題。",
            ]
        )
        if bucket.tag == "cross_lingual":
            section["note"] = "未翻譯原始問題，結果不代表線上跨語言品質。"
            lines.append(str(section["note"]))
        lines.extend(
            [
                "",
                "| 指標 | 基準 n | 基準與 95% 區間 | 候選 n | 候選與 95% 區間 | 候選減基準與 95% 區間 | seed | 註記 |",
                "|---|---:|---|---:|---|---|---|---|",
            ]
        )
        for path in paths:
            split, _, metric = path.partition(".")
            if split != bucket.split:
                continue
            result = _metric(left, right, ids, bucket.key, path, sampling, minimum)
            metrics[metric] = asdict(result)
            lines.append(_row(metric, result))
            if result.difference is not None and result.difference.ci95 is not None:
                count += 1
    return report, count


def slices(
    baseline: list[Path],
    candidate: list[Path],
    output: Path,
    sampling: Sampling,
    minimum: int,
    mapping: list[str] | None,
) -> int:
    if safe_path(output).exists() or output.is_symlink():
        raise InputError(f"{output}: choose a new report directory")
    if minimum < 1 or sampling.draws < 1:
        raise InputError("--min-n and --draws must be positive")
    base, changed = _load(baseline), _load(candidate)
    cases = _attributes([u.item for g in (*base.values(), *changed.values()) for u in g.runs])
    groups = map_groups(base, changed, mapping)
    reports: dict[str, object] = {}
    lines: list[str] = []
    count = 0
    for strategy in sorted(groups):
        reports[strategy], comparisons = _report(
            groups[strategy], changed[strategy], cases, sampling, minimum, bool(mapping), lines
        )
        count += comparisons
    notice = (
        f"比較次數 {count}。未做多重比較校正，切片結果僅供診斷，不構成門檻判定或提升判定。"
        "一題可有多個標籤，切片會重疊，加總不等於總題數。"
    )
    data = dict(
        notice=notice,
        kbNote=KB_NOTE,
        minN=minimum,
        B=sampling.draws,
        comparisonCount=count,
        reports=reports,
    )
    header = ["# 切片配對報告", "", notice, "", KB_NOTE, "", f"minN={minimum}，B={sampling.draws}"]
    publish(
        output,
        {"slices.json": encode(data), "slices.md": safe_report("\n".join(header + lines) + "\n")},
    )
    return 0
