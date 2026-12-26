"""Group repeated executions and align evaluation units without exposing their text."""

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from .chain import ChainRun
from .models import KBRun, ResearchRun
from .reader import InputError, LoadedRun, discover, read_run, require_publishable_lexical
from .repeatability import identity as kb_identity
from .units import Units, extract

CHAIN_FIELDS = (
    "datasetVersion",
    "metricDefinitionVersion",
    "mode",
    "corpusVersion",
    "orderFixtureVersion",
    "graphId",
    "intentPromptVersion",
    "policyPromptVersion",
    "orderRequestPromptVersion",
    "embeddingModel",
    "embeddingSpaceId",
    "rerankModel",
    "generationTemperature",
    "generationModel",
    "generationModels",
    "observedProviderModels",
    "thinkingEnabled",
    "llmProvider",
    "llmEndpointHost",
    "judgeModel",
    "thresholdVersion",
    "configVersion",
)
# Recorded research provenance uses llmProvider. Endpoint (llmEndpointHost) and
# thinking (thinkingEnabled) are absent on all three historical arms; never infer them.
RESEARCH_FIELDS = (
    "datasetVersion",
    "runnerVersion",
    "ranking",
    "rerankEnabled",
    "citationGuardEnabled",
    "plannerModel",
    "synthesisModel",
    "generationModels",
    "observedProviderModels",
    "thinkingEnabled",
    "llmProvider",
    "llmEndpointHost",
    "rerankModel",
    "configVersion",
)


def dataset_hash(item: LoadedRun) -> str | None:
    digest = getattr(item.run, "datasetSha256", None)
    recorded = item.provenance.datasetSha256
    if digest is not None and (
        not isinstance(digest, str) or not digest or (recorded is not None and digest != recorded)
    ):
        raise InputError(f"{item.name}: datasetSha256 {digest} vs {recorded}")
    return digest or recorded


def identity(item: LoadedRun) -> dict[str, object]:
    run = item.run
    fields = item.provenance.model_dump(exclude_unset=True)
    if isinstance(run, KBRun):
        result: dict[str, object] = dict(kb_identity(item))
        result.update(
            {
                k: v
                for k, v in fields.items()
                if k
                not in {
                    "date",
                    "runCount",
                    "lexicalByStrategy",
                    "priceTable",
                    "priceTablesByRanking",
                }
            }
        )
        if run.lexical:
            result.update(
                run.lexical.model_dump(
                    exclude={"lexicalCoverage", "lexicalDegradations", "lexicalDegradationCount"}
                )
            )
    else:
        if isinstance(run, ChainRun):
            names: tuple[str, ...] = CHAIN_FIELDS
            fields.update(mode=run.mode, metricDefinitionVersion=run.metricDefinitionVersion)
        else:
            names = RESEARCH_FIELDS
            fields.update(ranking=run.ranking, runnerVersion=run.runnerVersion)
            for name, enabled in (
                ("rerankEnabled", run.summary.rerank is not None),
                ("citationGuardEnabled", run.summary.citationGuard is not None),
            ):
                fields[name] = getattr(run, name, fields.get(name, enabled))
        result = {k: fields[k] for k in names if k in fields}
    if digest := dataset_hash(item):
        result["datasetSha256"] = digest
    return result


def key(item: LoadedRun) -> str:
    return item.run.strategy if isinstance(item.run, KBRun) else item.kind


@dataclass
class Group:
    runs: list[Units]

    @property
    def first(self) -> Units:
        return self.runs[0]

    @property
    def names(self) -> list[str]:
        return [r.item.name for r in self.runs]

    def info(self) -> dict[str, object]:
        item = self.first.item
        run = item.run
        n = len(self.runs)
        return dict(
            runs=self.names,
            N=n,
            label=f"含重複（N={n}）" if n >= 3 else "單次或重複不足",
            datasetVersion=item.provenance.datasetVersion,
            datasetSha256=dataset_hash(item),
            arm=run.ranking if isinstance(run, ResearchRun) else key(item),
        )


def group(items: list[LoadedRun]) -> Group:
    first = items[0]
    ref = identity(first)
    units: list[Units] = []
    missing = object()
    for item in items:
        run = item.run
        require_publishable_lexical(item)
        if (
            isinstance(run, KBRun)
            and (run.status != "completed" or run.failedCases)
            or isinstance(run, ChainRun)
            and not run.publishable
        ):
            raise InputError(f"{item.name}: not publishable")
        current = identity(item)
        differing = sorted(
            k for k in ref.keys() | current.keys() if ref.get(k, missing) != current.get(k, missing)
        )
        if key(first) != key(item) or differing:
            raise InputError(
                f"{first.name} vs {item.name}: execution identity differs: {differing}"
            )
        data = extract(item)
        if not data.rows or units and data.splits != units[0].splits:
            raise InputError(f"{item.name}: missing or mismatched results.caseId / split")
        units.append(data)
    return Group(units)


def load_groups(paths: list[Path]) -> dict[str, Group]:
    items: dict[str, list[LoadedRun]] = {}
    seen: set[Path] = set()
    for path in paths:
        for file in discover([path]):
            if file in seen:
                raise InputError(f"{file}: duplicate run")
            seen.add(file)
            item = read_run(file)
            items.setdefault(key(item), []).append(item)
    if not items or len({v[0].kind for v in items.values()}) != 1:
        raise InputError("one evaluation type required")
    return {k: group(v) for k, v in sorted(items.items())}


def align(left: Group, right: Group, historical: bool = False) -> dict[str, object]:
    a, b = left.first, right.first
    x, y = a.item, b.item
    if x.kind != y.kind or x.versions != y.versions:
        raise InputError(f"evaluation or datasetVersion mismatch: {x.versions} vs {y.versions}")
    if (
        isinstance(x.run, ChainRun)
        and isinstance(y.run, ChainRun)
        and x.run.metricDefinitionVersion != y.run.metricDefinitionVersion
    ):
        raise InputError(f"{x.name} vs {y.name}: metricDefinitionVersion mismatch")
    ah, bh = dataset_hash(x), dataset_hash(y)
    if ah != bh and (not historical or (ah and bh)):
        raise InputError(f"datasetSha256 mismatch: {ah} vs {bh}")
    common = a.splits.keys() & b.splits.keys()
    if not common or any(a.splits[i] != b.splits[i] for i in common):
        raise InputError("empty intersection or inconsistent split")
    # Pre-hash KB recordings still carry the original questions. Check these in memory.
    if isinstance(x.run, KBRun) and isinstance(y.run, KBRun) and (not ah or not bh):

        def inputs(run: KBRun) -> dict[str, tuple[str, object]]:
            return {
                c.caseId: (c.expectedKind, getattr(c, "question", None))
                for c in run.results
                if c.caseId in common
            }

        if inputs(x.run) != inputs(y.run) or (
            bool(ah) != bool(bh)
            and (
                a.splits != b.splits
                or any(not isinstance(q, str) or not q for _, q in inputs(x.run).values())
            )
        ):
            raise InputError(f"datasetSha256 {ah} vs {bh}: legacy question mismatch")
    elif bool(ah) != bool(bh):
        raise InputError(f"datasetSha256 mismatch: {ah} vs {bh}")
    return dict(
        baselineOnly=sorted(a.splits.keys() - common),
        candidateOnly=sorted(b.splits.keys() - common),
        common=len(common),
        hashCheck="matched" if ah and bh else "雜湊未完整記錄，無法驗證完整資料集",
    )


def map_groups(
    base: dict[str, Group], changed: dict[str, Group], mapping: list[str] | None
) -> dict[str, Group]:
    """Key baseline groups by explicitly selected candidate strategy."""
    if not mapping:
        if base.keys() != changed.keys():
            raise InputError("mismatched evaluation or strategies: explicit --mapping required")
        return base
    mapped: dict[str, Group] = {}
    used: set[str] = set()
    for spec in mapping:
        source, _, target = spec.partition(":")
        if (
            (source, target)
            not in {
                ("vector_only", "hybrid"),
                ("vector_rerank", "hybrid_rerank"),
                ("vector_only", "bm25_only"),
            }
            or source not in base
            or target not in changed
            or target in mapped
        ):
            raise InputError(f"invalid --mapping {spec}")
        left, right = base[source], changed[target]
        align(left, right)
        a, b = identity(left.first.item), identity(right.first.item)
        derived = {
            "thresholdVersion",
            "configVersion",
            "fusion",
            "bm25",
            "tokenizerVersion",
            "lexicalDegradation",
        }
        missing = object()
        differences = sorted(
            k for k in (a.keys() | b.keys()) - derived if a.get(k, missing) != b.get(k, missing)
        )
        if differences:
            raise InputError(f"execution identity differs: {differences}")
        if (
            a.get("datasetVersion") != "kb-eval-v2"
            or a.get("datasetSha256")
            != "d5bbc21529c931dd6536dc0cbc842448b564bc31e3f3873e56e141c71f05af6d"
        ):
            raise InputError(
                f"frozen datasetSha256 required: {a.get('datasetSha256')} vs {b.get('datasetSha256')}"
            )

        def population(u: Units) -> dict[str, object]:
            run = u.item.run
            assert isinstance(run, KBRun)
            return {
                c.caseId: (c.split, c.expectedKind, c.origin, sorted(c.tags)) for c in run.results
            }

        # Bind both results and provenance to the three publishable, pre-existing repeats.
        fingerprints = json.loads(Path(__file__).with_name("kb-hybrid-baselines.json").read_bytes())
        for unit in left.runs:
            item = unit.item
            digest = hashlib.sha256()
            for path in (item.path, item.provenance_path):
                digest.update(path.read_text(encoding="utf-8").encode())
            if fingerprints.get(getattr(item.run, "evaluationRunId", None)) != digest.hexdigest():
                raise InputError(f"{item.name}: baseline fingerprint mismatch")
        expected = population(left.first)
        if len(expected) != 90 or any(population(u) != expected for u in left.runs + right.runs):
            raise InputError("frozen case population or stratum mismatch")
        for side in (left, right):
            ids = [getattr(u.item.run, "evaluationRunId", None) for u in side.runs]
            if not all(ids) or len(set(ids)) != len(ids):
                raise InputError("missing or duplicate evaluationRunId")
        used.add(source)
        mapped[target] = left
    if used != base.keys() or mapped.keys() != changed.keys():
        raise InputError("incomplete --mapping")
    return mapped
