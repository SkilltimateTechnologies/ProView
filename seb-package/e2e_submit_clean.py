from playwright.sync_api import sync_playwright
import time, os

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
SHOTS = "/home/user/examly/seb-package/e2e_shots"
def log(m): print(f"[e2e] {m}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width":1280,"height":860}, permissions=["camera","microphone"])
    pg = ctx.new_page()
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1)
    ins = pg.query_selector_all("input")
    ins[0].fill("STU-21CS102"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)
    try: pg.get_by_text("Scheduled Exams").click(); time.sleep(2)
    except Exception: pass
    for el in pg.query_selector_all("button:has-text('Start')"):
        if not el.is_disabled(): el.click(); break
    time.sleep(3)
    CTA = ["Prepare exam","Download","Continue to system check","Continue","Resume exam","Start secure exam","Start exam","Enter fullscreen","I understand","Begin","Enter exam","Proceed"]
    for step in range(9):
        if pg.query_selector(".opt-row") or pg.query_selector("textarea") or pg.query_selector("button:has-text('Submit exam')"):
            break
        clicked=None
        for label in CTA:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and el.is_visible() and not el.is_disabled():
                el.click(); clicked=label; time.sleep(3.5); break
        if not clicked: break

    # Answer each of 15 by type, navigating with palette cells to avoid stale Next
    for i in range(15):
        # click palette cell i+1
        cell = pg.query_selector(f".pal-cell >> nth={i}")
        if cell:
            cell.click(); time.sleep(0.5)
        opts = pg.query_selector_all(".opt-row")
        ta = pg.query_selector("textarea")
        if opts:
            opts[0].click(); time.sleep(0.3)
        elif ta:
            ta.fill("Sample answer for verification."); time.sleep(0.3)
    pg.screenshot(path=f"{SHOTS}/S1-all-answered.png", full_page=True)
    log("STATE:\n" + pg.inner_text("body")[-220:])

    # robust submit: re-query right before click, wait for confirm modal, click confirm
    pg.wait_for_timeout(500)
    btn = pg.get_by_role("button", name="Submit exam")
    btn.click(); time.sleep(1.5)
    for lbl in ["Submit exam","Yes, submit","Confirm","Submit now","Yes"]:
        m = pg.query_selector(f"button:has-text('{lbl}')")
        if m and m.is_visible():
            try: m.click()
            except Exception: pass
            break
    time.sleep(5)
    pg.screenshot(path=f"{SHOTS}/S2-submitted.png", full_page=True)
    log("AFTER SUBMIT:\n" + pg.inner_text("body")[:500])
    b.close()
