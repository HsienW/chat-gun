import json

import pytest
from conftest import kb_data, write_run

from chat_gun_eval.cli import main
from chat_gun_eval.kb import rescore
from chat_gun_eval.models import KBRun


def fixture(directory, *, changed=False, strategy="vector_only", **overrides):
    data = kb_data()
    case = data["results"][0]
    case.update(origin="template", tags=["faq"])
    if changed:
        case.update(abstained=True, recallAt5=0)
        case.pop("citationAccuracy")
    data["strategy"] = strategy
    data["summary"] = rescore(KBRun.model_validate(data))
    write_run(directory, data)
    provenance = dict(
        datasetVersion="fixture-v1",
        corpusVersion="kb-v1",
        datasetSha256="hash",
        embeddingModel="embed",
        embeddingSpaceId="space",
        queryMode="raw_question",
        generationModels={"chat": "model"},
        observedProviderModels=["model"],
        observedProviderModelsStatus="reported",
        thinkingEnabled=False,
        llmProvider="provider",
        llmEndpointHost="example.test",
        answerPromptVersion="p",
        thresholdVersion="t",
        configVersion="c",
        rerankModel="rerank",
        judgeModel=None,
    )
    provenance.update(overrides)
    (directory / "provenance.json").write_text(json.dumps(provenance))
    return directory


def invoke(out, runs, *options):
    return main(["repeatability", *map(str, runs), "--output", str(out), *map(str, options)])


def test_report(tmp_path):
    runs = [fixture(tmp_path / str(i), changed=i == 2) for i in range(3)]
    out = tmp_path / "out"
    from chat_gun_eval.gate import DEFAULT_THRESHOLDS

    before = DEFAULT_THRESHOLDS.stat().st_mtime_ns, DEFAULT_THRESHOLDS.read_bytes()
    assert invoke(out, runs, "--thresholds", DEFAULT_THRESHOLDS) == 0
    report = (out / "report.json").read_bytes()
    data = json.loads(report)
    group = data["strategies"]["vector_only"]
    recall = group["metrics"]["test.recallAt5"]
    assert recall["values"] == [1, 1, 0]
    assert recall["range"] == 1 and recall["retrievalUncertainty"]
    assert recall["resolution"] == [1, 1, 1]
    assert group["metrics"]["dev.recallAt5"]["resolution"] == [None] * 3
    assert group["metrics"]["test.citationAccuracy"]["n"] == [1, 1, 0]
    assert group["unstableCases"][0]["fields"] == ["abstained", "recallAt5", "citationAccuracy"]
    assert group["countsByOrigin"] == {"template": 1} and group["countsByTag"] == {"faq": 1}
    statuses = {row["status"] for row in data["thresholds"]}
    assert {
        "tolerance_below_observed_noise",
        "tolerance_covers_observed_noise",
        "not_covered",
    } <= statuses
    assert all(row["evaluation"] == "kb-eval" for row in data["thresholds"])
    assert before == (DEFAULT_THRESHOLDS.stat().st_mtime_ns, DEFAULT_THRESHOLDS.read_bytes())
    assert b"PRIVATE_" not in report
    assert invoke(out, runs, "--thresholds", DEFAULT_THRESHOLDS) == 0
    assert report == (out / "report.json").read_bytes()


@pytest.mark.parametrize(
    "overrides,field",
    [
        ({"datasetVersion": "other"}, "datasetVersion"),
        ({"datasetSha256": "other"}, "datasetSha256"),
        ({"observedProviderModels": ["other"]}, "observedProviderModels"),
        ({"llmEndpointHost": "other.test"}, "llmEndpointHost"),
        ({"queryMode": None}, "queryMode"),
    ],
)
def test_identity_mismatch(tmp_path, capsys, overrides, field):
    runs = [fixture(tmp_path / "a"), fixture(tmp_path / "b", **overrides)]
    assert invoke(tmp_path / "out", runs) != 0
    assert field in capsys.readouterr().err and not (tmp_path / "out").exists()


def test_inputs(tmp_path):
    a = fixture(tmp_path / "a")
    out = tmp_path / "out"
    assert invoke(out, [a]) != 0
    assert invoke(out, [a, a]) != 0
    b = fixture(tmp_path / "b", strategy="vector_rerank")
    assert invoke(out, [a, b]) != 0
    b = fixture(b)
    p = b / "run-fixture.json"
    data = json.loads(p.read_bytes())
    data["status"] = "incomplete"
    p.write_text(json.dumps(data))
    assert invoke(out, [a, b]) != 0
    data["status"] = "completed"
    data["summary"]["test"]["cases"] += 1
    p.write_text(json.dumps(data))
    assert invoke(out, [a, b]) != 0 and not out.exists()


def test_rules_and_interruption(tmp_path, monkeypatch):
    runs = [fixture(tmp_path / "a"), fixture(tmp_path / "b"), fixture(tmp_path / "c")]
    f = tmp_path / "thresholds.json"
    rule = dict(
        evaluation="kb-eval",
        strategy="vector_only",
        split="test",
        metricPath="cases",
        direction="equals",
        referenceValue=1,
    )
    out = tmp_path / "out"
    for change in ({"metricPath": "unknown"}, {"direction": "invalid"}):
        f.write_text(json.dumps({"version": "v", "rules": [rule | change]}))
        assert invoke(out, runs, "--thresholds", f) != 0 and not out.exists()
    f.write_text(json.dumps({"version": "v", "rules": [rule]}))
    assert invoke(out, runs, "--thresholds", f) == 0
    target = out / "report.json"
    original = target.read_bytes()
    data = json.loads(original)
    assert data["thresholds"][0]["status"] == "not_applicable"
    assert data["strategies"]["vector_only"]["unstableCases"] == []

    def interrupt(*args):
        raise KeyboardInterrupt

    monkeypatch.setattr("os.replace", interrupt)
    assert invoke(out, runs) == 130
    assert target.read_bytes() == original and list(out.iterdir()) == [target]


def test_missing_provenance_field_is_never_equal(tmp_path, capsys):
    runs = [fixture(tmp_path / "a"), fixture(tmp_path / "b")]
    for run in runs:
        provenance = json.loads((run / "provenance.json").read_text())
        provenance.pop("answerPromptVersion")
        (run / "provenance.json").write_text(json.dumps(provenance))
    assert invoke(tmp_path / "out", runs) != 0
    assert "answerPromptVersion" in capsys.readouterr().err and not (tmp_path / "out").exists()


def test_strategy_comes_from_run_file(tmp_path, capsys):
    # provenance.json has no strategy; grouping and the rerank-only field use the run file.
    runs = [fixture(tmp_path / str(i), strategy="vector_rerank") for i in range(2)]
    assert "strategy" not in json.loads((runs[0] / "provenance.json").read_text())
    assert invoke(tmp_path / "out", runs) == 0
    assert list(
        json.loads((tmp_path / "out" / "report.json").read_text(encoding="utf-8"))["strategies"]
    ) == ["vector_rerank"]
    other = fixture(tmp_path / "c", strategy="vector_rerank", rerankModel="other")
    assert invoke(tmp_path / "out2", [runs[0], other]) != 0
    assert "rerankModel" in capsys.readouterr().err
    only = [fixture(tmp_path / "d"), fixture(tmp_path / "e", rerankModel="other")]
    assert invoke(tmp_path / "out3", only) == 0  # rerankModel is not identity for vector_only


def test_stratified_output_is_counts_only(tmp_path):
    runs = [fixture(tmp_path / str(i), changed=i == 1) for i in range(2)]
    assert invoke(tmp_path / "out", runs) == 0
    group = json.loads((tmp_path / "out" / "report.json").read_text(encoding="utf-8"))[
        "strategies"
    ]["vector_only"]
    assert group["countsByOrigin"] == {"template": 1} and group["countsByTag"] == {"faq": 1}
    assert all(
        isinstance(v, int)
        for v in [*group["countsByOrigin"].values(), *group["countsByTag"].values()]
    )
    assert all(key.split(".")[0] in {"dev", "test"} for key in group["metrics"])
    assert not any("origin:" in key or "tag:" in key for key in group["metrics"])
