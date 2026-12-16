import json
from dataclasses import replace

import pytest
from conftest import REPO
from pydantic import ValidationError

from chat_gun_eval.bootstrap import Interval
from chat_gun_eval.cli import main
from chat_gun_eval.gate import DEFAULT_THRESHOLDS, V2, StatisticalRule, Thresholds
from chat_gun_eval.statistical_gate import decide
from chat_gun_eval.statistics import Metric, Point

DEFINITION = DEFAULT_THRESHOLDS.with_name(V2 + ".json")
RULE = dict(
    evaluation="kb-eval",
    strategy="vector_only",
    split="dev",
    metricPath="citationAccuracy",
    direction="no_decrease",
    tolerance=0.05,
)


def test_thresholds():
    v1 = json.loads(DEFAULT_THRESHOLDS.read_bytes())
    v2 = json.loads(DEFINITION.read_bytes())
    assert len(v1["rules"]) == len(v2["rules"]) == 26
    for old, new in zip(v1["rules"], v2["rules"], strict=True):
        ci = old["metricPath"] in ("citationAccuracy", "abstentionAccuracy", "routing.accuracy")
        expected = old | dict(minN=30, decision="ci" if ci else "point")
        if ci:
            expected["tolerance"] = 0.05
        assert expected == new
    for field in (dict(minN=30), dict(minRuns=1), dict(decision="point")):
        with pytest.raises(ValidationError):
            Thresholds.model_validate(dict(version=v1["version"], rules=[RULE | field]))
    for invalid in [
        RULE,
        RULE | dict(minN=0),
        RULE | dict(minN=True),
        RULE | dict(minN=1, minRuns=0),
        v2["rules"][-1] | dict(decision="ci"),
    ]:
        with pytest.raises(ValidationError):
            Thresholds.model_validate(dict(version=V2, rules=[invalid]))


@pytest.mark.parametrize(
    "bounds,status",
    [
        ((-0.03, 0.02), "pass"),
        ((-0.05, 0), "pass"),
        ((-0.15, -0.07), "fail"),
        ((-0.09, 0.01), "inconclusive"),
        ((-0.09, -0.05), "inconclusive"),
    ],
)
@pytest.mark.parametrize("direction", ["no_increase", "no_decrease"])
def test_decisions(bounds, status, direction):
    rule = StatisticalRule.model_validate(
        RULE | dict(minN=30, minRuns=3, decision="ci", direction=direction)
    )
    if direction == "no_increase":
        bounds = (-bounds[1], -bounds[0])
    ci = Interval(bounds, 0, False)
    p = Point(1, 180, None, ci, "")
    m = Metric(p, replace(p, point=0.9), -0.1, ci, 180, 1, 10000)
    assert decide(rule, m, 3) == status
    assert decide(rule, m, 1) == "insufficient_sample"
    assert decide(rule, replace(m, baseline=replace(p, n=4)), 3) == "insufficient_sample"
    assert decide(rule, replace(m, candidate=replace(p, n=0, point=None)), 1) == "not_evaluable"
    assert decide(rule, replace(m, difference=replace(ci, unstable=True)), 3) == "inconclusive"


def test_gate_cli(tmp_path, kb_file):
    f = tmp_path / "rule.json"
    rule = RULE | dict(minN=30, split="test")
    f.write_text(json.dumps(dict(version=V2, rules=[rule])))
    out = tmp_path / "gate"
    args = ["gate", str(kb_file), str(kb_file), "--thresholds", str(f), "--output", str(out)]
    assert main(args) == 3
    before = (out / "gate.json").read_bytes()
    r = json.loads(before)["rules"][0]
    assert r["result"] == "insufficient_sample" and r["baseline"]["n"] == 1
    assert r["difference"]["ci95"] == [0, 0] and r["B"] == 10000
    assert main(args) == 2 and (out / "gate.json").read_bytes() == before
    d = json.loads(kb_file.read_bytes())
    d["results"] = []
    kb_file.write_text(json.dumps(d))
    assert main(args[:-1] + [str(tmp_path / "missing")]) == 2


def test_version_mismatch(tmp_path):
    chain = REPO / "backend/data/commerce-eval/results"
    out = tmp_path / "gate"
    assert (
        main(
            [
                "gate",
                str(chain / "chain-eval-v1-live-2026-11-01"),
                str(chain / "chain-eval-v1-deterministic-2026-12-13"),
                "--thresholds",
                str(DEFINITION),
                "--output",
                str(out),
            ]
        )
        == 2
        and not out.exists()
    )
