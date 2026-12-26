"""Reconstruct amounts and distributions independently from per-response facts."""

import math
from collections.abc import Sequence
from decimal import Decimal

from .models import JsonObject, MeteredCase, ResearchRun, json_object
from .reader import InputError, LoadedRun
from .usage_models import Call, Price, Snapshot

type Prices = dict[tuple[str, str, str], Price]


def snapshot(item: LoadedRun) -> Snapshot | None:
    tables = item.provenance.priceTablesByRanking
    if isinstance(item.run, ResearchRun) and tables is not None:
        return tables.get(item.run.ranking)
    return item.provenance.priceTable


def price(call: Call, prices: Prices) -> tuple[str, int | None]:
    if call.inputTokens is None or call.outputTokens is None:
        return "unmeasured", None
    entry = prices.get(call.key)
    if not entry:
        return "unpriced", None
    # Integer arithmetic keeps all twelve price decimals until the single final ceiling.
    a, b = Decimal(entry.inputPerMillion).as_integer_ratio()
    c, d = Decimal(entry.outputPerMillion).as_integer_ratio()
    numerator = a * d * call.inputTokens + c * b * call.outputTokens
    return "priced", -(-numerator // (b * d))


def rows(item: LoadedRun, split: str) -> list[MeteredCase]:
    run = item.run
    if isinstance(run, ResearchRun):
        return list(run.observations)
    return [r for r in run.results if split == "all" or r.split == split]


def totals(calls: list[Call], failures: int, prices: Prices) -> dict[str, int]:
    amounts = [price(c, prices) for c in calls]
    return dict(
        calls=len(calls),
        observationFailures=failures,
        unmeasured=sum(s == "unmeasured" for s, _ in amounts),
        unpriced=sum(s == "unpriced" for s, _ in amounts),
        inputTokens=sum(c.inputTokens for c in calls if c.inputTokens is not None),
        outputTokens=sum(c.outputTokens for c in calls if c.outputTokens is not None),
        amountMicros=sum(a for _, a in amounts if a is not None),
    )


def group_usage(data: Sequence[MeteredCase], prices: Prices) -> JsonObject:
    subjects: list[Call] = []
    judges: list[Call] = []
    costs: list[int] = []
    sf = jf = 0
    for row in data:
        failures = row.observationFailures
        if row.usage is None or failures is None:
            raise InputError("missing usage or observationFailures")
        sf += failures.subject
        jf += failures.judge
        subject = [c for c in row.usage if c.role == "subject"]
        subjects.extend(subject)
        judges.extend(c for c in row.usage if c.role == "judge")
        amounts = [price(c, prices)[1] for c in subject]
        if failures.subject == 0 and None not in amounts:
            costs.append(sum(a for a in amounts if a is not None))
    costs.sort()
    full = len(costs) == len(data) > 0
    return json_object(
        dict(
            cases=len(data),
            completeCases=len(costs),
            subject=dict(
                **totals(subjects, sf, prices),
                meanMicros=sum(costs) / len(data) if full else None,
                p50Micros=costs[math.ceil(0.5 * len(data)) - 1] if full else None,
                p95Micros=costs[math.ceil(0.95 * len(data)) - 1] if full else None,
            ),
            judge=totals(judges, jf, prices),
        )
    )


def check_usage(item: LoadedRun) -> list[str]:
    from .parity import differences

    run = item.run
    data = rows(item, "all")
    if (
        run.usageSummary is None
        and run.setupUsage is None
        and run.setupObservationFailures is None
        and all(r.usage is None and r.observationFailures is None for r in data)
    ):
        return []
    table = snapshot(item)
    if (
        not table
        or run.usageSummary is None
        or run.setupUsage is None
        or run.setupObservationFailures is None
    ):
        return [
            "incomplete usageSummary, setupUsage, setupObservationFailures or provenance.priceTable"
        ]
    prices = {p.key: p for p in table.entries}
    errors: list[str] = []

    def verify(calls: list[Call], path: str, setup: bool) -> None:
        for i, c in enumerate(calls):
            prefix = f"{path}[{i}]"
            if (c.role == "setup") != setup or (setup and c.late):
                errors.append(f"{prefix}.role/late: inconsistent scope")
            state, amount = price(c, prices)
            errors.extend(differences(c.status, state, prefix + ".status"))
            errors.extend(differences(c.amountMicros, amount, prefix + ".amountMicros"))

    verify(run.setupUsage, "setupUsage", True)
    for index, row in enumerate(data):
        location = f"{getattr(row, 'caseId', index)}.usage"
        if row.usage is None or row.observationFailures is None:
            return [f"{location}: missing usage or observationFailures"]
        verify(row.usage, location, False)
    splits = ("all",) if item.kind == "research" else ("all", "dev", "test")
    summary = json_object(
        dict(
            version="evaluation-usage@1",
            currency=table.currency,
            priceTableSha256=table.sha256,
            setup=totals(run.setupUsage, run.setupObservationFailures, prices),
            lateCalls=sum(c.late for row in data for c in row.usage or []),
            groups={s: group_usage(rows(item, s), prices) for s in splits},
        )
    )
    return errors + differences(json_object(run.usageSummary.model_dump()), summary, "usageSummary")
