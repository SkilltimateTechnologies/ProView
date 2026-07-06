from playwright.sync_api import sync_playwright
BASE = "http://localhost:4200"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    pg.goto(f"{BASE}/student/login", wait_until="networkidle")
    pg.fill("input[placeholder='STU-21CS102']", "STU-21CS102")
    pg.fill("input[type='password']", "Welcome@123")
    pg.click("button:has-text('Sign in')")
    pg.wait_for_timeout(2500)
    tok = pg.evaluate("localStorage.getItem('examly:token')")
    print("TOKEN:", tok[:20] if tok else None)
    res = pg.evaluate("""async () => {
      const r = await fetch('/api/student/exams', { headers: { 'X-Student-Token': localStorage.getItem('examly:token') }});
      return { status: r.status, body: await r.text() };
    }""")
    print("STATUS:", res["status"])
    print("BODY:", res["body"][:2000])
    b.close()
