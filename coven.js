// ============================================================
// THE COVEN — task bus, three agents, Séance log, rites flow
// ============================================================
// Agents are pure functions of the souls array.
// The bus drives state transitions (submitted → working → completed).
// No LLM, no network. A2A-style structure only.
// ============================================================

(function () {
  'use strict';

  // ──────────────────────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────────────────────

  const reducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STEP_DELAY = () => (reducedMotion() ? 0 : 600); // ms per state step

  let _taskSeq = 0;
  function nextTaskId() {
    _taskSeq += 1;
    return 't-' + String(_taskSeq).padStart(3, '0');
  }

  // ──────────────────────────────────────────────────────────
  // Task bus
  // ──────────────────────────────────────────────────────────

  const bus = (() => {
    const listeners = [];
    return {
      post(task) {
        listeners.forEach(fn => { try { fn(task); } catch (e) { /* ignore */ } });
        return task;
      },
      subscribe(fn) { listeners.push(fn); }
    };
  })();

  function makeTask({ from, to, skill, input }) {
    return {
      id: nextTaskId(),
      from,
      to,
      skill,
      state: 'submitted',
      input,
      output: null,
      createdAt: new Date().toISOString()
    };
  }

  // ──────────────────────────────────────────────────────────
  // Doom score (R2.4)
  // ──────────────────────────────────────────────────────────

  function doomScore(soul) {
    const now = new Date();
    if (soul.dueAt) {
      const due = new Date(soul.dueAt);
      if (due < now) return 100; // overdue
      const hoursUntilDue = (due - now) / 3_600_000;
      return Math.max(0, Math.round(100 - hoursUntilDue * 2));
    }
    return 10; // no due date
  }

  // ──────────────────────────────────────────────────────────
  // Agents (pure functions)
  // ──────────────────────────────────────────────────────────

  // Banshee – skill: wail
  // Returns { wails: string[], overdueSouls: soul[] }
  function agentBanshee(souls) {
    const now = new Date();
    const overdueSouls = souls.filter(s => !s.completed && s.dueAt && new Date(s.dueAt) < now);
    const wails = overdueSouls.map(s => `The spirit of "${s.text}" wails without rest...`);

    // R9: add wails for broken witnessed pacts
    try {
      const witnessed = JSON.parse(localStorage.getItem('hauntedLedger.pacts.witnessed') || '[]');
      witnessed.forEach(wp => {
        const st = window.Pacts ? window.Pacts.status(wp, now) : null;
        if (st === 'BROKEN') {
          const who = wp.name || wp.fingerprint;
          wails.push(`banshee -> ledger [wail] pact broken: "${wp.soul.text}" — ${who} owes: ${wp.forfeit}`);
        }
      });
    } catch (e) { /* ignore */ }

    return { wails, overdueSouls };
  }

  // Reaper – skill: rank
  // Returns { rankedSouls: [{soul, doom, badge}] }
  function agentReaper(souls) {
    const active = souls.filter(s => !s.completed);
    const scored = active.map(s => ({ soul: s, doom: doomScore(s) }));
    scored.sort((a, b) => {
      if (b.doom !== a.doom) return b.doom - a.doom;
      return new Date(a.soul.createdAt) - new Date(b.soul.createdAt);
    });
    const rankedSouls = scored.map((item, i) => ({
      ...item,
      badge: `Doom #${i + 1}`
    }));
    return { rankedSouls };
  }

  // Medium – skill: split
  // Returns { rites: string[] }
  function agentMedium(soul) {
    if (!soul) return { rites: ['Begin', 'Continue', 'Finish'] };
    const text = soul.text || '';
    const parts = text
      .split(/ and |,|;| then /i)
      .map(p => p.trim())
      .filter(p => p.length > 0);
    if (parts.length < 2) {
      return { rites: ['Begin', 'Continue', 'Finish'] };
    }
    return { rites: parts };
  }

  // ──────────────────────────────────────────────────────────
  // Séance log UI
  // ──────────────────────────────────────────────────────────

  const logEl = document.getElementById('seance-log-list');

  function logEntry(task) {
    const li = document.createElement('li');
    li.className = 'seance-entry';
    li.setAttribute('data-task-id', task.id);
    li.innerHTML = `
      <span class="seance-task-id">${task.id}</span>
      <span class="seance-route">${task.from} → ${task.to}</span>
      <span class="seance-skill">[${task.skill}]</span>
      <span class="seance-state seance-state--${task.state}">${task.state}</span>
    `;
    logEl.prepend(li);
    return li;
  }

  function updateLogEntry(taskId, state) {
    const li = logEl.querySelector(`[data-task-id="${taskId}"]`);
    if (!li) return;
    const stateEl = li.querySelector('.seance-state');
    if (stateEl) {
      stateEl.className = `seance-state seance-state--${state}`;
      stateEl.textContent = state;
    }
  }

  // ──────────────────────────────────────────────────────────
  // Agent status tiles
  // ──────────────────────────────────────────────────────────

  const agentStatuses = {
    banshee: document.getElementById('banshee-status'),
    reaper:  document.getElementById('reaper-status'),
    medium:  document.getElementById('medium-status')
  };

  function setAgentStatus(agent, text) {
    if (agentStatuses[agent]) agentStatuses[agent].textContent = text;
  }
  function clearAgentStatuses() {
    Object.values(agentStatuses).forEach(el => { if (el) el.textContent = ''; });
  }

  // ──────────────────────────────────────────────────────────
  // Doom badges DOM state
  // ──────────────────────────────────────────────────────────

  let _badgeState = null; // { rankedSouls, originalOrder }

  function applyDoomBadges(rankedSouls, originalOrder) {
    _badgeState = { rankedSouls, originalOrder };

    // Sort the soul list by doom rank
    const ids = rankedSouls.map(r => r.soul.id);
    window.HauntedLedger.setOrder(ids);

    // Add badge elements after render
    rankedSouls.forEach(({ soul, doom, badge }) => {
      const li = document.querySelector(`[data-soul-id="${soul.id}"]`);
      if (!li) return;
      // Remove any existing badge
      li.querySelectorAll('.doom-badge').forEach(el => el.remove());
      const span = document.createElement('span');
      span.className = 'doom-badge';
      span.textContent = `${badge} (${doom})`;
      span.setAttribute('aria-label', `${badge}, doom score ${doom}`);
      li.appendChild(span);
    });
  }

  function clearDoomBadges() {
    document.querySelectorAll('.doom-badge').forEach(el => el.remove());
    if (_badgeState) {
      window.HauntedLedger.setOrder(_badgeState.originalOrder);
      _badgeState = null;
    }
  }

  // ──────────────────────────────────────────────────────────
  // Rites proposal panel
  // ──────────────────────────────────────────────────────────

  const ritesPanel   = document.getElementById('rites-proposal');
  const ritesSoul    = document.getElementById('rites-proposal-soul');
  const ritesListEl  = document.getElementById('rites-checklist');
  const acceptBtn    = document.getElementById('accept-rites-btn');

  let _pendingRites = null; // { soul, rites }

  function showRitesProposal(soul, rites) {
    _pendingRites = { soul, rites };
    ritesSoul.textContent = `For: "${soul.text}"`;
    ritesListEl.innerHTML = '';
    rites.forEach(rite => {
      const li = document.createElement('li');
      li.className = 'rite-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.className = 'rite-checkbox';
      cb.setAttribute('aria-label', `Include rite: ${rite}`);
      const label = document.createElement('label');
      label.className = 'rite-label';
      label.textContent = rite;
      li.appendChild(cb);
      li.appendChild(label);
      ritesListEl.appendChild(li);
    });
    ritesPanel.hidden = false;
    acceptBtn.focus();
  }

  function hideRitesProposal() {
    ritesPanel.hidden = true;
    _pendingRites = null;
  }

  acceptBtn.addEventListener('click', () => {
    if (!_pendingRites) return;
    const { soul, rites } = _pendingRites;
    const checkboxes = ritesListEl.querySelectorAll('.rite-checkbox');
    rites.forEach((rite, i) => {
      if (checkboxes[i] && !checkboxes[i].checked) return;
      window.HauntedLedger.addSoul({
        text: `${rite} (rite of: ${soul.text})`,
        due: soul.dueAt || undefined
      });
    });
    hideRitesProposal();
    clearDoomBadges();
  });

  // ──────────────────────────────────────────────────────────
  // Round runner
  // ──────────────────────────────────────────────────────────

  let _running = false;
  const summonBtn = document.getElementById('summon-btn');

  function delay(ms) {
    return new Promise(res => setTimeout(res, ms));
  }

  async function runRound() {
    if (_running) return;
    const souls = window.HauntedLedger.getSouls();
    if (souls.length === 0) {
      window.HauntedLedger.whisper('The ledger holds no souls to summon...');
      return;
    }

    _running = true;
    summonBtn.disabled = true;
    clearDoomBadges();
    hideRitesProposal();
    clearAgentStatuses();

    // Clear old log if too long
    while (logEl.children.length > 20) logEl.removeChild(logEl.lastChild);

    const D = STEP_DELAY();

    // ── Step 1: Banshee wails ──────────────────────────────
    const t1 = makeTask({ from: 'banshee', to: 'reaper', skill: 'wail', input: { souls } });
    bus.post(t1);
    logEntry(t1);
    setAgentStatus('banshee', 'wailing…');

    await delay(D);
    t1.state = 'working';
    bus.post(t1);
    updateLogEntry(t1.id, 'working');

    const bansheeOut = agentBanshee(souls);
    await delay(D);

    // Wail whispers for each overdue soul
    for (const wail of bansheeOut.wails) {
      window.HauntedLedger.whisper(wail);
      window.HauntedLedger.flagOverdue();
      await delay(Math.min(D, 300));
    }
    if (bansheeOut.wails.length === 0) {
      window.HauntedLedger.whisper('No overdue souls tonight... the Banshee rests.');
    }

    t1.state = 'completed';
    t1.output = bansheeOut;
    bus.post(t1);
    updateLogEntry(t1.id, 'completed');
    setAgentStatus('banshee', '✓');

    // Broken blood pacts: one logged task per pact, banshee -> ledger
    for (const wp of (window.Pacts && window.Pacts.brokenPacts ? window.Pacts.brokenPacts() : [])) {
      const tp = makeTask({ from: 'banshee', to: 'ledger', skill: 'pact-broken', input: { pact: wp.id } });
      bus.post(tp); logEntry(tp);
      window.HauntedLedger.whisper(`Pact broken: ${wp.name || wp.fingerprint} owes: ${wp.forfeit}`);
      tp.state = 'completed'; bus.post(tp); updateLogEntry(tp.id, 'completed');
      await delay(Math.min(D, 300));
    }

    await delay(D);

    // ── Step 2: Reaper ranks ───────────────────────────────
    const t2 = makeTask({ from: 'reaper', to: 'medium', skill: 'rank', input: { souls } });
    bus.post(t2);
    logEntry(t2);
    setAgentStatus('reaper', 'ranking…');

    await delay(D);
    t2.state = 'working';
    bus.post(t2);
    updateLogEntry(t2.id, 'working');

    const reaperOut = agentReaper(souls);
    await delay(D);

    t2.state = 'completed';
    t2.output = reaperOut;
    bus.post(t2);
    updateLogEntry(t2.id, 'completed');
    setAgentStatus('reaper', '✓');

    const originalOrder = souls.map(s => s.id);
    applyDoomBadges(reaperOut.rankedSouls, originalOrder);

    await delay(D);

    // ── Step 3: Medium splits highest-doom soul ────────────
    const highestDoom = reaperOut.rankedSouls[0];
    const targetSoul = highestDoom ? highestDoom.soul : null;

    const t3 = makeTask({ from: 'medium', to: 'ledger', skill: 'split', input: { soul: targetSoul } });
    bus.post(t3);
    logEntry(t3);
    setAgentStatus('medium', 'splitting…');

    await delay(D);
    t3.state = 'working';
    bus.post(t3);
    updateLogEntry(t3.id, 'working');

    const mediumOut = agentMedium(targetSoul);
    await delay(D);

    t3.state = 'completed';
    t3.output = mediumOut;
    bus.post(t3);
    updateLogEntry(t3.id, 'completed');
    setAgentStatus('medium', '✓');

    if (targetSoul) {
      showRitesProposal(targetSoul, mediumOut.rites);
    }

    _running = false;
    summonBtn.disabled = false;
  }

  summonBtn.addEventListener('click', runRound);

  // Disable button when ledger is empty
  function syncSummonState() {
    const souls = window.HauntedLedger.getSouls();
    if (souls.length === 0 && !_running) {
      summonBtn.disabled = true;
      summonBtn.title = 'The ledger holds no souls to summon.';
    } else if (!_running) {
      summonBtn.disabled = false;
      summonBtn.title = '';
    }
  }

  window.HauntedLedger.onChange(syncSummonState);
  // Initial sync after app.js has rendered
  setTimeout(syncSummonState, 0);

  // ──────────────────────────────────────────────────────────
  // Agent Card dialog (R3)
  // ──────────────────────────────────────────────────────────

  const agentCardBtn     = document.getElementById('agent-card-btn');
  const agentCardDialog  = document.getElementById('agent-card-dialog');
  const agentCardBackdrop= document.getElementById('agent-card-backdrop');
  const agentCardJsonEl  = document.getElementById('agent-card-json');
  const agentCardClose   = agentCardDialog.querySelector('.coven-dialog-close');

  let _agentCardJson = null;

  async function loadAgentCard() {
    if (_agentCardJson) return _agentCardJson;
    try {
      const r = await fetch('./agent-card.json');
      _agentCardJson = await r.json();
    } catch (e) {
      _agentCardJson = { error: 'Could not load agent-card.json' };
    }
    return _agentCardJson;
  }

  async function openAgentCardDialog() {
    const json = await loadAgentCard();
    agentCardJsonEl.textContent = JSON.stringify(json, null, 2);
    agentCardDialog.hidden = false;
    agentCardBackdrop.hidden = false;
    trapFocus(agentCardDialog);
    agentCardClose.focus();
  }

  function closeAgentCardDialog() {
    agentCardDialog.hidden = true;
    agentCardBackdrop.hidden = true;
    releaseFocus();
    agentCardBtn.focus();
  }

  agentCardBtn.addEventListener('click', openAgentCardDialog);
  agentCardClose.addEventListener('click', closeAgentCardDialog);
  agentCardBackdrop.addEventListener('click', closeAgentCardDialog);

  // ──────────────────────────────────────────────────────────
  // Focus trap (minimal; full accessibility pass in task 10)
  // ──────────────────────────────────────────────────────────

  let _prevFocus = null;
  let _trapEl = null;

  function trapFocus(dialog) {
    _prevFocus = document.activeElement;
    _trapEl = dialog;
    document.addEventListener('keydown', handleTrapKeydown);
  }

  function releaseFocus() {
    document.removeEventListener('keydown', handleTrapKeydown);
    _trapEl = null;
    if (_prevFocus) _prevFocus.focus();
  }

  function handleTrapKeydown(e) {
    if (!_trapEl) return;
    if (e.key === 'Escape') {
      closeAgentCardDialog();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = Array.from(
      _trapEl.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter(el => !el.disabled && el.offsetParent !== null);
    if (focusable.length === 0) { e.preventDefault(); return; }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  // ──────────────────────────────────────────────────────────
  // Bus debug (optional — subscribe logs to console in dev)
  // ──────────────────────────────────────────────────────────
  // bus.subscribe(t => console.debug('[coven-bus]', t.id, t.skill, t.state));

})();
