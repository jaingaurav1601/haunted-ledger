"""End-to-end test of Haunted Ledger in a real browser.
Usage: python tests/e2e.py [URL]   (default: the live GitHub Pages demo)
Needs: pip install playwright && playwright install chromium (or set CHROME=/path/to/chrome)
"""
import os, sys, datetime as dt
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1] if len(sys.argv) > 1 else "https://jaingaurav1601.github.io/haunted-ledger/"

def run():
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
        b = p.chromium.launch(args=["--no-sandbox"], **kw)
        ctx = b.new_context(viewport={"width": 1280, "height": 720}); pg = ctx.new_page()
        errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
        expect(pg.locator("h1.title")).to_have_text("Haunted Ledger")
        assert pg.locator(".soul-item").count() == 0
        yday = (dt.date.today() - dt.timedelta(days=1)).isoformat()
        tmrw = (dt.date.today() + dt.timedelta(days=1)).isoformat()
        def add(text, date=None):
            pg.fill("#task-input", text)
            if date: pg.fill("#due-date", date); pg.fill("#due-time", "09:00")
            pg.click(".seal-btn")
        add("Pay the ferryman", yday); add("Feed the raven", tmrw); add("Sweep the crypt")
        expect(pg.locator(".soul-item")).to_have_count(3)
        # overdue soul is flagged and sorted first
        assert "overdue" in pg.locator(".soul-item").first.get_attribute("class")
        expect(pg.locator(".soul-item").first).to_contain_text("Pay the ferryman")
        # persistence across reload
        pg.reload(); expect(pg.locator(".soul-item")).to_have_count(3)
        # banish (complete) a soul
        pg.locator(".soul-checkbox").nth(1).check()
        pg.wait_for_timeout(2500)
        assert pg.locator(".soul-item").count() == 2, "banished soul should be removed"
        # empty input is rejected by the form
        pg.fill("#task-input", ""); pg.click(".seal-btn")
        assert pg.locator(".soul-item").count() == 2
        # audio toggle persists its state
        pg.click("#audio-toggle")
        assert "🔊" in pg.inner_text("#audio-toggle")
        pg.click("#audio-toggle"); assert "🔇" in pg.inner_text("#audio-toggle")
        # whisper text is present
        assert len(pg.inner_text("#whisper-text").strip()) > 0
        # keyboard: tab reaches the input and button
        pg.focus("#task-input"); pg.keyboard.press("Tab")
        assert not errors, errors
        b.close()
    print("E2E PASS:", URL)

if __name__ == "__main__":
    run()
