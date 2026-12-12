"""Public schema and validation for eight independent teaching modules."""

from functools import lru_cache
import json
import numpy as np
from engine import pb, SOLVER_LOCK, ExperimentError
import independent
import sheet
import thermal
import age

FIELDS = dict(
    independent.CONFIG,
    thermal=thermal.THERMAL_FIELDS,
    age=age.FIELDS,
    sheet=sheet.FIELDS,
)


@lru_cache(maxsize=1)
def metadata():
    presets = {}
    for key in ("Chen2020", "Prada2013", "OKane2022"):
        par = pb.ParameterValues(key)
        presets[key] = {k: getattr(v, "__name__", str(v)) for k, v in par.items()}
    return json.dumps(
        dict(fields=FIELDS, presets=presets, version=pb.__version__), ensure_ascii=False
    ).encode()


def experiment(raw):
    if (
        not isinstance(raw, dict)
        or not isinstance(raw.get("model"), str)
        or raw["model"] not in FIELDS
    ):
        raise ExperimentError("未知实验。")
    k = raw["model"]
    fields = FIELDS[k]
    p = raw.get("params")
    if not isinstance(p, dict) or set(fields) != set(p):
        raise ExperimentError("请输入所有必要参数。")
    for key, (label, _, lo, hi) in fields.items():
        if type(p[key]) not in (float, int) or not lo <= p[key] <= hi:
            raise ExperimentError(f"{label} 的范围为 [{lo}, {hi}]。")
    if k == "sheet" and p["contact"] % 2:
        raise ExperimentError("接触宽度必须是 2 mm 的整数倍。")
    if k == "age" and p["cycles"] % 1:
        raise ExperimentError("循环次数必须是整数。")
    with SOLVER_LOCK:
        try:
            return solve(k, tuple(p[key] for key in fields))
        except ValueError as exc:
            raise ExperimentError(str(exc)) from exc
        except pb.SolverError as exc:
            raise ExperimentError("本组工况未收敛，请调整工况后重试。") from exc


@lru_cache(maxsize=20)
def solve(k, values):
    p = dict(zip(FIELDS[k], values))
    if k == "sheet":
        result = sheet.solve_sheet(p)
    elif k == "age":
        result = age.solve_age(p)
    elif k == "thermal":
        result = thermal.solve_thermal(p)
    else:
        result = independent.solve_single(k, p)
    result.update(parameters=p, model=k, version=pb.__version__)
    return json.dumps(result, allow_nan=False, separators=(",", ":")).encode()
