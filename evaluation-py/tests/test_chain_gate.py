import json
import re
import shutil
from pathlib import Path
from typing import get_args

import pytest
from conftest import REPO

from chat_gun_eval import chain
from chat_gun_eval.cli import main
from chat_gun_eval.gate import DEFAULT_THRESHOLDS
from chat_gun_eval.reader import discover, read_run

COMMERCE = REPO / "backend/data/commerce-eval/results"
CHAIN = COMMERCE / "chain-eval-v1-live-2026-11-01"
KB = REPO / "backend/data/knowledge-eval/results/kb-eval-v1-2026-10-27-r2"


def read(p):
    return json.loads(p.read_bytes())


def write(p, value):
    p.write_text(json.dumps(value), encoding="utf-8")


def invoke(base, candidate, out, *options):
    return main(["gate", str(base), str(candidate), "--output", str(out), *map(str, options)])


def test_ts_domains():
    ts = REPO / "backend/src"
    state = (ts / "agents/shopping-assistant/state.ts").read_text(encoding="utf-8")
    scorer = (ts / "evaluation/commerce/chain-scoring.ts").read_text(encoding="utf-8")
    cases = (ts / "evaluation/commerce/chain-case.ts").read_text(encoding="utf-8")
    for source, pattern, domain in [
        (state, r"SHOPPING_INTENTS = \[([^\]]+)", chain.Intent),
        (state, r"ORDER_OPERATION_STATES = \[([^\]]+)", chain.Operation),
        (state, r"SHOPPING_ANSWER_STATUSES = \[([^\]]+)", chain.AnswerStatus),
        (state, r"routeStatus: ([^;]+)", chain.RouteStatus),
        (cases, r"HUMAN_DECISIONS = \[([^\]]+)", chain.Decision),
        (scorer, r"type ChainEvaluationMode = ([^;]+)", chain.Mode),
        (scorer, r"type ChainProhibitedOutcome = ([^;]+)", chain.Prohibited),
    ]:
        assert tuple(re.findall(r'"([^"]+)"', re.search(pattern, source).group(1))) == get_args(
            domain.__value__
        )


def test_discovery_and_input_unchanged():
    paths = discover([COMMERCE])
    assert set(paths) == set(COMMERCE.glob("chain-eval-*/run.json"))
    for p in paths:
        before = (p.read_bytes(), p.stat().st_mtime_ns)
        assert read_run(p).kind == "chain"
        assert main(["parity", str(p)]) == 0
        assert before == (p.read_bytes(), p.stat().st_mtime_ns)


@pytest.fixture
def candidate(tmp_path):
    target = tmp_path / "candidate"
    shutil.copytree(CHAIN, target)
    p = target / "provenance.json"
    d = read(p)
    d.update(
        generationModel="qwen3.5-flash",
        generationModels={"chat": "qwen3.5-flash", "tool": "qwen3.5-flash"},
        thinkingEnabled=False,
        llmEndpointHost="dashscope.aliyuncs.com",
    )
    write(p, d)
    return target


@pytest.mark.parametrize(
    "change,fragment",
    [
        ("version", "metricDefinitionVersion"),
        ("route", "route.actual"),
        ("missing", "status"),
        ("operation", "operation.actual"),
        ("mode", "mode"),
    ],
)
def test_invalid_chain(candidate, change, fragment, capsys):
    p = candidate / "run.json"
    data = read(p)
    if change == "missing":
        del data["results"][0]["status"]
    elif change == "version":
        data["metricDefinitionVersion"] = "chain-metric-future"
    elif change == "route":
        data["results"][0]["turns"][0]["route"]["actual"] = "unknown_route"
    elif change == "operation":
        next(t["operation"] for c in data["results"] for t in c["turns"] if "operation" in t)[
            "actual"
        ] = "unknown_operation"
    else:
        data["mode"] = "future"
    write(p, data)
    assert main(["parity", str(p)]) == 2
    err = capsys.readouterr().err
    assert str(p) in err
    assert fragment in err or change == "missing" and "discriminator" in err


def test_metric_version_gate(candidate, tmp_path, capsys):
    p = candidate / "run.json"
    data = read(p)
    data["metricDefinitionVersion"] = "chain-metric-v2"
    write(p, data)
    out = tmp_path / "mismatch"
    assert invoke(CHAIN, candidate, out) == 2
    msg = capsys.readouterr().err
    assert "chain-metric-v1" in msg and "chain-metric-v2" in msg
    assert not out.exists()
    assert invoke(candidate, candidate, tmp_path / "same") == 0


def test_v2_missing_citations_excluded(candidate):
    data = read(candidate / "run.json")
    data["metricDefinitionVersion"] = "chain-metric-v2"
    case, turn = next(
        (case, turn)
        for case in data["results"]
        for turn in case.get("turns", [])
        if turn["route"]["expected"] == "policy_question"
        and turn.get("answer", {}).get("answerStatus") == "answered"
    )
    obs = next(o for o in case["observations"] if o["turnIndex"] == turn["turnIndex"])

    def all_metrics():
        return chain.rescore(chain.ChainRun.model_validate(data))["all"]

    before = all_metrics()
    assert before["citationTurns"] == 0 and before["citationAccuracy"] is None
    obs["citedCitationIds"] = []
    after = all_metrics()
    assert after["citationTurns"] == 1 and after["citationAccuracy"] == 0
    assert after["unscorableCitationTurns"] == before["unscorableCitationTurns"] - 1


def test_chain_forward_and_tampered(candidate, capsys):
    p = candidate / "run.json"
    d = read(p)
    d["future"] = {"example": True}
    write(p, d)
    assert main(["parity", str(p)]) == 0
    assert d["summary"]["dev"]["abstentionAccuracy"] is None
    d["summary"]["test"]["citationAccuracy"] = 0.92
    write(p, d)
    assert main(["parity", str(p)]) == 1
    assert "test.citationAccuracy: TS=0.92 Python=" in capsys.readouterr().err


def test_compare(candidate, tmp_path):
    p = candidate / "provenance.json"
    d = read(p)
    d.update(
        generationModel="qwen3.5-flash",
        llmEndpointHost="dashscope.aliyuncs.com",
        thinkingEnabled=False,
    )
    write(p, d)
    out = tmp_path / "report.md"
    assert (
        main(["compare", str(CHAIN), str(candidate), "--beijing-gate", "--output", str(out)]) == 0
    )
    report = out.read_text(encoding="utf-8")
    assert report.startswith("評測 endpoint 為北京，非部署區域")
    assert "qwen3.7-plus | qwen3.5-flash" in report
    assert "llmEndpointHost | 未記錄 | dashscope.aliyuncs.com" in report
    assert "thinkingEnabled | 未記錄 | False" in report
    assert "test.routing.accuracy" in report and "小樣本" in report
    mixed = tmp_path / "mixed.md"
    assert main(["compare", str(KB), str(candidate), "--output", str(mixed)]) == 2
    assert not mixed.exists()


@pytest.mark.parametrize("base,n", [(CHAIN, 6), (KB, 20)])
def test_self_gate(base, n, tmp_path):
    a, b = tmp_path / "a", tmp_path / "b"
    for out in (a, b, a):
        assert invoke(base, base, out) == 0
        assert len(read(out / "gate.json")["rules"]) == n
    for name in ["gate.json", "gate.md"]:
        assert (a / name).read_bytes() == (b / name).read_bytes()


@pytest.mark.parametrize("value,exit_code,verdict", [(None, 3, "INCONCLUSIVE"), (0, 1, "FAIL")])
def test_candidate_metric(candidate, tmp_path, value, exit_code, verdict):
    p = candidate / "run.json"
    d = read(p)
    d["summary"]["test"]["citationAccuracy"] = value
    write(p, d)
    out = tmp_path / "out"
    assert invoke(CHAIN, candidate, out) == exit_code
    assert read(out / "gate.json")["verdict"] == verdict
    if value is None:
        assert invoke(candidate, CHAIN, tmp_path / "invalid") == 2
        assert not (tmp_path / "invalid").exists()


@pytest.mark.parametrize(
    "bad",
    [
        "version",
        "unknown",
        "missing_ref",
        "extra_tolerance",
        "kb_strategy",
        "chain_strategy",
        "direction",
        "negative",
        "extra_reference",
    ],
)
def test_invalid_threshold(bad, tmp_path):
    d = read(DEFAULT_THRESHOLDS)
    if bad == "version":
        del d["version"]
    elif bad == "unknown":
        d["rules"][-1]["metricPath"] = "unknown"
    elif bad == "missing_ref":
        del d["rules"][-1]["referenceValue"]
    elif bad == "extra_tolerance":
        d["rules"][-1]["tolerance"] = 0
    elif bad == "kb_strategy":
        del d["rules"][0]["strategy"]
    elif bad == "chain_strategy":
        d["rules"][-1]["strategy"] = "vector_only"
    elif bad == "direction":
        d["rules"][-1]["direction"] = "other"
    elif bad == "negative":
        d["rules"][0]["tolerance"] = -1
    else:
        d["rules"][0]["referenceValue"] = 0
    p = tmp_path / "thresholds.json"
    write(p, d)
    assert invoke(CHAIN, CHAIN, tmp_path / "out", "--thresholds", p) == 2
    assert not (tmp_path / "out").exists()


@pytest.mark.parametrize("field", ["status", "cleanup"])
def test_unpublishable(candidate, tmp_path, field):
    p = candidate / "run.json"
    d = read(p)
    d[field] = "incomplete" if field == "status" else {"status": "failed", "errorCode": "cleanup"}
    write(p, d)
    assert isinstance(read_run(p).run, chain.ChainRun)
    assert invoke(CHAIN, candidate, tmp_path / "out") == 2
    assert main(["compare", str(CHAIN), str(candidate), "--output", str(tmp_path / "out")]) == 2
    assert not (tmp_path / "out").exists()


def test_interrupt_before_publication(tmp_path, monkeypatch):
    out = tmp_path / "out"
    original = Path.write_text

    def interrupt(path, *args, **kwargs):
        if path.name == "gate.md":
            raise KeyboardInterrupt
        return original(path, *args, **kwargs)

    monkeypatch.setattr(Path, "write_text", interrupt)
    assert invoke(CHAIN, CHAIN, out) == 130
    assert list(tmp_path.iterdir()) == []
    out.mkdir()
    (out / "gate.json").write_bytes(b"old")
    assert invoke(CHAIN, CHAIN, out) == 2
    assert (out / "gate.json").read_bytes() == b"old"


def test_candidate_provenance_gate(candidate, tmp_path):
    p = candidate / "provenance.json"
    d = read(p)
    d.update(observedProviderModels=["different-model"])
    write(p, d)
    assert invoke(CHAIN, candidate, tmp_path / "mismatch") == 3
    assert read(tmp_path / "mismatch/gate.json")["modelEvidence"][0]["mismatch"] is True
    d.update(llmEndpointHost="invalid.example")
    write(p, d)
    assert invoke(CHAIN, candidate, tmp_path / "wrong-region") == 2
    assert not (tmp_path / "wrong-region").exists()


def test_published_threshold_schema():
    from chat_gun_eval.gate import Thresholds

    assert (
        read(DEFAULT_THRESHOLDS.with_name("c1-threshold.schema.json"))
        == Thresholds.model_json_schema()
    )
