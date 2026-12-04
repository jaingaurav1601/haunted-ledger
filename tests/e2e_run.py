"""E2E for the Run Pact (Ghost Chase). Usage: python tests/e2e_run.py [URL]
A = owner who runs, B = witness, C = owner who never runs."""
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
        def add(pg, t, d):
            pg.fill("#task-input", t); pg.fill("#due-date", d); pg.fill("#due-time", "09:00"); pg.click(".seal-btn")
        def row(pg, text): return pg.locator(".soul-item", has_text=text).first
        def seal_run(pg, text, steps):
            add(pg, text, TOMORROW)
            row(pg, text).locator(".pact-btn").click()
            pg.select_option("#pact-kind", "run"); pg.fill("#pact-steps", str(steps))
            pg.fill("#pact-forfeit", "Donate 500"); pg.select_option("#pact-stake", "25"); pg.check("#pact-shame")
            pg.click("#pact-seal"); expect(pg.locator("#pact-link")).not_to_have_value("")
            l = pg.input_value("#pact-link"); pg.keyboard.press("Escape"); return l
        # pure model
        m = a.evaluate("""()=>{const m=Run.model(10);for(let i=0;i<9;i++)m.step();const a=m.escaped;m.step();
          const c=Run.model(10);c.tick(5);return [a,m.escaped,c.caught]}""")
        assert m == [False, True, True], m
        # R1: seal a 10 step run pact, witness accepts
        link = seal_run(a, "Run the graveyard", 10)
        bp.goto(link); bp.reload(); bp.click("#haunt-recv-accept")
        expect(bp.locator(".pact-row", has_text="Run the graveyard")).to_contain_text("10 steps")
        # R2: ticking without a run opens the game, task stays open
        expect(row(a, "Run the graveyard").locator(".run-btn")).to_have_count(1)
        row(a, "Run the graveyard").locator(".soul-checkbox").click()
        expect(a.locator("#run-overlay")).to_be_visible()
        assert not row(a, "Run the graveyard").locator(".soul-checkbox").is_checked()
        assert "not that you moved" in a.inner_text("#run-overlay") and "No money moves" in a.inner_text("#run-overlay")
        # R3: ghost catches an idle runner, then retry
        a.wait_for_timeout(4800)
        expect(a.locator("#run-status")).to_contain_text("Caught"); expect(a.locator("#run-retry")).to_be_visible()
        a.click("#run-retry")
        # R4/R5: tap to the target and escape, proof dialog appears
        for _ in range(10): a.click("#run-tap")
        expect(a.locator("#proof-link")).not_to_have_value("", timeout=8000)
        proof = a.input_value("#proof-link"); a.keyboard.press("Escape")
        assert row(a, "Run the graveyard").locator(".soul-checkbox").is_checked()
        # R6: witness sees steps, escaped, mode
        bp.goto(proof); bp.reload()
        wr = bp.locator(".pact-row", has_text="Run the graveyard")
        expect(wr).to_contain_text("ran 10 steps"); expect(wr).to_contain_text("escaped"); expect(wr).to_contain_text("manual taps")
        expect(wr.locator(".pact-status")).to_have_text("KEPT")
        # R7: simulate hook, mode labelled
        a.keyboard.press("Escape")
        link2 = seal_run(a, "Phone run", 12)
        bp.goto(link2); bp.reload(); bp.click("#haunt-recv-accept")
        pid = a.evaluate("JSON.parse(localStorage.getItem('hauntedLedger.pacts.mine')).slice(-1)[0].id")
        assert a.evaluate(f"Run.simulate('{pid}', 12, 'phone')")
        expect(a.locator("#proof-link")).not_to_have_value("", timeout=8000)
        proof2 = a.input_value("#proof-link")
        bp.goto(proof2); bp.reload()
        expect(bp.locator(".pact-row", has_text="Phone run")).to_contain_text("phone-reported")
        # R9: a run pact never run and past the deadline fires every penalty
        seal_run(cp, "Never ran", 20)
        before = cp.evaluate("Stakes.credits().balance")
        cp.evaluate(f"localStorage.setItem('__shift', '{DAYS3}')"); cp.reload(); cp.wait_for_timeout(2500)
        r = row(cp, "Never ran")
        expect(r).to_contain_text("Haunt level 4"); expect(r.locator(".shame-x")).to_be_visible(); expect(r.locator(".shame-wa")).to_be_visible()
        assert cp.evaluate("Stakes.credits().balance") == before, "stake was already drained at seal"
        assert errs == [], errs
        b.close()
    if srv: srv.shutdown()
    print("RUN E2E PASS:", url)

if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else None)
