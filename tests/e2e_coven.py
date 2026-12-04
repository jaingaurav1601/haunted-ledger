"""E2E for the Coven and signed haunts. Usage: python tests/e2e_coven.py [URL]
With no URL it serves this repo on localhost and tests that. Two separate browser contexts act as two ledgers."""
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

def run(url=None):
    srv = None
    if not url: srv, url = serve()
    with sync_playwright() as p:
        kw = {"executable_path": os.environ["CHROME"]} if os.environ.get("CHROME") else {}
        b = p.chromium.launch(args=["--no-sandbox"], **kw)
        A = b.new_context(viewport={"width": 1280, "height": 900}); B = b.new_context(viewport={"width": 1280, "height": 900})
        a = A.new_page(); bp = B.new_page(); errs = []
        for pg in (a, bp): pg.on("pageerror", lambda e: errs.append(str(e)))
        a.goto(url); a.evaluate("localStorage.clear()"); a.reload()
        yday = (dt.date.today() - dt.timedelta(days=1)).isoformat(); week = (dt.date.today() + dt.timedelta(days=7)).isoformat()
        def add(pg, t, d=None):
            pg.fill("#task-input", t)
            if d: pg.fill("#due-date", d); pg.fill("#due-time", "09:00")
            pg.click(".seal-btn")
        # summoning with an empty ledger does nothing harmful
        expect(a.locator("#summon-btn")).to_be_disabled()
        add(a, "Plan the funeral and book the organist, then send invites", week)
        add(a, "Pay the ferryman", yday); add(a, "Sweep the crypt")
        # agent card
        a.click("#agent-card-btn"); expect(a.locator("#agent-card-json")).to_contain_text("skills"); card = a.inner_text("#agent-card-json"); a.keyboard.press("Escape")
        c = json.loads(card); assert {s["id"] for s in c["skills"]} >= {"rank", "split", "wail", "send-soul"}, c
        assert "not full" in json.dumps(c).lower() or "a2a-style" in json.dumps(c).lower()
        assert json.loads((ROOT / "agent-card.json").read_text())["name"] == c["name"]
        # coven round
        a.click("#summon-btn"); a.wait_for_timeout(9000)
        log = a.inner_text("#seance-log-list")
        low = log.lower()
        for w in ("banshee", "reaper", "medium", "t-001", "completed"): assert w in low, (w, log[:400])
        assert "Doom #1" in a.inner_text("#task-list")
        assert "Pay the ferryman" in a.locator(".soul-item").first.inner_text(), "overdue soul must be Doom #1"
        expect(a.locator("#rites-proposal")).to_be_visible()
        n = a.locator("#rites-checklist li").count(); assert n >= 3, n
        before = a.locator(".soul-item").count(); a.click("#accept-rites-btn"); a.wait_for_timeout(800)
        assert a.locator(".soul-item").count() >= before + n
        # signed haunt: send from A
        a.locator(".haunt-send-btn").first.click()
        link = a.input_value("#haunt-send-link"); assert "#haunt=" in link
        fp = a.inner_text("#haunt-send-fingerprint"); assert fp.strip()
        raw = json.loads(a.inner_text("#haunt-send-raw")); assert "sig" in json.dumps(raw)
        # receive on B: verified
        bp.goto(url); bp.evaluate("localStorage.clear()"); bp.goto(link.replace(link.split("#")[0], url)); bp.reload()
        bp.wait_for_timeout(1500)
        txt = bp.inner_text("#haunt-recv-dialog").lower(); assert "verified" in txt and "tampered" not in bp.inner_text("#haunt-recv-tampered").lower() or bp.locator("#haunt-recv-tampered").is_hidden()
        bp.click("#haunt-recv-accept"); bp.wait_for_timeout(600); assert bp.locator(".soul-item").count() == 1
        assert "haunted by" in bp.inner_text("#task-list").lower()
        # tamper demo from A: receiver must reject
        a.click("#haunt-send-tamper")
        a.wait_for_timeout(1500)
        t = a.inner_text("#haunt-recv-dialog").lower() + a.inner_text("#haunt-recv-tampered").lower()
        assert "tampered" in t, t
        assert a.locator("#haunt-recv-accept").is_hidden() or not a.locator("#haunt-recv-accept").is_visible()
        # hand-edited link is rejected too
        bad = link[:-6] + ("AAAAAA" if not link.endswith("AAAAAA") else "BBBBBB")
        bp.goto(url); bp.goto(bad.replace(bad.split("#")[0], url)); bp.reload(); bp.wait_for_timeout(1500)
        assert "tampered" in (bp.inner_text("#haunt-recv-dialog") + bp.inner_text("#haunt-recv-tampered")).lower()
        assert not errs, errs
        b.close()
    print("COVEN E2E PASS:", url)

if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else None)
