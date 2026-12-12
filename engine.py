"""Isothermal Doyle–Fuller–Newman experiments. All inputs are in UI units."""

import os

os.environ["PYBAMM_DISABLE_TELEMETRY"] = "true"
os.environ.setdefault("OMP_NUM_THREADS", "1")

from functools import lru_cache
import json
import math
import threading
import numpy as np
import pybamm as pb

CELLS = {
    "Chen2020": dict(low=2.5, high=4.2, rn=5.86, rp=5.22, sep=12),
    "Prada2013": dict(low=2, high=3.6, rn=5, rp=0.05, sep=25),
}
DEFAULT = dict(
    cell="Chen2020",
    mode="discharge",
    rate=1,
    soc=100,
    temp=25,
    cutoff=2.5,
    rn=5.86,
    rp=5.22,
    sep=12,
    duration=0,
    initial=0,
)
SOLVER_LOCK = threading.Lock()


class ExperimentError(ValueError):
    pass


def validate(raw):
    if not isinstance(raw, dict) or set(raw) != set(DEFAULT):
        raise ExperimentError("实验参数不完整，请重置后再试。")
    cell, mode = raw["cell"], raw["mode"]
    if (
        not isinstance(cell, str)
        or cell not in CELLS
        or mode not in ("charge", "discharge")
    ):
        raise ExperimentError("请选择电池体系和工况。")
    params = CELLS[cell]
    limits = dict(
        duration=(0, 86400),
        initial=(0, 1),
        rate=(0.05, 3),
        soc=(0, 100),
        temp=(0, 55),
        cutoff=(params["low"], params["high"]),
        rn=(1, 15),
        rp=(0.03, 0.3) if cell == "Prada2013" else (1, 15),
        sep=(7, 45),
    )
    for name, (lo, hi) in limits.items():
        v = raw[name]
        if type(v) not in (float, int) or not lo <= v <= hi or not math.isfinite(v):
            raise ExperimentError(f"请输入 {lo} 至 {hi} 范围内的有效数值。")
    if raw["initial"] not in (0, 1) or 0 < raw["duration"] < 1:
        raise ExperimentError("请检查初始条件和时长。")
    if mode == "charge" and raw["soc"] >= 100:
        raise ExperimentError("初始 SOC 已达 100%，请降低初始值后再充电。")
    if mode == "discharge" and raw["soc"] <= 0:
        raise ExperimentError("初始 SOC 为 0%，请提高初始值后再放电。")
    return {key: raw[key] for key in DEFAULT}


@lru_cache(maxsize=24)
def _cached(values):
    p = dict(zip(DEFAULT, values))
    a = pb.ParameterValues(p["cell"])
    # Reference the unmodified cell's stoichiometric endpoints. A different
    # stopping voltage must not redefine what an input SOC of 100% means.
    x0, x1, _, _ = pb.lithium_ion.get_min_max_stoichiometries(a)
    if not p["initial"]:
        a.set_initial_state(p["soc"] / 100.0)
    dis = p["mode"] == "discharge"
    cap = a["Nominal cell capacity [A.h]"]
    current = (1 if dis else -1) * p["rate"] * cap
    a.update(
        {
            "Current function [A]": current,
            "Initial temperature [K]": p["temp"] + 273.15,
            "Ambient temperature [K]": p["temp"] + 273.15,
            "Negative particle radius [m]": p["rn"] * 1e-6,
            "Positive particle radius [m]": p["rp"] * 1e-6,
            "Separator thickness [m]": p["sep"] * 1e-6,
            ("Lower" if dis else "Upper") + " voltage cut-off [V]": p["cutoff"],
        }
    )
    model = pb.lithium_ion.DFN(options={"thermal": "isothermal"})
    sim = pb.Simulation(
        model, parameter_values=a, solver=pb.IDAKLUSolver(atol=1e-6, rtol=1e-5)
    )
    # Stop at the chosen voltage, or the appropriate SOC endpoint.
    qref = (
        a["Negative electrode thickness [m]"]
        * a["Electrode width [m]"]
        * a["Electrode height [m]"]
    )
    qref *= (
        a["Negative electrode active material volume fraction"]
        * a["Maximum concentration in negative electrode [mol.m-3]"]
    )
    qref *= (
        a["Number of electrodes connected in parallel to make a cell"]
        * (x1 - x0)
        * float(pb.constants.F.value)
        / 3600
    )
    end = qref * (p["soc"] if dis else 100 - p["soc"]) * 36 / abs(current)
    if p["initial"]:
        end = 5400 / p["rate"]
    if p["duration"]:
        end = min(end, p["duration"])
    try:
        sol = sim.solve([0, float(end)])
    except (pb.SolverError, ValueError) as exc:
        if any(
            word in str(exc).lower()
            for word in ("voltage", "initial conditions", "event")
        ):
            raise ExperimentError(
                "起始电压已越过截止条件。请降低倍率，调整初始 SOC 或截止电压。"
            ) from exc
        raise ExperimentError(
            "这组工况没有收敛，请降低倍率或恢复默认的电极参数。"
        ) from exc
    t = np.linspace(0, sol.t[-1], 361)

    def field(key, digits=5):
        data = sol[key](t)
        return np.round(data.T, digits).tolist()

    d = dict(
        config=p,
        engine=pb.__version__,
        nominal=cap,
        current=round(current, 6),
        stopping=(
            ("duration" if p["initial"] or p["duration"] == end else "soc")
            if sol.termination == "final time"
            else "voltage"
        ),
        time=t.round(5).tolist(),
        voltage=field("Terminal voltage [V]"),
        ocv=field("Battery open-circuit voltage [V]"),
        ah=np.abs(sol["Discharge capacity [A.h]"](t)).round(6).tolist(),
        soc=(100 * (sol["Negative electrode stoichiometry"](t) - x0) / (x1 - x0))
        .clip(0, 100)
        .round(5)
        .tolist(),
        x=(sol["x [m]"].entries[:, 0] * 1e6).round(6).tolist(),
        lengths=[
            round(a[zone + " thickness [m]"] * 1e6, 4)
            for zone in ("Negative electrode", "Separator", "Positive electrode")
        ],
        ce=field("Electrolyte concentration [mol.m-3]", 3),
        pe=field("Electrolyte potential [V]", 6),
    )
    for tag, region in (("n", "Negative"), ("p", "Positive")):
        d["j" + tag] = field(region + " electrode interfacial current density [A.m-2]")
        d["ps" + tag] = field(region + " electrode potential [V]", 6)
        d["cs" + tag] = field(region + " particle surface concentration [mol.m-3]", 2)
        d["max" + tag] = a[
            "Maximum concentration in " + region.lower() + " electrode [mol.m-3]"
        ]
        d["r" + tag] = (
            (sol[f"r_{tag} [m]"].entries[:, 0, 0] / (p["r" + tag] * 1e-6))
            .round(7)
            .tolist()
        )
        # Order is [time][electrode depth][radial coordinate].
        d["particle" + tag] = field(region + " particle concentration [mol.m-3]", 2)
    return json.dumps(d, allow_nan=False, separators=(",", ":")).encode()


def simulate(raw):
    clean = validate(raw)
    with SOLVER_LOCK:
        return _cached(tuple(clean.values()))
