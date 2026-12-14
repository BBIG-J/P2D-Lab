"""Five independent teaching experiments. SI units internally."""

import numpy as np
from scipy.integrate import solve_ivp

N = 40
F, R = 96485.33212, 8.314462618

# label, default, minimum, maximum
DURATION = ("观测时长 tₘ / s", 600, 1, 7200)
CONFIG = {
    "particle": {
        "length": ("颗粒半径 R / m", 5e-6, 1e-7, 5e-5),
        "D": ("固相扩散系数 Dₛ / m² s⁻¹", 1e-14, 1e-16, 1e-12),
        "c0": ("初始浓度 c₀ / mol m⁻³", 20000, 100, 50000),
        "flux": ("表面向外摩尔通量 J / mol m⁻² s⁻¹", 1e-6, -1e-5, 1e-5),
    },
    "salt": {
        "length": ("隔膜厚度 L / m", 25e-6, 1e-6, 2e-4),
        "D": ("有效扩散系数 Dₑff / m² s⁻¹", 5e-11, 1e-12, 1e-9),
        "eps": ("孔隙率 ε / 1", 0.45, 0.1, 0.9),
        "c0": ("初始盐浓度 c₀ / mol m⁻³", 1000, 100, 3000),
        "flux": ("右端向外通量 J / mol m⁻² s⁻¹", 2e-6, -1e-5, 1e-5),
    },
    "bv": {
        "eta": ("终点过电位 η / V", 0.06, -0.15, 0.15),
        "j0": ("交换电流密度 j₀ / A m⁻²", 2, 0.01, 100),
        "T": ("温度 T / K", 298.15, 273, 333),
    },
}
for k, sigma in [("solid", 10), ("liquid", 0.5)]:
    CONFIG[k] = {
        "length": ("导电层厚度 L / m", 1e-4, 1e-6, 1e-3),
        "sigma": ("有效电导率 / S m⁻¹", sigma, 0.01, 1000),
        "current": ("右端终点电流密度 I / A m⁻²", 20, -100, 100),
    }
for fields in CONFIG.values():
    fields["duration"] = DURATION


def solve_single(k, p):
    t = np.linspace(0, p["duration"], 121)
    end = "达到设定时长"
    if k in ("particle", "salt"):
        edges = np.linspace(0, p["length"], N + 1)
        x = (edges[1:] + edges[:-1]) / 2
        area = edges**2 if k == "particle" else np.ones(N + 1)
        volume = np.diff(edges**3) / 3 if k == "particle" else np.diff(edges) * p["eps"]

        def rhs(_, c):
            flux = np.r_[0, -p["D"] * np.diff(c) / np.diff(x), p["flux"]]
            return -np.diff(area * flux) / volume

        result = solve_ivp(
            rhs,
            (0, t[-1]),
            np.full(N, p["c0"]),
            t_eval=t,
            method="BDF",
            rtol=1e-8,
            atol=1e-7,
        )
        if not result.success:
            raise ValueError("扩散求解失败，请调整参数")
        y = result.y.T
        if np.min(y) <= 0:
            raise ValueError("该通量和时长导致网格浓度耗尽，请减小向外通量或缩短时长")
        trace = np.average(y, axis=1, weights=volume)
        trace_label = "体积平均浓度 / mol m⁻³"
    elif k in ("solid", "liquid"):
        x = np.linspace(0, p["length"], N + 1)
        y = -(p["current"] * t / t[-1])[:, None] * x / p["sigma"]
        trace = y[:, -1]
        trace_label = "右端电位 / V"
    else:
        x = p["eta"] * t / t[-1]
        trace = 2 * p["j0"] * np.sinh(F * x / (2 * R * p["T"]))
        y = np.broadcast_to(trace, (len(t), len(t)))
        trace_label = "界面电流密度 / A m⁻²"
    concentration = k in ("particle", "salt")
    return dict(
        time=t.tolist(),
        x=(x if k == "bv" else x * 1e6).tolist(),
        frames=y.tolist(),
        trace=trace.tolist(),
        traceLabel=trace_label,
        termination=end,
        xlabel={"bv": "过电位 / V", "particle": "颗粒半径 / μm"}.get(
            k, "厚度坐标 / μm"
        ),
        ylabel=(
            "浓度 / mol m⁻³"
            if concentration
            else trace_label if k == "bv" else "电位 / V"
        ),
    )
