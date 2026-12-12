"""Optional site checks. Start server.py before running."""

import os
import shutil
from playwright.sync_api import sync_playwright

base = os.environ.get("LAB_URL", "http://127.0.0.1:3000").rstrip("/") + "/"
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
    )
    p = b.new_page(viewport=dict(width=1366, height=900))
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.set_default_timeout(35000)
    loc = p.locator

    def run():
        p.click("#run")
        with p.expect_response("**/api/simulate") as info:
            p.click("#solve")
        assert info.value.ok, info.value.text()
        p.wait_for_function('!document.querySelector("#run").disabled')
        return info.value.json()

    p.goto(base, wait_until="networkidle")
    p.wait_for_selector("#graph polyline")
    assert loc("#voltage").inner_text() == "3.675"
    p.click("#explore")
    p.wait_for_selector("#viewer canvas")
    for ch in range(3):
        p.click(f'[data-ch="{ch}"]')
        assert loc("#viewer canvas").is_visible()
    p.click("#vPlay")
    p.wait_for_function('Number(document.querySelector("#vTime").value)>120')
    p.click("#vPlay")
    loc("#vTime").press("End")
    p.click("#vclose")
    p.wait_for_function('document.querySelector("#timeline").value==="360"')
    p.click("#add")
    p.select_option("#cell", "Prada2013")
    p.click("#advanced")
    p.fill("#duration", "600")
    p.check("#initial")
    p.click("#settings .primary")
    d = run()
    assert abs(d["voltage"][-1] - 3.205) < 0.002
    for tab in loc("#charts button").all():
        tab.click()
        assert loc("#graph polyline").count()
    p.click("#add")
    p.click('a[href="#compare"]')
    assert loc("tbody tr").count() == 2
    p.click("[data-axis=ah]")
    assert loc("#comparePlot polyline").count() == 2
    p.click('nav a[href="#lab"]')
    p.click("#reset")
    p.click("[data-mode=charge]")
    assert run()["current"] < 0
    print("DFN / 3D / comparison PASS")
    for k in ["particle", "salt", "solid", "liquid", "bv", "sheet", "age", "thermal"]:
        p.goto(base + "lab?model=" + k, wait_until="networkidle")
        p.click("#mrun")
        p.wait_for_selector("#reading:not(:empty)")
        if loc("#physical").count():
            assert "三维" in loc("#engineType").inner_text()
        p.click("#mplay")
        p.wait_for_timeout(450)
        p.click("#mplay")
        loc("#mbar").press("End")
        p.set_viewport_size(dict(width=375, height=800))
        p.wait_for_timeout(150)
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert all(el.bounding_box()["height"] > 180 for el in loc(".subPlot").all())
        print(k, loc("#reading").inner_text())
        p.click("#backParams")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert p.input_value(".modselect select") == k
        p.set_viewport_size(dict(width=1366, height=900))
    assert not errors, errors
    print("Browser PASS")
    b.close()
