"""Chen2020 DFN with lumped heat balance; all events use the same parameter set."""

import numpy as np
import pybamm

THERMAL_FIELDS = {
    "cold": ("环境 A / °C", 10, 5, 45),
    "middle": ("环境 B / °C", 25, 5, 45),
    "hot": ("环境 C / °C", 40, 5, 45),
    "switch": ("A → C 开始切换时间 / s", 600, 30, 1200),
    "rate": ("恒流放电倍率 / h⁻¹", 1, 0.5, 2),
    "h": ("表面对流换热系数 h / W m⁻² K⁻¹", 10, 5, 40),
}


def solve_thermal(p):
    series, metrics = [], []
    for key in ("cold", "middle", "hot", "step"):
        values = pybamm.ParameterValues("Chen2020")
        dynamic = key == "step"
        start = p["cold"] if dynamic else p[key]
        horizon = 5400 / p["rate"]
        knots = np.array([0.0, p["switch"], p["switch"] + 2, horizon])
        levels = 273.15 + np.array([start, start, p["hot"], p["hot"]])
        ambient = (
            pybamm.Interpolant(knots, levels, pybamm.t) if dynamic else start + 273.15
        )
        values.update(
            {
                "Initial temperature [K]": start + 273.15,
                "Ambient temperature [K]": ambient,
                "Total heat transfer coefficient [W.m-2.K-1]": p["h"],
                "Current function [A]": p["rate"]
                * values["Nominal cell capacity [A.h]"],
            }
        )
        model = pybamm.lithium_ion.DFN(
            options={"thermal": "lumped", "heat of mixing": "true"}
        )
        sim = pybamm.Simulation(
            model,
            parameter_values=values,
            solver=pybamm.IDAKLUSolver(rtol=1e-6, atol=1e-8),
        )
        sol = sim.solve(knots if dynamic else [0.0, horizon])
        end = sol.t[-1]
        if "Minimum voltage" not in sol.termination:
            raise ValueError(
                "本工况未达到下限电压，无法比较截止容量：" + sol.termination
            )
        t = np.linspace(0.0, end, 181)
        if dynamic:
            t = np.unique(np.r_[t, knots[(knots > 0) & (knots < end)]])
        cell = sol["Volume-averaged cell temperature [K]"](t=t) - 273.15
        capacity = sol["Discharge capacity [A.h]"](t=t)
        name = f"切换 {start:g} → {p['hot']:g} °C" if dynamic else f"环境 {start:g} °C"
        series.append(
            dict(
                name=name,
                time=t.tolist(),
                voltage=sol["Terminal voltage [V]"](t=t).tolist(),
                temperature=cell.tolist(),
                capacity=capacity.tolist(),
                ambient=(
                    np.interp(t, knots, levels) - 273.15
                    if dynamic
                    else np.full_like(t, start)
                ).tolist(),
            )
        )
        metrics.append(dict(label=name, value=f"{capacity[-1]:.5f} Ah　·　{end:.1f} s"))
    return dict(
        series=series,
        summary="各组在 2.50 V 截止。表中为该环境与倍率下可放出的容量和放电时长。",
        metrics=metrics,
    )
