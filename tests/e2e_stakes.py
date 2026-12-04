"""E2E for stakes, forfeit types, shame post and escalation. Usage: python tests/e2e_stakes.py [URL]
A = owner (clock shifted forward later), B = witness (shifted too), C = owner who keeps the pact."""
import os, sys, threading, functools, http.server, socketserver, datetime as dt, json, urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    class Q(h.func):
        def log_message(self, *a): pass
    s = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f"http://127.0.0.1:{s.server_address[1]}/"
SHIFT = """(()=>{const R=Date;const off=()=>+(localStorage.getItem('__shift')||0);
class D extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+off())}static now(){return R.now()+off()}}
window.Date=D;})()"""
TOMORROW = (dt.date.today() + dt.timedelta(days=1)).isoformat()
DAYS3 = str(3 * 24 * 3600 * 1000)

def run(url=None):
    srv = None
    if not url: srv, url = serve()
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
        b = p.chromium.launch(args=["--no-sandbox"], **kw)
        ctxs = [b.new_context(viewport={"width": 1280, "height": 900}) for _ in range(3)]
        for c in ctxs: c.add_init_script(SHIFT)
        a, bp, cp = [c.new_page() for c in ctxs]; errs = []
        for pg in (a, bp, cp): pg.on("pageerror", lambda e: errs.append(str(e)))
        for pg in (a, bp, cp): pg.goto(url); pg.evaluate("localStorage.clear()"); pg.reload()
        def add(pg, t, d=None):
            pg.fill("#task-input", t)
            if d: pg.fill("#due-date", d); pg.fill("#due-time", "09:00")
            pg.click(".seal-btn")
        def row(pg, text): return pg.locator(".soul-item", has_text=text).first
        def meter(pg):
            pg.wait_for_timeout(2300)  # let the drain animation finish
            return int(pg.inner_text("#credits-meter").split(":")[1].split()[0])
        # R1/R2: start at 100, a stake reserves credits, honest label
        expect(a.locator("#credits-meter")).to_contain_text("100")
        # drain animation checked below
        assert "No money moves" in a.inner_text("body")
        add(a, "Finish the deck", TOMORROW)
        row(a, "Finish the deck").locator(".pact-btn").click()
        # R4: a non-https charity link is refused
        a.fill("#pact-forfeit", "Donate 500"); a.select_option("#pact-stake", "25"); a.select_option("#pact-ftype", "Charity pledge")
        a.fill("#pact-furl", "javascript:alert(1)"); a.check("#pact-shame"); a.click("#pact-seal"); a.wait_for_timeout(500)
        assert a.input_value("#pact-link") == "" and meter(a) == 100, "javascript: url must be refused and nothing staked"
        a.fill("#pact-furl", "https://example.org/donate"); a.click("#pact-seal")
        expect(a.locator("#pact-link")).not_to_have_value(""); link = a.input_value("#pact-link"); a.keyboard.press("Escape")
        assert meter(a) == 75, meter(a)
        # witness sees stake, type, shame tag
        bp.goto(link); bp.reload(); bp.click("#haunt-recv-accept")
        wr = bp.locator(".pact-row", has_text="Finish the deck")
        expect(wr).to_contain_text("25"); expect(wr).to_contain_text("Charity pledge"); expect(wr).to_contain_text("shame")
        # R6: haunt levels by time left (pure function)
        lv = a.evaluate("""()=>{const m=JSON.parse(localStorage.getItem('hauntedLedger.pacts.mine'))[0];const due=new Date(m.due).getTime();
          return [30*3600e3, 5*3600e3, 20*60e3, -5*60e3].map(d=>window.Stakes.hauntLevel(m,new Date(due-d)))}""")
        assert lv == [0, 1, 2, 3], lv
        # R3/R6/R9: owner misses it: stake drains once, restless ghost, shame links
        a.evaluate(f"localStorage.setItem('__shift','{DAYS3}')"); a.reload(); a.wait_for_timeout(800)
        assert meter(a) == 75, "stake is not refunded on a miss"
        assert "drained" in a.evaluate("localStorage.getItem('hauntedLedger.credits')")
        a.reload(); a.wait_for_timeout(500)
        assert a.evaluate("JSON.parse(localStorage.getItem('hauntedLedger.credits')).history.filter(h=>/drained/.test(h.reason)).length") == 1, "drain must be idempotent"
        r = row(a, "Finish the deck"); expect(r).to_have_class(__import__("re").compile("restless-ghost"))
        x = r.locator(".shame-x").get_attribute("href"); w = r.locator(".shame-wa").get_attribute("href")
        assert x.startswith("https://twitter.com/intent/tweet?text=") and w.startswith("https://wa.me/?text="), (x, w)
        assert "Finish the deck" in urllib.parse.unquote(x) and "Donate 500" in urllib.parse.unquote(w)
        assert "target" in r.locator(".shame-x").evaluate("e=>e.getAttributeNames().join(',')") and "noopener" in r.locator(".shame-x").get_attribute("rel")
        assert "Nothing is posted" in a.inner_text("body")
        r.locator(".ghost-rest").click()
        assert "restless-ghost" not in (row(a, "Finish the deck").get_attribute("class") or "")
        # witness: BROKEN, charity link, settle
        bp.evaluate(f"localStorage.setItem('__shift','{DAYS3}')"); bp.reload()
        wr = bp.locator(".pact-row", has_text="Finish the deck"); expect(wr.locator(".pact-status")).to_have_text("BROKEN")
        ch = wr.locator(".pact-charity-link"); assert ch.get_attribute("href") == "https://example.org/donate" and "noopener" in ch.get_attribute("rel")
        wr.locator(".pact-settle").click(); expect(wr.locator(".pact-status")).to_have_text("SETTLED")
        bp.reload(); expect(bp.locator(".pact-row", has_text="Finish the deck").locator(".pact-status")).to_have_text("SETTLED")
        # R3: keeping the pact returns the stake
        add(cp, "Water the roses", TOMORROW); row(cp, "Water the roses").locator(".pact-btn").click()
        cp.fill("#pact-forfeit", "I buy coffee"); cp.click("#pact-seal"); expect(cp.locator("#pact-link")).not_to_have_value(""); cp.keyboard.press("Escape")
        assert meter(cp) == 90, meter(cp)
        row(cp, "Water the roses").locator(".soul-checkbox").click(); cp.wait_for_timeout(800)
        assert meter(cp) == 100, meter(cp)
        assert not errs, errs
        for c in ctxs: c.close()
        b.close()
    print("STAKES E2E PASS:", url)
if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else None)
