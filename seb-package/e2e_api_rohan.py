from playwright.sync_api import sync_playwright
import time, json

BASE = "https://examly-3tlmts2-preview-4200.runable.site"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context().new_page()
    pg.goto(f"{BASE}/student/login", wait_until="networkidle", timeout=45000)
    time.sleep(1)
    ins = pg.query_selector_all("input")
    ins[0].fill("STU-21CS044"); ins[1].fill("Welcome@123")
    pg.get_by_role("button", name="Sign in").click()
    time.sleep(3)
    # read token from storage
    tok = pg.evaluate("() => localStorage.getItem('proview.student.token') || localStorage.getItem('examly.student.token') || Object.keys(localStorage).map(k=>k+'='+localStorage.getItem(k)).join('||')")
    print("STORAGE:", tok[:400])
    data = pg.evaluate("""async () => {
      let token = null;
      for (const k of Object.keys(localStorage)) { if (/token/i.test(k)) token = localStorage.getItem(k); }
      const r = await fetch('/api/student/exams', { headers: { 'X-Student-Token': token } });
      return { status: r.status, body: await r.text() };
    }""")
    print("API status:", data["status"])
    try:
        j = json.loads(data["body"])
        for e in j.get("exams", []):
            print(f"  - {e['title']} | status={e['status']} phase={e['phase']} q={e['questionCount']}")
    except Exception as ex:
        print("body:", data["body"][:600])
    b.close()
