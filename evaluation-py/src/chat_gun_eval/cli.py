"""Offline local-file CLI. Installation may use uv; execution never needs a network."""

import argparse
import sys
from pathlib import Path

from .bootstrap import Sampling
from .gate import DEFAULT_THRESHOLDS, gate
from .pareto import pareto
from .parity import check
from .reader import InputError, discover, read_run
from .repeatability import repeatability
from .report import atomic_write, compare
from .slices import slices
from .statistics import statistics


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="chat-gun-eval")
    commands = parser.add_subparsers(dest="command", required=True)
    parity = commands.add_parser("parity", help="Recompute every summary leaf in selected runs")
    parity.add_argument("paths", type=Path, nargs="+")
    comparison = commands.add_parser("compare", help="Compare two or more selected runs")
    comparison.add_argument("paths", type=Path, nargs="+")
    comparison.add_argument("--allow-cross-version", action="store_true")
    comparison.add_argument(
        "--beijing-gate",
        action="store_true",
        help="Include the Beijing C1 quality gate reporting context",
    )
    comparison.add_argument("--output", type=Path, required=True)
    gating = commands.add_parser("gate", help="Apply versioned thresholds to two run directories")
    gating.add_argument(
        "--expected-model",
        default="qwen3.5-flash",
        help="Expected generation model for this candidate",
    )
    gating.add_argument("baseline", type=Path)
    gating.add_argument("candidate", type=Path)
    gating.add_argument("--extra-baseline", type=Path, action="append")
    gating.add_argument("--extra-candidate", type=Path, action="append")
    gating.add_argument("--seed", type=int)
    gating.add_argument("--historical", action="store_true")
    gating.add_argument("--thresholds", type=Path, default=DEFAULT_THRESHOLDS)
    gating.add_argument("--output", type=Path, required=True)
    repeated = commands.add_parser(
        "repeatability", help="Report observed noise across repeated kb-eval runs"
    )
    repeated.add_argument("paths", type=Path, nargs="+")
    repeated.add_argument("--thresholds", type=Path, default=None)
    repeated.add_argument("--output", type=Path, required=True)
    summary = commands.add_parser("stats")
    summary.add_argument("paths", type=Path, nargs="+")
    paired = commands.add_parser("paired")
    paired.add_argument("--baseline", type=Path, nargs="+", required=True)
    paired.add_argument("--candidate", type=Path, nargs="+", required=True)
    for command in (paired, gating):
        command.add_argument("--mapping", action="append", metavar="BASELINE:CANDIDATE")
    for command in (summary, paired):
        command.add_argument("--output", type=Path, required=True)
        command.add_argument("--seed", type=int)
        command.add_argument("--draws", type=int, default=10_000)
        command.add_argument("--historical", action="store_true")
    frontier = commands.add_parser("pareto", help="Report the quality, latency and cost frontier")
    frontier.add_argument(
        "--config", nargs="+", action="append", required=True, metavar="LABEL_OR_RUN"
    )
    frontier.add_argument("--definition", type=Path, required=True)
    frontier.add_argument("--output", type=Path, required=True)
    frontier.add_argument("--price-table", type=Path)
    frontier.add_argument("--seed", type=int)
    sliced = commands.add_parser("slices", help="Report paired kb-eval intervals by design stratum")
    sliced.add_argument("--baseline", type=Path, nargs="+", required=True)
    sliced.add_argument("--candidate", type=Path, nargs="+", required=True)
    sliced.add_argument("--mapping", action="append", metavar="BASELINE:CANDIDATE")
    sliced.add_argument("--output", type=Path, required=True, help="New report directory")
    sliced.add_argument("--seed", type=int)
    sliced.add_argument("--draws", type=int, default=10_000)
    sliced.add_argument("--min-n", type=int, default=30)
    args = parser.parse_args(argv)
    try:
        if args.command == "pareto":
            return pareto(
                args.config,
                args.definition,
                args.output,
                Sampling(seed=args.seed),
                args.price_table,
            )
        if args.command == "slices":
            return slices(
                args.baseline,
                args.candidate,
                args.output,
                Sampling(args.draws, args.seed),
                args.min_n,
                args.mapping,
            )
        if args.command in ("stats", "paired"):
            return statistics(
                args.paths if args.command == "stats" else args.baseline,
                None if args.command == "stats" else args.candidate,
                args.output,
                Sampling(args.draws, args.seed),
                args.historical,
                getattr(args, "mapping", None),
            )
        if args.command == "repeatability":
            return repeatability(args.paths, args.output, args.thresholds)
        if args.command == "gate":
            return gate(
                args.baseline,
                args.candidate,
                args.thresholds,
                args.output,
                args.expected_model,
                args.extra_baseline,
                args.extra_candidate,
                Sampling(seed=args.seed),
                args.historical,
                args.mapping,
            )
        runs = [read_run(p) for p in discover(args.paths)]
        if args.command == "compare":
            report = compare(
                runs, allow_cross_version=args.allow_cross_version, beijing_gate=args.beijing_gate
            )
            atomic_write(
                args.output, report, [p for r in runs for p in (r.path, r.provenance_path)]
            )
            print(f"Wrote {args.output}")
            return 0
        failed = 0
        for run in runs:
            result = check(run)
            if result.differences:
                failed += 1
                for difference in result.differences:
                    print(f"{run.kind} {run.path}: {difference}", file=sys.stderr)
            else:
                suffix = (
                    f" (named legacy exception: {len(result.legacy_omissions)} absent subtrees)"
                    if result.legacy_omissions
                    else ""
                )
                print(f"PASS {run.kind} {run.name}{suffix}")
        print(f"parity: {len(runs) - failed} passed, {failed} failed, {len(runs)} runs")
        return 1 if failed else 0
    except (InputError, OSError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("Interrupted; no partial output report retained", file=sys.stderr)
        return 130
