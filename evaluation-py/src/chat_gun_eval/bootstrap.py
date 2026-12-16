"""Percentile bootstrap. Each row is one question (one whole case for chain)."""

import hashlib
import json
import random
from dataclasses import dataclass

from .kb import percentile

type Unit = tuple[float, float]
type Sample = list[Unit]


@dataclass(frozen=True)
class Sampling:
    draws: int = 10_000
    seed: int | None = None

    def for_metric(self, runs: list[str], path: str, version: str = "none") -> int:
        if self.seed is not None:
            return self.seed
        data = json.dumps([sorted(runs), path, version], separators=(",", ":")).encode()
        return int.from_bytes(hashlib.sha256(data).digest()[:8], "big")


def estimate(sample: Sample) -> float | None:
    total = sum(d for _, d in sample)
    return sum(x for x, _ in sample) / total if total else None


@dataclass(frozen=True)
class Interval:
    ci95: tuple[float, float] | None
    skipped: int
    unstable: bool


def bootstrap(base: Sample, candidate: Sample | None, seed: int, draws: int) -> list[Interval]:
    """Use one set of indices for both marginals and candidate minus baseline."""
    if draws < 0 or candidate is not None and len(base) != len(candidate):
        raise ValueError("invalid bootstrap size or unmatched pairs")
    rng = random.Random(seed)
    columns = [base] if candidate is None else [base, candidate]
    samples: list[list[float]] = [[] for _ in range(1 if candidate is None else 3)]
    if base and any(estimate(col) is not None for col in columns):
        indices = range(len(base))
        for _ in range(draws):
            selection = rng.choices(indices, k=len(base))
            values = [estimate([col[i] for i in selection]) for col in columns]
            for bucket, value in zip(samples, values):
                if value is not None:
                    bucket.append(value)
            if candidate is not None and values[0] is not None and values[1] is not None:
                samples[2].append(values[1] - values[0])
    return [interval(bucket, draws) for bucket in samples]


def interval(values: list[float], draws: int) -> Interval:
    low, high = percentile(values, 0.025), percentile(values, 0.975)
    skipped = draws - len(values)
    bounds = None if low is None or high is None else (low, high)
    return Interval(bounds, skipped, skipped * 20 > draws)
