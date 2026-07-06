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
    ins[0].fill("STU-21CS044"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)
    log(f"logged in url={pg.url}")

    # Dashboard should show live exam. Go to scheduled/available list.
    pg.get_by_text("Scheduled Exams").click()
    time.sleep(2)
    pg.screenshot(path=f"{SHOTS}/50-list.png", full_page=True)
    log("LIST:\n" + pg.inner_text("body")[:700])

    # Find a Start/Enter button that is enabled
    started = False
    for sel in ["button:has-text('Start')","button:has-text('Enter')","button:has-text('Begin')","a:has-text('Start')"]:
        els = pg.query_selector_all(sel)
        for el in els:
            if not el.is_disabled():
                log(f"clicking {sel}")
                el.click()
                started = True
                break
        if started: break
    time.sleep(3)
    pg.screenshot(path=f"{SHOTS}/51-brief.png", full_page=True)
    log(f"url={pg.url}")
    log("BRIEF:\n" + pg.inner_text("body")[:600])

    # Download & start / Start secure exam sequence
    for _ in range(3):
        clicked = False
        for label in ["Download & start","Download","Start secure exam","Start exam","Begin exam"]:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and not el.is_disabled():
                log(f"click: {label}")
                el.click(); clicked = True
                time.sleep(4)
                break
        if not clicked: break
    pg.screenshot(path=f"{SHOTS}/52-running.png", full_page=True)
    log(f"url={pg.url}")
    log("RUNNING:\n" + pg.inner_text("body")[:800])
    b.close()
