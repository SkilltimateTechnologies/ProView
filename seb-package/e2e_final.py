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

    CTA = ["Prepare exam","Continue to system check","Continue","Start secure exam","Start exam","Enter fullscreen","I understand","Begin","Enter exam","Proceed"]
    seen = set()
    for step in range(8):
        body = pg.inner_text("body")[:200].replace("\n"," | ")
        log(f"step{step}: {body}")
        pg.screenshot(path=f"{SHOTS}/7{step}-step.png", full_page=True)
        # is the runner live? look for question palette / timer
        if pg.query_selector("input[type=radio]") or pg.query_selector("text=Submit exam"):
            log("RUNNER LIVE")
            break
        clicked=None
        for label in CTA:
            el = pg.query_selector(f"button:has-text('{label}')")
            if el and el.is_visible() and not el.is_disabled():
                if label in seen and step>2: continue
                el.click(); clicked=label; seen.add(label); time.sleep(3.5); break
        if not clicked:
            log("no CTA found, stopping")
            break

    # In runner: answer, navigate, submit
    time.sleep(1)
    pg.screenshot(path=f"{SHOTS}/80-runner.png", full_page=True)
    log("RUNNER:\n" + pg.inner_text("body")[:700])
    radios = pg.query_selector_all("input[type=radio]")
    log(f"radios={len(radios)}")
    if radios:
        radios[0].check(); time.sleep(0.5)
    # answer a few by clicking Next + first radio each page
    for i in range(4):
        nx = pg.query_selector("button:has-text('Next')")
        if nx and not nx.is_disabled():
            nx.click(); time.sleep(1)
            r = pg.query_selector_all("input[type=radio]")
            if r: r[0].check()
    pg.screenshot(path=f"{SHOTS}/81-answered.png", full_page=True)

    sub = pg.query_selector("button:has-text('Submit exam')") or pg.query_selector("button:has-text('Submit')")
    if sub:
        sub.click(); time.sleep(4)
        pg.screenshot(path=f"{SHOTS}/82-submitted.png", full_page=True)
        log("SUBMITTED:\n" + pg.inner_text("body")[:600])
    else:
        log("no submit button")
    b.close()
