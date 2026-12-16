import json
import os
from copy import deepcopy

from conftest import REPO, RUN_FILES, kb_data, write_run

from chat_gun_eval.cli import main
from chat_gun_eval.groups import identity
from chat_gun_eval.reader import read_run

RESEARCH = [p for p in RUN_FILES if "research-eval" in str(p)]
CHAIN = REPO / "backend/data/commerce-eval/results/chain-eval-v1-live-2026-11-01/run.json"


def report(out, base, changed=None):
    args = (
        ["stats", *base]
        if changed is None
        else ["paired", "--baseline", *base, "--candidate", *changed]
    )
    return main([*map(str, args), "--output", str(out), "--draws", "100"])


def data(out):
    return next(iter(json.loads(out.read_bytes())["reports"].values()))


def test_repeat_and_atomic(tmp_path, monkeypatch):
    paths = []
    for i in range(3):
        d = kb_data()
        d["results"][0].update(abstained=i == 2, citationAccuracy=i / 2)
        paths.append(write_run(tmp_path / str(i), d))
    out = tmp_path / "stats.json"
    for other in (None, paths):
        assert report(out, paths, other) == 0
        old = out.read_bytes()
        assert b"PRIVATE" not in old and b"://" not in old
        assert report(out, paths, other) == 0 and old == out.read_bytes()
        r = data(out)
        assert r["baseline"]["label"] == "含重複（N=3）"
        m = r["metrics"]["test.citationAccuracy"]
        side = m["baseline"] if other else m
        assert (side["n"], side["point"], side["runRange"]["range"]) == (1, 0.25, 0.5)
        assert "區間僅供參考" in side["note"]
        if not other:
            assert r["metrics"]["dev.citationAccuracy"]["interval"]["ci95"] is None

        def interrupt(*args):
            raise KeyboardInterrupt

        with monkeypatch.context() as patch:
            patch.setattr(os, "replace", interrupt)
            assert report(out, paths, other) == 130
        assert out.read_bytes() == old and not list(tmp_path.glob(".stats.json.*"))


def test_alignment(tmp_path, kb_file, capsys):
    d = kb_data()
    d["results"][0]["abstained"] = True
    d["results"] += [dict(d["results"][0], caseId=k) for k in ("a", "b")]
    base = write_run(tmp_path / "base", d)
    out = tmp_path / "out"
    assert report(out, [base], [kb_file]) == 0
    r = data(out)
    assert r["alignment"]["baselineOnly"] == ["a", "b"]
    assert r["binary"]["abstentionCorrect"]["cIds"] == ["fixture-1"]
    d["results"].pop(0)
    write_run(base.parent, d)
    assert report(tmp_path / "empty", [base], [kb_file]) == 2
    for path, h in [(base, "abc"), (kb_file, "def")]:
        p = path.parent / "provenance.json"
        p.write_text(
            json.dumps(
                dict(json.loads(p.read_bytes()), datasetSha256=h, observedProviderModels=[h])
            )
        )
    assert report(tmp_path / "diff", [base], [kb_file]) == 2
    err = capsys.readouterr().err
    assert "abc" in err and "def" in err
    assert report(tmp_path / "identity", [base, kb_file]) == 2
    assert "observedProviderModels" in capsys.readouterr().err
    d["status"] = "incomplete"
    assert report(tmp_path / "bad", [write_run(tmp_path / "bad-run", d)]) == 2
    assert report(tmp_path / "mixed", [base], [CHAIN]) == 2


def test_legacy_hash(tmp_path, kb_file):
    other = write_run(tmp_path / "other", kb_data())
    p = other.parent / "provenance.json"
    p.write_text(json.dumps(dict(json.loads(p.read_bytes()), datasetSha256="abc")))
    out = tmp_path / "legacy.json"
    assert report(out, [kb_file], [other]) == 2 and not out.exists()
    args = [
        "paired",
        "--baseline",
        str(kb_file),
        "--candidate",
        str(other),
        "--historical",
        "--output",
        str(out),
        "--draws",
        "10",
    ]
    assert main(args) == 0 and "未完整記錄" in data(out)["alignment"]["hashCheck"]
    assert main(args) == 2
    d = json.loads(other.read_bytes())
    d["results"][0]["question"] = "changed"
    other.write_text(json.dumps(d))
    args[7] = str(tmp_path / "changed.json")
    assert main(args) == 2 and not (tmp_path / "changed.json").exists()


def test_research(tmp_path):
    assert len(RESEARCH) >= 3
    for p in RESEARCH:
        copy = tmp_path / p.stem
        copy.mkdir()
        for src in (p, p.parent / "provenance.json"):
            (copy / src.name).write_bytes(src.read_bytes())
        assert identity(read_run(p)) == identity(read_run(copy / p.name))
    a, b = [next(p for p in RESEARCH if p.stem == "run-" + arm) for arm in ("rule", "rerank")]
    out = tmp_path / "paired"
    assert report(out, [a], [b]) == 0
    r = data(out)
    assert "citation.answerPassRate.rate" in r["metrics"]
    assert r["binary"]["citation.pass"]["skipped"] > 0
    assert report(tmp_path / "mix", [a, b]) == 2


def test_chain_units(tmp_path):
    raw = json.loads(CHAIN.read_bytes())
    case = raw["results"][0]
    turn = case["turns"][0]
    turn.update(passed=True)
    turn["route"]["correct"] = True
    case["turns"] = [dict(turn, turnIndex=i) for i in range(10)]
    raw["results"] = [
        deepcopy(dict(case, caseId=str(i), split="test" if i == 0 else "dev")) for i in range(3)
    ]

    def save(name):
        p = tmp_path / name
        p.mkdir()
        (p / "provenance.json").write_bytes((CHAIN.parent / "provenance.json").read_bytes())
        (p / "run.json").write_text(json.dumps(raw))
        return p

    base = save("base")
    changed = raw["results"][0]["turns"][0]
    changed["route"] = dict(changed["route"], correct=False)
    changed["passed"] = False
    candidate = save("candidate")
    out = tmp_path / "paired"
    assert report(out, [base], [candidate]) == 0
    r = data(out)
    assert r["metrics"]["all.routing.accuracy"]["baseline"]["n"] == 3
    assert r["metrics"]["dev.routing.accuracy"]["baseline"]["n"] == 2
    assert r["binary"]["passed"]["bIds"] == ["0"]
    assert r["binary"]["route.correct"]["b"] == 1
    assert "operation.correct" not in r["binary"] or "answer.correct" not in r["binary"]
    assert report(out, [base]) == 0
    assert "all.prohibitedOutcomeViolations" in data(out)["區間不適用"]
