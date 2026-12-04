# Haunted Ledger - Requirements Specification

## Project Overview

**Category**: Kiroween Costume Contest - Haunting UI that enhances function  
**Type**: Single-page web application  
**Tech Stack**: Pure HTML, CSS, JavaScript (zero dependencies)  
**Target**: Modern browsers with ES6, Canvas, WebAudio support

## Functional Requirements

### FR1: Task Management

#### FR1.1: Add Tasks
- User can input task text via text input field
- User can optionally set due date
- User can optionally set due time
- Task is added to list on form submission
- Form is cleared after successful submission
- Input field receives focus after submission

#### FR1.2: Complete Tasks
- User can mark task as complete via checkbox
- Completed task triggers banishment animation
- Task is removed from list after animation completes
- Particle effect accompanies banishment

#### FR1.3: Delete Tasks
- User can delete task via delete button
- Task is immediately removed from list
- No confirmation prompt (keep interaction clean)

#### FR1.4: View Tasks
- All incomplete tasks are displayed in list
- Tasks are sorted: overdue first, then by due date, then by creation date
- Each task shows: text content, due date/time (if set), completion checkbox, delete button

### FR2: Due Date Handling

#### FR2.1: Due Date Input
- User can set due date without time (defaults to end of day)
- User can set both date and time for precise deadline
- Due date is optional

#### FR2.2: Overdue Detection
- System checks for overdue tasks every 30 seconds
- Task is overdue if current time > due time and task incomplete
- Overdue state triggers visual changes

#### FR2.3: Overdue Display
- Overdue tasks display time elapsed since deadline
- Format: "X days overdue" or "X hours overdue" or "Overdue"
- Overdue text shown in ember red color

### FR3: Data Persistence

#### FR3.1: Save Data
- All tasks saved to localStorage on every change
- Save triggers: add task, complete task, delete task

#### FR3.2: Load Data
- Tasks loaded from localStorage on page load
- Graceful failure if localStorage unavailable or corrupted
- Empty array fallback if no saved data

### FR4: Audio Control

#### FR4.1: Audio Toggle
- User can enable/disable ambient audio via button
- User can toggle audio via keyboard shortcut (Alt+A)
- Audio state persists via localStorage
- Audio starts muted by default

#### FR4.2: Audio Content
- Continuous ambient drone (multiple frequencies)
- Occasional eerie tones at random intervals
- Smooth fade in/out when toggling

### FR5: Accessibility

#### FR5.1: Keyboard Navigation
- All interactive elements keyboard accessible
- Tab order follows logical flow
- Enter submits form
- Space toggles checkboxes
- Keyboard shortcuts clearly labeled

#### FR5.2: Screen Readers
- Semantic HTML structure
- ARIA labels on all inputs and buttons
- ARIA live region for whisper text
- Descriptive labels (not thematic gibberish)

#### FR5.3: Motion Preferences
- Detect `prefers-reduced-motion` media query
- Disable/simplify animations for users who prefer reduced motion
- Hide cursor lantern effect
- Simplify banishment animation to fade only
- Stop canvas animation
- Hide particles

### FR6: Responsive Design

- Mobile-first responsive layout
- Candles hidden on mobile (too cramped)
- Touch-friendly target sizes (minimum 44x44px)
- Single column layout on narrow screens
- Readable text at all viewport sizes

## Non-Functional Requirements

### NFR1: Performance

- Initial page load < 1 second on average connection
- Smooth 60fps animations (or degraded gracefully)
- No layout thrashing
- Efficient canvas rendering via requestAnimationFrame

### NFR2: Compatibility

- Works in Chrome 90+
- Works in Firefox 88+
- Works in Safari 14+
- Works in Edge 90+
- Degrades gracefully in older browsers

### NFR3: Maintainability

- Clear code structure and comments
- Separation of concerns (HTML/CSS/JS)
- No magic numbers (use named constants)
- Consistent naming conventions

### NFR4: Security

- No external network requests
- No user-generated HTML injection
- Safe localStorage usage (try/catch wrappers)
- Text content properly escaped

### NFR5: Portability

- Zero external dependencies
- No build process required
- Single HTML file opens and works
- No server required
- All assets inline or generated

## Visual Requirements

### VR1: Color Scheme

- Gothic palette: deep violet, black, amber, ghost white
- High contrast for readability
- Warm candlelight glow effects
- Consistent use of theme colors

### VR2: Typography

- Gothic serif font for headers and UI
- Monospace font for task text
- Font stack falls back gracefully
- No external font files

### VR3: Animations

- Flickering candle flames
- Floating ember particles
- Task banishment with particles
- Overdue task flicker
- Creeping vignette effect
- Title flicker animation
- Whisper text shake

### VR4: Layout

- Centered book/ledger layout
- Candles flanking parchment
- Parchment texture and styling
- Canvas background for atmosphere
- Custom cursor lantern effect

## Interaction Requirements

### IR1: States

- **Empty**: No tasks, waiting state
- **Active**: Tasks present, normal operation
- **Overdue**: One or more overdue tasks, urgent state
- **All Complete**: All tasks done, satisfied state

### IR2: Whispers

- Context-aware message based on current state
- Dry humor acknowledging absurdity
- Changes when state changes
- Subtle shake animation

### IR3: Vignette

- Invisible by default
- Creeps in when overdue tasks present
- Fades out when all tasks complete or not overdue
- Smooth transition

### IR4: Particles

- Generated on task banishment
- Radiate from task center
- 12 particles in circular pattern
- 1-second lifespan
- Respect motion preferences

## Technical Constraints

### TC1: Dependencies

- **Zero external libraries**: No frameworks, no CDN imports
- **Zero network requests**: No fonts, icons, images from external sources
- **Self-contained**: Everything in three files

### TC2: Browser APIs

- LocalStorage for persistence
- Canvas for visual effects
- WebAudio for sound (optional enhancement)
- CSS animations for performance
- ES6 JavaScript (no transpilation)

### TC3: File Structure

```
index.html  - Structure
style.css   - Presentation  
app.js      - Behavior
```

## Success Criteria

1. **Haunting**: Creates atmospheric, memorable experience
2. **Polished**: No bugs, smooth animations, professional feel
3. **Unforgettable**: Stands out from typical to-do lists
4. **Functional**: Actually useful for tracking tasks
5. **Accessible**: Everyone can use it
6. **Portable**: Works anywhere with just the files

## Out of Scope

- Multi-user support
- Cloud sync
- Task sharing
- Mobile apps
- Backend integration
- Task categories/projects
- Recurring tasks
- Task notes/descriptions
- File attachments
- Task history/archive
