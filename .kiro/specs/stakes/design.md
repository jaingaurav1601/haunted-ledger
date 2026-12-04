# Stakes: design
- New file stakes.js loaded after pacts.js. It reads hauntedLedger.pacts.mine (owner side) and the witnessed list, owns hauntedLedger.credits, and runs tick() on load and every 30 s.
- pacts.js: seal flow reads stake, forfeitType, forfeitUrl and adds them to the signed pact payload and to pacts.mine; witnessed rows store them; panel rendering adds stake, type, charity link, Settled button. Keep the change small.
- Owner completion: reuse HauntedLedger.onComplete; stakes.js refunds when due >= now.
- Escalation: stakes.js sets data-haunt-level and classes on .soul-item rows (match by data-soul-id), uses HauntedLedger.whisper and flagOverdue, updates document.title.
- style.css: haunt-2 flicker, haunt-3 shake, restless-ghost vignette; all animations disabled under prefers-reduced-motion.
- Charity URL validation: new URL(), protocol must be https:.
