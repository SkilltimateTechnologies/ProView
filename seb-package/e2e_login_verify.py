from playwright.sync_api import sync_playwright
import sys

BASE = "http://localhost:4200"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    # 1. login page
    pg.goto(f"{BASE}/student/login", wait_until="networkidle")
    pg.screenshot(path="e2e_shots/v1_login.png")
    print("login page title:", pg.title())
    # fill and submit
    pg.fill("input[placeholder='STU-21CS102']", "STU-21CS102")
    pg.fill("input[type='password']", "Welcome@123")
    pg.click("button:has-text('Sign in')")
    pg.wait_for_timeout(3000)
    pg.screenshot(path="e2e_shots/v2_dashboard.png")
    print("after login url:", pg.url)
    body = pg.inner_text("body")
    print("has Placement exam:", "Placement" in body)
    print("has Available/Start:", "Start" in body or "Available" in body or "available" in body)
    # 2. exit page
    pg.goto(f"{BASE}/student/exit", wait_until="networkidle")
    pg.screenshot(path="e2e_shots/v3_exit.png")
    print("exit page body has Session ended:", "Session ended" in pg.inner_text("body"))
    b.close()
print("DONE")
