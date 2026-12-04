// ============================================================
// HAUNT.JS — WebCrypto signing, send dialog, hash import
// R4: Signed haunts (send a soul)
// R5: Accessibility (focus trap, Escape, ARIA)
// ============================================================

(function () {
  'use strict';

  // ──────────────────────────────────────────────────────────
  // Canonical JSON (keys sorted recursively)
  // ──────────────────────────────────────────────────────────

  function canonicalJSON(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return JSON.stringify(value);
    }
    const sortedKeys = Object.keys(value).sort();
    const parts = sortedKeys.map(k => JSON.stringify(k) + ':' + canonicalJSON(value[k]));
    return '{' + parts.join(',') + '}';
  }

  // ──────────────────────────────────────────────────────────
  // Base64url helpers
  // ──────────────────────────────────────────────────────────

  function base64urlEncode(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }

  function base64urlDecode(str) {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/');
    const pad = (4 - padded.length % 4) % 4;
    const binary = atob(padded + '='.repeat(pad));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  // ──────────────────────────────────────────────────────────
  // Key management (R4.2)
  // ──────────────────────────────────────────────────────────

  const KEY_STORAGE = 'haunted_ledger_keypair';
  let _keypair = null;
  let _fingerprint = null;

  async function getOrCreateKeypair() {
    if (_keypair) return _keypair;

    try {
      const stored = localStorage.getItem(KEY_STORAGE);
      if (stored) {
        const { privateJwk, publicJwk } = JSON.parse(stored);
        const privateKey = await crypto.subtle.importKey(
          'jwk', privateJwk,
          { name: 'ECDSA', namedCurve: 'P-256' },
          true, ['sign']
        );
        const publicKey = await crypto.subtle.importKey(
          'jwk', publicJwk,
          { name: 'ECDSA', namedCurve: 'P-256' },
          true, ['verify']
        );
        _keypair = { privateKey, publicKey, publicJwk };
        _fingerprint = await computeFingerprint(publicJwk);
        return _keypair;
      }
    } catch (e) {
      // Corrupted storage — regenerate
      localStorage.removeItem(KEY_STORAGE);
    }

    // Generate new keypair
    const pair = await crypto.subtle.generateKey(
      { name: 'ECDSA', namedCurve: 'P-256' },
      true, ['sign', 'verify']
    );
    const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    const publicJwk  = await crypto.subtle.exportKey('jwk', pair.publicKey);

    localStorage.setItem(KEY_STORAGE, JSON.stringify({ privateJwk, publicJwk }));

    _keypair = { privateKey: pair.privateKey, publicKey: pair.publicKey, publicJwk };
    _fingerprint = await computeFingerprint(publicJwk);
    return _keypair;
  }

  // R4.2: fingerprint = first 8 hex chars of SHA-256 of canonical JSON of public JWK
  async function computeFingerprint(publicJwk) {
    const canonical = canonicalJSON(publicJwk);
    const encoded = new TextEncoder().encode(canonical);
    const hashBuf = await crypto.subtle.digest('SHA-256', encoded);
    const hashHex = Array.from(new Uint8Array(hashBuf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return hashHex.slice(0, 8);
  }

  // ──────────────────────────────────────────────────────────
  // Sign any payload — the core signing primitive (R4.3)
  // ──────────────────────────────────────────────────────────

  async function signPayload(payload) {
    await getOrCreateKeypair();
    const { privateKey, publicJwk } = _keypair;

    const canonical = canonicalJSON(payload);
    const encoded = new TextEncoder().encode(canonical);
    const sigBuf = await crypto.subtle.sign(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      privateKey,
      encoded
    );

    const envelope = { payload, sig: base64urlEncode(sigBuf), pub: publicJwk };
    const envelopeJson = JSON.stringify(envelope);
    const link = window.location.href.split('#')[0] + '#haunt=' + base64urlEncode(new TextEncoder().encode(envelopeJson).buffer);

    return { envelope, link };
  }

  // Sign a haunt payload (legacy wrapper kept for internal use)
  async function signHaunt(soul) {
    await getOrCreateKeypair();
    const payload = {
      v: 1,
      soul: { text: soul.text, due: soul.dueAt || null },
      from: _fingerprint,
      ts: new Date().toISOString(),
      nonce: base64urlEncode(crypto.getRandomValues(new Uint8Array(12)).buffer)
    };
    return signPayload(payload);
  }

  // Build a pact payload
  function buildPact(soul, forfeit, name, stake, forfeitType, forfeitUrl, shame, runSteps) {
    const id = base64urlEncode(crypto.getRandomValues(new Uint8Array(16)).buffer);
    return {
      v: 1,
      type: 'pact',
      pact: {
        id,
        soul: { text: soul.text, due: soul.dueAt || null },
        forfeit,
        name:        name        || '',
        stake:       typeof stake === 'number' ? stake : 0,
        forfeitType: forfeitType || 'Promise',
        forfeitUrl:  forfeitUrl  || '',
        shame:       shame       === true,
        run:         runSteps > 0 ? { steps: runSteps } : null
      },
      from: _fingerprint,
      ts: new Date().toISOString(),
      nonce: base64urlEncode(crypto.getRandomValues(new Uint8Array(12)).buffer)
    };
  }

  // Build a proof payload
  function buildProof(pact, completedAt, run) {
    return {
      v: 1,
      type: 'proof',
      pact: { id: pact.id },
      completedAt: completedAt || new Date().toISOString(),
      run: run || null,
      from: _fingerprint,
      ts: new Date().toISOString(),
      nonce: base64urlEncode(crypto.getRandomValues(new Uint8Array(12)).buffer)
    };
  }

  // ──────────────────────────────────────────────────────────
  // Verify a haunt envelope (R4.4)
  // ──────────────────────────────────────────────────────────

  async function verifyHaunt(envelope) {
    try {
      const { payload, sig, pub } = envelope;

      // Re-derive fingerprint from embedded public key
      const fp = await computeFingerprint(pub);
      if (fp !== payload.from) return { ok: false, reason: 'signature check failed' };

      const pubKey = await crypto.subtle.importKey(
        'jwk', pub,
        { name: 'ECDSA', namedCurve: 'P-256' },
        false, ['verify']
      );

      const canonical = canonicalJSON(payload);
      const encoded = new TextEncoder().encode(canonical);
      const sigBuf = base64urlDecode(sig);

      const valid = await crypto.subtle.verify(
        { name: 'ECDSA', hash: { name: 'SHA-256' } },
        pubKey,
        sigBuf,
        encoded
      );

      if (!valid) return { ok: false, reason: 'signature check failed' };
      return { ok: true, fingerprint: fp };
    } catch (e) {
      return { ok: false, reason: 'signature check failed' };
    }
  }

  // ──────────────────────────────────────────────────────────
  // Focus trap utility (shared by all haunt dialogs)
  // ──────────────────────────────────────────────────────────

  let _prevFocus = null;
  let _trapEl    = null;
  let _escapeHandler = null;

  function trapFocus(dialogEl, onEscape) {
    _prevFocus = document.activeElement;
    _trapEl = dialogEl;
    _escapeHandler = onEscape;
    document.addEventListener('keydown', _handleTrap);
  }

  function releaseFocus() {
    document.removeEventListener('keydown', _handleTrap);
    _trapEl = null;
    _escapeHandler = null;
    if (_prevFocus) { try { _prevFocus.focus(); } catch (e) {} }
  }

  function _handleTrap(e) {
    if (!_trapEl) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (_escapeHandler) _escapeHandler();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = Array.from(
      _trapEl.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(el => el.offsetParent !== null);
    if (focusable.length === 0) { e.preventDefault(); return; }
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first) { e.preventDefault(); last.focus(); }
    } else {
      if (document.activeElement === last)  { e.preventDefault(); first.focus(); }
    }
  }

  // ──────────────────────────────────────────────────────────
  // Send dialog (R4.1, R4.5, R4.6)
  // ──────────────────────────────────────────────────────────

  const sendDialog   = document.getElementById('haunt-send-dialog');
  const sendBackdrop = document.getElementById('haunt-send-backdrop');

  const sendDialogTitle  = document.getElementById('haunt-send-dialog-title');
  const sendFingerprintEl = document.getElementById('haunt-send-fingerprint');
  const sendLinkEl       = document.getElementById('haunt-send-link');
  const sendCopyBtn      = document.getElementById('haunt-send-copy');
  const sendRawEl        = document.getElementById('haunt-send-raw');
  const sendTamperBtn    = document.getElementById('haunt-send-tamper');
  const sendCloseBtn     = document.getElementById('haunt-send-close');
  const sendDisclaimerEl = document.getElementById('haunt-send-disclaimer');

  let _currentSendTrigger = null;
  let _currentLink = null;

  function openSendDialog(soul, triggerBtn) {
    _currentSendTrigger = triggerBtn;
    sendDialogTitle.textContent = `Send Soul: "${soul.text}"`;
    sendLinkEl.textContent = 'Preparing haunt…';
    sendRawEl.textContent = '';
    sendTamperBtn.disabled = true;
    sendCopyBtn.disabled = true;
    sendFingerprintEl.textContent = '';

    sendDialog.hidden  = false;
    sendBackdrop.hidden = false;
    trapFocus(sendDialog, closeSendDialog);
    sendCloseBtn.focus();

    getOrCreateKeypair().then(() => {
      sendFingerprintEl.textContent = `Ledger fingerprint: ${_fingerprint}`;
    });

    signHaunt(soul).then(({ envelope, link }) => {
      _currentLink = link;
      sendLinkEl.textContent = link;
      sendRawEl.textContent = JSON.stringify(envelope, null, 2);
      sendTamperBtn.disabled = false;
      sendCopyBtn.disabled = false;
    }).catch(err => {
      sendLinkEl.textContent = 'Error generating haunt: ' + err.message;
    });
  }

  function closeSendDialog() {
    sendDialog.hidden  = true;
    sendBackdrop.hidden = true;
    releaseFocus();
  }

  sendCloseBtn.addEventListener('click', closeSendDialog);
  sendBackdrop.addEventListener('click', closeSendDialog);

  sendCopyBtn.addEventListener('click', () => {
    if (!_currentLink) return;
    navigator.clipboard.writeText(_currentLink).then(() => {
      sendCopyBtn.textContent = 'Copied!';
      setTimeout(() => { sendCopyBtn.textContent = 'Copy Link'; }, 2000);
    }).catch(() => {
      // Fallback: select the text
      sendLinkEl.select && sendLinkEl.select();
    });
  });

  // R4.5: Tamper demo — flip one character in the payload portion
  sendTamperBtn.addEventListener('click', () => {
    if (!_currentLink) return;
    closeSendDialog();
    const prefix = window.location.href.split('#')[0] + '#haunt=';
    const b64 = _currentLink.slice(prefix.length);
    // Change the 10th character to something different
    const idx = 10;
    const chars = b64.split('');
    chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
    const tamperedLink = prefix + chars.join('');
    // Navigate to the tampered link
    window.location.hash = 'haunt=' + chars.join('');
    // Trigger haunt import immediately
    processHauntHash(window.location.hash.slice(1));
  });

  // ──────────────────────────────────────────────────────────
  // Haunt received dialog (R4.4)
  // ──────────────────────────────────────────────────────────

  const recvDialog   = document.getElementById('haunt-recv-dialog');
  const recvBackdrop = document.getElementById('haunt-recv-backdrop');

  const recvStatusEl     = document.getElementById('haunt-recv-status');
  const recvBodyEl       = document.getElementById('haunt-recv-body');
  const recvAcceptBtn    = document.getElementById('haunt-recv-accept');
  const recvDeclineBtn   = document.getElementById('haunt-recv-decline');
  const recvCloseBtn     = document.getElementById('haunt-recv-close');
  const recvTamperedEl   = document.getElementById('haunt-recv-tampered');

  let _pendingHaunt = null; // { soul, fingerprint }
  let _recvTrigger  = null;

  function openRecvDialog({ ok, fingerprint, soul, reason }) {
    recvTamperedEl.hidden = true;
    recvAcceptBtn.hidden  = false;

    if (ok) {
      recvStatusEl.textContent = `Haunt received — signature verified — from ledger ${fingerprint}`;
      recvStatusEl.className   = 'haunt-recv-status haunt-recv-status--ok';
      recvBodyEl.textContent   = soul
        ? `Soul: "${soul.text}"${soul.due ? ' · Due: ' + new Date(soul.due).toLocaleString() : ''}`
        : '';
      _pendingHaunt = { soul, fingerprint };
      recvAcceptBtn.disabled = false;
    } else {
      recvStatusEl.textContent = `TAMPERED: signature check failed, haunt rejected`;
      recvStatusEl.className   = 'haunt-recv-status haunt-recv-status--tampered';
      recvBodyEl.textContent   = '';
      recvTamperedEl.hidden    = true;
      recvAcceptBtn.hidden     = true;
      _pendingHaunt = null;
    }

    recvDialog.hidden  = false;
    recvBackdrop.hidden = false;
    trapFocus(recvDialog, closeRecvDialog);
    // Focus Accept if available, else Close
    if (!recvAcceptBtn.hidden) {
      recvAcceptBtn.focus();
    } else {
      recvCloseBtn.focus();
    }
  }

  function closeRecvDialog() {
    recvDialog.hidden  = true;
    recvBackdrop.hidden = true;
    releaseFocus();
    _pendingHaunt = null;
    // Clear hash so re-opening page doesn't re-trigger
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  recvCloseBtn.addEventListener('click', closeRecvDialog);
  recvBackdrop.addEventListener('click', closeRecvDialog);
  recvDeclineBtn.addEventListener('click', closeRecvDialog);

  recvAcceptBtn.addEventListener('click', () => {
    if (!_pendingHaunt) return;
    const { soul, fingerprint } = _pendingHaunt;
    window.HauntedLedger.addSoul({
      text: soul.text,
      due:  soul.due || undefined,
      tag:  `haunted by ${fingerprint}`
    });
    closeRecvDialog();
  });

  // ──────────────────────────────────────────────────────────
  // Hash import on page load (R4.4)
  // ──────────────────────────────────────────────────────────

  async function processHauntHash(hash) {
    const prefix = 'haunt=';
    if (!hash.startsWith(prefix)) return;
    const b64 = hash.slice(prefix.length);

    let envelope;
    try {
      const json = new TextDecoder().decode(base64urlDecode(b64));
      envelope = JSON.parse(json);
    } catch (e) {
      openRecvDialog({ ok: false, reason: 'signature check failed' });
      return;
    }

    const result = await verifyHaunt(envelope);
    const ptype = (envelope.payload && envelope.payload.type) || 'haunt';

    if (!result.ok) {
      // Pact and proof use the same tamper message as haunts
      openRecvDialog({ ok: false, reason: result.reason });
      return;
    }

    if (ptype === 'pact') {
      // Delegate to Pacts module if loaded
      if (window.Pacts && window.Pacts.receiveEnvelope) {
        window.Pacts.receiveEnvelope(envelope, result.fingerprint);
      } else {
        openRecvDialog({ ok: false, reason: 'signature check failed' });
      }
      return;
    }

    if (ptype === 'proof') {
      if (window.Pacts && window.Pacts.receiveProofEnvelope) {
        window.Pacts.receiveProofEnvelope(envelope, result.fingerprint);
      } else {
        openRecvDialog({ ok: false, reason: 'signature check failed' });
      }
      return;
    }

    // Default: legacy haunt
    openRecvDialog({
      ok: true,
      fingerprint: result.fingerprint,
      soul: envelope.payload && envelope.payload.soul
    });
  }

  // ──────────────────────────────────────────────────────────
  // Send button injection via MutationObserver (R4.1)
  // ──────────────────────────────────────────────────────────

  function addSendButton(li) {
    // Avoid duplicates
    if (li.querySelector('.haunt-send-btn')) return;
    const soulId = li.getAttribute('data-soul-id');
    if (!soulId) return;

    const btn = document.createElement('button');
    btn.className = 'haunt-send-btn coven-btn coven-btn--ghost';
    btn.setAttribute('aria-label', 'Send this soul as a signed haunt');
    btn.textContent = 'Send';
    btn.addEventListener('click', () => {
      const soul = window.HauntedLedger.getSouls().find(s => String(s.id) === soulId);
      if (soul) openSendDialog(soul, btn);
    });

    // Insert before the delete button
    const delBtn = li.querySelector('.soul-delete');
    if (delBtn) {
      li.insertBefore(btn, delBtn);
    } else {
      li.appendChild(btn);
    }
  }

  function syncSendButtons() {
    const taskList = document.getElementById('task-list');
    if (!taskList) return;
    taskList.querySelectorAll('li[data-soul-id]').forEach(addSendButton);
  }

  const taskList = document.getElementById('task-list');
  if (taskList) {
    const observer = new MutationObserver(syncSendButtons);
    observer.observe(taskList, { childList: true, subtree: false });
    // Initial pass
    syncSendButtons();
  }

  // ──────────────────────────────────────────────────────────
  // Public API for pacts.js
  // ──────────────────────────────────────────────────────────

  window.Haunt = {
    signPayload,
    buildPact,
    buildProof,
    verifyHaunt,
    getOrCreateKeypair,
    getFingerprint() { return _fingerprint; },
    base64urlEncode,
    base64urlDecode,
    canonicalJSON,
    openRecvDialog,       // used for tamper/no-match messages
    trapFocus,
    releaseFocus
  };

  // ──────────────────────────────────────────────────────────
  // Boot: check hash, initialise keypair
  // ──────────────────────────────────────────────────────────

  // Pre-warm the keypair so the fingerprint is ready when needed
  getOrCreateKeypair().catch(() => {});

  // Process hash after a short tick to let app.js finish rendering
  const rawHash = window.location.hash.slice(1);
  if (rawHash.startsWith('haunt=')) {
    setTimeout(() => processHauntHash(rawHash), 50);
  }

})();
