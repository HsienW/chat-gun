import json
import os

import pytest
from conftest import REPO, kb_data, write_run

from chat_gun_eval.bootstrap import Interval
from chat_gun_eval.cli import main
from chat_gun_eval.gate import DEFAULT_THRESHOLDS
from chat_gun_eval.hybrid_gate import VERSION, HybridRule, read_frozen
from chat_gun_eval.parity import check
from chat_gun_eval.reader import read_run
from chat_gun_eval.report import compare
from chat_gun_eval.statistical_gate import decide
from chat_gun_eval.statistics import Metric, Point

GATE = DEFAULT_THRESHOLDS.with_name(VERSION + ".json")
BASE = REPO / "backend/data/knowledge-eval/results"
INFO = dict(
    tokenizerVersion="kb-tokenizer-v1+icu-77+unicode-16",
    lexicalCoverage=1,
    configVersion="kb-config-v2",
    thresholdVersion="kb-threshold-v1",
    fusion=dict(method="rrf", strategy="hybrid", k=60, vectorPool=20, lexicalPool=20),
    lexicalDegradations=[],
    lexicalDegradationCount=0,
)


def candidate(root, number=1):
    old = BASE / f"kb-eval-v2-2026-12-06-r{number}"
    left = old / "run-vector_only.json"
    folder = root / f"candidate-{number}"
    folder.mkdir()
    data = json.loads(left.read_bytes())
    data.update(strategy="hybrid", lexical=INFO, evaluationRunId=f"mock-{number}")
    path = folder / "run-hybrid.json"
    path.write_text(json.dumps(data))
    meta = json.loads((old / "provenance.json").read_bytes())
    meta.update(configVersion="kb-config-v2", lexicalByStrategy={"hybrid": INFO})
    (folder / "provenance.json").write_text(json.dumps(meta))
    return left, path


def test_parity_and_unmeasured(tmp_path):
    left, _ = candidate(tmp_path)
    old = read_run(left)
    assert not check(old).differences
    assert "未量測" in compare([old, old])
    assert old.run.results[0].stageLatency.fusion is None
    data = kb_data()
    data.update(strategy="hybrid", lexical=INFO)
    timing = {
        s: dict(status="completed", ms=2)
        for s in ("embedding", "recall", "fusion", "lexical_recall")
    }
    timing.update(
        rerank=dict(status="not_run"),
        generation=dict(status="not_run"),
        judge=dict(status="not_run"),
    )
    data["results"][0]["stageLatency"] = timing
    for split, summary in data["summary"].items():
        n = int(split != "dev")
        for name, t in timing.items():
            done = n if t["status"] == "completed" else 0
            summary["stageLatency"][name] = dict(
                completed=done,
                failed=0,
                notRun=n - done,
                unmeasured=0,
                p50Ms=2 if done else None,
                p95Ms=2 if done else None,
            )
        summary.update(retrievalP50Ms=8 if n else None, retrievalP95Ms=8 if n else None)
    run = read_run(write_run(tmp_path / "mock", data))
    assert not check(run).differences


def test_mapping_and_rejections(tmp_path, monkeypatch, capsys):
    a, b = candidate(tmp_path)
    output = tmp_path / "out.json"
    args = [
        "paired",
        "--baseline",
        str(a),
        "--candidate",
        str(b),
        "--output",
        str(output),
        "--draws",
        "100",
    ]
    assert main(args) == 2 and not output.exists()
    args += ["--mapping", "vector_only:hybrid"]
    with monkeypatch.context() as patch:

        def interrupt(*args):
            raise KeyboardInterrupt

        patch.setattr(os, "replace", interrupt)
        assert main(args) == 130 and not output.exists()
    assert main(args) == 0
    report = json.loads(output.read_bytes())["reports"]["hybrid"]
    assert report["baseline"]["arm"] == "vector_only" and report["candidate"]["arm"] == "hybrid"
    assert report["metrics"]["test.hand_authored.recallAt5"]["difference"]["ci95"] == [0, 0]
    meta = b.parent / "provenance.json"
    original = json.loads(meta.read_bytes())
    meta.write_text(json.dumps(original | dict(generationModel="other")))
    assert main(args) == 2 and "generationModel" in capsys.readouterr().err
    meta.write_text(json.dumps(original))
    data = json.loads(b.read_bytes())
    data["lexical"]["lexicalDegradationCount"] = 1
    b.write_text(json.dumps(data))
    assert main(args) == 2 and b.name in capsys.readouterr().err


def test_gate_freeze_and_samples(tmp_path):
    a, b = candidate(tmp_path)
    output = tmp_path / "gate"
    args = [
        "gate",
        str(a),
        str(b),
        "--mapping",
        "vector_only:hybrid",
        "--output",
        str(output),
        "--thresholds",
    ]
    path = tmp_path / GATE.name
    path.write_bytes(GATE.read_bytes() + b" ")
    path.with_suffix(".freeze.json").write_bytes(GATE.with_suffix(".freeze.json").read_bytes())
    assert main(args + [str(path)]) == 2 and not output.exists()
    assert main(args + [str(GATE)]) == 3
    result = json.loads((output / "gate.json").read_bytes())
    assert result["verdict"] == "INCONCLUSIVE"
    assert {r["result"] for r in result["rules"]} == {"insufficient_sample"}
    cross = next(r for r in result["rules"] if "cross_lingual" in r["metricPath"])
    assert cross["tolerance"] == 0.2 and cross["baseline"]["n"] == 5
    rule = next(r for r in read_frozen(GATE).rules if "cross_lingual" in r.metricPath)
    with pytest.raises(ValueError, match="cross_lingual"):
        HybridRule.model_validate(rule.model_dump() | dict(direction="increase"))


@pytest.mark.parametrize(
    "bounds,expected", [((0.05, 0.30), "pass"), ((-0.3, 0), "fail"), ((0, 0.1), "inconclusive")]
)
def test_increase(bounds, expected):
    rule = next(r for r in read_frozen(GATE).rules if r.direction == "increase")
    ci = Interval(bounds, 0, False)
    p = Point(0.5, 15, None, ci, "")
    assert decide(rule, Metric(p, p, 0, ci, 15, 1, 10000), 3) == expected
    assert decide(rule, Metric(p, p, 0, ci, 15, 1, 10000), 2) == "insufficient_sample"


def test_three_mapped_repeats_and_replayed_baseline(tmp_path, capsys):
    pairs = [candidate(tmp_path, n) for n in (1, 3, 4)]
    output = tmp_path / "paired.json"
    args = [
        "paired",
        "--baseline",
        *[str(a) for a, b in pairs],
        "--candidate",
        *[str(b) for a, b in pairs],
        "--mapping",
        "vector_only:hybrid",
        "--output",
        str(output),
        "--draws",
        "100",
    ]
    assert main(args) == 0
    group = json.loads(output.read_bytes())["reports"]["hybrid"]
    assert group["baseline"]["N"] == group["candidate"]["N"] == 3
    assert group["metrics"]["test.hand_authored.recallAt5"]["common"] == 15
    a, b = pairs[0]
    replay = tmp_path / "replay"
    replay.mkdir()
    (replay / a.name).write_bytes(a.read_bytes() + b" ")
    (replay / "provenance.json").write_bytes((a.parent / "provenance.json").read_bytes())
    args[2] = str(replay / a.name)
    assert main(args) == 2 and "fingerprint" in capsys.readouterr().err
