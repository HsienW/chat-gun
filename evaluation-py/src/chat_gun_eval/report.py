"""Deterministic comparison of all summary leaves; never print question/answer/evidence."""

import os
import re
import tempfile
from pathlib import Path

from pydantic import JsonValue

from . import chain
from .models import KBCompleted, KBRun, json_object
from .parity import recorded
from .reader import InputError, LoadedRun, require_publishable_lexical, safe_path

NOTICE = "評測 endpoint 為北京，非部署區域；新加坡相容性與成本由 demo-predeploy-cost-and-packaging 驗證。"

PROVENANCE_FIELDS = (
    "datasetVersion",
    "corpusVersion",
    "datasetSha256",
    "split",
    "embeddingModel",
    "embeddingSpaceId",
    "rerankModel",
    "generationModel",
    "judgeModel",
    "plannerModel",
    "synthesisModel",
    "llmProvider",
    "generationProvider",
    "configuredGenerationModel",
    "actualGenerationModel",
    "generationThinkingEnabled",
    "thinkingEnabled",
    "generationEndpointHost",
    "endpointHost",
    "answerPromptVersion",
    "judgePromptVersion",
    "thresholdVersion",
    "configVersion",
    "runnerVersion",
    "runCount",
    "date",
)


def leaves(value: JsonValue, prefix: str = "") -> dict[str, JsonValue]:
    if isinstance(value, dict):
        return {
            p: leaf
            for key in sorted(value)
            for p, leaf in leaves(value[key], f"{prefix}.{key}" if prefix else key).items()
        }
    if isinstance(value, list):
        return {
            p: leaf
            for i, item in enumerate(value)
            for p, leaf in leaves(item, f"{prefix}[{i}]").items()
        }
    return {prefix: value}


def safe_report(content: str) -> str:
    if re.search(r"[a-z][a-z0-9+.-]*://|\bsk-[a-z0-9_-]{12,}", content, re.I):
        raise InputError("report contains a URL or credential; output suppressed")
    return content


def cell(value: JsonValue) -> str:
    if value is None:
        return "null"
    if isinstance(value, float):
        return f"{value:.9f}"
    return str(value).replace("|", r"\|").replace("\r", r"\r").replace("\n", r"\n")


def sample_size(loaded: LoadedRun, metric: str) -> int:
    """Metric populations mirror TS summarize/report.ts sampleSize and summarizeRun."""
    parts = metric.split(".")
    if isinstance(loaded.run, KBRun):
        split, key = parts[:2]
        cases = [r for r in loaded.run.results if split == "all" or r.split == split]
        completed = [r for r in cases if isinstance(r, KBCompleted)]
        answerable = [r for r in completed if r.expectedKind == "answerable"]
        answered = [r for r in answerable if not r.abstained]
        if key in {"recallAt5", "mrr", "falseAbstentionRate"}:
            return len(answerable)
        if key == "citationAccuracy":
            return len(answered)
        if key == "faithfulness":
            return sum(r.faithfulness is not None for r in answered)
        if key == "abstentionAccuracy":
            return sum(r.expectedKind == "abstain" for r in completed)
        if key.startswith("latency"):
            return len(completed)
        if key.startswith("retrieval"):
            return sum(
                r.stageLatency is not None
                and (
                    (
                        r.stageLatency.embedding.status == "completed"
                        and r.stageLatency.recall.status == "completed"
                    )
                    or (
                        r.stageLatency.lexical_recall is not None
                        and r.stageLatency.lexical_recall.status == "completed"
                    )
                )
                for r in completed
            )
        if key == "stageLatency" and parts[-1] in {"p50Ms", "p95Ms"}:
            return sum(
                r.stageLatency is not None
                and getattr(getattr(r.stageLatency, parts[2]), "status", None) == "completed"
                for r in cases
            )
        return len(cases)
    if isinstance(loaded.run, chain.ChainRun):
        return chain.sample_size(loaded.run, parts[0], parts[1])
    summary = recorded(loaded)
    # Rate and latency structures explicitly carry their own denominator n.
    current: JsonValue = summary
    for part in parts[:-1]:
        if not isinstance(current, dict) or part not in current:
            break
        current = current[part]
    if isinstance(current, dict) and isinstance(current.get("n"), int):
        n = current["n"]
        assert isinstance(n, int)
        return n
    observations = loaded.run.observations
    completed_research = [o for o in observations if o.status == "completed"]
    if metric.startswith("citation.answerable"):
        return sum(o.category == "answerable" for o in completed_research)
    if metric.startswith("routing."):
        return len(completed_research)
    if metric.startswith("rerank."):
        return sum(o.rerank is not None for o in completed_research)
    if metric.startswith("citationGuard."):
        return sum(o.citationGuard is not None for o in completed_research)
    return len(observations)


def compare(
    runs: list[LoadedRun], *, allow_cross_version: bool = False, beijing_gate: bool = False
) -> str:
    if len(runs) < 2:
        raise InputError("compare requires at least two runs")
    if len({r.kind for r in runs}) != 1:
        raise InputError("compare requires runs of the same evaluation type")
    if any(isinstance(r.run, chain.ChainRun) and not r.run.publishable for r in runs):
        raise InputError("chain run is not publishable")
    for item in runs:
        require_publishable_lexical(item)
    if any(isinstance(item.run, KBRun) and item.run.lexical for item in runs):
        raise InputError("use paired --mapping for lexical comparisons")
    cross = len({r.versions for r in runs}) != 1
    if cross and not allow_cross_version:
        raise InputError(
            "datasetVersion/corpusVersion differ: " + ", ".join(str(r.versions) for r in runs)
        )
    title = "# 評測比較" + (" — 跨資料集版本" if cross else "")
    lines = [
        title,
        "",
        "小樣本，一兩題的差異應視為雜訊。",
        "",
        "基準：第一個 run。n 為各指標實際計算的樣本母體；null 表示沒有可計算值。",
        "",
        "## Provenance",
        "",
        "| 欄位 | " + " | ".join(f"run {i + 1}" for i in range(len(runs))) + " |",
        "|---|" + "---|" * len(runs),
        "| run | " + " | ".join(cell(r.name) for r in runs) + " |",
    ]
    provenance = [
        json_object(r.provenance.model_dump(mode="json", exclude_unset=True)) for r in runs
    ]
    fields: tuple[str, ...] = PROVENANCE_FIELDS
    if runs[0].kind == "chain" or beijing_gate:
        fields += (
            "llmEndpointHost",
            "generationModels",
            "observedProviderModels",
            "observedProviderModelsStatus",
            "orderRequestPromptVersion",
        )
    if beijing_gate:
        lines[:0] = [
            NOTICE,
            "",
            "北京 CNY 計價。Faithfulness 未評估。kb-eval 基準為 qwen-plus，chain-eval 基準為 qwen3.7-plus。",
            "",
        ]
        if runs[0].kind == "kb":
            fields += ("chunkingPolicyVersion",)
    for key in fields:
        lines.append(
            "| "
            + key
            + " | "
            + " | ".join(cell(p[key]) if key in p else "未記錄" for p in provenance)
            + " |"
        )
    if runs[0].kind == "kb":
        for name in (
            "tokenizerVersion",
            "fusion",
            "lexicalCoverage",
            "lexicalDegradationCount",
            "lexical_recall",
        ):
            values = [
                "未量測"
                if isinstance(r.run, KBRun)
                and not r.run.lexical
                and not any(c.stageLatency and c.stageLatency.lexical_recall for c in r.run.results)
                else "未執行"
                for r in runs
            ]
            lines.append("| " + name + " | " + " | ".join(values) + " |")
    summaries = [leaves(recorded(r)) for r in runs]
    lines += [
        "",
        "## 指標",
        "",
        "| 指標／split | run | 值 | 相對基準差異 | n |",
        "|---|---|---|---|---|",
    ]
    for metric in sorted({k for summary in summaries for k in summary}):
        baseline = summaries[0].get(metric)
        for i, (run, summary) in enumerate(zip(runs, summaries, strict=True)):
            value = summary.get(metric)
            delta = (
                f"{value - baseline:+.9f}"
                if isinstance(value, (int, float))
                and not isinstance(value, bool)
                and isinstance(baseline, (int, float))
                and not isinstance(baseline, bool)
                else "—"
            )
            if beijing_gate and metric.endswith((".mrr", ".recallAt5")) and i and value != baseline:
                delta += "（檢索層差異）"
            shown = cell(value) if metric in summary else "未記錄"
            lines.append(
                f"| {cell(metric)} | run {i + 1} | {shown} | {delta} | {sample_size(run, metric)} |"
            )
    return safe_report("\n".join([*lines, ""]))


def atomic_write(path: Path, content: str, protected: list[Path] | None = None) -> None:
    path = safe_path(path)
    if path in {safe_path(p) for p in protected or []}:
        raise InputError(f"{path}: refusing to overwrite an input file")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            newline="\n",
            dir=path.parent,
            prefix="." + path.name + ".",
            delete=False,
        ) as file:
            temporary = Path(file.name)
            file.write(content)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
