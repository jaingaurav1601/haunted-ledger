"""E2E for Blood Pacts. Usage: python tests/e2e_pacts.py [URL]
Three separate browser contexts: A = owner, B = witness (its clock is shifted forward by script), C = a stranger."""
import os, sys, threading, functools, http.server, socketserver, datetime as dt, json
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

def run(url=None):
    srv = None
    if not url: srv, url = serve()
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
        b = p.chromium.launch(args=["--no-sandbox"], **kw)
        ctxs = [b.new_context(viewport={"width": 1280, "height": 900}) for _ in range(3)]
        ctxs[1].add_init_script(SHIFT)
        a, bp, cp = [c.new_page() for c in ctxs]; errs = []
        for pg in (a, bp, cp): pg.on("pageerror", lambda e: errs.append(str(e)))
        for pg in (a, bp, cp): pg.goto(url); pg.evaluate("localStorage.clear()"); pg.reload()
        def add(pg, t, d=None):
            pg.fill("#task-input", t)
            if d: pg.fill("#due-date", d); pg.fill("#due-time", "09:00")
            pg.click(".seal-btn")
        def row(pg, text): return pg.locator(".soul-item", has_text=text).first
        def seal(text, forfeit, name):
            r = row(a, text); r.locator(".pact-btn").click()
            a.fill("#pact-forfeit", forfeit); a.fill("#pact-name", name); a.click("#pact-seal")
            expect(a.locator("#pact-link")).not_to_have_value("")
            link = a.input_value("#pact-link"); assert "#haunt=" in link
            assert a.inner_text("#pact-fingerprint").strip(), "fingerprint missing"
            return link
        # R1: no deadline, no pact
        add(a, "Sweep the crypt")
        assert row(a, "Sweep the crypt").locator(".pact-btn").is_disabled(), "pact needs a deadline"
        add(a, "Finish the pitch deck", TOMORROW); add(a, "Call the mother", TOMORROW)
        # seal, send, witness
        link1 = seal("Finish the pitch deck", "I buy the coffee", "Asha"); a.keyboard.press("Escape")
        bp.goto(link1); bp.reload()
        expect(bp.locator("#haunt-recv-dialog")).to_contain_text("Pact received")
        expect(bp.locator("#haunt-recv-dialog")).to_contain_text("I buy the coffee")
        bp.click("#haunt-recv-accept")
        r1 = bp.locator(".pact-row", has_text="Finish the pitch deck"); expect(r1.locator(".pact-status")).to_have_text("PENDING")
        # tampered pact link is rejected, one clean message
        bad = link1[:-6] + ("AAAAAA" if not link1.endswith("AAAAAA") else "BBBBBB")
        cp.goto(bad); cp.reload(); expect(cp.locator("#haunt-recv-dialog")).to_contain_text("TAMPERED"); t = cp.inner_text("#haunt-recv-dialog"); assert "TAMPERED" in t and "parse error" not in t.lower(), t
        # tamper demo button in the pact dialog
        row(a, "Call the mother").locator(".pact-btn").click(); a.fill("#pact-forfeit", "I wash the dishes"); a.click("#pact-seal")
        expect(a.locator("#pact-link")).not_to_have_value(""); link2 = a.input_value("#pact-link"); a.keyboard.press("Escape")
        # owner completes the pact soul: proof dialog, proof link
        row(a, "Finish the pitch deck").locator(".soul-checkbox").click()
        expect(a.locator("#proof-dialog")).to_be_visible(); proof = a.input_value("#proof-link"); assert "#haunt=" in proof
        a.keyboard.press("Escape")
        # a stranger's ledger has no such pact: not tamper wording
        cp.goto(proof); cp.reload(); expect(cp.locator("#haunt-recv-dialog")).to_contain_text("No matching pact"); t = cp.inner_text("#haunt-recv-dialog").lower(); assert "no matching pact" in t and "tampered" not in t, t
        # witness opens the proof: KEPT
        bp.goto(proof); bp.reload()
        expect(bp.locator("#haunt-recv-dialog")).to_be_visible()
        r1 = bp.locator(".pact-row", has_text="Finish the pitch deck"); expect(r1.locator(".pact-status")).to_have_text("KEPT")
        # second pact: witness accepts, deadline passes on the witness clock, no proof: BROKEN with forfeit
        bp.goto(link2); bp.reload(); bp.click("#haunt-recv-accept")
        expect(bp.locator(".pact-row", has_text="Call the mother").locator(".pact-status")).to_have_text("PENDING")
        bp.evaluate("localStorage.setItem('__shift', String(3*24*3600*1000))"); bp.reload()
        r2 = bp.locator(".pact-row", has_text="Call the mother"); expect(r2.locator(".pact-status")).to_have_text("BROKEN")
        assert "owes: I wash the dishes" in r2.inner_text(), r2.inner_text()
        assert bp.locator(".pact-row", has_text="Finish the pitch deck").locator(".pact-status").inner_text() == "KEPT"
        # Banshee wails about the broken pact
        add(bp, "Water the ghost plant"); bp.click("#summon-btn"); bp.wait_for_timeout(9000)
        log = bp.inner_text("#seance-log-list").lower(); assert "pact-broken" in log, log[:500]
        # honest label
        assert "promise between friends" in bp.inner_text("#pacts-panel")
        assert not errs, errs
        for c in ctxs: c.close()
        b.close()
    print("PACTS E2E PASS:", url)
if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else None)
