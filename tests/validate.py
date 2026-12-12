"""Run from this directory's parent with python tests/validate.py."""

from pathlib import Path
import json
import sys
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engine import DEFAULT, CELLS, simulate, ExperimentError, pb
from experiments import FIELDS, experiment


def run(key, **updates):
    p = {name: item[1] for name, item in FIELDS[key].items()}
    p.update(updates)
    return json.loads(experiment(dict(model=key, params=p)))


def cell(key, rate, **overrides):
    c = CELLS[key]
    config = dict(
        DEFAULT,
        cell=key,
        rate=rate,
        rn=c["rn"],
        rp=c["rp"],
        sep=c["sep"],
        cutoff=c["low"],
    )
    config.update(overrides)
    return json.loads(simulate(config))


def at(d, field, t):
    return np.interp(t, d["time"], d[field])


def check():
    print("PyBaMM", pb.__version__)
    for key, params in CELLS.items():
        slow = cell(key, 0.5, initial=1, duration=600)
        fast = cell(key, 1, initial=1, duration=600)
        std = cell(key, 1, initial=1)
        full = cell(key, 1)
        charge = cell(key, 1, mode="charge", soc=10, cutoff=params["high"])
        print(
            key,
            "preset initial voltage at 600s, 0.5C vs 1C",
            slow["voltage"][-1],
            fast["voltage"][-1],
            "1C cutoff time [s]",
            std["time"][-1],
            "100% SOC cutoff time [s]",
            full["time"][-1],
            "Q [Ah]",
            full["ah"][-1],
            "charge from 10% SOC to [V]",
            charge["voltage"][-1],
        )
        assert slow["voltage"][-1] > fast["voltage"][-1]
        assert fast["stopping"] == "duration" and fast["time"][-1] == 600
        for d in [std, full, charge]:
            assert d["stopping"] == "voltage"
            assert abs(d["voltage"][-1] - d["config"]["cutoff"]) < 1e-4
            assert len(d["x"]) == 60 and len(d["particlen"][0]) == 20
            np.testing.assert_allclose(
                d["ah"], np.array(d["time"]) * abs(d["current"]) / 3600, atol=1e-6
            )
            assert d["current"] * (d["soc"][0] - d["soc"][-1]) > 0
        assert abs(full["soc"][0] - 100) < 0.0001
        assert full["particlen"][120][10][0] > full["particlen"][120][10][-1]
        assert full["particlep"][120][10][0] < full["particlep"][120][10][-1]
    for k, v in [
        ("particle", "flux"),
        ("salt", "flux"),
        ("solid", "current"),
        ("liquid", "current"),
        ("bv", "eta"),
    ]:
        positive = run(k)
        p = positive["parameters"]
        results = []
        for sign in (1, -1, 0):
            a = sign * p[v]
            d = run(k, **{v: a})
            t = np.array(d["time"])
            if k in ("particle", "salt"):
                gradient = 3 if k == "particle" else 1 / p["eps"]
                ref = p["c0"] - gradient * a * t / p["length"]
            elif k in ("solid", "liquid"):
                ref = -a * t / t[-1] * p["length"] / p["sigma"]
            else:
                ref = (
                    2
                    * p["j0"]
                    * np.sinh(96485.33212 * a * t / t[-1] / (2 * 8.314462618 * p["T"]))
                )
            np.testing.assert_allclose(d["trace"], ref, rtol=1e-8, atol=1e-8)
            results.append(d["trace"][-1])
        print(k, "positive / negative / zero", results)
        assert len(set(results)) == 3
    p = run("bv", eta=1.0e-8)
    assert (
        abs(p["trace"][-1] / 1.0e-8 - 2 * 96485.33212 / (8.314462618 * 298.15)) < 1e-7
    )
    for amps, h in [(5, 10), (10, 10), (-5, 10), (5, 40), (0, 0)]:
        d = run("sheet", amps=amps, h=h)
        peak = max(d["temperatures"][-1])
        print("sheet", amps, h, "W", d["watts"], "peak C", peak)
        assert abs(d["volts"] * amps - d["watts"]) < 1e-10
        assert (
            abs(
                peak
                - {
                    (5, 10): 27.111265,
                    (10, 10): 33.44506,
                    (5, 40): 25.916964,
                    (0, 0): 25,
                }[(abs(amps), h)]
            )
            < 0.0001
        )
    d = run("sheet", contact=40, h=0)
    np.testing.assert_allclose(d["current"], 5 / (0.04 * 20.0e-6), rtol=1e-9)
    np.testing.assert_allclose(
        d["temperatures"][-1],
        25 + d["watts"] * 30 / (8960 * 385 * 0.06 * 0.04 * 20.0e-6),
        atol=1e-6,
    )
    groups = run("thermal")["series"]
    for d in groups:
        np.testing.assert_allclose(
            d["capacity"], np.array(d["time"]) * 5 / 3600, atol=1e-7
        )
        assert abs(d["voltage"][-1] - 2.5) < 0.0001
        print(
            "thermal",
            round(d["ambient"][0]),
            round(d["ambient"][-1]),
            d["capacity"][-1],
        )
    dyn = groups[-1]
    for t in [600, 602, 1200]:
        print(t, "s", at(dyn, "ambient", t), at(dyn, "temperature", t))
    assert at(dyn, "ambient", 602) - at(dyn, "ambient", 600) > 29.99
    assert abs(at(dyn, "temperature", 602) - at(dyn, "temperature", 600)) < 1
    alt = run("thermal", switch=1000)["series"][-1]
    assert at(alt, "temperature", 850) < at(dyn, "temperature", 850) - 1
    last = 100.0
    for n in [1, 3, 10]:
        a, b = run("age", cycles=n)["series"]
        ratio = b["capacity"][-1] / a["capacity"][-1] * 100
        assert (
            99 < ratio < last
            and b["lli"][0] > a["lli"][0]
            and b["sei"][0] > a["sei"][0]
        )
        for d in [a, b]:
            np.testing.assert_allclose(
                d["capacity"], np.array(d["time"]) * 2.5 / 3600, atol=1e-7
            )
            np.testing.assert_allclose(d["temperature"], 25, atol=1e-6)
        print(
            "SEI",
            n,
            "Q0 Qn retention% LLI%",
            a["capacity"][-1],
            b["capacity"][-1],
            ratio,
            b["lli"][0],
        )
        last = ratio
    for invalid in [
        lambda: run("sheet", contact=3),
        lambda: run("age", cycles=2.1),
        lambda: run("salt", flux=1e-5, duration=7200),
        lambda: cell("Chen2020", 4),
    ]:
        try:
            invalid()
        except ExperimentError:
            pass
        else:
            raise AssertionError("Invalid input accepted")
    print("PASS")


if __name__ == "__main__":
    check()
