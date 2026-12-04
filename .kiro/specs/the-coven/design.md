# The Coven: design
- New files: `coven.js` (task bus, three agents, Seance log UI), `haunt.js` (WebCrypto signing, send dialog, hash import), `agent-card.json`.
- `app.js` exposes a small `window.HauntedLedger` API: getSouls(), setOrder(ids), addSoul({text, due, tag}), onChange(cb), whisper(text), flagOverdue(). Existing code keeps working.
- `index.html` loads `coven.js` and `haunt.js` after `app.js` and adds the Coven panel, the dialogs and a Send button per soul (rendered by app.js through a hook).
- Task bus is a plain object with `post(task)` and listeners. Agents are pure functions of the souls array, so they are easy to test.
- Canonical JSON: JSON.stringify with recursively sorted keys. Signature: ECDSA P-256 SHA-256, IEEE P1363 output, base64url.
- Styling extends style.css using the existing palette variables.
