"""Cell-centred finite volumes for a two-terminal copper sheet in its own plane."""

import numpy as np
from scipy.sparse import coo_matrix, diags, eye
from scipy.sparse.linalg import factorized, spsolve

FIELDS = {
    "amps": ("端子电流 I / A", 5, -10, 10),
    "contact": ("接触宽度 / mm（2 mm 网格）", 10, 2, 40),
    "h": ("单面换热系数 h / W m⁻² K⁻¹", 10, 0, 80),
    "ambient": ("环境及初始温度 / °C", 25, 0, 50),
    "duration": ("通电时长 / s", 30, 1, 120),
}


def solve_sheet(p):
    nx, ny, dx, depth = 30, 20, 0.002, 20e-6
    sigma, conductivity, capacity = 5.8e7, 400.0, 8960.0 * 385.0
    n = nx * ny
    ids = np.arange(n).reshape(ny, nx)
    left = round(p["contact"] / 2)
    a, b = ids[:left, 0], ids[-left:, -1]
    u = np.r_[ids[:, :-1].ravel(), ids[:-1].ravel()]
    v = np.r_[ids[:, 1:].ravel(), ids[1:].ravel()]
    # Each internal square face has electrical conductance sigma * depth.
    lap = coo_matrix(
        (
            np.tile([1.0, 1.0, -1.0, -1.0], (len(u), 1)).T.ravel(),
            (np.r_[u, v, u, v], np.r_[u, v, v, u]),
        ),
        shape=(n, n),
    ).tocsc()
    contact = np.zeros(n)
    contact[np.r_[a, b]] = 2  # boundary is half a cell from its centre
    rhs = np.zeros(n)
    rhs[a] = 2
    unit = spsolve(lap + diags(contact), rhs)
    g = sigma * depth
    volt = p["amps"] / (2 * g * (1 - unit[a]).sum())
    phi = (unit * volt).reshape(ny, nx)
    jx = np.zeros((ny, nx + 1))
    jy = np.zeros((ny + 1, nx))
    jx[:, 1:-1] = -sigma * np.diff(phi, axis=1) / dx
    jy[1:-1, :] = -sigma * np.diff(phi, axis=0) / dx
    jx[:left, 0] = 2 * sigma * (volt - phi[:left, 0]) / dx
    jx[-left:, -1] = 2 * sigma * phi[-left:, -1] / dx
    # Half-face Joule powers conserve terminal electrical work exactly.
    heat = (jx[:, :-1] ** 2 + jx[:, 1:] ** 2 + jy[:-1] ** 2 + jy[1:] ** 2) / (2 * sigma)
    j = np.hypot((jx[:, :-1] + jx[:, 1:]) / 2, (jy[:-1] + jy[1:]) / 2)
    time = np.linspace(0, p["duration"], 81)
    dt = time[1]
    mat = eye(n, format="csc") * (1 + dt * 2 * p["h"] / (capacity * depth))
    advance = factorized((mat + lap * (dt * conductivity / (capacity * dx**2))).tocsc())
    rise = np.zeros(n)
    source = heat.ravel() * dt / capacity
    frames = [rise + p["ambient"]]
    for _ in time[1:]:
        rise = advance(rise + source)
        frames.append(rise + p["ambient"])
    return dict(
        time=time.tolist(),
        nx=nx,
        ny=ny,
        contacts=left,
        jx=((jx[:, :-1] + jx[:, 1:]) / 2).ravel().tolist(),
        jy=((jy[:-1] + jy[1:]) / 2).ravel().tolist(),
        current=j.ravel().tolist(),
        temperatures=np.round(frames, 6).tolist(),
        watts=float(heat.sum() * depth * dx**2),
        volts=float(volt),
        termination="达到设定通电时长",
    )
