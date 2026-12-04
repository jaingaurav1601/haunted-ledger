# Haunted Ledger - Design Steering

## Vision

Create an unforgettable, hauntingly beautiful to-do list application that transforms the mundane task of tracking to-dos into an immersive gothic experience. The application should feel like you're interacting with a cursed artifact from another era.

## Design Principles

### 1. Atmosphere Over Efficiency

The primary goal is to create an atmospheric, memorable experience. Every interaction should reinforce the gothic, haunted theme. Users should *feel* the weight of their uncompleted tasks as souls trapped in the ledger.

### 2. Function Through Theme

All functionality should be presented through the thematic lens:
- Tasks are "souls" inscribed into the ledger
- Adding a task is "sealing" a soul with wax
- Completing a task "banishes" the ghost
- Overdue tasks become restless and haunt the interface
- The ledger itself whispers based on its state

### 3. Zero Dependencies

Maintain complete self-containment. No external libraries, fonts, or assets. Everything must work by opening a single HTML file. This constraint ensures:
- Maximum portability
- No external dependencies to break
- Complete control over every detail
- Fast load times

### 4. Accessibility Without Compromise

Gothic aesthetics should not come at the cost of usability:
- Full keyboard navigation
- Semantic HTML structure
- ARIA labels for screen readers
- Respect `prefers-reduced-motion`
- High contrast between text and backgrounds
- Focus indicators visible against dark backgrounds

## Visual Language

### Color Palette

- **Void**: `#0a0012` - Deep background darkness
- **Deep Violet**: `#1a0a2e` - Primary background
- **Purple Mist**: `#2d1b4e` - Accent elements
- **Amber**: `#ff9d3d` - Candlelight, highlights
- **Ember**: `#ff6b35` - Hot accents, warnings
- **Ghost White**: `#e8dcd4` - Primary text
- **Parchment**: `#f4e8d8` - Content background
- **Ink**: `#2b1810` - Text on parchment

### Typography

- **Serif Stack**: Palatino Linotype, Palatino, Georgia, Times New Roman - for headers and UI
- **Monospace**: Courier New, Courier - for task text (evokes typewriter/handwritten quality)

### Animation Philosophy

- **Subtle Constant Motion**: Candles flicker, embers float, fog drifts
- **Dramatic Interactions**: Task completion triggers particle effects
- **Progressive Enhancement**: Animations enhance but aren't required for function
- **Respect Motion Preferences**: Provide simplified animations for users who prefer reduced motion

## Interaction Design

### Input Method

Tasks are entered through a "quill" input field on parchment. The metaphor is writing with an ancient quill by candlelight. The experience should feel deliberate and weighty.

### Feedback Mechanisms

1. **Visual**: Hover states, glow effects, particle systems
2. **Animation**: Flicker for urgency, smooth transitions for comfort
3. **Text**: Contextual whispers that change based on ledger state
4. **Audio** (optional): Ambient drones create unease, occasional tones punctuate silence

### State Representation

- **Empty Ledger**: Quiet, waiting, hungry for souls
- **Active Tasks**: Restless energy, whispers from the page
- **Overdue Tasks**: Visual alarm - flicker, vignette creeps in, urgent whispers
- **All Complete**: Brief peace before the cycle begins again

## Technical Architecture

### File Organization

Three files, clean separation of concerns:
- `index.html`: Structure and semantics
- `style.css`: All visual presentation
- `app.js`: All behavior and state

### State Management

- Use plain JavaScript objects for state
- LocalStorage for persistence
- Event-driven updates to UI
- No complex state management needed

### Canvas Usage

Background canvas for atmospheric effects:
- Floating ember particles
- Fog gradients
- No interaction required (purely decorative)

### WebAudio Strategy

- Muted by default (respect user preference)
- Simple synthesis only - no audio files
- Drones for constant ambience
- Occasional tones for variety
- Smooth fade in/out when toggling

### Custom Cursor

Replace default cursor with a lantern effect:
- Radial gradient follows pointer
- Creates sense of limited vision
- Reinforces candle-lit atmosphere
- Hidden for reduced-motion users

## Content Strategy

### Whisper Messages

Write dry humor that acknowledges the absurdity of a "haunted to-do list":
- "The souls are restless tonight..." (they're just tasks)
- "Deadlines from beyond the grave..." (pun on deadline)
- "Some debts transcend death..." (dramatic but it's just groceries)

The humor should be subtle - the app takes itself seriously, which makes it funny.

### Accessibility Labels

Write clear, functional ARIA labels that break the fourth wall:
- "Mark 'buy milk' as complete" not "Banish this soul"
- Practical for screen readers while maintaining visual theme

## Performance Considerations

- Throttle expensive operations (particle creation, canvas redraws)
- Use CSS animations where possible (GPU accelerated)
- Keep DOM manipulation minimal
- RequestAnimationFrame for canvas rendering
- Lazy-initialize WebAudio (only when enabled)

## Testing Checklist

- [ ] Works with JavaScript disabled? (No - acceptable for this app)
- [ ] Works without LocalStorage? (Degrades gracefully)
- [ ] Keyboard navigable? (Yes)
- [ ] Screen reader friendly? (Yes)
- [ ] Respects prefers-reduced-motion? (Yes)
- [ ] Mobile responsive? (Yes)
- [ ] No console errors? (Yes)
- [ ] All features functional? (Yes)

## Future Enhancements

Ideas that could be added without breaking the core concept:
- Categories/tags for souls (realms of the afterlife?)
- Priority levels (torment intensity?)
- Recurring tasks (cursed to repeat?)
- Export/import functionality (share your haunted ledger)
- Multiple themes (different types of haunting)
- Achievement system (become a master ghost hunter)

Keep scope tight for initial release - nail the core experience first.
