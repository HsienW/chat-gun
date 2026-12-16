import json
from dataclasses import asdict

from chat_gun_eval.bootstrap import Sampling, bootstrap, estimate, interval


def test_sampling():
    config = Sampling()
    seed = config.for_metric(["b", "a"], "test.mrr")
    assert seed == config.for_metric(["a", "b"], "test.mrr", "none")
    assert seed != config.for_metric(["a", "b"], "test.mrr", "c1-threshold-v2")
    assert config.draws == 10000
    sample = [(0, 1), (1, 1)]
    left, right, diff = bootstrap(sample, sample, seed, config.draws)
    assert left == right and left.ci95 == (0, 1) and diff.ci95 == (0, 0)

    def encoded(s):
        return json.dumps(asdict(bootstrap([(i, 1) for i in range(15)], None, s, 100)[0])).encode()

    assert encoded(seed) == encoded(seed) != encoded(seed + 1)
    assert estimate([(1, 1), (0, 3)]) == 0.25
    assert bootstrap([(0, 0)], None, 1, 100)[0].ci95 is None
    assert bootstrap([(0, 0)] * 9 + [(1, 1)], None, 1, 100)[0].unstable
    assert not interval([1] * 95, 100).unstable
    assert interval([1] * 94, 100).unstable
