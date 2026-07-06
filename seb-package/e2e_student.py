from playwright.sync_api import sync_playwright
import sys, time

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
SHOTS = "/home/user/examly/seb-package/e2e_shots"
import os; os.makedirs(SHOTS, exist_ok=True)

def log(m): print(f"[e2e] {m}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width":1280,"height":860})
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(f"PAGEERROR: {e}"))

    log("goto /student/login")
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1.5)
    pg.screenshot(path=f"{SHOTS}/01-login.png")
    log(f"title={pg.title()}  url={pg.url}")
    body = pg.inner_text("body")[:400]
    log(f"body-snippet: {body!r}")

    # find login inputs
    inputs = pg.query_selector_all("input")
    log(f"inputs found: {len(inputs)}")
    for i,inp in enumerate(inputs):
        log(f"  input[{i}] type={inp.get_attribute('type')} ph={inp.get_attribute('placeholder')} name={inp.get_attribute('name')}")

    if len(inputs) >= 2:
        inputs[0].fill("STU-21CS102")
        inputs[1].fill("Welcome@123")
        pg.screenshot(path=f"{SHOTS}/02-filled.png")
        btns = pg.query_selector_all("button")
        log(f"buttons: {[b.inner_text() for b in btns]}")
        # click submit
        for bt in btns:
            if bt.get_attribute("type")=="submit" or "sign" in bt.inner_text().lower() or "log" in bt.inner_text().lower() or "start" in bt.inner_text().lower():
                bt.click(); break
        else:
            if btns: btns[0].click()
        time.sleep(3)
        pg.screenshot(path=f"{SHOTS}/03-after-login.png")
        log(f"after login url={pg.url}")
        log(f"body: {pg.inner_text('body')[:500]!r}")

    log(f"CONSOLE ERRORS: {errs}")
    b.close()
