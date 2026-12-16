import pytest
from conftest import REPO, RUN_FILES

from chat_gun_eval.bootstrap import Sampling
from chat_gun_eval.groups import Group
from chat_gun_eval.parity import recorded
from chat_gun_eval.reader import read_run
from chat_gun_eval.report import leaves
from chat_gun_eval.statistics import measure
from chat_gun_eval.units import extract

CHAINS = sorted((REPO / "backend/data/commerce-eval/results").glob("chain-eval-*/run.json"))


@pytest.mark.parametrize("path", RUN_FILES + CHAINS)
def test_all_points(path):
    units = extract(read_run(path))
    expected = leaves(recorded(units.item))
    for metric in units.ratios:
        result = measure(Group([units]), None, metric, Sampling(draws=0))
        if expected[metric] is None:
            assert result.baseline.point is None and result.baseline.n == 0, metric
        else:
            assert result.baseline.point == pytest.approx(expected[metric], abs=1e-9, rel=0), metric
