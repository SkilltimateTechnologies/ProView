from playwright.sync_api import sync_playwright
import time, os

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
SHOTS = "/home/user/examly/seb-package/e2e_shots"
def log(m): print(f"[e2e] {m}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width":1280,"height":860}, permissions=["camera"])
    pg = ctx.new_page()
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1)
    ins = pg.query_selector_all("input")
    ins[0].fill("STU-21CS044"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)
    pg.get_by_text("Scheduled Exams").click()
    time.sleep(2)
    for el in pg.query_selector_all("button:has-text('Start')"):
        if not el.is_disabled(): el.click(); break
    time.sleep(3)
    CTA = ["Prepare exam","Continue to system check","Continue","Start secure exam","Enter fullscreen","I understand","Begin"]
    for _ in range(8):
        if "QUESTION PALETTE" in pg.inner_text("body"): break
        for label in CTA:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and el.is_visible() and not el.is_disabled():
                el.click(); time.sleep(3); break
    log("in runner")

    # answer each question: click first option card, then Next
    for i in range(15):
        # option cards look like rows with letter A/B/C/D — click the container
        opt = pg.query_selector("[class*=option], button:has-text('True'), label")
        # try clicking the first answer row by its letter badge parent
        cards = pg.query_selector_all("div:has(> div:text-is('A')), div:has(> div:text-is('True'))")
        clicked=False
        for c in pg.query_selector_all("div,button,label"):
            t = (c.inner_text() or "").strip()
            if t in ("A","B","True") or t.startswith("A\n") :
                try:
                    c.click(); clicked=True; break
                except: pass
        nx = pg.query_selector("button:has-text('Next')")
        if nx and not nx.is_disabled():
            nx.click(); time.sleep(0.6)
        else:
            break
    pg.screenshot(path=f"{SHOTS}/90-answered.png", full_page=True)
    log("PALETTE STATE:\n" + pg.inner_text("body")[-300:])

    sub = pg.query_selector("button:has-text('Submit exam')")
    if sub:
        sub.click(); time.sleep(4)
        # confirm dialog?
        conf = pg.query_selector("button:has-text('Submit'):not(:has-text('exam'))") or pg.query_selector("button:has-text('Confirm')") or pg.query_selector("button:has-text('Yes')")
        if conf:
            conf.click(); time.sleep(4)
        pg.screenshot(path=f"{SHOTS}/91-submitted.png", full_page=True)
        log(f"AFTER SUBMIT url={pg.url}")
        log("RESULT:\n" + pg.inner_text("body")[:500])
    b.close()
