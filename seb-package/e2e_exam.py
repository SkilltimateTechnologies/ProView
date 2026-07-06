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

    # go to scheduled exams
    pg.goto(f"{BASE}/student/scheduled", wait_until="networkidle", timeout=30000)
    time.sleep(2)
    pg.screenshot(path=f"{SHOTS}/10-scheduled.png", full_page=True)
    log("SCHEDULED body:\n" + pg.inner_text("body")[:700])

    # finished exams -> review
    pg.goto(f"{BASE}/student/finished", wait_until="networkidle", timeout=30000)
    time.sleep(2)
    pg.screenshot(path=f"{SHOTS}/11-finished.png", full_page=True)
    log("FINISHED body:\n" + pg.inner_text("body")[:700])

    # click first Review button if present
    rev = pg.query_selector("text=Review")
    if rev:
        rev.click(); time.sleep(3)
        pg.screenshot(path=f"{SHOTS}/12-review.png", full_page=True)
        log(f"REVIEW url={pg.url}")
        log("REVIEW body:\n" + pg.inner_text("body")[:600])
    else:
        log("no Review button found")
    b.close()
