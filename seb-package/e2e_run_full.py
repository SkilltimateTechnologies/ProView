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
    pg.get_by_text("Scheduled Exams").click()
    time.sleep(2)
    # Start the live exam
    for el in pg.query_selector_all("button:has-text('Start')"):
        if not el.is_disabled():
            el.click(); break
    time.sleep(3)
    log(f"brief url={pg.url}")

    def click_any(labels, wait=4):
        for label in labels:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and el.is_visible() and not el.is_disabled():
                log(f"click: {label!r}")
                el.click(); time.sleep(wait); return label
        return None

    # Prepare / download
    click_any(["Prepare exam","Download & start","Download"], wait=6)
    pg.screenshot(path=f"{SHOTS}/60-prepared.png", full_page=True)
    log("AFTER PREPARE:\n" + pg.inner_text("body")[:500])
    # Start secure exam
    click_any(["Start secure exam","Start exam","Begin","Enter exam"], wait=5)
    pg.screenshot(path=f"{SHOTS}/61-running.png", full_page=True)
    log(f"RUNNING url={pg.url}")
    log("RUNNING:\n" + pg.inner_text("body")[:900])

    # Answer first question if radio options present
    radios = pg.query_selector_all("input[type=radio]")
    log(f"radios: {len(radios)}")
    if radios:
        radios[0].check()
        time.sleep(1)
    # palette + next
    click_any(["Next"], wait=1)
    pg.screenshot(path=f"{SHOTS}/62-answered.png", full_page=True)

    # Submit
    click_any(["Submit exam","Submit","Finish"], wait=3)
    pg.screenshot(path=f"{SHOTS}/63-submitted.png", full_page=True)
    log(f"AFTER SUBMIT url={pg.url}")
    log("SUBMITTED:\n" + pg.inner_text("body")[:600])
    b.close()
