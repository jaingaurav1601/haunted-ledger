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
- E2E test in a real browser: `pip install playwright && playwright install chromium && python tests/e2e.py` and `python tests/e2e_coven.py` (add `http://localhost:8000/` to test a local copy)
- How Kiro was used: [docs/KIRO_WORKFLOW.md](docs/KIRO_WORKFLOW.md)

## Credits

Created for the Kiroween 2026 Costume Contest.
Built with Kiro CLI - AI-powered development assistant.
