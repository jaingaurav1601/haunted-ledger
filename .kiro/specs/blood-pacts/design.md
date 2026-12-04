# Blood Pacts: design
- haunt.js: generalise signHaunt into signPayload(payload); add buildPact(soul, forfeit, name), buildProof(pact); processHauntHash dispatches on payload.type (missing type = haunt).
- Storage keys: hauntedLedger.pacts.mine (array {id, soulId, forfeit, due, name}) and hauntedLedger.pacts.witnessed (array as in R4, plus proof:{completedAt,late}|null).
- app.js: add HauntedLedger.onComplete(cb) called with the soul when it is checked off; add optional soul.pactId and render a small "pact sealed" tag. Existing code keeps working.
- New file pacts.js (loaded after haunt.js) holds the UI: Pact button injection (same MutationObserver idea as Send), pact dialog, proof dialog, witnessed panel, status computation (pure function status(pact, now) exported on window.Pacts for tests), 30 s refresh.
- index.html: panel markup and two dialogs, reusing the haunt dialog styles. style.css: small additions, existing palette.
- Test: tests/e2e_pacts.py with two browser contexts and Playwright's clock API for time travel.
