// ============================================================
// PACTS.JS — Blood Pacts: commitment contracts for Haunted Ledger
// Tasks 3–7 of the blood-pacts spec
// ============================================================

(function () {
  'use strict';

  // ──────────────────────────────────────────────────────────
  // Storage helpers
  // ──────────────────────────────────────────────────────────

  const MINE_KEY      = 'hauntedLedger.pacts.mine';
  const WITNESSED_KEY = 'hauntedLedger.pacts.witnessed';

  function loadMine() {
    try { return JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveMine(arr) {
    try { localStorage.setItem(MINE_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  function loadWitnessed() {
    try { return JSON.parse(localStorage.getItem(WITNESSED_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveWitnessed(arr) {
    try { localStorage.setItem(WITNESSED_KEY, JSON.stringify(arr)); } catch (e) {}
  }

  // ──────────────────────────────────────────────────────────
  // Status computation (pure — exported for tests)
  // ──────────────────────────────────────────────────────────

  // status(witnessedPact, now) → 'PENDING' | 'KEPT' | 'KEPT LATE' | 'BROKEN'
  function status(wp, now) {
    now = now || new Date();
    if (wp.proof) {
      return wp.proof.late ? 'KEPT LATE' : 'KEPT';
    }
    const due = new Date(wp.due);
    if (now > due) return 'BROKEN';
    return 'PENDING';
  }

  // ──────────────────────────────────────────────────────────
  // Pact button injection via MutationObserver (R1)
  // ──────────────────────────────────────────────────────────

  function addPactButton(li) {
    if (li.querySelector('.pact-btn')) return;
    const soulId = li.getAttribute('data-soul-id');
    if (!soulId) return;

    const btn = document.createElement('button');
    btn.className = 'pact-btn coven-btn coven-btn--ghost';
    btn.textContent = 'Pact';

    const soul = window.HauntedLedger.getSouls().find(s => String(s.id) === soulId);
    const hasDue = soul && soul.dueAt;
    const dueInFuture = hasDue && new Date(soul.dueAt) > new Date();

    if (!hasDue) {
      btn.disabled = true;
      btn.title = 'Set a deadline first';
      btn.setAttribute('aria-label', 'Pact unavailable — set a deadline first');
    } else if (!dueInFuture) {
      btn.disabled = true;
      btn.title = 'Deadline must be in the future';
      btn.setAttribute('aria-label', 'Pact unavailable — deadline must be in the future');
    } else {
      btn.setAttribute('aria-label', `Seal a blood pact for "${soul.text}"`);
      btn.addEventListener('click', () => {
        const s = window.HauntedLedger.getSouls().find(x => String(x.id) === soulId);
        if (s) openPactDialog(s, btn);
      });
    }

    // Insert before the delete button
    const delBtn = li.querySelector('.soul-delete');
    if (delBtn) {
      li.insertBefore(btn, delBtn);
    } else {
      li.appendChild(btn);
    }
  }

  function syncPactButtons() {
    const taskList = document.getElementById('task-list');
    if (!taskList) return;
    taskList.querySelectorAll('li[data-soul-id]').forEach(addPactButton);
  }

  const taskList = document.getElementById('task-list');
  if (taskList) {
    const observer = new MutationObserver(syncPactButtons);
    observer.observe(taskList, { childList: true, subtree: false });
    syncPactButtons();
  }

  // ──────────────────────────────────────────────────────────
  // Pact dialog (R2, R3, R8)
  // ──────────────────────────────────────────────────────────

  const pactDialog   = document.getElementById('pact-dialog');
  const pactBackdrop = document.getElementById('pact-backdrop');
  const pactForfeitEl    = document.getElementById('pact-forfeit');
  const pactNameEl       = document.getElementById('pact-name');
  const pactSealBtn      = document.getElementById('pact-seal');
  const pactLinkEl       = document.getElementById('pact-link');
  const pactCopyBtn      = document.getElementById('pact-copy');
  const pactFingerprintEl= document.getElementById('pact-fingerprint');
  const pactTamperBtn    = document.getElementById('pact-tamper');
  const pactCloseBtn     = document.getElementById('pact-close');
  const pactDialogTitle  = document.getElementById('pact-dialog-title');

  let _currentPactSoul    = null;
  let _currentPactLink    = null;
  let _currentPactPayload = null;
  let _currentPactTrigger = null;

  function openPactDialog(soul, triggerBtn) {
    _currentPactSoul    = soul;
    _currentPactTrigger = triggerBtn;
    _currentPactLink    = null;
    _currentPactPayload = null;

    pactDialogTitle.textContent = `Seal a Pact: "${soul.text}"`;
    pactForfeitEl.value = '';
    pactNameEl.value    = '';
    pactLinkEl.value    = '';
    pactFingerprintEl.textContent = '';
    pactCopyBtn.disabled  = true;
    pactTamperBtn.disabled = true;
    pactSealBtn.disabled  = false;

    // Show seal section, hide link section
    document.getElementById('pact-link-section').hidden = true;

    pactDialog.hidden   = false;
    pactBackdrop.hidden = false;
    window.Haunt.trapFocus(pactDialog, closePactDialog);
    pactForfeitEl.focus();

    window.Haunt.getOrCreateKeypair().then(() => {
      pactFingerprintEl.textContent = `Your ledger fingerprint: ${window.Haunt.getFingerprint()}`;
    });
  }

  function closePactDialog() {
    pactDialog.hidden   = true;
    pactBackdrop.hidden = true;
    window.Haunt.releaseFocus();
    if (_currentPactTrigger) { try { _currentPactTrigger.focus(); } catch(e) {} }
  }

  pactCloseBtn.addEventListener('click', closePactDialog);
  pactBackdrop.addEventListener('click', closePactDialog);

  pactSealBtn.addEventListener('click', async () => {
    const forfeit = pactForfeitEl.value.trim();
    if (!forfeit) {
      pactForfeitEl.focus();
      pactForfeitEl.setCustomValidity('A forfeit is required.');
      pactForfeitEl.reportValidity();
      return;
    }
    pactForfeitEl.setCustomValidity('');
    const name = pactNameEl.value.trim();

    pactSealBtn.disabled = true;
    pactLinkEl.value     = 'Sealing the pact…';
    document.getElementById('pact-link-section').hidden = false;

    try {
      await window.Haunt.getOrCreateKeypair();
      const payload = window.Haunt.buildPact(_currentPactSoul, forfeit, name);
      _currentPactPayload = payload;
      const { link } = await window.Haunt.signPayload(payload);
      _currentPactLink = link;
      pactLinkEl.value = link;
      pactCopyBtn.disabled   = false;
      pactTamperBtn.disabled = false;

      // Store in mine pacts
      const mine = loadMine();
      mine.push({
        id:      payload.pact.id,
        soulId:  String(_currentPactSoul.id),
        forfeit: payload.pact.forfeit,
        due:     payload.pact.soul.due,
        name:    payload.pact.name
      });
      saveMine(mine);

      // Tag the soul with pactId
      window.HauntedLedger.setSoulPactId(String(_currentPactSoul.id), payload.pact.id);

    } catch (err) {
      pactLinkEl.value = 'Error: ' + err.message;
      pactSealBtn.disabled = false;
    }
  });

  pactCopyBtn.addEventListener('click', () => {
    if (!_currentPactLink) return;
    navigator.clipboard.writeText(_currentPactLink).then(() => {
      pactCopyBtn.textContent = 'Copied!';
      setTimeout(() => { pactCopyBtn.textContent = 'Copy Link'; }, 2000);
    }).catch(() => {});
  });

  pactTamperBtn.addEventListener('click', () => {
    if (!_currentPactLink) return;
    closePactDialog();
    const prefix = window.location.href.split('#')[0] + '#haunt=';
    const b64 = _currentPactLink.slice(prefix.length);
    const chars = b64.split('');
    const idx = 10;
    chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
    window.location.hash = 'haunt=' + chars.join('');
    setTimeout(() => {
      const h = window.Haunt;
      const rawHash = window.location.hash.slice(1);
      const data = h.base64urlDecode(rawHash.slice('haunt='.length));
      let envelope;
      try { envelope = JSON.parse(new TextDecoder().decode(data)); } catch(e) { envelope = null; }
      if (!envelope) { h.openRecvDialog({ ok: false, reason: 'signature check failed' }); return; }
      h.verifyHaunt(envelope).then(result => {
        if (result.ok) {
          h.openRecvDialog({ ok: false, reason: 'signature check failed' });
        } else {
          h.openRecvDialog({ ok: false, reason: result.reason });
        }
      });
    }, 50);
  });

  // ──────────────────────────────────────────────────────────
  // Receive pact (R4) — called from haunt.js dispatch
  // ──────────────────────────────────────────────────────────

  function receiveEnvelope(envelope, fingerprint) {
    // Reuse the haunt-recv-dialog
    const recvDialog   = document.getElementById('haunt-recv-dialog');
    const recvBackdrop = document.getElementById('haunt-recv-backdrop');
    const recvStatusEl = document.getElementById('haunt-recv-status');
    const recvBodyEl   = document.getElementById('haunt-recv-body');
    const recvAcceptBtn= document.getElementById('haunt-recv-accept');
    const recvDeclineBtn= document.getElementById('haunt-recv-decline');
    const recvCloseBtn = document.getElementById('haunt-recv-close');
    const recvTamperedEl= document.getElementById('haunt-recv-tampered');

    const { payload } = envelope;
    const { pact } = payload;

    recvTamperedEl.hidden = true;
    recvAcceptBtn.hidden  = false;
    recvAcceptBtn.textContent = 'Witness this pact';
    recvAcceptBtn.setAttribute('aria-label', `Witness the pact for "${pact.soul.text}"`);

    recvStatusEl.textContent = `Pact received — signature verified — from ledger ${fingerprint}`;
    recvStatusEl.className   = 'haunt-recv-status haunt-recv-status--ok';

    const dueStr = pact.soul.due ? ' · Due: ' + new Date(pact.soul.due).toLocaleString() : '';
    const forfeitStr = ` · Forfeit: ${pact.forfeit}`;
    const nameStr  = pact.name ? ` · From: ${pact.name}` : '';
    recvBodyEl.textContent = `Soul: "${pact.soul.text}"${dueStr}${forfeitStr}${nameStr}`;
    recvAcceptBtn.disabled = false;

    recvDialog.hidden   = false;
    recvBackdrop.hidden = false;
    window.Haunt.trapFocus(recvDialog, closeRecv);
    recvAcceptBtn.focus();

    function closeRecv() {
      recvDialog.hidden   = true;
      recvBackdrop.hidden = true;
      window.Haunt.releaseFocus();
      // Restore accept button text to default for haunts
      recvAcceptBtn.textContent = 'Accept';
      recvAcceptBtn.setAttribute('aria-label', 'Accept haunt and add soul to your ledger');
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    function onAccept() {
      // Store witnessed pact
      const witnessed = loadWitnessed();
      witnessed.push({
        id:          pact.id,
        fingerprint: fingerprint,
        pub:         envelope.pub,
        soul:        pact.soul,
        due:         pact.soul.due,
        forfeit:     pact.forfeit,
        name:        pact.name || '',
        acceptedAt:  new Date().toISOString(),
        proof:       null
      });
      saveWitnessed(witnessed);
      renderWitnessedPanel();
      closeRecv();
    }

    // Replace listeners by cloning buttons
    const freshAccept  = recvAcceptBtn.cloneNode(true);
    const freshDecline = recvDeclineBtn.cloneNode(true);
    const freshClose   = recvCloseBtn.cloneNode(true);
    recvAcceptBtn.replaceWith(freshAccept);
    recvDeclineBtn.replaceWith(freshDecline);
    recvCloseBtn.replaceWith(freshClose);

    freshAccept.textContent  = 'Witness this pact';
    freshAccept.setAttribute('aria-label', `Witness the pact for "${pact.soul.text}"`);
    freshAccept.addEventListener('click', onAccept);
    freshDecline.addEventListener('click', closeRecv);
    freshClose.addEventListener('click', closeRecv);
    recvBackdrop.onclick = closeRecv;
  }

  // ──────────────────────────────────────────────────────────
  // Proof dialog on completion (R6)
  // ──────────────────────────────────────────────────────────

  const proofDialog   = document.getElementById('proof-dialog');
  const proofBackdrop = document.getElementById('proof-backdrop');
  const proofLinkEl   = document.getElementById('proof-link');
  const proofCopyBtn  = document.getElementById('proof-copy');
  const proofCloseBtn = document.getElementById('proof-close');

  window.HauntedLedger.onComplete(soul => {
    if (!soul.pactId) return;
    // Find the mine pact
    const mine = loadMine();
    const pact = mine.find(p => p.id === soul.pactId);
    if (!pact) return;
    openProofDialog(pact, soul);
  });

  function openProofDialog(pact, soul) {
    proofLinkEl.value = 'Generating proof…';
    proofCopyBtn.disabled = true;

    proofDialog.hidden   = false;
    proofBackdrop.hidden = false;
    window.Haunt.trapFocus(proofDialog, closeProofDialog);
    proofCloseBtn.focus();

    const completedAt = new Date().toISOString();
    window.Haunt.getOrCreateKeypair().then(() => {
      const proofPayload = window.Haunt.buildProof(pact, completedAt);
      return window.Haunt.signPayload(proofPayload);
    }).then(({ link }) => {
      proofLinkEl.value     = link;
      proofCopyBtn.disabled = false;
    }).catch(err => {
      proofLinkEl.value = 'Error: ' + err.message;
    });
  }

  function closeProofDialog() {
    proofDialog.hidden   = true;
    proofBackdrop.hidden = true;
    window.Haunt.releaseFocus();
  }

  proofCloseBtn.addEventListener('click', closeProofDialog);
  proofBackdrop.addEventListener('click', closeProofDialog);
  proofCopyBtn.addEventListener('click', () => {
    const link = proofLinkEl.value;
    if (!link || link.startsWith('Error') || link.startsWith('Gen')) return;
    navigator.clipboard.writeText(link).then(() => {
      proofCopyBtn.textContent = 'Copied!';
      setTimeout(() => { proofCopyBtn.textContent = 'Copy'; }, 2000);
    }).catch(() => {});
  });

  // ──────────────────────────────────────────────────────────
  // Receive proof (R7) — called from haunt.js dispatch
  // ──────────────────────────────────────────────────────────

  async function receiveProofEnvelope(envelope, fingerprint) {
    const { payload } = envelope;
    const pactId     = payload.pact && payload.pact.id;
    const completedAt = payload.completedAt;

    const witnessed  = loadWitnessed();
    const idx        = witnessed.findIndex(wp => wp.id === pactId);

    if (idx === -1) {
      // No matching pact
      _showProofResult({ ok: false, noMatch: true });
      return;
    }

    const wp = witnessed[idx];

    // Must match fingerprint AND the same public key stored at accept time
    const storedPubJson = window.Haunt.canonicalJSON(wp.pub);
    const incomingPubJson = window.Haunt.canonicalJSON(envelope.pub);
    if (fingerprint !== wp.fingerprint || storedPubJson !== incomingPubJson) {
      _showProofResult({ ok: false, noMatch: true });
      return;
    }

    // Mark proof
    const due  = new Date(wp.due);
    const done = new Date(completedAt);
    const late = done > due;

    // Allow overwriting a BROKEN pact with KEPT LATE
    witnessed[idx] = { ...wp, proof: { completedAt, late } };
    saveWitnessed(witnessed);
    renderWitnessedPanel();

    _showProofResult({ ok: true, late, soul: wp.soul });
  }

  function _showProofResult({ ok, late, soul, noMatch }) {
    const recvDialog   = document.getElementById('haunt-recv-dialog');
    const recvBackdrop = document.getElementById('haunt-recv-backdrop');
    const recvStatusEl = document.getElementById('haunt-recv-status');
    const recvBodyEl   = document.getElementById('haunt-recv-body');
    const recvAcceptBtn= document.getElementById('haunt-recv-accept');
    const recvCloseBtn = document.getElementById('haunt-recv-close');
    const recvTamperedEl= document.getElementById('haunt-recv-tampered');

    recvAcceptBtn.hidden  = true;
    recvTamperedEl.hidden = true;

    if (ok) {
      const label = late ? 'KEPT LATE' : 'KEPT';
      recvStatusEl.textContent = `Proof received — pact marked ${label}`;
      recvStatusEl.className   = 'haunt-recv-status haunt-recv-status--ok';
      recvBodyEl.textContent   = soul ? `Soul: "${soul.text}"` : '';
    } else if (noMatch) {
      recvStatusEl.textContent = 'No matching pact in this ledger';
      recvStatusEl.className   = 'haunt-recv-status haunt-recv-status--tampered';
      recvBodyEl.textContent   = '';
    }

    recvDialog.hidden   = false;
    recvBackdrop.hidden = false;
    window.Haunt.trapFocus(recvDialog, closeResult);
    recvCloseBtn.focus();

    function closeResult() {
      recvDialog.hidden    = true;
      recvBackdrop.hidden  = true;
      window.Haunt.releaseFocus();
      // Restore accept button for normal haunt use
      recvAcceptBtn.hidden = false;
      recvAcceptBtn.textContent = 'Accept';
      recvAcceptBtn.setAttribute('aria-label', 'Accept haunt and add soul to your ledger');
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    const freshClose = recvCloseBtn.cloneNode(true);
    recvCloseBtn.replaceWith(freshClose);
    freshClose.addEventListener('click', closeResult);
    recvBackdrop.onclick = closeResult;
  }

  // ──────────────────────────────────────────────────────────
  // Witnessed panel (R5)
  // ──────────────────────────────────────────────────────────

  function renderWitnessedPanel() {
    const panel = document.getElementById('pacts-panel');
    if (!panel) return;
    const tbody = panel.querySelector('.pacts-tbody');
    if (!tbody) return;

    const witnessed = loadWitnessed();
    tbody.innerHTML = '';

    if (witnessed.length === 0) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="4" class="pacts-empty">No pacts witnessed yet.</td>';
      tbody.appendChild(tr);
      return;
    }

    const now = new Date();
    witnessed.forEach(wp => {
      const st = status(wp, now);
      const tr = document.createElement('tr');
      tr.className = 'pact-row';

      const dueStr = wp.due ? new Date(wp.due).toLocaleString() : '—';
      const who    = wp.name || wp.fingerprint;

      let statusHtml = `<span class="pact-status pact-status--${st.toLowerCase().replace(' ', '-')}">${st}</span>`;
      let extraHtml  = '';
      if (st === 'BROKEN') {
        extraHtml = `<br><span class="pact-broken-note">${escHtml(who)} owes: ${escHtml(wp.forfeit)}</span>`;
      }
      if (st === 'PENDING') {
        const timeLeft = _timeLeft(wp.due);
        extraHtml = `<br><span class="pact-pending-note">${timeLeft}</span>`;
      }

      tr.innerHTML = `
        <td class="pact-cell pact-cell--soul">${escHtml(wp.soul.text)}</td>
        <td class="pact-cell pact-cell--who">${escHtml(who)}</td>
        <td class="pact-cell pact-cell--due">${escHtml(dueStr)}</td>
        <td class="pact-cell pact-cell--status">${statusHtml}${extraHtml}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function _timeLeft(dueIso) {
    const diff = new Date(dueIso) - new Date();
    if (diff <= 0) return 'overdue';
    const days  = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins  = Math.floor((diff % 3600000)  / 60000);
    if (days > 0)  return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${mins}m left`;
    return `${mins}m left`;
  }

  // 30-second refresh
  setInterval(renderWitnessedPanel, 30000);

  // Initial render after everything is loaded
  setTimeout(renderWitnessedPanel, 0);

  // ──────────────────────────────────────────────────────────
  // Public API
  // ──────────────────────────────────────────────────────────

  window.Pacts = {
    status,
    brokenPacts() { const n = new Date(); return loadWitnessed().filter(w => status(w, n) === 'BROKEN'); },
    receiveEnvelope,
    receiveProofEnvelope
  };

})();
