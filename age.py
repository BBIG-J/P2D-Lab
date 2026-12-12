"""Repeated reference discharges with an unbroken electrochemical state."""

import numpy as np
import pybamm as pb

FIELDS = {"cycles": ("额外循环次数 N / 次", 3, 1, 10)}


def solve_age(p):
    n = int(p["cycles"])
    model = pb.lithium_ion.DFN(options={"SEI": "solvent-diffusion limited"})
    par = pb.ParameterValues("OKane2022")
    cycle = (
        "Charge at C/2 until 4.2 V",
        "Hold at 4.2 V until C/20",
        "Rest for 30 minutes",
        "Discharge at C/2 until 2.5 V",
    )
    ex = pb.Experiment([cycle] * (n + 1), period="60 seconds", temperature="25 oC")
    sim = pb.Simulation(
        model,
        parameter_values=par,
        experiment=ex,
        solver=pb.IDAKLUSolver(rtol=1e-6, atol=1e-8),
    )
    sol = sim.solve(initial_soc=0.2, calc_esoh=False)
    if len(sol.cycles) != n + 1:
        raise ValueError("未完成规定次数，请减少循环次数。")
    series = []
    for i in (0, n):
        step = sol.cycles[i].steps[-1]
        t = np.linspace(step.t[0], step.t[-1], 181)

        def sample(key):
            return step[key](t=t)

        voltage = sample("Terminal voltage [V]")
        if abs(voltage[-1] - 2.5) > 0.002:
            raise ValueError("未达到参考放电截止条件。")
        capacity = sample("Discharge capacity [A.h]")
        series.append(
            dict(
                name="首次参考" if not i else f"额外 {i} 圈",
                time=(t - t[0]).tolist(),
                voltage=voltage.tolist(),
                capacity=(capacity - capacity[0]).tolist(),
                temperature=(
                    sample("Volume-averaged cell temperature [K]") - 273.15
                ).tolist(),
                lli=sample("Loss of lithium inventory [%]").tolist(),
                sei=(sample("X-averaged negative SEI thickness [m]") * 1e9).tolist(),
            )
        )
    q0, qn = [s["capacity"][-1] for s in series]
    return dict(
        series=series,
        metrics=[
            dict(label="首次容量", value=f"{q0:.6f} Ah"),
            dict(label=f"额外 {n} 圈后", value=f"{qn:.6f} Ah"),
            dict(label="容量保持率", value=f"{qn/q0*100:.5f}%"),
        ],
        summary="相同充电、静置和 C/2 参考放电条件。保持率为两次参考容量之比。",
    )
