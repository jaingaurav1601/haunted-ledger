# Haunted Ledger - Technical Design

## Architecture Overview

Single-page application with three-layer architecture:

```
┌─────────────────────────────────────┐
│         index.html                   │
│  Semantic HTML structure             │
│  Accessibility attributes            │
└─────────────────────────────────────┘
              │
              ├──────────────────────────┐
              ▼                          ▼
┌─────────────────────────┐  ┌─────────────────────────┐
│      style.css          │  │       app.js            │
│  Visual presentation    │  │  State & behavior       │
│  Animations & effects   │  │  Event handling         │
└─────────────────────────┘  └─────────────────────────┘
                                        │
                    ┌───────────────────┼────────────────────┐
                    ▼                   ▼                    ▼
              ┌──────────┐       ┌──────────┐        ┌──────────┐
              │ Canvas   │       │LocalStore│        │WebAudio  │
              │ Effects  │       │Persistence│       │Ambience  │
              └──────────┘       └──────────┘        └──────────┘
```

## Data Model

### Soul (Task) Object

```javascript
{
    id: Number,           // Unique identifier (timestamp + random)
    text: String,         // Task description
    completed: Boolean,   // Completion status
    createdAt: String,    // ISO timestamp
    dueAt: String | null  // ISO timestamp or null
}
```

### Storage Keys

- `haunted_ledger_souls`: Array of soul objects
- `haunted_ledger_audio`: "enabled" or "disabled"

## Component Breakdown

### 1. HTML Structure

#### Semantic Layout
```
body
├── canvas#fog-canvas (background effects)
├── div.cursor-lantern (custom cursor)
├── main.container
│   ├── header.ledger-header
│   │   ├── h1.title
│   │   ├── p.whisper#whisper-text (live region)
│   │   └── button#audio-toggle
│   └── div.ledger-book
│       ├── div.candle-left
│       ├── div.parchment
│       │   ├── form#task-form
│       │   └── ul#task-list
│       └── div.candle-right
└── div.vignette#vignette (overlay)
```

#### Accessibility Features
- Semantic HTML5 elements
- `role="list"` on task list
- ARIA labels on all interactive elements
- `aria-live="polite"` on whisper text
- `aria-hidden="true"` on decorative elements
- `.visually-hidden` class for screen reader content

### 2. CSS Architecture

#### CSS Custom Properties (Variables)
```css
:root {
    --color-void: #0a0012;
    --color-deep-violet: #1a0a2e;
    --color-purple-mist: #2d1b4e;
    --color-amber: #ff9d3d;
    --color-ember: #ff6b35;
    --color-ghost-white: #e8dcd4;
    --color-parchment: #f4e8d8;
    --color-ink: #2b1810;
    --font-serif: ...;
    --font-mono: ...;
    --candle-glow: ...;
}
```

#### Animation Keyframes
- `flicker-title`: Title flicker effect (4s loop)
- `whisper-shake`: Subtle text shake (0.3s loop)
- `flicker-flame`: Candle flame movement (1.5s loop)
- `flicker-overdue`: Task urgency indicator (2s loop)
- `banish`: Task completion animation (1s once)
- `particle-float`: Particle expansion/fade (1s once)

#### Media Queries
- `prefers-reduced-motion: reduce`: Disables/simplifies animations
- `max-width: 768px`: Mobile responsive layout

#### CSS Organization
1. Reset & base styles
2. Fog canvas
3. Cursor lantern
4. Vignette overlay
5. Main container
6. Header
7. Ledger book layout
8. Candles
9. Parchment
10. Task form
11. Soul list
12. Particle effects
13. Responsive adjustments
14. Keyboard focus styles

### 3. JavaScript Architecture

#### Module Pattern (IIFE)
Encapsulate all application logic in immediately-invoked function expression to avoid global namespace pollution.

```javascript
(function() {
    'use strict';
    // All app code here
})();
```

#### State Management

**Global State:**
```javascript
let souls = [];              // Array of soul objects
let audioContext = null;     // WebAudio context
let audioEnabled = false;    // Audio toggle state
let oscillators = [];        // Active audio oscillators
```

**State Persistence:**
- Save to localStorage on every mutation
- Load from localStorage on init
- Try/catch wrapper for safety

#### Event Flow

```
User Action
    ↓
Event Listener
    ↓
Handler Function
    ↓
State Update
    ↓
Save to Storage
    ↓
Re-render UI
    ↓
Update Whisper & Vignette
```

#### Core Functions

**Initialization:**
- `init()`: Bootstrap application
- `setupEventListeners()`: Bind all events
- `loadSouls()`: Load from localStorage
- `renderSouls()`: Initial render

**Task Management:**
- `handleAddSoul(e)`: Form submission handler
- `toggleSoulComplete(id)`: Complete task with animation
- `deleteSoul(id)`: Remove task
- `checkOverdueSouls()`: Scan for overdue tasks
- `isSoulOverdue(soul)`: Check if single soul overdue

**Rendering:**
- `renderSouls()`: Rebuild task list DOM
- `formatDueDate(date)`: Format due date display
- `updateWhisper()`: Change whisper text based on state
- `createBanishParticles(element)`: Generate particle effects

**Storage:**
- `saveSouls()`: Write to localStorage
- `loadSouls()`: Read from localStorage with error handling

**Visual Effects:**
- `initFogCanvas()`: Setup canvas and animation loop
- `initCursorLantern()`: Setup cursor tracking
- Canvas animate loop: Clear → Draw fog → Update embers → Loop

**Audio:**
- `initAudioContext()`: Create WebAudio context and oscillators
- `createDrone(freq, vol)`: Continuous tone
- `createEerieTone()`: Short tone burst
- `enableAudio()`: Fade in and store preference
- `disableAudio()`: Fade out and store preference
- `toggleAudio()`: Switch state

## Canvas Rendering

### Fog Layer
- Radial gradient from center
- Purple tones fading to dark edges
- Static per frame, provides depth

### Ember Particles
- 30 particles total
- Each particle has: x, y, radius, speedY, opacity, flicker
- Update loop: flicker opacity, draw ember + glow, move upward, reset if off-screen
- Wrapped in `requestAnimationFrame`
- Respects `prefers-reduced-motion`

### Performance Optimization
- `clearRect` only once per frame
- Batch all draw operations
- Use `requestAnimationFrame` for smooth 60fps
- Stop animation if reduced motion preferred

## WebAudio Synthesis

### Architecture
```
Oscillator → GainNode → AudioContext.destination
```

### Drone System
Three continuous sine wave oscillators:
- 80 Hz at 0.02 volume (deep bass hum)
- 120 Hz at 0.015 volume (mid drone)
- 160 Hz at 0.01 volume (upper drone)

### Eerie Tones
- Random frequency from pentatonic-ish scale: [220, 246.94, 293.66, 329.63, 369.99]
- 0.5s fade in to 0.03 volume
- Hold for 2s
- Fade out over 0.5s
- Trigger randomly every 5 seconds (30% chance)

### Fade System
- Use `linearRampToValueAtTime` for smooth transitions
- 1 second fade in when enabling
- 0.5 second fade out when disabling
- Never abrupt volume changes

## Interaction States

### State Machine

```
Empty → Active → Overdue → Active
  ↓       ↓         ↓         ↓
  └──→ All Complete ←──────────┘
```

**Empty:**
- No souls in ledger
- Whisper: "The ledger hungers..."
- No vignette
- Calm state

**Active:**
- Souls present, none overdue
- Whisper: "The souls are restless..."
- No vignette
- Normal operation

**Overdue:**
- One or more souls overdue
- Whisper: "Time has run out..."
- Vignette creeps in (opacity: 0.7)
- Tasks flicker
- Urgent state

**All Complete:**
- Souls exist but all checked
- Whisper: "Peace, at last..."
- No vignette
- Satisfied state

### Whisper Selection

Each state has array of possible messages. Random selection on state change provides variety while maintaining context appropriateness.

## Responsive Breakpoints

### Desktop (> 768px)
- Three-column layout: candle | parchment | candle
- Full animations and effects
- Custom cursor visible

### Mobile (≤ 768px)
- Single column layout
- Candles hidden
- Touch-friendly target sizes (minimum 44px)
- Reduced padding
- Smaller font sizes
- Audio button moves below title

## Performance Considerations

### Critical Rendering Path
1. HTML parse (minimal DOM)
2. CSS parse (single file, optimized selectors)
3. JavaScript parse and execute (single file)
4. First paint (< 1s target)

### Optimization Strategies
- CSS animations (GPU accelerated)
- `requestAnimationFrame` for JS animations
- Debounce expensive operations
- Lazy-initialize WebAudio (only when enabled)
- Minimize DOM manipulation (batch updates)
- Use `transform` and `opacity` for animations (don't trigger layout)

### Memory Management
- Remove particle elements after animation
- Clean up event listeners if needed
- Don't leak oscillators
- Reasonable limits (30 embers, not 1000)

## Error Handling

### LocalStorage Failures
```javascript
try {
    localStorage.setItem(key, value);
} catch (e) {
    console.error('Storage failed:', e);
    // Continue operation (data not persisted but app works)
}
```

### Audio Context Issues
- Check for `window.AudioContext` or `window.webkitAudioContext`
- Handle suspended state (resume on user interaction)
- Graceful degradation if WebAudio unavailable

### Canvas Issues
- Check for `getContext('2d')` support
- Fallback to no background effects if canvas fails

## Security Considerations

### Content Security
- No `innerHTML` with user input (use `textContent`)
- No `eval()` or similar
- No external resources (inherently safe from XSS via CDN)

### Storage Security
- LocalStorage is same-origin (inherently isolated)
- No sensitive data stored
- Validate data structure on load

### Input Validation
- Trim whitespace
- Check for empty strings
- Validate date formats
- No special validation needed (simple text tasks)

## Testing Strategy

### Manual Testing Checklist
1. Add task (with and without due date)
2. Complete task (verify animation)
3. Delete task
4. Toggle audio
5. Reload page (verify persistence)
6. Test all keyboard shortcuts
7. Test with screen reader
8. Test on mobile device
9. Test with prefers-reduced-motion
10. Check console for errors

### Browser Testing
- Chrome (desktop & mobile)
- Firefox (desktop)
- Safari (desktop & iOS)
- Edge (desktop)

### Accessibility Testing
- Keyboard-only navigation
- Screen reader (NVDA/JAWS/VoiceOver)
- Color contrast check
- Focus indicator visibility
- Motion preferences honored

## Future Extension Points

### Potential Enhancements
1. **Categories**: Add `category` field to soul object
2. **Priority**: Add `priority` field (1-5)
3. **Recurring**: Add `recurrence` rules
4. **Export**: Add JSON download/upload
5. **Themes**: Add theme switcher
6. **Sound Effects**: Add event-based sounds (task complete, etc.)

### Architecture Ready For
- State is centralized and easily extended
- Render function rebuilds from state (easy to add fields)
- CSS variables make theming straightforward
- Modular functions easy to extend

## Code Style Guidelines

### JavaScript
- Use `const` by default, `let` when needed
- Avoid `var`
- Descriptive function and variable names
- Comments for complex logic
- Consistent indentation (4 spaces)
- Semicolons always

### CSS
- Mobile-first approach
- Organize by component
- Use CSS custom properties for theme values
- Comment section headers
- Consistent spacing

### HTML
- Semantic elements
- ARIA attributes where needed
- Consistent indentation (4 spaces)
- Self-documenting structure
