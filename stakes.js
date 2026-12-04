// ============================================================
// STAKES.JS — Soul credits, escalation, shame posts (R1–R9)
// Loaded after pacts.js.
// ============================================================

(function () {
  'use strict';

  // ──────────────────────────────────────────────────────────
  // R1 — Credits store
  // ──────────────────────────────────────────────────────────

  const CREDITS_KEY = 'hauntedLedger.credits';
  const MINE_KEY    = 'hauntedLedger.pacts.mine';

  function loadCredits() {
    try {
      const raw = localStorage.getItem(CREDITS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { balance: 100, history: [] };
  }

  function saveCredits(data) {
    try { localStorage.setItem(CREDITS_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function creditsObj() {
    const data = loadCredits();
    // First-time initialisation: 100 credits if key was absent
    if (typeof data.balance !== 'number') data.balance = 100;
    if (!Array.isArray(data.history)) data.history = [];
    return data;
  }

  function adjustCredits(delta, reason) {
    const data = creditsObj();
    data.balance = (data.balance || 0) + delta;
    data.history.push({ ts: new Date().toISOString(), delta, reason });
    saveCredits(data);
    renderMeter();
    return data.balance;
  }

  // ──────────────────────────────────────────────────────────
  // Meter (R1)
  // ──────────────────────────────────────────────────────────

  function renderMeter() {
    const el = document.getElementById('credits-meter');
    if (!el) return;
    const bal = creditsObj().balance;
    const prev = el.dataset.shown != null ? Number(el.dataset.shown) : null;
    el.dataset.shown = String(bal);
    if (prev === null || prev === bal) { el.textContent = 'Soul credits: ' + bal; return; }
    if (bal < prev && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add('draining');
      const t0 = performance.now(), dur = 1400;
      (function step(t) {
        const k = Math.min(1, (t - t0) / dur);
        el.textContent = 'Soul credits: ' + Math.round(prev + (bal - prev) * k);
        if (k < 1) requestAnimationFrame(step);
        else { el.textContent = 'Soul credits: ' + bal; setTimeout(() => el.classList.remove('draining'), 600); }
      })(t0);
    } else {
      el.textContent = 'Soul credits: ' + bal;
    }
  }

  // ──────────────────────────────────────────────────────────
  // Mine pacts helpers
  // ──────────────────────────────────────────────────────────

  function loadMine() {
    try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveMine(arr) {
    try { localStorage.setItem(MINE_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  // ──────────────────────────────────────────────────────────
  // R2 — Reserve stake on seal
  // ──────────────────────────────────────────────────────────

  function reserveStake(amount, soulText, pactId) {
    if (!amount || amount <= 0) return;
    adjustCredits(-amount, `staked on ${soulText}`);
    // Mark pact as stake-reserved
    const mine = loadMine();
    const p = mine.find(m => m.id === pactId);
    if (p) {
      p.stakeReserved = true;
      saveMine(mine);
    }
  }

  // ──────────────────────────────────────────────────────────
  // R3 — Drain / refund (idempotent)
  // ──────────────────────────────────────────────────────────

  function processPactOutcome(pact, nowMs) {
    if (!pact.stake || pact.stake <= 0) return;
    if (pact.stakeSettled) return;        // already processed — idempotent

    const now = nowMs != null ? nowMs : Date.now();
    const due = pact.due ? new Date(pact.due).getTime() : null;
    const soul = window.HauntedLedger ? window.HauntedLedger.getSouls().find(s => String(s.id) === String(pact.soulId)) : null;
    const completed = soul && soul.completed;

    if (completed) {
      // Complete but already past due → too late, no refund
      if (due && now > due) {
        // "too late" case — do nothing (stake already drained at sealing)
        pact.stakeSettled = true;
        pact.outcome = 'too-late';
      }
      // Complete on time → refund (we refund when the soul is banished via onComplete)
    } else if (due && now > due) {
      // Deadline passed, not complete → drain (already deducted at stake; mark broken)
      pact.stakeSettled = true;
      pact.outcome = 'broken';
      adjustCredits(0, 'pact broken: stake drained');  // delta=0 because credits were taken at reserve
    }
  }

  // Called from onComplete hook in app.js via pacts.js listener
  function handleSoulComplete(soul, nowMs) {
    const mine = loadMine();
    const pact = mine.find(p => String(p.soulId) === String(soul.id));
    if (!pact || !pact.stake || pact.stake <= 0 || pact.stakeSettled) return;

    const now  = nowMs != null ? nowMs : Date.now();
    const due  = pact.due ? new Date(pact.due).getTime() : null;
    const late = due && now > due;

    pact.stakeSettled = true;
    if (!late) {
      // On time — refund
      pact.outcome = 'kept';
      adjustCredits(pact.stake, 'pact kept');
    } else {
      // Late — no refund
      pact.outcome = 'too-late';
      // No credit change; show whisper
      if (window.HauntedLedger) window.HauntedLedger.whisper('Too late — the stake is forfeit.');
    }
    saveMine(mine);
  }

  // Hook into the onComplete event exposed by app.js
  if (window.HauntedLedger && window.HauntedLedger.onComplete) {
    window.HauntedLedger.onComplete(handleSoulComplete);
  }

  // ──────────────────────────────────────────────────────────
  // R6 — Escalation levels
  // ──────────────────────────────────────────────────────────

  // Returns 0-4 for a pact given the current time
  function hauntLevel(pact, now) {
    const nowMs  = now != null ? (now instanceof Date ? now.getTime() : now) : Date.now();
    const mine   = loadMine();
    const p      = mine.find(m => m.id === pact.id) || pact;
    const due    = pact.due ? new Date(pact.due).getTime() : null;
    if (!due) return 0;

    const diff = due - nowMs;          // ms until deadline (negative = overdue)
    const h24  =  24 * 3600 * 1000;
    const h1   =       3600 * 1000;

    // Level 4: broken (outcome set) — dismissed separately
    if (p.outcome === 'broken' && !p.ghostDismissed) return (nowMs - due >= h1) ? 4 : 3;  // 3 in the first hour overdue, 4 after
    // If stakeSettled (kept or too-late), no escalation
    if (p.stakeSettled) return 0;

    if (diff > h24)  return 0;         // > 24 h
    if (diff > h1)   return 1;         // 24 h – 1 h
    if (diff > 0)    return 2;         // < 1 h
    if (diff > -Infinity) return 3;    // overdue, not yet settled
    return 0;
  }

  // ──────────────────────────────────────────────────────────
  // Apply escalation visuals to soul rows
  // ──────────────────────────────────────────────────────────

  const _whispersSent = new Set();   // tracks which pactIds we've whispered for each level

  function applyEscalation(pact, level, row) {
    const prevLevel = parseInt(row.getAttribute('data-haunt-level') || '0', 10);

    // Update data attribute
    row.setAttribute('data-haunt-level', level);

    // Remove all level-specific classes
    row.classList.remove('haunt-2', 'haunt-3', 'restless-ghost');

    if (level === 2) row.classList.add('haunt-2');
    if (level === 3) row.classList.add('haunt-3');
    if (level === 4) row.classList.add('restless-ghost');

    // Level label (create once or find existing)
    let label = row.querySelector('.haunt-level-label');
    if (!label) {
      label = document.createElement('span');
      label.className = 'haunt-level-label';
      const content = row.querySelector('.soul-content');
      if (content) content.appendChild(label);
    }

    if (level > 0) {
      label.textContent = `Haunt level ${level}`;
      label.hidden = false;
    } else {
      label.hidden = true;
    }

    // Level 4: add "Restless ghost" text + "Lay it to rest" dismiss button
    if (level === 4) {
      let ghostNote = row.querySelector('.restless-ghost-note');
      if (!ghostNote) {
        ghostNote = document.createElement('span');
        ghostNote.className = 'restless-ghost-note';
        ghostNote.textContent = 'Restless ghost';
        const content = row.querySelector('.soul-content');
        if (content) content.appendChild(ghostNote);
      }
      let dismissBtn = row.querySelector('.ghost-rest');
      if (!dismissBtn) {
        dismissBtn = document.createElement('button');
        dismissBtn.className = 'ghost-rest coven-btn coven-btn--ghost';
        dismissBtn.textContent = 'Lay it to rest';
        dismissBtn.setAttribute('aria-label', 'Dismiss restless ghost');
        dismissBtn.addEventListener('click', () => {
          const mine = loadMine();
          const p = mine.find(m => m.id === pact.id);
          if (p) { p.ghostDismissed = true; saveMine(mine); }
          row.classList.remove('restless-ghost');
          row.setAttribute('data-haunt-level', '0');
          if (label) label.hidden = true;
          if (ghostNote) ghostNote.remove();
          dismissBtn.remove();
          _removeShameLinks(row);
          document.title = document.title.replace(/^\(!+\)\s*/, '');
        });
        const delBtn = row.querySelector('.soul-delete');
        if (delBtn) row.insertBefore(dismissBtn, delBtn);
        else row.appendChild(dismissBtn);
      }
      // Add shame links if opted in
      _renderShameLinks(pact, row);
    } else {
      // Clean up level-4 elements if no longer level 4
      const ghostNote = row.querySelector('.restless-ghost-note');
      if (ghostNote) ghostNote.remove();
      const dismissBtn = row.querySelector('.ghost-rest');
      if (dismissBtn) dismissBtn.remove();
    }

    // Whisper on level change (once per level per pact)
    const whisperKey = `${pact.id}:${level}`;
    if (level > 0 && level !== prevLevel && !_whispersSent.has(whisperKey)) {
      _whispersSent.add(whisperKey);
      const msgs = {
        1: 'The pact grows restless…',
        2: 'The Banshee wails — your pact strains!',
        3: 'The deadline looms beyond the veil…',
        4: 'The pact is broken. A restless ghost walks.',
      };
      if (window.HauntedLedger) window.HauntedLedger.whisper(msgs[level] || '');
    }
  }

  // ──────────────────────────────────────────────────────────
  // R9 — Shame post links
  // ──────────────────────────────────────────────────────────

  function _shameText(pact, soulText) {
    const pageUrl = window.location.origin + window.location.pathname;
    const forfeitDesc = pact.forfeitType && pact.forfeitType !== 'Promise'
      ? `${pact.forfeitType}: ${pact.forfeit}`
      : pact.forfeit;
    return `I broke my Haunted Ledger pact: "${soulText || 'a task'}". Forfeit: ${forfeitDesc}. #HauntedLedger ${pageUrl}`;
  }

  function _renderShameLinks(pact, row) {
    if (!pact.shame) return;
    if (row.querySelector('.shame-links')) return;   // already rendered

    const mine = loadMine();
    const mp = mine.find(m => m.id === pact.id) || pact;
    if (!mp.shame) return;

    const st = row.querySelector('.soul-text');
    const text = _shameText(mp, st ? st.textContent : '');
    const enc  = encodeURIComponent(text);

    const wrap = document.createElement('div');
    wrap.className = 'shame-links';

    const aX = document.createElement('a');
    aX.className = 'shame-x';
    aX.href      = `https://twitter.com/intent/tweet?text=${enc}`;
    aX.target    = '_blank';
    aX.rel       = 'noopener noreferrer';
    aX.textContent = 'Post my shame (X)';

    const aWa = document.createElement('a');
    aWa.className = 'shame-wa';
    aWa.href      = `https://wa.me/?text=${enc}`;
    aWa.target    = '_blank';
    aWa.rel       = 'noopener noreferrer';
    aWa.textContent = 'Post my shame (WhatsApp)';

    const note = document.createElement('span');
    note.className = 'shame-note';
    note.textContent = 'Opens a pre-filled post. Nothing is posted unless you press Post on that site.';

    wrap.appendChild(aX);
    wrap.appendChild(aWa);
    wrap.appendChild(note);

    row.appendChild(wrap);
  }

  function _removeShameLinks(row) {
    const existing = row.querySelector('.shame-links');
    if (existing) existing.remove();
  }

  // ──────────────────────────────────────────────────────────
  // R6 — tick(): drain + escalation check
  // ──────────────────────────────────────────────────────────

  function tick(nowMs) {
    const now = nowMs != null ? nowMs : Date.now();
    const mine = loadMine();
    let changed = false;

    mine.forEach(pact => {
      if (!pact.due) return;
      const due = new Date(pact.due).getTime();
      const overdue = now > due;

      // Drain if overdue and not yet settled
      if (overdue && pact.stake && pact.stake > 0 && !pact.stakeSettled) {
        pact.stakeSettled = true;
        pact.outcome = 'broken';
        adjustCredits(0, 'pact broken: stake drained');
        changed = true;
      }

      // Apply escalation visuals to the soul row (if it exists in the DOM)
      const soulRow = document.querySelector(`.soul-item[data-soul-id="${CSS.escape(String(pact.soulId))}"]`);
      if (!soulRow) return;

      const level = hauntLevel(pact, now);
      applyEscalation(pact, level, soulRow);

      // Level 3: shake document title
      if (level === 3) {
        if (!document.title.startsWith('(!)')) {
          document.title = '(!) pact about to break';
        }
      } else if (level !== 4) {
        document.title = document.title.replace(/^\(!+\)\s*/, '');
      }
    });

    if (changed) saveMine(mine);
    renderMeter();
  }

  // ──────────────────────────────────────────────────────────
  // Initialise
  // ──────────────────────────────────────────────────────────

  // Ensure credits store exists
  const data = creditsObj();
  if (typeof localStorage.getItem(CREDITS_KEY) === 'undefined' || localStorage.getItem(CREDITS_KEY) === null) {
    saveCredits(data);
  }

  // Initial render
  renderMeter();

  // Run tick on load and every 30 s
  tick();
  setInterval(tick, 30000);
  // Souls are re-rendered by app.js: re-apply levels whenever the list's rows change (direct children only, so tick cannot loop)
  (function () {
    const list = document.getElementById('task-list');
    if (!list || !window.MutationObserver) return;
    let queued = false;
    new MutationObserver(() => {
      if (queued) return; queued = true;
      setTimeout(() => { queued = false; tick(); }, 0);
    }).observe(list, { childList: true });
  })();

  // ──────────────────────────────────────────────────────────
  // R7 — Public API
  // ──────────────────────────────────────────────────────────

  window.Stakes = {
    /** Returns { balance, history } */
    credits() {
      return creditsObj();
    },

    /** Reserve credits for a pact stake — called from pacts.js on seal */
    reserveStake,

    /** hauntLevel(pact, now?) → 0-4 */
    hauntLevel(pact, now) {
      const mine = loadMine();
      const p = mine.find(m => m.id === pact.id) || pact;
      return hauntLevel(p, now);
    },

    /** Run drain/escalation check immediately */
    tick,
  };

})();
