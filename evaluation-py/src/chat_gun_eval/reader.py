"""Read only explicitly selected run files/directories. No repository-wide discovery."""

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from pydantic import ValidationError

from .chain import ChainProvenance, ChainRun
from .models import KBRun, Provenance, ResearchRun


class InputError(ValueError):
    """Invalid local input, with filename and field path in its message."""


def safe_path(path: Path) -> Path:
    resolved = path.resolve()
    if any(part.startswith(".env") for part in (*path.parts, *resolved.parts)):
        raise InputError(f"{path}: environment files are not inputs or outputs")
    return resolved


def validation_message(path: Path, error: ValidationError) -> str:
    return "\n".join(
        f"{path}: {'.'.join(str(p) for p in item['loc']) or '<root>'}: {item['msg']}"
        + (
            f" (unknown value {item['input']!r})"
            if item["type"] == "literal_error"
            and isinstance(item.get("input"), str)
            and item["input"].isidentifier()
            and len(item["input"]) < 64
            else ""
        )
        for item in error.errors(include_url=False)
    )


@dataclass(frozen=True)
class LoadedRun:
    path: Path
    provenance_path: Path
    kind: Literal["kb", "research", "chain"]
    run: KBRun | ResearchRun | ChainRun
    provenance: Provenance

    @property
    def name(self) -> str:
        return f"{self.path.parent.name}/{self.path.name}"

    @property
    def versions(self) -> tuple[str, str | None]:
        return (
            self.provenance.datasetVersion,
            self.provenance.corpusVersion if self.kind == "kb" else None,
        )


def require_publishable_lexical(item: LoadedRun) -> None:
    run = item.run
    if not isinstance(run, KBRun):
        return
    external = getattr(item.provenance, "lexicalByStrategy", {}).get(run.strategy)
    if (
        run.calibration
        or any(
            info
            and (
                info.lexicalDegradationCount
                or info.lexicalDegradations
                or info.lexicalCoverage != 1
            )
            for info in (external, run.lexical)
        )
        or any(case.lexical and case.lexical.lexicalDegradation for case in run.results)
    ):
        raise InputError(f"{item.name}: lexical degradation or calibration, not publishable")
    if run.strategy in ("bm25_only", "hybrid", "hybrid_rerank"):
        if (
            not run.lexical
            or run.lexical != external
            or run.lexical.fusion.strategy != run.strategy
        ):
            raise InputError(f"{item.name}: missing or mismatched lexical provenance")
        if (
            run.status != "completed"
            or run.failedCases
            or any(r.status != "completed" for r in run.results)
        ):
            raise InputError(f"{item.name}: incomplete lexical run")


def read_run(path: Path, *, summary_only: bool = False) -> LoadedRun:
    path = safe_path(path)
    provenance_path = safe_path(path.parent / "provenance.json")
    try:
        raw = path.read_text(encoding="utf-8")
        shape = json.loads(raw)
        if not isinstance(shape, dict):
            raise InputError(f"{path}: <root>: expected an object")
        if summary_only:
            # Legacy gates consume the envelope only, never interpret per-case scores.
            shape["results"] = []
            raw = json.dumps(shape)
        try:
            if path.name == "run.json":
                run: KBRun | ResearchRun | ChainRun = ChainRun.model_validate_json(raw)
                kind: Literal["kb", "research", "chain"] = "chain"
            elif "strategy" in shape:
                run = KBRun.model_validate_json(raw)
                kind = "kb"
            elif "evaluationRunId" in shape and "mode" in shape:
                run = ChainRun.model_validate_json(raw)
                kind = "chain"
            elif "runnerVersion" in shape:
                run = ResearchRun.model_validate_json(raw)
                kind = "research"
            else:
                raise InputError(f"{path}: <root>: missing strategy or runnerVersion")
        except ValidationError as error:
            raise InputError(validation_message(path, error)) from error
        try:
            provenance = (ChainProvenance if kind == "chain" else Provenance).model_validate_json(
                provenance_path.read_text(encoding="utf-8")
            )
        except ValidationError as error:
            raise InputError(validation_message(provenance_path, error)) from error
        if (
            isinstance(run, ChainRun)
            and isinstance(provenance, ChainProvenance)
            and run.mode != provenance.mode
        ):
            raise InputError(f"{provenance_path}: mode: differs from run")
        if kind == "kb" and provenance.corpusVersion is None:
            raise InputError(f"{provenance_path}: corpusVersion: required for kb runs")
        if run.datasetVersion is not None and run.datasetVersion != provenance.datasetVersion:
            raise InputError(f"{path}: datasetVersion: differs from {provenance_path}")
        return LoadedRun(path, provenance_path, kind, run, provenance)
    except (OSError, json.JSONDecodeError) as error:
        raise InputError(f"{path}: <root>: {error}") from error


def discover(paths: list[Path]) -> list[Path]:
    """Only run-*.json in each selected directory or its immediate run directories."""
    found: list[Path] = []
    for path in paths:
        path = safe_path(path)
        if path.is_file():
            found.append(path)
        elif path.is_dir():
            # Other commerce suites also write run.json, with a different contract.
            for candidate in sorted([*path.glob("run.json"), *path.glob("*/run.json")]):
                try:
                    shape = json.loads(safe_path(candidate).read_bytes())
                except ValueError as error:
                    raise InputError(f"{candidate}: invalid JSON") from error
                if isinstance(shape, dict) and (
                    "evaluationRunId" in shape or "mode" in shape or "provenance" not in shape
                ):
                    found.append(candidate)
            found.extend(sorted(path.glob("run-*.json")))
            found.extend(sorted(path.glob("*/run-*.json")))
        else:
            raise InputError(f"{path}: path does not exist")
    result = list(dict.fromkeys(safe_path(path) for path in found))
    if not result:
        raise InputError("No run-*.json found in the specified paths")
    return result
