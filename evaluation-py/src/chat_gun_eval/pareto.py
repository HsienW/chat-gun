"""Offline comparison of complete executions, with a single dimension set per report."""

import json
import os
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError

from .bootstrap import Sampling
from .groups import Group, align, dataset_hash, group
from .kb import percentile
from .models import ResearchRun
from .parity import check
from .reader import InputError, discover, read_run, safe_path, validation_message
from .report import safe_report
from .statistics import measure
from .usage import group_usage, rows, snapshot
from .usage_models import GroupUsage, Price, Snapshot

NOTICE = (
    "只報告不判定。費用來源為 run 內計量（provider 回報 token × 單價表），不取代 console 實際費用。"
)
NOISE = "品質比較 95% bootstrap 區間，P95 延遲與成本比較各次最小至最大值。區間不重疊才標示超出雜訊。任一側 N=1 時延遲與成本雜訊未評估。"
LOW = "lower_is_better"


class Definition(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    version: Literal["pareto@1"]
    evaluation: Literal["kb", "chain", "research"]
    split: Literal["dev", "test", "all"]
    quality: str = Field(min_length=1, pattern=r"^[A-Za-z0-9_.]+$")
    direction: Literal["higher_is_better", "lower_is_better"]


@dataclass
class Dimension:
    point: float
    bounds: tuple[float, float] | None


@dataclass
class Configuration:
    label: str
    runs: list[str]
    N: int
    repetition: str
    dimensions: dict[str, Dimension]
    bootstrapSeed: int
    dominatedBy: dict[str, dict[str, str]] = field(default_factory=dict)
    ties: list[str] = field(default_factory=list)
    onFrontier: bool = True
    status: str = "前沿"


def compare(configs: list[Configuration], direction: str) -> None:
    for b in configs:
        outside = False
        unknown = False
        for a in configs:
            if a is b:
                continue
            deltas = {
                name: (v.point - b.dimensions[name].point)
                * (1 if name == "quality" and direction != LOW else -1)
                for name, v in a.dimensions.items()
            }
            if not any(deltas.values()):
                b.ties.append(a.label)
                continue
            if min(deltas.values()) < 0:
                continue
            noise = {}
            for key, delta in deltas.items():
                left, right = a.dimensions[key].bounds, b.dimensions[key].bounds
                if left is None or right is None or (key != "quality" and min(a.N, b.N) == 1):
                    noise[key] = "未評估雜訊"
                    unknown |= delta > 0
                elif left[1] < right[0] or right[1] < left[0]:
                    noise[key] = "超出雜訊"
                    outside |= delta > 0
                else:
                    noise[key] = "雜訊內"
            b.dominatedBy[a.label] = noise
        if b.dominatedBy:
            b.onFrontier = False
            b.status = (
                "被支配（至少一維超出雜訊）"
                if outside
                else ("被支配（雜訊未完整評估）" if unknown else "被支配（差異在雜訊內）")
            )


def load(inputs: list[list[str]], definition: Definition) -> dict[str, Group]:
    if len(inputs) < 2:
        raise InputError("at least two configurations required")
    seen: set[Path] = set()
    run_ids: set[str] = set()
    groups: dict[str, Group] = {}
    for spec in inputs:
        label, *paths = spec
        if not paths or label in groups or not re.fullmatch(r"[\w.-]{1,64}", label):
            raise InputError("expected a unique configuration label and runs")
        items = []
        for path in paths:
            for file in discover([Path(path)]):
                if file in seen:
                    raise InputError(f"{file}: duplicate run")
                seen.add(file)
                item = read_run(file)
                run_id = getattr(item.run, "evaluationRunId", None)
                if isinstance(run_id, str) and run_id:
                    if run_id in run_ids:
                        raise InputError(f"{item.name}: duplicate evaluationRunId")
                    run_ids.add(run_id)
                if item.kind != definition.evaluation:
                    raise InputError(f"{item.name}: evaluation mismatch")
                if any(
                    row.status != "completed"
                    for row in (
                        item.run.observations
                        if isinstance(item.run, ResearchRun)
                        else item.run.results
                    )
                ):
                    raise InputError(f"{item.name}: not publishable")
                issues = check(item).differences
                if issues:
                    raise InputError(f"{item.name}: parity: {issues[0]}")
                items.append(item)
        current = group(items)
        if groups:
            ref = next(iter(groups.values()))
            align(ref, current)
            if ref.first.splits != current.first.splits:
                raise InputError(f"{label}: caseId / split mismatch")
        if definition.evaluation == "research":
            if definition.split != "all":
                raise InputError("research requires split=all")
        elif not definition.quality.startswith(definition.split + "."):
            raise InputError("quality must belong to the configured split")
        if any(definition.quality not in u.ratios for u in current.runs):
            raise InputError(f"{label}: quality must be a supported ratio")
        groups[label] = current
    return groups


def spread(values: list[float]) -> Dimension:
    middle = percentile(values, 0.5)
    if middle is None:
        raise InputError("empty population")
    return Dimension(middle, (min(values), max(values)))


def collect(
    groups: dict[str, Group], definition: Definition, sampling: Sampling, override: Snapshot | None
) -> tuple[list[Configuration], list[str], dict[str, str | None]]:
    excluded: list[str] = []
    tables: dict[str, str | None] = {}
    origins: list[str] = []
    configs = []
    for label, g in groups.items():
        metric = measure(g, None, definition.quality, sampling)
        quality = metric.baseline
        if quality.point is None:
            raise InputError(f"{label}: quality has no scorable population")
        latencies = []
        costs = []
        for unit in g.runs:
            item = unit.item
            source = f"{label} / {item.name}"
            data = rows(item, definition.split)
            times = (
                [o.latencyMs for o in item.run.observations]
                if isinstance(item.run, ResearchRun)
                else [
                    r.latencyMs
                    for r in item.run.results
                    if definition.split == "all" or r.split == definition.split
                ]
            )
            tail = percentile(times, 0.95)
            if tail is None:
                raise InputError(f"{source}: no completed cases")
            latencies.append(tail)
            table = override or snapshot(item)
            if table is not None:
                tables[table.sha256] = table.currency
                origins.append(f"{source}，{table.sha256}")
            if item.run.usageSummary is None or table is None:
                excluded.append(f"{source} 未記錄用量")
                continue
            usage = GroupUsage.model_validate(group_usage(data, {p.key: p for p in table.entries}))
            cost = usage.subject.meanMicros
            if cost is None:
                excluded.append(
                    f"{source} 受測系統成本不完整（{usage.completeCases}/{usage.cases} 題完整）"
                )
            else:
                costs.append(cost)
        dimensions = {
            "quality": Dimension(quality.point, quality.interval.ci95),
            "latencyP95Ms": spread(latencies),
        }
        if len(costs) == len(g.runs):
            dimensions["meanSubjectMicros"] = spread(costs)
        n = len(g.runs)
        configs.append(
            Configuration(
                label, g.names, n, "單次或重複不足" if n < 3 else "含重複", dimensions, metric.seed
            )
        )
    if len(tables) > 1:
        excluded.extend("單價表雜湊不同，" + s for s in origins)
    if excluded:
        for config in configs:
            config.dimensions.pop("meanSubjectMicros", None)
    return configs, excluded, tables


def markdown(
    configs: list[Configuration],
    definition: Definition,
    excluded: list[str],
    tables: dict[str, str | None],
    repriced: bool,
) -> str:
    lines = [
        "# Pareto 前沿",
        "",
        NOTICE,
        "",
        NOISE,
        "",
        "幣別與單價表 SHA-256"
        + ("（統一重新計價）" if repriced else "")
        + "："
        + (
            "、".join(f"{currency or '未設定'} / {digest}" for digest, currency in tables.items())
            or "未記錄"
        ),
        "",
        "成本維度未納入，以下採品質與延遲兩維。"
        if excluded
        else "採品質、延遲與受測系統成本三維。",
        *["- " + s for s in excluded],
        "",
        f"品質指標為 {definition.quality}（{'越低越好' if definition.direction == LOW else '越高越好'}）。延遲與成本越低越好。",
        "",
        "| 配置 | N | 品質 [95% 區間] | P95 延遲 ms [範圍] | 每題平均成本 micro [範圍] | 結果 |",
        "|---|---:|---|---|---|---|",
    ]
    for config in configs:
        values = []
        for d in config.dimensions.values():
            bounds = f"{d.bounds[0]:.6g}, {d.bounds[1]:.6g}" if d.bounds else "未評估"
            values.append(f"{d.point:.6g} [{bounds}]")
        if excluded:
            values.append("未納入")
        lines.append(
            f"| {config.label} | {config.N}（{config.repetition}） | "
            + " | ".join(values)
            + f" | {config.status} |"
        )
    for config in configs:
        lines.extend(["", f"## {config.label}", "", "、".join(config.runs)])
        if config.ties:
            lines.append("點值相同：" + "、".join(config.ties))
        for label, noise in config.dominatedBy.items():
            lines.append(f"- 受 {label} 支配，" + "、".join(f"{k} {v}" for k, v in noise.items()))
    return safe_report("\n".join(lines) + "\n")


def publish(out: Path, contents: dict[str, str], protected: set[Path]) -> None:
    directory = safe_path(out)
    targets = [directory / name for name in contents]
    if any(
        p.is_symlink() or safe_path(p) in protected or (p.exists() and not p.is_file())
        for p in targets
    ):
        raise InputError("unsafe report destination")
    directory.mkdir(parents=True, exist_ok=True)
    # Stage in the output directory so Windows inherits its permissions. A private
    # temporary directory is suitable for backups but not for published files.
    staged: dict[Path, Path] = {}
    with TemporaryDirectory(dir=directory) as temp:
        backups = Path(temp)
        try:
            for path in targets:
                with NamedTemporaryFile(
                    dir=directory, prefix="." + path.name + ".", delete=False
                ) as file:
                    staged[path] = Path(file.name)
                    file.write(contents[path.name].encode("utf-8"))
                    file.flush()
                    os.fsync(file.fileno())
                if path.exists():
                    (backups / path.name).write_bytes(path.read_bytes())
            for path, source in staged.items():
                os.replace(source, path)
        except (OSError, KeyboardInterrupt):
            for path, source in staged.items():
                if not source.exists():
                    backup = backups / path.name
                    if backup.exists():
                        os.replace(backup, path)
                    else:
                        path.unlink(missing_ok=True)
            raise
        finally:
            for source in staged.values():
                source.unlink(missing_ok=True)


def pareto(
    inputs: list[list[str]],
    definition_path: Path,
    out: Path,
    sampling: Sampling,
    prices: Path | None,
) -> int:
    definition_path = safe_path(definition_path)
    protected = {definition_path}
    try:
        definition = Definition.model_validate_json(definition_path.read_bytes())
    except ValidationError as exc:
        raise InputError(validation_message(definition_path, exc)) from exc
    override = None
    if prices:
        prices = safe_path(prices)
        protected.add(prices)
        try:
            override = Snapshot.from_entries(
                TypeAdapter(list[Price]).validate_json(prices.read_bytes())
            )
        except ValidationError as exc:
            raise InputError(validation_message(prices, exc)) from exc
    groups = load(inputs, definition)
    for g in groups.values():
        for u in g.runs:
            protected.update([u.item.path, u.item.provenance_path])
    configs, excluded, tables = collect(groups, definition, sampling, override)
    compare(configs, definition.direction)
    first = next(iter(groups.values())).first.item
    report = dict(
        notice=NOTICE,
        noise=NOISE,
        priceTables=tables,
        repriced=override is not None,
        costIncluded=not excluded,
        costExclusions=excluded,
        definition=definition.model_dump(),
        datasetVersion=first.provenance.datasetVersion,
        datasetSha256=dataset_hash(first),
        bootstrapDraws=sampling.draws,
        configurations=[asdict(config) for config in configs],
    )
    publish(
        out,
        {
            "pareto.json": safe_report(
                json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
            ),
            "pareto.md": markdown(configs, definition, excluded, tables, override is not None),
        },
        protected,
    )
    return 0
