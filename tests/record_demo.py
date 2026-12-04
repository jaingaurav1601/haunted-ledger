"""Screen-records a real walkthrough of the live app with on-screen captions (no AI voice)."""
import os, datetime as dt
from playwright.sync_api import sync_playwright
URL = "https://jaingaurav1601.github.io/haunted-ledger/"
CAP = """(t)=>{let d=document.getElementById('cap');if(!d){d=document.createElement('div');d.id='cap';
d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;background:rgba(10,5,20,.88);color:#f5d27a;font:600 24px Georgia,serif;padding:16px 28px;text-align:center;border-top:2px solid #f5d27a';document.body.appendChild(d)}d.textContent=t}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir="/tmp/vid3", record_video_size={"width": 1280, "height": 720})
    pg = ctx.new_page(); pg.goto(URL); pg.evaluate("localStorage.clear()"); pg.reload()
    cap = lambda t: pg.evaluate(CAP, t)
    yday = (dt.date.today() - dt.timedelta(days=1)).isoformat(); tmrw = (dt.date.today() + dt.timedelta(days=1)).isoformat()
    cap("Haunted Ledger: every task is a soul trapped in a cursed ledger. Built with Kiro for Kiroween 2026."); pg.mouse.move(200, 200); pg.wait_for_timeout(1500)
    for x, y in [(400, 300), (700, 250), (900, 450), (500, 500)]: pg.mouse.move(x, y, steps=25)
    cap("Live demo, real browser, no mock-ups. The lantern follows the cursor; embers and fog drift behind it."); pg.wait_for_timeout(3000)
    cap("Inscribing a soul with a deadline that has already passed..."); pg.click("#task-input"); pg.type("#task-input", "Pay the ferryman", delay=70)
    pg.fill("#due-date", yday); pg.fill("#due-time", "09:00"); pg.wait_for_timeout(800); pg.click(".seal-btn"); pg.wait_for_timeout(2500)
    cap("Overdue souls flicker, rise to the top, and a creeping vignette closes in. The ledger whispers a warning."); pg.wait_for_timeout(4000)
    cap("Two more souls: one due tomorrow, one with no deadline."); 
    pg.type("#task-input", "Feed the raven", delay=70); pg.fill("#due-date", tmrw); pg.fill("#due-time", "18:00"); pg.click(".seal-btn"); pg.wait_for_timeout(1500)
    pg.type("#task-input", "Sweep the crypt", delay=70); pg.click(".seal-btn"); pg.wait_for_timeout(3000)
    cap("Whispers react to the state of the ledger."); pg.wait_for_timeout(3500)
    cap("Ambient audio is synthesized with WebAudio, muted by default, toggled here (or Alt+A)."); pg.click("#audio-toggle"); pg.wait_for_timeout(3500); pg.click("#audio-toggle")
    cap("Banishing a soul: check it off and it dissolves into particles."); pg.wait_for_timeout(1500); pg.locator(".soul-checkbox").nth(1).check(); pg.wait_for_timeout(4000)
    cap("Souls persist in localStorage: reloading the page keeps the ledger."); pg.wait_for_timeout(1500); pg.reload(); pg.wait_for_timeout(1000); cap("Reloaded. Same souls, same ledger."); pg.wait_for_timeout(3500)
    cap("Fully keyboard accessible: Tab, Enter, labelled controls, and reduced-motion support."); pg.focus("#task-input")
    for _ in range(4): pg.keyboard.press("Tab"); pg.wait_for_timeout(700)
    pg.wait_for_timeout(2000)
    pg.goto("https://github.com/jaingaurav1601/haunted-ledger/tree/main/.kiro/specs/haunted-ledger"); pg.wait_for_timeout(1000)
    cap("Built spec-first with Kiro: requirements.md, design.md and tasks.md live in /.kiro, with a steering file for the gothic design system."); pg.wait_for_timeout(6000)
    pg.goto("https://github.com/jaingaurav1601/haunted-ledger/tree/main/.kiro/steering"); pg.wait_for_timeout(1000)
    cap("Repo: github.com/jaingaurav1601/haunted-ledger (MIT). Live: jaingaurav1601.github.io/haunted-ledger"); pg.wait_for_timeout(6000)
    ctx.close(); b.close()
