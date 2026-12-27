import json
from pathlib import Path

import pytest
from conftest import kb_data, research_data, write_run

from chat_gun_eval.cli import main
from chat_gun_eval.groups import group
from chat_gun_eval.kb import rescore
from chat_gun_eval.models import KBRun
from chat_gun_eval.reader import read_run


def metered(directory):
    data = kb_data()
    fixture = json.loads((Path(__file__).parent / "fixtures/usage-v1.json").read_bytes())
    table = fixture.pop("priceTable")
    template = data["results"][0]
    data.update(fixture)
    data["results"] = [
        dict(template, caseId=f"case-{i}", **row) for i, row in enumerate(data["results"])
    ]
    data["summary"] = rescore(KBRun.model_validate_json(json.dumps(data)))
    path = write_run(directory, data)
    provenance = directory / "provenance.json"
    provenance.write_text(
        json.dumps(
            dict(json.loads(provenance.read_bytes()), priceTable=table, datasetSha256="a" * 64)
        )
    )
    return path, data


@pytest.mark.parametrize(
    ("field", "value"),
    [("amountMicros", 44), ("status", "estimated"), ("role", "other"), ("status", "unpriced")],
)
def test_ts_fixture(tmp_path, capsys, field, value):
    path, data = metered(tmp_path)
    assert main(["parity", str(path)]) == 0
    data["results"][0]["usage"][0][field] = value
    path.write_text(json.dumps(data))
    assert main(["parity", str(path)]) != 0
    error = capsys.readouterr().err
    assert str(path) in error and field in error and "usage" in error
    if field == "amountMicros":
        assert "case-0.usage[0]" in error and "TS=44 Python=1" in error


def test_exact_summary_and_price_fingerprint(tmp_path, capsys):
    path, data = metered(tmp_path)
    data["usageSummary"]["groups"]["dev"]["subject"]["meanMicros"] += 1e-10
    path.write_text(json.dumps(data))
    assert main(["parity", str(path)]) == 1
    assert "usageSummary.groups.dev.subject.meanMicros" in capsys.readouterr().err
    prov = tmp_path / "provenance.json"
    p = json.loads(prov.read_bytes())
    p["priceTable"]["entries"][0]["inputPerMillion"] = "3"
    prov.write_text(json.dumps(p))
    assert main(["parity", str(path)]) == 2
    assert "priceTable" in capsys.readouterr().err


def test_research_version_and_identity(tmp_path, capsys):
    old = write_run(tmp_path / "old", research_data())
    data = research_data()
    data["summaryDefinitionVersion"] = "research-summary@2"
    for v in data["summary"]["latency"].values():
        v["p95Ms"] = v["p90Ms"]
    path = write_run(tmp_path / "new", data)
    assert main(["parity", str(old), str(path)]) == 0
    assert len(group([read_run(old), read_run(path)]).runs) == 2
    data["summary"]["latency"]["all"]["p95Ms"] = 12345
    path.write_text(json.dumps(data))
    assert main(["parity", str(path)]) == 1
    assert "latency.all.p95Ms" in capsys.readouterr().err
