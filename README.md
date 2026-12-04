# 👻 Haunted Ledger

A hauntingly beautiful to-do list application where tasks are souls trapped in a cursed ledger. Built for the Kiroween Costume Contest.

## Features

- **Gothic Interface**: Deep violet and black palette with amber candlelight glow
- **Animated Candles**: Flickering flames with realistic glow effects
- **Floating Embers**: Canvas-based fog and ember particle system
- **Custom Lantern Cursor**: Illuminates the area around your pointer
- **Overdue Warnings**: Tasks past their deadline flicker and trigger a creeping vignette
- **Banishment Animation**: Completed tasks vanish with particle effects
- **Haunted Whispers**: Context-aware messages that reflect the ledger's state
- **WebAudio Ambience**: Synthesized drone and eerie tones (muted by default)
- **LocalStorage Persistence**: Your souls remain trapped between sessions
- **Fully Accessible**: Keyboard navigation, ARIA labels, focus management
- **Respects Motion Preferences**: Reduced animations for users who prefer less motion
- **Zero Dependencies**: Pure HTML, CSS, and JavaScript - no external libraries

## v2: The Coven (agent-to-agent)

Your to-do list is dead. Let's haunt it back to life.

- **Three agents in the page**: Banshee scans the ledger, Reaper scores each soul's doom (overdue, due soon, age) and orders the list with a "Doom #1" badge, Medium splits the top soul into a short rites checklist you can accept.
- **A2A-style task bus**: agents hand each other tasks (submitted, working, completed) and every hop shows in the Seance log. The agent card is published at [agent-card.json](agent-card.json), shaped after the A2A Agent Card idea.
- **Haunting a friend's ledger**: "Haunt" signs a soul with an ECDSA key (WebCrypto), and makes a link with a fingerprint. The receiving ledger verifies the signature and offers to accept the soul tagged "haunted by <fingerprint>". A tamper demo and hand-edited links are rejected.
- **Spec-driven**: see `.kiro/specs/the-coven/` (requirements, design, tasks) and `tests/e2e_coven.py`.

### Honest limits
- The agents are deterministic rules running in your browser. There is no LLM and no network call.
- The task bus is A2A-flavoured, not a full implementation of the A2A protocol or a network transport.
- The key is generated per browser and kept locally. The fingerprint proves the soul was not changed in transit, not who the sender is.

## Blood Pacts: an accountability pact with a friend

Procrastination is easiest when only you can see the task. A commitment with a witness, a deadline and a forfeit you agreed in advance raises follow-through: commitment contracts helped smokers quit in a randomized trial ([Gine, Karlan and Zinman 2010](https://www.aeaweb.org/articles?id=10.1257%2Fapp.2.4.213), a modest effect, and a different problem from to-do lists). Blood Pacts bring that idea to the ledger with no server.

1. Give a soul a deadline, press **Pact**, write a forfeit ("I buy the coffee"). The ledger signs a pact link.
2. Your friend opens it in their ledger, sees it verified, and presses **Witness this pact**. It appears in their "Pacts I witness" list with a countdown.
3. Finish the soul and a **Send proof** link appears. When your friend opens it, the pact turns **KEPT** (or **KEPT LATE**).
4. If the deadline passes with no proof, the friend's list flips to **BROKEN** and shows who owes what. Banshee logs it in the Seance log.
5. Edited pact or proof links are rejected as tampered. A proof for a pact the ledger never saw says "No matching pact".

Honest limits: no server, so a witness only learns something when a link is opened. BROKEN is judged by the witness's own clock. The forfeit is a promise between friends and is not enforced. A signature shows the same ledger key signed, not a real-world identity. Tested in `tests/e2e_pacts.py` with three browser contexts and a shifted clock.

## v4: Stakes, pledges and the shame post

Blood Pacts now have real consequences, and still no money moves.

- **Soul credits**: every ledger starts with 100 credits (points in this app, kept in your browser). Sealing a pact stakes 10, 25 or 50. Finish on time and the stake comes back. Miss the deadline and it drains. Judged on your own clock.
- **Forfeit types**: a promise, a savings pledge ("I move 500 to my holiday fund") or a charity pledge with a link to the charity's own donation page (https only). The witness sees the stake and the pledge, and can tick **Mark settled** when the friend has followed through.
- **Shame post (opt-in)**: tick "Shame post if I break this" when you seal. If the pact breaks, the broken row shows "Post my shame" links that open a pre-filled X or WhatsApp message. Nothing is posted by this app and it holds no tokens: you decide whether to press Post there.
- **Escalating haunting**: haunt level 0 to 4 as the deadline nears: whispers, candle flicker, shaking row and the page title flips once overdue, and a "Restless ghost" once the pact breaks, until you lay it to rest. All animation is off under reduced-motion.

Honest limits: credits are not money and nobody collects them. The savings and charity pledges are promises between friends, and donations happen on the charity's own site. Tested in `tests/e2e_stakes.py` (clock shift, three browser contexts).

## Run Pact: escape the ghost

Seal a pact of type **Run** with a target step count and a deadline. The task only counts as done when you finish an escaped **Ghost Chase** run: a ghost starts 6 steps behind and gains 1.5 steps a second, every step you take opens one step of gap, and you must reach the target before it catches you. Miss the deadline and every penalty fires: soul credits drain, your pledge is owed, and the opt-in shame link appears.

- Steps come from manual taps (button, Space, alternating arrow keys) by default, or from phone motion (DeviceMotion, iOS asks permission) if you choose it. The mode is recorded.
- The signed proof carries steps, mode and escaped. The witness sees "ran 30 steps (target 30), escaped, manual taps".
- Ticking a run pact's checkbox without an escaped run opens the game instead.

Honest limits: steps are phone-reported or manual taps. The signature proves the proof was not edited, not that you moved. No money moves. Tested in `tests/e2e_run.py`.

## Usage

Simply open `index.html` in a modern web browser. No build step or server required.

### Adding a Soul

1. Type your task into the parchment input field
2. Optionally set a due date and time
3. Click "Seal in Wax" to inscribe it into the ledger

### Banishing a Soul

Check the box next to a task to mark it complete and watch it vanish with particle effects.

### Audio Control

Click the audio button (🔇/🔊) in the header or press `Alt+A` to toggle ambient soundscape.

## Technical Details

- **No External Dependencies**: Self-contained single-page application
- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **LocalStorage**: Tasks persist across browser sessions
- **Canvas Rendering**: Custom fog and ember particle system
- **WebAudio API**: Synthesized ambient drones and tones
- **CSS Animations**: Flicker effects, particle systems, and smooth transitions
- **Accessibility**: Full keyboard support, semantic HTML, ARIA labels

## Browser Support

Works in all modern browsers that support:
- ES6 JavaScript
- CSS Grid & Flexbox
- Canvas API
- LocalStorage
- WebAudio API (optional, for ambient sound)

## Built With Kiro

This application was built using [Kiro CLI](https://kiro.dev), an AI-powered development assistant. The entire project was created through natural language prompts, with Kiro handling:

- Project structure and architecture
- HTML semantic markup and accessibility features
- CSS styling with gothic theme and animations
- JavaScript application logic and state management
- Canvas rendering for visual effects
- WebAudio synthesis for ambient soundscape
- Documentation and specifications

The `.kiro/` directory contains the design documents and specifications that guided development.

## Project Structure

```
haunted-ledger/
├── index.html          # Main HTML structure
├── style.css           # All styles and animations
├── app.js              # Application logic and effects
├── coven.js            # Agents and task bus
├── haunt.js            # Signing, send and receive dialogs
├── pacts.js            # Blood Pacts
├── stakes.js           # Soul credits, escalation, shame post links
├── run.js              # Run Pact: Ghost Chase game and step sources
├── agent-card.json     # Agent card
├── tests/              # E2E tests
├── README.md           # This file
└── .kiro/
    ├── steering/
    │   └── design.md   # Design principles and guidelines
    └── specs/
        └── haunted-ledger/
            ├── requirements.md  # Feature requirements
            ├── design.md        # Technical design decisions
            └── tasks.md         # Development task breakdown
```

## License

MIT License. Copyright (c) 2026 Gaurav Jain. See [LICENSE](LICENSE).

## Demo and tests

- Live: https://jaingaurav1601.github.io/haunted-ledger/
- Demo video (real screen recording, captions only): https://youtu.be/XeuiTky8tGk
- E2E test in a real browser: `pip install playwright && playwright install chromium && python tests/e2e.py` and `python tests/e2e_coven.py` and `python tests/e2e_pacts.py` and `python tests/e2e_stakes.py` and `python tests/e2e_run.py` (add `http://localhost:8000/` to test a local copy)
- How Kiro was used: [docs/KIRO_WORKFLOW.md](docs/KIRO_WORKFLOW.md)

## Credits

Created for the Kiroween 2026 Costume Contest.
Built with Kiro CLI - AI-powered development assistant.
