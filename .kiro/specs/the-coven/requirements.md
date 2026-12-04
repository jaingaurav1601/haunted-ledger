# The Coven: requirements (Haunted Ledger v2)

Honest scope: three deterministic, rule-based ghost agents exchange A2A-style tasks inside one browser page. No LLM, no network, no backend. The task bus and agent card borrow A2A concepts (agent card, skills, task ids, task states); this is NOT a full A2A protocol implementation and the UI and README say so.

## R1 Coven panel
- R1.1 A "Coven" panel shows three ghosts: Reaper (skill: rank), Medium (skill: split), Banshee (skill: wail).
- R1.2 A "Summon the Coven" button runs one round. It is disabled while a round runs and while the ledger has no souls (a whisper explains).

## R2 A2A-style task bus
- R2.1 Every agent-to-agent message is a task object: {id: "t-001", from, to, skill, state, input, output, createdAt}. States: submitted, working, completed, failed.
- R2.2 The Seance log shows each task moving submitted -> working -> completed with a short delay (about 600 ms per step, none when prefers-reduced-motion).
- R2.3 Round order: Banshee scans for overdue souls and sends a "rank" task to Reaper. Reaper returns souls ordered by doom score. Reaper then sends a "split" task to Medium for the highest-doom soul. Medium returns proposed sub-rites.
- R2.4 Doom score = 100 if overdue, otherwise max(0, 100 - hoursUntilDue*2) rounded, no due date = 10. Ties by creation time.
- R2.5 Reaper marks souls with "Doom #1", "Doom #2", ... badges and the list is sorted by doom score while badges are visible.
- R2.6 Medium splits on " and ", commas, semicolons and " then ". If nothing splits it proposes three generic rites: "Begin", "Continue", "Finish". Proposals appear as a checklist with "Accept rites" which adds each as a new soul with the parent's due date and text "<rite> (rite of: <parent>)".
- R2.7 Banshee wails (a whisper line in the log plus the existing vignette) for each overdue soul.

## R3 Agent card
- R3.1 An "Agent card" button opens a dialog showing the pretty-printed agent-card.json.
- R3.2 agent-card.json is a static file at the site root: name, description, version, protocol note ("A2A-style, not full A2A"), capabilities (streaming false, pushNotifications false), skills [rank, split, wail, send-soul] with id, name, description, inputModes, outputModes, and provider.

## R4 Signed haunts (send a soul)
- R4.1 Each soul has a "Send" button. A dialog shows a haunt link and the raw haunt JSON.
- R4.2 On first use the page creates an ECDSA P-256 keypair with WebCrypto and stores it (JWK) in localStorage. The ledger fingerprint is the first 8 hex chars of the SHA-256 of the public key JWK (canonical JSON).
- R4.3 A haunt is {v:1, soul:{text, due}, from: fingerprint, ts, nonce}. It is signed over its canonical JSON (keys sorted). The link is `<page url>#haunt=<base64url of {payload, sig, pub}>`.
- R4.4 On page load, if the hash holds a haunt, the page verifies the signature with the embedded public key and checks that `from` equals the fingerprint of that key. Verified: show "Haunt received, signature verified, from ledger <fingerprint>" with Accept (adds the soul tagged "haunted by <fingerprint>") and Decline. Failed: show "TAMPERED: signature check failed, haunt rejected" and no Accept button.
- R4.5 The send dialog has a "Tamper (demo)" button that opens the same link with one payload character changed, so the rejection can be shown.
- R4.6 Honest limit shown in the dialog: the signature proves the haunt was not altered and who holds the key, not who the person is. Keys are not shared or revoked anywhere.

## R5 Quality
- R5.1 All new controls are keyboard reachable with ARIA labels and visible focus. Dialogs trap focus and close on Escape.
- R5.2 No new dependencies. No network calls. No console errors.
- R5.3 Existing behavior (add, overdue flag, banish, persistence, audio) is unchanged and the existing E2E test still passes.
- R5.4 Gothic design steering in .kiro/steering/design.md applies to the new UI.
