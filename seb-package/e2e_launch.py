from playwright.sync_api import sync_playwright
import time, os

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
SHOTS = "/home/user/examly/seb-package/e2e_shots"
os.makedirs(SHOTS, exist_ok=True)
def log(m): print(f"[e2e] {m}", flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
    ctx = b.new_context(viewport={"width":1280,"height":860}, permissions=["camera","microphone"])
    pg = ctx.new_page()
    # LOGIN (Rohan)
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1)
    ins = pg.query_selector_all("input")
    ins[0].fill("STU-21CS102"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)
    log("logged in: " + pg.inner_text("body")[:120].replace("\n"," | "))

    # Navigate to the available (live) exam. It shows on Dashboard/Scheduled — click its Start.
    try:
        pg.get_by_text("Scheduled Exams").click(); time.sleep(2)
    except Exception: pass
    started=False
    for el in pg.query_selector_all("button:has-text('Start')"):
        if not el.is_disabled(): el.click(); started=True; break
    log(f"start clicked={started}")
    time.sleep(3)

    # Walk the pre-exam CTAs to reach the runner
    CTA = ["Prepare exam","Download","Continue to system check","Continue","Start secure exam","Start exam","Enter fullscreen","I understand","Begin","Enter exam","Proceed"]
    for step in range(9):
        if pg.query_selector(".opt-row") or pg.query_selector("button:has-text('Submit exam')"):
            log("RUNNER LIVE at step "+str(step)); break
        clicked=None
        for label in CTA:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and el.is_visible() and not el.is_disabled():
                el.click(); clicked=label; time.sleep(3.5); break
        pg.screenshot(path=f"{SHOTS}/L{step}-step.png", full_page=True)
        if not clicked: log("no CTA at step "+str(step)); break

    time.sleep(1)
    pg.screenshot(path=f"{SHOTS}/L20-runner.png", full_page=True)

    # Answer all 15 questions: pick first option on each, then Next
    answered=0
    for i in range(15):
        opts = pg.query_selector_all(".opt-row")
        if opts:
            opts[0].click(); answered+=1; time.sleep(0.4)
        nx = pg.query_selector("button:has-text('Next')")
        if nx and not nx.is_disabled():
            nx.click(); time.sleep(0.7)
        else:
            break
    log(f"answered ~{answered} questions")
    pg.screenshot(path=f"{SHOTS}/L21-answered.png", full_page=True)
    log("PALETTE STATE:\n" + pg.inner_text("body")[-260:])

    # Submit
    sub = pg.query_selector("button:has-text('Submit exam')") or pg.query_selector("button:has-text('Submit')")
    if sub:
        sub.click(); time.sleep(2)
        # confirm modal?
        for lbl in ["Submit exam","Yes, submit","Confirm","Submit now"]:
            cm = pg.query_selector(f"button:has-text('{lbl}')")
            if cm and cm.is_visible():
                cm.click(); break
        time.sleep(4)
        pg.screenshot(path=f"{SHOTS}/L22-submitted.png", full_page=True)
        log("AFTER SUBMIT:\n" + pg.inner_text("body")[:500])
    else:
        log("NO SUBMIT BUTTON")
    b.close()
