"""Discordant recorded binary outcomes. Never infer a missing research score."""

from .chain import Completed
from .groups import Group
from .models import KBCompleted, KBRun, ResearchRun
from .units import Units

BINARY_FIELDS = {
    "kb": ("abstentionCorrect",),
    "chain": ("passed", "route.correct", "answer.correct", "operation.correct"),
    "research": ("citation.pass", "refusal.pass", "clarifyPass"),
}
type Outcomes = dict[str, dict[str, bool | None]]


def observations(units: Units) -> Outcomes:
    run = units.item.run
    fields = BINARY_FIELDS[units.item.kind]
    out: Outcomes = {k: {} for k in fields}
    if isinstance(run, KBRun):
        for c in run.results:
            if isinstance(c, KBCompleted):
                out[fields[0]][c.caseId] = c.abstained == (c.expectedKind == "abstain")
    elif isinstance(run, ResearchRun):
        for s in run.scores:
            out[fields[0]][s.caseId] = s.citation.pass_
            if s.refusal:
                out[fields[1]][s.caseId] = s.refusal.pass_
            if "clarifyPass" in s.model_fields_set:
                out[fields[2]][s.caseId] = s.clarifyPass
    else:
        for case in run.results:
            if isinstance(case, Completed) and case.turns:
                out[fields[0]][case.caseId] = all(t.passed for t in case.turns)
                for turn in case.turns:
                    for path in fields[1:]:
                        obj = getattr(turn, path.split(".")[0])
                        if obj:
                            out[path][f"{case.caseId}#{turn.turnIndex}"] = obj.correct
    return out


def discordance(left: Group, right: Group) -> dict[str, object]:
    sides = [[observations(u) for u in g.runs] for g in (left, right)]
    result: dict[str, object] = {}
    for field in BINARY_FIELDS[left.first.item.kind]:
        tables = [r[field] for side in sides for r in side]
        if not all(tables):
            continue
        ids = sorted(set.intersection(*(set(t) for t in tables)))
        b: list[str] = []
        c: list[str] = []
        skipped = 0
        for key in ids:
            # One vote per execution; null and undecided ties cannot be discordant.
            votes = [[r[field][key] for r in side] for side in sides]
            margins = [v.count(True) - v.count(False) for v in votes]
            if any(None in v for v in votes) or 0 in margins:
                skipped += 1
            elif margins[0] > 0 > margins[1]:
                b.append(key)
            elif margins[0] < 0 < margins[1]:
                c.append(key)
        row: dict[str, object] = dict(b=len(b), c=len(c), skipped=skipped)
        if left.first.item.kind != "chain" or field == "passed":
            row.update(bIds=b, cIds=c)
        result[field] = row
    return result
