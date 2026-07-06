from playwright.sync_api import sync_playwright
import time, os

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
SHOTS = "/home/user/examly/seb-package/e2e_shots"
os.makedirs(SHOTS, exist_ok=True)
def log(m): print(f"[e2e] {m}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width":1280,"height":860})
    pg = ctx.new_page()
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1)
    ins = pg.query_selector_all("input")
    ins[0].fill("STU-21CS102"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)

    pg.get_by_text("Scheduled Exams").click()
    time.sleep(2)
    pg.screenshot(path=f"{SHOTS}/30-scheduled.png", full_page=True)
    log("SCHEDULED:\n" + pg.inner_text("body")[:800])
    # look for a start/enter button
    for label in ["Start","Enter","Begin","Open","Download"]:
        el = pg.query_selector(f"text={label}")
        if el:
            log(f"found button: {label}")
    b.close()
