import json
from pathlib import Path

import pytest
from conftest import kb_data, research_data, write_run
from test_hybrid import candidate
from test_statistics import CHAIN

from chat_gun_eval import slices
from chat_gun_eval.bootstrap import Sampling
from chat_gun_eval.cli import main


def run(out, left, right, *options):
    return main(
        [
            "slices",
            "--baseline",
            *map(str, left),
            "--candidate",
            *map(str, right),
            "--output",
            str(out),
            "--draws",
            "100",
            *options,
        ]
    )


def result(out):
    return json.loads((out / "slices.json").read_bytes())


def sections(out):
    return result(out)["reports"]["vector_only"]["slices"]


def fixture(root, **changes):
    data = kb_data()
    data["results"][0].update(changes)
    return write_run(root, data)


def test_enumerate_order_population(tmp_path):
    data = kb_data()
    case = data["results"][0]
    case.update(origin="z", tags=["other", "cross_lingual", "other"])
    data["results"] += [
        case
        | dict(caseId="b", origin="a", tags=["near_miss"], expectedKind="abstain", abstained=True),
        case | dict(caseId="d", split="dev", tags=[]),
    ]
    left = write_run(tmp_path / "a", data)
    right = write_run(tmp_path / "b", data)
    out = tmp_path / "out"
    assert run(out, [left], [right]) == 0
    groups = sections(out)
    assert list(groups) == [
        "dev/overall",
        "dev/origin:z",
        "test/overall",
        "test/origin:a",
        "test/origin:z",
        "test/tag:cross_lingual",
        "test/tag:near_miss",
        "test/tag:other",
        "test/origin:a+tag:near_miss",
        "test/origin:z+tag:cross_lingual",
        "test/origin:z+tag:other",
    ]
    assert groups["test/tag:other"]["cases"] == 1
    assert "未翻譯原始問題" in groups["test/tag:cross_lingual"]["note"]
    group = groups["test/tag:near_miss"]
    assert group["answerableCases"] == 0 and group["abstainCases"] == group["cases"] == 1
    for name in ("recallAt5", "mrr"):
        metric = group["metrics"][name]
        assert metric["baseline"]["n"] == 0 and metric["candidate"]["interval"] is None
        assert "不適用" in metric["note"]
    assert group["metrics"]["abstentionAccuracy"]["baseline"]["point"] == 1


@pytest.mark.parametrize(
    ("field", "value"),
    [("split", "dev"), ("tags", ["new"]), ("origin", "new"), ("expectedKind", "abstain")],
)
def test_attribute_repeat(tmp_path, kb_file, capsys, field, value):
    other = fixture(tmp_path / "repeat", **{field: value})
    out = tmp_path / "out"
    assert run(out, [kb_file, other], [kb_file]) == 2
    error = capsys.readouterr().err
    assert "fixture-1" in error and field in error and not out.exists()


def test_unclassified_population(tmp_path):
    paths = []
    for name in ("a", "b"):
        data = kb_data()
        data["results"].append(data["results"][0] | dict(caseId=name, tags=[name]))
        paths.append(write_run(tmp_path / name, data))
    out = tmp_path / "out"
    assert run(out, paths[:1], paths[1:]) == 0
    assert list(sections(out)) == ["test/overall", "test/origin:unclassified"]
    alignment = result(out)["reports"]["vector_only"]["alignment"]
    assert [alignment[k] for k in ("baselineOnly", "candidateOnly", "common")] == [1, 1, 1]


def test_report_sample_seed_order_text(tmp_path, kb_file, monkeypatch):
    repeat = fixture(tmp_path / "repeat", recallAt5=0)
    right = fixture(tmp_path / "right")
    calls = []
    original = slices.bootstrap

    def record(*args):
        calls.append(args[2])
        return original(*args)

    monkeypatch.setattr(slices, "bootstrap", record)
    a, b = tmp_path / "a", tmp_path / "b"
    for out in (a, b):
        assert run(out, [kb_file, repeat], [right]) == 0
    for name in ("slices.json", "slices.md"):
        raw = (a / name).read_bytes()
        assert raw == (b / name).read_bytes()
        assert b"PRIVATE_" not in raw
        for text in ("未做多重比較校正", "共用來源", "單次或重複不足", "切片會重疊"):
            assert text in raw.decode()
    data = result(a)
    assert data["minN"] == 30 and data["B"] == 100
    report = data["reports"]["vector_only"]
    assert report["baseline"]["N"] == 2
    metrics = sections(a)["test/overall"]["metrics"]
    assert list(metrics) == sorted(metrics)
    assert len(calls) == 2 * sum(len(section["metrics"]) for section in sections(a).values())
    names = report["baseline"]["runs"] + report["candidate"]["runs"]
    m = metrics["recallAt5"]
    assert m["seed"] == Sampling().for_metric(
        names, "test/overall|test.recallAt5", "kb-slice-report-v1"
    )
    assert m["B"] == 100 and m["delta"] == 0.5 and m["difference"]["ci95"] == [0.5, 0.5]
    for side, expected in (("baseline", 0.5), ("candidate", 1)):
        point = m[side]
        assert point["n"] == 1 and point["point"] == expected
        assert point["interval"]["ci95"] == [expected, expected]
        assert point["note"] == "區間僅供參考"


@pytest.mark.parametrize("reverse", [False, True])
def test_oneside_sample(tmp_path, kb_file, reverse):
    paths = [fixture(tmp_path / "abstain", abstained=True), kb_file]
    absent, present = "baseline", "candidate"
    if reverse:
        paths.reverse()
        absent, present = present, absent
    out = tmp_path / "out"
    assert run(out, paths[:1], paths[1:]) == 0
    m = sections(out)["test/overall"]["metrics"]["citationAccuracy"]
    assert m[absent] == dict(point=None, n=0, interval=None, note="不適用")
    assert m[present]["interval"]["ci95"] == [1, 1]
    assert m["delta"] is None and m["difference"] is None
    assert result(out)["comparisonCount"] == 6


def test_sample_unstable(tmp_path):
    data = kb_data()
    data["results"].append(data["results"][0] | dict(caseId="b", abstained=True))
    path = write_run(tmp_path / "run", data)
    out = tmp_path / "out"
    assert run(out, [path], [path], "--seed", "42") == 0
    m = sections(out)["test/overall"]["metrics"]["citationAccuracy"]
    assert "不穩定" in m["note"] and m["difference"]["unstable"]
    assert result(out)["comparisonCount"] == 10


def test_no_verdict(tmp_path, kb_file):
    out = tmp_path / "out"
    assert (
        run(out, [kb_file], [fixture(tmp_path / "bad", recallAt5=0)], "--min-n", "1", "--seed", "7")
        == 0
    )
    m = sections(out)["test/overall"]["metrics"]["recallAt5"]
    assert m["difference"]["ci95"] == [-1, -1] and m["seed"] == 7 and not m["note"]
    assert result(out)["minN"] == 1
    for path in out.iterdir():
        for forbidden in ("verdict", "pass", "fail", "insufficient_sample"):
            assert forbidden not in path.read_text(encoding="utf-8").lower()


@pytest.mark.parametrize("kind", ["chain", "research"])
def test_chain_research(tmp_path, kind, capsys):
    other = CHAIN if kind == "chain" else write_run(tmp_path / "research", research_data())
    out = tmp_path / "out"
    assert run(out, [other], [other]) == 2 and not out.exists()
    assert "只支援 kb-eval" in capsys.readouterr().err


def test_exists_interrupt(tmp_path, kb_file, monkeypatch):
    before = kb_file.read_bytes()
    out = tmp_path / "out"
    assert run(kb_file, [kb_file], [kb_file]) == 2

    def interrupt(*args):
        raise KeyboardInterrupt

    with monkeypatch.context() as patch:
        patch.setattr(Path, "rename", interrupt)
        assert run(out, [kb_file], [kb_file]) == 130
    assert not out.exists() and kb_file.read_bytes() == before
    assert run(out, [kb_file], [kb_file]) == 0
    assert run(out, [kb_file], [kb_file]) == 2


def test_mapping_identity(tmp_path, capsys):
    left, right = zip(*(candidate(tmp_path, i) for i in (1, 3, 4)))
    out = tmp_path / "out"
    assert run(out, left, right) == 2 and not out.exists()
    invalid = "vector_only:vector_rerank"
    assert run(out, left, right, "--mapping", invalid) == 2 and not out.exists()
    assert invalid in capsys.readouterr().err
    options = ["--mapping", "vector_only:hybrid"]
    assert run(out, left, right, *options) == 0
    report = result(out)["reports"]["hybrid"]
    assert report["mapping"] == dict(baseline="vector_only", candidate="hybrid")
    assert "test/tag:cross_lingual" in report["slices"]
    for section in report["slices"].values():
        assert set(section["metrics"]) >= {
            "recallAt5",
            "mrr",
            "citationAccuracy",
            "abstentionAccuracy",
            "falseAbstentionRate",
            "faithfulness",
        }
    meta = right[0].parent / "provenance.json"
    meta.write_text(json.dumps(json.loads(meta.read_bytes()) | dict(generationModel="other")))
    error = tmp_path / "error"
    assert run(error, left[:1], right[:1], *options) == 2 and not error.exists()
    assert "generationModel" in capsys.readouterr().err
