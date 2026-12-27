import json
import os
from pathlib import Path

import pytest
from conftest import research_data, write_run
from test_usage import metered

from chat_gun_eval.cli import main
from chat_gun_eval.kb import rescore
from chat_gun_eval.models import KBRun
from chat_gun_eval.pareto import Definition
from chat_gun_eval.usage_models import Snapshot

ROOT = Path(__file__).parents[1]
SPEC = ROOT / "examples/kb-pareto-v1.json"


def config(base, quality=1, latency=2, *, currency="USD", old=False):
    path, data = metered(base)
    prov = base / "provenance.json"
    meta = json.loads(prov.read_bytes())
    if old:
        for key in ("usageSummary", "setupUsage", "setupObservationFailures"):
            del data[key]
        for row in data["results"]:
            del row["usage"], row["observationFailures"]
        del meta["priceTable"]
    elif currency != "USD":
        table = meta["priceTable"]
        table["entries"][0]["currency"] = currency
        table["currency"] = currency
        from chat_gun_eval.usage_models import Price

        table["sha256"] = Snapshot.digest([Price.model_validate(table["entries"][0])])
        data["usageSummary"].update(currency=currency, priceTableSha256=table["sha256"])
    data["results"][0].update(recallAt5=quality, latencyMs=latency)
    data["results"][1].update(recallAt5=0, latencyMs=1)
    data["summary"] = rescore(KBRun.model_validate_json(json.dumps(data)))
    path.write_text(json.dumps(data))
    prov.write_text(json.dumps(meta))
    return path


def invoke(tmp, groups, *, definition=None, extra=()):
    spec = json.loads(SPEC.read_bytes())
    spec.update(split="dev", quality="dev.recallAt5")
    if definition is not None:
        spec.update(definition)
    spec = {k: v for k, v in spec.items() if v is not None}
    definition_path = tmp / "definition.json"
    definition_path.write_text(json.dumps(spec))
    args = [
        "pareto",
        "--seed",
        "17",
        "--definition",
        str(definition_path),
        "--output",
        str(tmp / "out"),
    ]
    for name, runs in groups:
        args.extend(["--config", name, *map(str, runs)])
    return main([*args, *map(str, extra)])


def output(tmp):
    content = (tmp / "out/pareto.json").read_bytes()
    markdown = (tmp / "out/pareto.md").read_bytes()
    for forbidden in (b"PRIVATE", b"://", b"PASS", b"FAIL", b"INCONCLUSIVE", b"sk-"):
        assert forbidden not in content + markdown
    return json.loads(content), content, markdown


def test_schema_and_example():
    assert Definition.model_json_schema() == json.loads(
        (ROOT / "src/chat_gun_eval/pareto-v1.schema.json").read_bytes()
    )
    Definition.model_validate_json(SPEC.read_bytes())
    report = json.loads((ROOT / "examples/kb-pareto/pareto.json").read_bytes())
    assert not report["costIncluded"] and len(report["costExclusions"]) == 2


def test_frontier_noise_and_determinism(tmp_path):
    groups = [
        (label, [config(tmp_path / f"{label}{i}", q, delay) for i, delay in enumerate([3, 6, 2])])
        for label, q in (("A", 1), ("B", 0.9), ("C", 0.8))
    ]
    assert invoke(tmp_path, groups) == 0
    report, raw, md = output(tmp_path)
    a, b, c = report["configurations"]
    assert report["costIncluded"] and a["onFrontier"] and not b["onFrontier"]
    assert set(c["dominatedBy"]) == {"A", "B"}
    assert b["status"] == "被支配（差異在雜訊內）"
    assert a["N"] == 3 and a["dimensions"]["quality"]["point"] == 0.5
    assert a["dimensions"]["latencyP95Ms"] == dict(point=3, bounds=[2, 6])
    assert a["dimensions"]["meanSubjectMicros"] == dict(point=0.5, bounds=[0.5, 0.5])
    assert invoke(tmp_path, groups) == 0
    assert output(tmp_path)[1:] == (raw, md)


def test_tie_direction_single_and_exit(tmp_path):
    a = config(tmp_path / "first")
    b = config(tmp_path / "second")
    groups = [("A", [a]), ("B", [b])]
    assert invoke(tmp_path, groups) == 0
    first, second = output(tmp_path)[0]["configurations"]
    assert first["ties"] == ["B"] and second["ties"] == ["A"]
    assert first["onFrontier"] and second["onFrontier"]
    assert first["repetition"] == "單次或重複不足"
    config(tmp_path / "second", 0)
    assert invoke(tmp_path, groups, definition={"direction": "lower_is_better"}) == 0
    first, second = output(tmp_path)[0]["configurations"]
    assert first["dominatedBy"]["B"]["meanSubjectMicros"] == "未評估雜訊"
    assert first["dominatedBy"]["B"]["latencyP95Ms"] == "未評估雜訊"
    assert second["onFrontier"] and not first["onFrontier"]


def test_old_missing_and_reprice(tmp_path):
    groups = [("A", [config(tmp_path / "a")]), ("B", [config(tmp_path / "b", old=True)])]
    assert invoke(tmp_path, groups) == 0
    report = output(tmp_path)[0]
    assert not report["costIncluded"] and "B / b/run-fixture.json" in report["costExclusions"][0]
    config(tmp_path / "b", currency="EUR")
    assert invoke(tmp_path, groups) == 0
    report = output(tmp_path)[0]
    assert not report["costIncluded"] and len(report["priceTables"]) == 2
    table = tmp_path / "prices.json"
    entries = json.loads((tmp_path / "a/provenance.json").read_bytes())["priceTable"]["entries"]
    entries[0].update(inputPerMillion="2", outputPerMillion="2")
    table.write_text(json.dumps(entries))
    extra = ["--price-table", table]
    assert invoke(tmp_path, groups, extra=extra) == 0
    report = output(tmp_path)[0]
    assert report["costIncluded"]
    assert all(c["dimensions"]["meanSubjectMicros"]["point"] == 3 for c in report["configurations"])
    table.write_text("[]")
    assert invoke(tmp_path, groups, extra=extra) == 0
    assert not output(tmp_path)[0]["costIncluded"]
    assert invoke(tmp_path, groups, definition={"split": "test", "quality": "test.recallAt5"}) == 0
    assert not output(tmp_path)[0]["costIncluded"]


@pytest.mark.parametrize(
    "bad",
    [
        {"direction": None},
        {"direction": "other"},
        {"extra": 1},
        {"quality": "dev.cases"},
        {"quality": "dev.unknown"},
        {"version": "oops"},
    ],
)
def test_definition_rejected(tmp_path, bad):
    groups = [("A", [config(tmp_path / "a")]), ("B", [config(tmp_path / "b")])]
    assert invoke(tmp_path, groups, definition=bad) != 0
    assert not (tmp_path / "out").exists()


@pytest.mark.parametrize(
    "problem", ["hash", "incomplete", "type", "parity", "duplicate", "label", "one", "identity"]
)
def test_invalid_runs(tmp_path, problem, capsys):
    a = config(tmp_path / "a")
    b = config(tmp_path / "b")
    groups = [("A", [a]), ("B", [b])]
    if problem == "hash":
        prov = b.parent / "provenance.json"
        prov.write_text(json.dumps(dict(json.loads(prov.read_bytes()), datasetSha256="b" * 64)))
    if problem == "incomplete":
        b.write_text(json.dumps(dict(json.loads(b.read_bytes()), status="incomplete")))
    if problem == "type":
        write_run(tmp_path / "b", research_data())
    if problem == "parity":
        data = json.loads(b.read_bytes())
        data["summary"]["all"]["cases"] = 999
        b.write_text(json.dumps(data))
    if problem == "duplicate":
        groups[1] = ("B", [a])
    if problem == "label":
        groups[1] = ("A", [b])
    if problem == "one":
        groups.pop()
    if problem == "identity":
        path = config(tmp_path / "c")
        prov = path.parent / "provenance.json"
        prov.write_text(json.dumps(dict(json.loads(prov.read_bytes()), generationModel="other")))
        groups[0][1].append(path)
    assert invoke(tmp_path, groups) != 0
    assert not (tmp_path / "out").exists()
    if problem == "hash":
        error = capsys.readouterr().err
        assert "a" * 64 in error and "b" * 64 in error


def test_rollback_second_rename(tmp_path, monkeypatch):
    groups = [("A", [config(tmp_path / "a")]), ("B", [config(tmp_path / "b")])]
    out = tmp_path / "out"
    out.mkdir()
    for name in ("pareto.md", "pareto.json"):
        (out / name).write_bytes(b"previous")
    replace = os.replace

    def interrupt(src, dst):
        if Path(dst) == out / "pareto.md":
            raise KeyboardInterrupt
        replace(src, dst)

    monkeypatch.setattr(os, "replace", interrupt)
    assert invoke(tmp_path, groups) == 130
    assert sorted(p.read_bytes() for p in out.iterdir()) == [b"previous", b"previous"]


def test_duplicate_run_id_and_research_timeout(tmp_path):
    left, right = config(tmp_path / "left"), config(tmp_path / "right")
    for file in [left, right]:
        file.write_text(json.dumps(dict(json.loads(file.read_bytes()), evaluationRunId="shared")))
    groups = [("A", [left]), ("B", [right])]
    assert invoke(tmp_path, groups) != 0
    assert not (tmp_path / "out").exists()
    for file in [left, right]:
        write_run(file.parent, research_data())
    spec = {"evaluation": "research", "split": "all", "quality": "citation.answerPassRate.rate"}
    assert invoke(tmp_path, groups, definition=spec) == 0
    previous = output(tmp_path)
    write_run(right.parent, research_data(status="timeout"))
    assert invoke(tmp_path, groups, definition=spec) != 0
    assert output(tmp_path) == previous


def test_cost_tradeoff_and_tampered_amount(tmp_path):
    left, right = config(tmp_path / "left"), config(tmp_path / "right", 0.5)
    data = json.loads(left.read_bytes())
    data["results"][0]["usage"][0].update(inputTokens=22, amountMicros=3)
    for split in ("dev", "all"):
        row = data["usageSummary"]["groups"][split]["subject"]
        row["inputTokens"] += 20
        row["amountMicros"] += 2
    data["usageSummary"]["groups"]["dev"]["subject"].update(meanMicros=1.5, p95Micros=3)
    left.write_text(json.dumps(data))
    groups = [("A", [left]), ("B", [right])]
    assert invoke(tmp_path, groups) == 0
    assert all(c["onFrontier"] for c in output(tmp_path)[0]["configurations"])
    data["results"][0]["usage"][0]["amountMicros"] = 2
    left.write_text(json.dumps(data))
    assert invoke(tmp_path, groups) != 0
