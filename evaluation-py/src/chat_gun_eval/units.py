"""Additive contributions from the existing scorers. Each row is a resampling unit."""

from dataclasses import dataclass

from . import chain, kb, research
from .bootstrap import Unit
from .models import KBRun, ResearchRun
from .parity import RATIO_LEAVES, recorded
from .reader import InputError, LoadedRun
from .report import leaves

type Metrics = dict[str, Unit]


@dataclass
class Units:
    item: LoadedRun
    splits: dict[str, str]
    rows: dict[str, Metrics]
    ratios: set[str]

    def ids(self, path: str) -> set[str]:
        split = "all" if self.item.kind == "research" else path.split(".")[0]
        if ".hand_authored." in path and isinstance(self.item.run, KBRun):
            parts = path.split(".")
            return {
                c.caseId
                for c in self.item.run.results
                if c.split == split
                and c.origin == "hand_authored"
                and (len(parts) == 3 or parts[2] in c.tags)
                and c.expectedKind == "answerable"
            }
        return {k for k, v in self.splits.items() if split == "all" or v == split}

    def contribution(self, key: str, path: str) -> Unit:
        metric = path if self.item.kind == "research" else path.split(".", 1)[1]
        if metric.startswith("hand_authored."):
            metric = metric.rsplit(".", 1)[1]
        return self.rows[key].get(metric, (0, 0))


def chain_metrics(run: chain.ChainRun, case: chain.Completed | chain.Failed) -> Metrics:
    row: Metrics = {}
    if isinstance(case, chain.Completed):
        # Each scored turn contributes to the denominator, but travels with its case.
        for turn in case.turns:
            single = case.model_copy(update={"turns": [turn]})
            summary = leaves(chain.summarize([single], run.mode, run.metricDefinitionVersion))
            for key, value in summary.items():
                if not isinstance(value, (int, float)):
                    continue
                total, weight = row.get(key, (0, 0))
                if key == "prohibitedOutcomeViolations":
                    row[key] = (total + value, 1)
                elif key.split(".")[-1] in RATIO_LEAVES:
                    row[key] = (total + value, weight + 1)
    return row


def extract(item: LoadedRun) -> Units:
    run = item.run
    rows: dict[str, Metrics] = {}
    splits: dict[str, str] = {}
    ratios = {p for p in leaves(recorded(item)) if p.split(".")[-1] in RATIO_LEAVES}
    if isinstance(run, ResearchRun):
        scores = {s.caseId: s for s in run.scores}
        if len(scores) != len(run.scores) or scores.keys() != {o.caseId for o in run.observations}:
            raise InputError(f"{item.name}: scores.caseId mismatch")
        for obs in run.observations:
            summary = leaves(research.summarize_run([obs], [scores[obs.caseId]]))
            row: Metrics = {}
            for p in ratios:
                if p in summary:
                    a, b = summary[p[:-4] + "passed"], summary[p[:-4] + "n"]
                    assert isinstance(a, int) and isinstance(b, int)
                    row[p] = (a, b)
            rows[obs.caseId] = row
            splits[obs.caseId] = "all"
        size = len(run.observations)
    else:
        size = len(run.results)
        if isinstance(run, KBRun):
            for case in run.results:
                rows[case.caseId] = {
                    k: (float(v), 1)
                    for k, v in kb.summarize([case]).items()
                    if k in RATIO_LEAVES and isinstance(v, (float, int))
                }
        else:
            for chain_case in run.results:
                rows[chain_case.caseId] = chain_metrics(run, chain_case)
        splits = {r.caseId: r.split for r in run.results}
    if len(rows) != size:
        raise InputError(f"{item.name}: duplicate caseId")
    return Units(item, splits, rows, ratios)
