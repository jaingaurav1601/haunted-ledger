// ========================================
// HAUNTED LEDGER - APPLICATION LOGIC
// ========================================

(function() {
    'use strict';

    // ========================================
    // STATE & CONFIGURATION
    // ========================================

    const STORAGE_KEY = 'haunted_ledger_souls';
    const AUDIO_STATE_KEY = 'haunted_ledger_audio';
    
    let souls = [];
    let audioContext = null;
    let audioEnabled = false;
    let oscillators = [];
    
    // Whisper messages based on application state
    const whispers = {
        empty: [
            "The ledger hungers for souls...",
            "Silence echoes through empty pages...",
            "No spirits linger here... yet.",
            "The book awaits its first ghost."
        ],
        active: [
            "The souls are restless tonight...",
            "They whisper from the pages...",
            "The ledger remembers all...",
            "Some debts transcend death."
        ],
        overdue: [
            "Time has run out for the forgotten...",
            "The overdue wail in torment...",
            "Deadlines from beyond the grave...",
            "They should have finished sooner...",
            "The clock strikes for the procrastinators..."
        ],
        allComplete: [
            "Peace, at last... for now.",
            "The ledger rests, temporarily satisfied.",
            "All souls have been banished... until tomorrow.",
            "The book sighs with relief."
        ]
    };

    // ========================================
    // DOM ELEMENTS
    // ========================================

    const elements = {
        taskForm: document.getElementById('task-form'),
        taskInput: document.getElementById('task-input'),
        dueDate: document.getElementById('due-date'),
        dueTime: document.getElementById('due-time'),
        taskList: document.getElementById('task-list'),
        whisperText: document.getElementById('whisper-text'),
        vignette: document.getElementById('vignette'),
        audioToggle: document.getElementById('audio-toggle'),
        fogCanvas: document.getElementById('fog-canvas')
    };

    // ========================================
    // INITIALIZATION
    // ========================================

    function init() {
        loadSouls();
        renderSouls();
        updateWhisper();
        setupEventListeners();
        initFogCanvas();
        initCursorLantern();
        checkOverdueSouls();
        
        // Check for overdue souls every 30 seconds
        setInterval(checkOverdueSouls, 30000);
        
        // Note: audio preference is intentionally not auto-restored on load.
        // Browsers block AudioContext until a user gesture; the toggle button
        // serves that purpose. We reflect the last preference in the button label only.
        try {
            const savedAudioState = localStorage.getItem(AUDIO_STATE_KEY);
            if (savedAudioState === 'enabled') {
                // Show the "on" icon so users know audio will start on first click,
                // but don't call enableAudio() — that requires a user gesture.
                elements.audioToggle.querySelector('.audio-icon').textContent = '🔊';
                // We set audioEnabled to false still; the first click will init properly.
            }
        } catch (e) {
            console.error('Failed to load audio preference:', e);
        }
    }

    // ========================================
    // EVENT LISTENERS
    // ========================================

    function setupEventListeners() {
        elements.taskForm.addEventListener('submit', handleAddSoul);
        elements.audioToggle.addEventListener('click', toggleAudio);
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            // Alt+A to toggle audio
            if (e.altKey && e.key === 'a') {
                e.preventDefault();
                toggleAudio();
            }
        });
    }

    // ========================================
    // SOUL MANAGEMENT
    // ========================================

    function handleAddSoul(e) {
        e.preventDefault();
        
        const text = elements.taskInput.value.trim();
        if (!text) return;
        
        const dueDate = elements.dueDate.value;
        const dueTime = elements.dueTime.value;
        
        let dueDateTime = null;
        if (dueDate && dueTime) {
            dueDateTime = new Date(`${dueDate}T${dueTime}`).toISOString();
        } else if (dueDate) {
            dueDateTime = new Date(`${dueDate}T23:59`).toISOString();
        }
        
        const soul = {
            id: Date.now() + Math.random(),
            text: text,
            completed: false,
            createdAt: new Date().toISOString(),
            dueAt: dueDateTime
        };
        
        souls.push(soul);
        saveSouls();
        renderSouls();
        updateWhisper();
        
        // Reset form
        elements.taskInput.value = '';
        elements.dueDate.value = '';
        elements.dueTime.value = '';
        elements.taskInput.focus();
        
        checkOverdueSouls();
    }

    function toggleSoulComplete(id) {
        const soul = souls.find(s => s.id === id);
        if (!soul) return;
        
        const soulElement = document.querySelector(`[data-soul-id="${id}"]`);
        if (!soulElement) return;
        
        // Notify onComplete listeners before banishing
        _onCompleteListeners.forEach(cb => { try { cb(soul); } catch(e) {} });

        // Create banish effect
        soulElement.classList.add('banishing');
        createBanishParticles(soulElement);
        
        // Remove after animation
        setTimeout(() => {
            souls = souls.filter(s => s.id !== id);
            saveSouls();
            renderSouls();
            updateWhisper();
            checkOverdueSouls();
        }, 1000);
    }

    function deleteSoul(id) {
        souls = souls.filter(s => s.id !== id);
        saveSouls();
        renderSouls();
        updateWhisper();
        checkOverdueSouls();
    }

    function checkOverdueSouls() {
        const now = new Date();
        const hasOverdue = souls.some(soul => {
            if (!soul.dueAt) return false;
            return new Date(soul.dueAt) < now && !soul.completed;
        });
        
        if (hasOverdue) {
            elements.vignette.classList.add('creeping');
        } else {
            elements.vignette.classList.remove('creeping');
        }
    }

    function isSoulOverdue(soul) {
        if (!soul.dueAt || soul.completed) return false;
        return new Date(soul.dueAt) < new Date();
    }

    // ========================================
    // RENDERING
    // ========================================

    function renderSouls() {
        elements.taskList.innerHTML = '';
        
        // Sort: overdue first, then by due date, then by creation date
        const sortedSouls = [...souls].sort((a, b) => {
            const aOverdue = isSoulOverdue(a);
            const bOverdue = isSoulOverdue(b);
            
            if (aOverdue && !bOverdue) return -1;
            if (!aOverdue && bOverdue) return 1;
            
            if (a.dueAt && b.dueAt) {
                return new Date(a.dueAt) - new Date(b.dueAt);
            }
            if (a.dueAt) return -1;
            if (b.dueAt) return 1;
            
            return new Date(a.createdAt) - new Date(b.createdAt);
        });
        
        sortedSouls.forEach(soul => {
            const li = document.createElement('li');
            li.className = 'soul-item';
            li.setAttribute('data-soul-id', soul.id);
            
            if (isSoulOverdue(soul)) {
                li.classList.add('overdue');
            }
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'soul-checkbox';
            checkbox.checked = soul.completed;
            checkbox.setAttribute('aria-label', `Mark "${soul.text}" as complete`);
            checkbox.addEventListener('change', () => toggleSoulComplete(soul.id));
            
            const content = document.createElement('div');
            content.className = 'soul-content';
            
            const text = document.createElement('div');
            text.className = 'soul-text';
            text.textContent = soul.text;
            
            content.appendChild(text);
            
            if (soul.tag) {
                const tagEl = document.createElement('div');
                tagEl.className = 'soul-tag';
                tagEl.textContent = soul.tag;
                content.appendChild(tagEl);
            }
            
            if (soul.pactId) {
                const pactTagEl = document.createElement('div');
                pactTagEl.className = 'soul-tag soul-tag--pact';
                pactTagEl.textContent = '🩸 pact sealed';
                content.appendChild(pactTagEl);
            }
            
            if (soul.dueAt) {
                const due = document.createElement('div');
                due.className = 'soul-due';
                const dueDate = new Date(soul.dueAt);
                const formatted = formatDueDate(dueDate);
                due.textContent = `Due: ${formatted}`;
                content.appendChild(due);
            }
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'soul-delete';
            deleteBtn.textContent = '🗑';
            deleteBtn.setAttribute('aria-label', `Delete "${soul.text}"`);
            deleteBtn.addEventListener('click', () => deleteSoul(soul.id));
            
            li.appendChild(checkbox);
            li.appendChild(content);
            li.appendChild(deleteBtn);
            
            elements.taskList.appendChild(li);
        });
    }

    function formatDueDate(date) {
        const now = new Date();
        const diff = date - now;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor(diff / (1000 * 60));
        
        if (diff < 0) {
            const over = -diff;
            const oDays = Math.floor(over / 86400000);
            const oHours = Math.floor(over / 3600000);
            const oMin = Math.floor(over / 60000);
            if (oDays > 0) return `${oDays} day${oDays !== 1 ? 's' : ''} overdue`;
            if (oHours > 0) return `${oHours} hour${oHours !== 1 ? 's' : ''} overdue`;
            if (oMin > 0) return `${oMin} minute${oMin !== 1 ? 's' : ''} overdue`;
            return 'Just overdue';
        }
        
        if (days > 1) return `in ${days} days`;
        if (hours > 1) return `in ${hours} hours`;
        if (minutes > 1) return `in ${minutes} minutes`;
        
        return date.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    }

    function updateWhisper() {
        let category;
        
        if (souls.length === 0) {
            category = 'empty';
        } else {
            const hasOverdue = souls.some(isSoulOverdue);
            const allComplete = souls.every(s => s.completed);
            
            if (hasOverdue) {
                category = 'overdue';
            } else if (allComplete) {
                category = 'allComplete';
            } else {
                category = 'active';
            }
        }
        
        const messages = whispers[category];
        const message = messages[Math.floor(Math.random() * messages.length)];
        elements.whisperText.textContent = message;
    }

    // ========================================
    // PARTICLE EFFECTS
    // ========================================

    function createBanishParticles(element) {
        const rect = element.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        const particleCount = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 12;
        
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'particle';
            
            const angle = (Math.PI * 2 * i) / particleCount;
            const distance = 50 + Math.random() * 50;
            const tx = Math.cos(angle) * distance;
            const ty = Math.sin(angle) * distance;
            
            particle.style.left = centerX + 'px';
            particle.style.top = centerY + 'px';
            particle.style.setProperty('--tx', tx + 'px');
            particle.style.setProperty('--ty', ty + 'px');
            
            document.body.appendChild(particle);
            
            setTimeout(() => particle.remove(), 1000);
        }
    }

    // ========================================
    // STORAGE
    // ========================================

    function saveSouls() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(souls));
        } catch (e) {
            console.error('Failed to save souls:', e);
        }
    }

    function loadSouls() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                souls = JSON.parse(stored);
            }
        } catch (e) {
            console.error('Failed to load souls:', e);
            souls = [];
        }
    }

    // ========================================
    // FOG CANVAS BACKGROUND
    // ========================================

    function initFogCanvas() {
        const canvas = elements.fogCanvas;
        const ctx = canvas.getContext('2d');
        
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        
        const embers = [];
        const emberCount = 30;
        
        // Create embers
        for (let i = 0; i < emberCount; i++) {
            embers.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: Math.random() * 2 + 1,
                speedY: Math.random() * 0.5 + 0.2,
                opacity: Math.random() * 0.5 + 0.3,
                flicker: Math.random() * 0.02 + 0.01
            });
        }
        
        function animate() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            // Draw fog gradient
            const gradient = ctx.createRadialGradient(
                canvas.width / 2, canvas.height / 2, 0,
                canvas.width / 2, canvas.height / 2, canvas.width / 2
            );
            gradient.addColorStop(0, 'rgba(45, 27, 78, 0.1)');
            gradient.addColorStop(1, 'rgba(10, 0, 18, 0.3)');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            // Draw and update embers
            embers.forEach(ember => {
                // Flicker opacity
                ember.opacity += (Math.random() - 0.5) * ember.flicker;
                ember.opacity = Math.max(0.1, Math.min(0.8, ember.opacity));
                
                // Draw ember
                ctx.beginPath();
                ctx.arc(ember.x, ember.y, ember.radius, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 157, 61, ${ember.opacity})`;
                ctx.fill();
                
                // Add glow
                ctx.beginPath();
                ctx.arc(ember.x, ember.y, ember.radius * 2, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 107, 53, ${ember.opacity * 0.3})`;
                ctx.fill();
                
                // Move ember
                ember.y -= ember.speedY;
                
                // Reset if off screen
                if (ember.y < -10) {
                    ember.y = canvas.height + 10;
                    ember.x = Math.random() * canvas.width;
                }
            });
            
            if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                requestAnimationFrame(animate);
            }
        }
        
        animate();
        
        // Handle resize
        window.addEventListener('resize', () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        });
    }

    // ========================================
    // CURSOR LANTERN
    // ========================================

    function initCursorLantern() {
        const lantern = document.querySelector('.cursor-lantern');
        
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }
        
        document.addEventListener('mousemove', (e) => {
            lantern.style.left = e.clientX + 'px';
            lantern.style.top = e.clientY + 'px';
            lantern.style.opacity = '1';
        });
        
        document.addEventListener('mouseleave', () => {
            lantern.style.opacity = '0';
        });
        
        document.addEventListener('mouseenter', () => {
            lantern.style.opacity = '1';
        });
    }

    // ========================================
    // WEB AUDIO (AMBIENT SOUNDSCAPE)
    // ========================================

    function initAudioContext() {
        if (audioContext) return;
        
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create ambient drone
        createDrone(80, 0.02); // Deep bass hum
        createDrone(120, 0.015); // Mid drone
        createDrone(160, 0.01); // Upper drone
        
        // Occasional eerie tones
        setInterval(() => {
            if (audioEnabled && Math.random() > 0.7) {
                createEerieTone();
            }
        }, 5000);
    }

    function createDrone(frequency, volume) {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.start();
        
        oscillators.push({ oscillator, gainNode, targetVolume: volume });
    }

    function createEerieTone() {
        if (!audioContext) return;
        
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        const frequencies = [220, 246.94, 293.66, 329.63, 369.99];
        const frequency = frequencies[Math.floor(Math.random() * frequencies.length)];
        
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.03, audioContext.currentTime + 0.5);
        gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 3);
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 3);
    }

    function enableAudio() {
        if (!audioContext) {
            initAudioContext();
        }
        
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
        
        // Fade in drones
        oscillators.forEach(({ gainNode, targetVolume }) => {
            gainNode.gain.linearRampToValueAtTime(targetVolume, audioContext.currentTime + 1);
        });
        
        audioEnabled = true;
        elements.audioToggle.querySelector('.audio-icon').textContent = '🔊';
        try {
            localStorage.setItem(AUDIO_STATE_KEY, 'enabled');
        } catch (e) {
            console.error('Failed to save audio preference:', e);
        }
    }

    function disableAudio() {
        if (!audioContext) return;
        
        // Fade out drones
        oscillators.forEach(({ gainNode }) => {
            gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.5);
        });
        
        audioEnabled = false;
        elements.audioToggle.querySelector('.audio-icon').textContent = '🔇';
        try {
            localStorage.setItem(AUDIO_STATE_KEY, 'disabled');
        } catch (e) {
            console.error('Failed to save audio preference:', e);
        }
    }

    function toggleAudio() {
        if (audioEnabled) {
            disableAudio();
        } else {
            enableAudio();
        }
    }

    // ========================================
    // PUBLIC API  (window.HauntedLedger)
    // ========================================

    const _onChangeListeners = [];
    const _onCompleteListeners = [];

    function _notifyChange() {
        _onChangeListeners.forEach(cb => { try { cb(souls); } catch(e) {} });
    }

    // Wrap every mutating call so external listeners are notified.
    const _origSave = saveSouls;
    saveSouls = function() {
        _origSave();
        _notifyChange();
    };

    window.HauntedLedger = {
        /** Returns a shallow copy of the souls array. */
        getSouls() {
            return souls.slice();
        },

        /** Reorders the souls array to match the given id sequence, then re-renders. */
        setOrder(ids) {
            const map = new Map(souls.map(s => [s.id, s]));
            const ordered = ids.map(id => map.get(id)).filter(Boolean);
            // Append any souls not in the ids list at the end.
            const rest = souls.filter(s => !ids.includes(s.id));
            souls = [...ordered, ...rest];
            saveSouls();
            renderSouls();
            updateWhisper();
        },

        /** Adds a new soul. Returns the created soul object. */
        addSoul({ text, due, tag } = {}) {
            if (!text || !text.trim()) return null;
            let dueAt = null;
            if (due) {
                const d = new Date(due);
                if (!isNaN(d)) dueAt = d.toISOString();
            }
            const soul = {
                id: Date.now() + Math.random(),
                text: text.trim(),
                completed: false,
                createdAt: new Date().toISOString(),
                dueAt,
                tag: tag || null
            };
            souls.push(soul);
            saveSouls();
            renderSouls();
            updateWhisper();
            checkOverdueSouls();
            return soul;
        },

        /** Registers a callback invoked whenever the souls array changes. */
        onChange(cb) {
            if (typeof cb === 'function') _onChangeListeners.push(cb);
        },

        /** Registers a callback invoked when a soul is checked off (before banish). */
        onComplete(cb) {
            if (typeof cb === 'function') _onCompleteListeners.push(cb);
        },

        /** Sets the pactId on a soul by id and re-renders. */
        setSoulPactId(soulId, pactId) {
            const soul = souls.find(s => String(s.id) === String(soulId));
            if (!soul) return;
            soul.pactId = pactId;
            saveSouls();
            renderSouls();
        },

        /** Sets the whisper text to an arbitrary message. */
        whisper(text) {
            elements.whisperText.textContent = text;
        },

        /** Manually re-runs the overdue check (and updates vignette). */
        flagOverdue() {
            checkOverdueSouls();
        }
    };

    // ========================================
    // START APPLICATION
    // ========================================

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
