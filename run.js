// Run Pact: Ghost Chase. A run pact completes only through an escaped run.
(function () {
  'use strict';
  const RUNS_KEY = 'hl_runs';
  const START_GAP = 6, GHOST_RATE = 1.5;

  function loadRuns() { try { return JSON.parse(localStorage.getItem(RUNS_KEY) || '{}'); } catch (e) { return {}; } }
  function saveRun(id, r) { const a = loadRuns(); a[id] = r; try { localStorage.setItem(RUNS_KEY, JSON.stringify(a)); } catch (e) {} }
  function minePacts() { try { return JSON.parse(localStorage.getItem('hauntedLedger.pacts.mine') || '[]'); } catch (e) { return []; } }
  function pactForSoul(soulId) {
    const s = window.HauntedLedger.getSouls().find(x => String(x.id) === String(soulId));
    if (!s || !s.pactId) return null;
    const p = minePacts().find(m => m.id === s.pactId);
    return p && p.run ? p : null;
  }

  // Pure model
  function model(target) {
    return {
      target, steps: 0, gap: START_GAP, caught: false, escaped: false,
      step() { if (this.caught || this.escaped) return; this.steps++; this.gap += 1; if (this.steps >= this.target) this.escaped = true; },
      tick(dt) { if (this.caught || this.escaped) return; this.gap -= GHOST_RATE * dt; if (this.gap <= 0) { this.gap = 0; this.caught = true; } }
    };
  }

  // Kind selector in the pact dialog
  const kindEl = document.getElementById('pact-kind'), stepsEl = document.getElementById('pact-steps');
  if (kindEl && stepsEl) {
    kindEl.addEventListener('change', () => { stepsEl.hidden = kindEl.value !== 'run'; });
  }

  // Overlay
  let ov = null, cur = null;
  function buildOverlay() {
    ov = document.createElement('div');
    ov.id = 'run-overlay'; ov.hidden = true;
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Ghost Chase');
    ov.innerHTML = `
      <div class="run-card">
        <h2 class="run-title">Ghost Chase</h2>
        <p id="run-target" class="run-line"></p>
        <canvas id="run-canvas" width="480" height="220" aria-label="Ghost chase game"></canvas>
        <p id="run-status" class="run-line" aria-live="polite"></p>
        <div class="run-actions">
          <button id="run-tap" class="coven-btn coven-btn--primary">Step (tap, Space, or alternate arrows)</button>
          <button id="run-phone" class="coven-btn coven-btn--ghost">Use phone motion</button>
          <button id="run-retry" class="coven-btn coven-btn--ghost" hidden>Try again</button>
          <button id="run-close" class="coven-btn coven-btn--ghost">Close</button>
        </div>
        <p class="run-honest">Mode: <span id="run-mode">manual taps</span>. Steps are phone-reported or manual taps. The signature proves the proof was not edited, not that you moved. No money moves.</p>
      </div>`;
    document.body.appendChild(ov);
    ov.querySelector('#run-tap').addEventListener('click', () => doStep());
    ov.querySelector('#run-close').addEventListener('click', closeOv);
    ov.querySelector('#run-retry').addEventListener('click', () => startRun(cur.pact));
    ov.querySelector('#run-phone').addEventListener('click', enablePhone);
  }

  let raf = 0, last = 0, lastArrow = '', motionOn = false, lastStepAt = 0;
  function draw() {
    const c = ov.querySelector('#run-canvas'), g = c.getContext('2d'), m = cur.m;
    g.fillStyle = '#12061f'; g.fillRect(0, 0, 480, 220);
    g.fillStyle = '#2b1740'; g.fillRect(0, 170, 480, 50);
    g.font = '22px serif'; g.textBaseline = 'alphabetic';
    const off = (m.steps * 18) % 120;
    for (let x = -off; x < 520; x += 120) { g.fillStyle="#3b2452"; g.fillRect(x, 140, 22, 30); g.beginPath(); g.arc(x+11,140,11,Math.PI,0); g.fill(); };
    const heroX = 300, ghostX = Math.max(10, heroX - m.gap * 22);
    // hero: stick runner
    const ph = Math.sin(m.steps * 1.2) * 8;
    g.strokeStyle = '#ffd9a0'; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.arc(heroX, 128, 9, 0, 6.3); g.stroke();
    g.beginPath(); g.moveTo(heroX, 137); g.lineTo(heroX, 160); g.moveTo(heroX, 160); g.lineTo(heroX - 10 + ph, 182); g.moveTo(heroX, 160); g.lineTo(heroX + 10 - ph, 182);
    g.moveTo(heroX, 143); g.lineTo(heroX - 12 - ph, 154); g.moveTo(heroX, 143); g.lineTo(heroX + 12 + ph, 154); g.stroke();
    // ghost
    const gy = 120 + Math.sin(performance.now() / 200) * 6;
    g.fillStyle = 'rgba(230,220,255,0.92)';
    g.beginPath(); g.arc(ghostX, gy, 22, Math.PI, 0); g.lineTo(ghostX + 22, gy + 40); g.lineTo(ghostX + 11, gy + 32); g.lineTo(ghostX, gy + 40); g.lineTo(ghostX - 11, gy + 32); g.lineTo(ghostX - 22, gy + 40); g.closePath(); g.fill();
    g.fillStyle = '#12061f'; g.beginPath(); g.arc(ghostX - 8, gy - 2, 4, 0, 6.3); g.arc(ghostX + 8, gy - 2, 4, 0, 6.3); g.fill();
    g.fillStyle = '#ffd9a0'; g.font = '14px monospace';
    g.fillText(`${m.steps} / ${m.target} steps   gap ${m.gap.toFixed(1)}`, 12, 20);
  }
  function status() {
    const m = cur.m, s = ov.querySelector('#run-status');
    if (m.escaped) s.textContent = 'Escaped! The ghost is left behind.';
    else if (m.caught) s.textContent = 'Caught by the ghost.';
    else s.textContent = 'Run. Do not let the ghost reach you.';
    ov.querySelector('#run-retry').hidden = !m.caught;
  }
  function loop(t) {
    if (!cur || ov.hidden) return;
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    cur.m.tick(dt); draw(); status();
    if (!cur.m.caught && !cur.m.escaped) raf = requestAnimationFrame(loop);
  }
  function doStep(mode) {
    if (!cur) return;
    if (mode) cur.mode = mode;
    cur.m.step(); draw(); status();
    if (cur.m.escaped) finish();
  }
  function finish() {
    cancelAnimationFrame(raf);
    complete(cur.pact, { steps: cur.m.steps, mode: cur.mode, escaped: true });
    setTimeout(closeOv, 600);
  }
  function complete(pact, result) {
    saveRun(pact.id, result);
    const li = document.querySelector(`#task-list li[data-soul-id="${pact.soulId}"]`);
    const cb = li && li.querySelector('.soul-checkbox');
    if (cb && !cb.checked) { cb._runOk = true; cb.click(); cb._runOk = false; }
  }
  function startRun(pact) {
    if (!ov) buildOverlay();
    cur = { pact, m: model(pact.run.steps), mode: 'manual' };
    ov.querySelector('#run-target').textContent = `Target: ${pact.run.steps} steps before the deadline.`;
    ov.querySelector('#run-mode').textContent = motionOn ? 'phone-reported' : 'manual taps';
    if (motionOn) cur.mode = 'phone';
    ov.hidden = false; cancelAnimationFrame(raf); last = performance.now(); status(); draw();
    raf = requestAnimationFrame(loop);
    ov.querySelector('#run-tap').focus();
  }
  function closeOv() { if (ov) ov.hidden = true; cancelAnimationFrame(raf); cur = null; }

  function enablePhone() {
    const go = () => {
      motionOn = true; if (cur) { cur.mode = 'phone'; }
      ov.querySelector('#run-mode').textContent = 'phone-reported';
      window.addEventListener('devicemotion', onMotion);
    };
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().then(r => { if (r === 'granted') go(); else ov.querySelector('#run-status').textContent = 'Motion permission denied. Use manual taps.'; }).catch(() => {});
    } else if (typeof DeviceMotionEvent !== 'undefined') { go(); }
    else ov.querySelector('#run-status').textContent = 'No motion sensor here. Use manual taps.';
  }
  let above = false;
  function onMotion(e) {
    if (!cur || !motionOn) return;
    const a = e.accelerationIncludingGravity; if (!a) return;
    const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
    const now = performance.now();
    if (mag > 13 && !above && now - lastStepAt > 280) { above = true; lastStepAt = now; doStep('phone'); }
    else if (mag < 11) above = false;
  }

  document.addEventListener('keydown', e => {
    if (!ov || ov.hidden) return;
    if (e.key === 'Escape') { closeOv(); return; }
    if (e.key === ' ') { e.preventDefault(); doStep('manual'); }
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.key !== lastArrow) { lastArrow = e.key; doStep('manual'); }
  });

  // Guard: ticking a run pact's checkbox without an escaped run opens the game
  document.addEventListener('click', e => {
    const cb = e.target.closest && e.target.closest('.soul-checkbox');
    if (!cb || cb._runOk) { if (cb) cb._runOk = false; return; }
    const li = cb.closest('li'); if (!li) return;
    const pact = pactForSoul(li.getAttribute('data-soul-id'));
    if (!pact) return;
    const r = loadRuns()[pact.id];
    if (r && r.escaped) return;
    if (cb.checked) { e.preventDefault(); e.stopPropagation(); startRun(pact); }  // checked = the click is trying to complete it
  }, true);

  // Run buttons on run-pact rows
  function addRunButtons() {
    document.querySelectorAll('#task-list li[data-soul-id]').forEach(li => {
      if (li.querySelector('.run-btn')) return;
      const pact = pactForSoul(li.getAttribute('data-soul-id'));
      if (!pact) return;
      const done = li.querySelector('.soul-checkbox') && li.querySelector('.soul-checkbox').checked;
      if (done) return;
      const b = document.createElement('button');
      b.className = 'run-btn coven-btn coven-btn--primary';
      b.textContent = `Run ${pact.run.steps} steps`;
      b.addEventListener('click', () => startRun(pact));
      const del = li.querySelector('.soul-delete');
      if (del) li.insertBefore(b, del); else li.appendChild(b);
    });
  }
  const list = document.getElementById('task-list');
  if (list) { new MutationObserver(() => addRunButtons()).observe(list, { childList: true }); }
  addRunButtons();

  window.Run = {
    model,
    get(id) { return loadRuns()[id] || null; },
    start(pactId) { const p = minePacts().find(m => m.id === pactId); if (p && p.run) startRun(p); },
    // Test hook: records an escaped run with mode "simulated" and completes the task
    simulate(pactId, steps, mode) {
      const p = minePacts().find(m => m.id === pactId); if (!p || !p.run) return false;
      complete(p, { steps: steps || p.run.steps, mode: mode || 'simulated', escaped: true });
      return true;
    }
  };
})();
