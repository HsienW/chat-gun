"""Offline local-file CLI. Installation may use uv; execution never needs a network."""

import argparse
import sys
from pathlib import Path

from .gate import DEFAULT_THRESHOLDS, gate
from .parity import check
from .reader import InputError, discover, read_run
from .repeatability import repeatability
from .report import atomic_write, compare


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
    gating.add_argument("--thresholds", type=Path, default=DEFAULT_THRESHOLDS)
    gating.add_argument("--output", type=Path, required=True)
    repeated = commands.add_parser(
        "repeatability", help="Report observed noise across repeated kb-eval runs"
    )
    repeated.add_argument("paths", type=Path, nargs="+")
    repeated.add_argument("--thresholds", type=Path, default=None)
    repeated.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "repeatability":
            return repeatability(args.paths, args.output, args.thresholds)
        if args.command == "gate":
            return gate(
                args.baseline, args.candidate, args.thresholds, args.output, args.expected_model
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
