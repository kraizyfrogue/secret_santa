/**
 * Alwena's Theme: Full-Viewport Woodcut "Tarot de Marseille".
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, participants, onReveal }) -> () => void
 *
 * Features:
 *   - Full-screen matte dark espresso backdrop (#241c18) with zero header clutter
 *   - Balanced 3-card hand-dealt fan of tall Marseille proportions (1 : 1.72)
 *   - Authentic cobalt & vermilion woodblock diamond-lattice card backs
 *   - Smooth center glide & 0.95s 3D CSS flip into custom Major Arcana featuring:
 *       * Top banner: `target.arcaneNumber` (styled woodblock star-dot ornament for '•' / Le Mat)
 *       * Center frame: `createPortraitElement(target, 'tarot-portrait')` inside double woodcut borders
 *       * Name band: bold `target.displayName`
 *       * Bottom scroll: `target.arcaneName` in single-line uppercase serif
 *   - Zero pre-flip DOM/visual leak (front face mounted only on selection & `visibility: hidden` until flip)
 *   - Gentle procedural Web Audio parchment slide + warm bell chime + floating 🔊/🔇 toggle
 *   - Restrained flat woodblock paper star & gold-dot sparkle burst (auto-cleaned)
 *   - Full keyboard, "Passer", prefers-reduced-motion & strict cleanup support
 */

import { createPortraitElement } from '../utils/portraits.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const GLIDE_DURATION_MS = 370;
const FLIP_FALLBACK_MS = 1040;
const SPARKLE_CLEANUP_MS = 1350;

/**
 * Safely triggers subtle haptic feedback on supported mobile browsers.
 * @param {number | number[]} pattern
 */
function pulseHaptic(pattern) {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}

/**
 * Creates an SVG element safely with attributes.
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 */
function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

/**
 * Creates a small woodcut 8-point Marseille compass rosette SVG for the card back center.
 * @returns {SVGSVGElement}
 */
function createBackRosetteSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 40 40',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M20 3 L23 14 L34 11 L26 20 L34 29 L23 26 L20 37 L17 26 L6 29 L14 20 L6 11 L17 14 Z',
      fill: '#2b4f8c',
      stroke: '#1f1a16',
      'stroke-width': 1.2,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M20 8 L22.6 17.4 L32 20 L22.6 22.6 L20 32 L17.4 22.6 L8 20 L17.4 17.4 Z',
      fill: '#e3b448',
      stroke: '#1f1a16',
      'stroke-width': 1.1,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('circle', {
      cx: 20,
      cy: 20,
      r: 3.4,
      fill: '#c84332',
      stroke: '#1f1a16',
      'stroke-width': 1.1,
    })
  );

  return svg;
}

/**
 * Creates a crisp 4-point woodblock sparkle star SVG.
 * @returns {SVGSVGElement}
 */
function createSparkleStarSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 18 18',
    'aria-hidden': 'true',
  });
  svg.append(
    createSvgEl('path', {
      d: 'M9 1 L11 7 L17 9 L11 11 L9 17 L7 11 L1 9 L7 7 Z',
      fill: 'currentColor',
      stroke: '#1f1a16',
      'stroke-width': 1.1,
      'stroke-linejoin': 'round',
    })
  );
  return svg;
}

/**
 * Creates the centered woodblock dot/star ornament for unnumbered Arcana ('•' — nod to Le Mat).
 * @returns {SVGSVGElement}
 */
function createMatWoodblockMarkSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 18 18',
    class: 'theme-tarot__mat-mark',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M9 1.5 L10.8 7.2 L16.5 9 L10.8 10.8 L9 16.5 L7.2 10.8 L1.5 9 L7.2 7.2 Z',
      fill: '#1f1a16',
      'stroke-linejoin': 'round',
    }),
    createSvgEl('circle', {
      cx: 9,
      cy: 9,
      r: 2,
      fill: '#c84332',
    })
  );

  return svg;
}

/**
 * Creates subtle Marseille corner tick marks framing the woodcut portrait box.
 * @returns {SVGSVGElement}
 */
function createMarseilleCornerTicksSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 100 100',
    preserveAspectRatio: 'none',
    class: 'theme-tarot__corner-ticks',
    'aria-hidden': 'true',
  });

  // Crisp woodcut L-bracket ticks in all 4 corners
  const corners = [
    'M 2 12 L 2 2 L 12 2',
    'M 88 2 L 98 2 L 98 12',
    'M 2 88 L 2 98 L 12 98',
    'M 88 98 L 98 98 L 98 88',
  ];

  for (const d of corners) {
    svg.append(
      createSvgEl('path', {
        d,
        fill: 'none',
        stroke: '#c84332',
        'stroke-width': 2.2,
        'stroke-linecap': 'square',
        'vector-effect': 'non-scaling-stroke',
      })
    );
  }

  return svg;
}

/**
 * Builds the custom Marseille Arcana front face DOM element for `target`.
 * Mounted onto the chosen card only upon selection and kept `visibility: hidden`
 * until the 3D flip starts so nothing flashes early on mobile Safari.
 *
 * @param {{ id?: string, displayName: string, image?: string, arcaneNumber?: string, arcaneName?: string }} target
 * @returns {HTMLSpanElement}
 */
function buildArcanaFrontFace(target) {
  const displayName = target.displayName ?? '';
  const arcaneNumber =
    typeof target.arcaneNumber === 'string' ? target.arcaneNumber.trim() : '';
  const arcaneName =
    typeof target.arcaneName === 'string' && target.arcaneName.trim().length > 0
      ? target.arcaneName.trim()
      : displayName;

  const front = document.createElement('span');
  front.className = 'theme-tarot__face theme-tarot__face--front';

  const sheet = document.createElement('span');
  sheet.className = 'theme-tarot__arcana-sheet';

  // Top Banner: Roman Numeral or Woodblock Dot/Star Ornament for '•' (Le Mat)
  const romanBar = document.createElement('span');
  romanBar.className = 'theme-tarot__roman-bar';
  if (!arcaneNumber || arcaneNumber === '•') {
    romanBar.setAttribute('aria-label', 'Sans numéro');
    romanBar.append(createMatWoodblockMarkSvg());
  } else {
    romanBar.textContent = arcaneNumber;
  }

  // Center Woodcut Portrait Frame
  const artworkBox = document.createElement('span');
  artworkBox.className = 'theme-tarot__artwork-box';

  const portraitWoodcut = document.createElement('span');
  portraitWoodcut.className = 'theme-tarot__portrait-woodcut';

  const portraitEl = createPortraitElement(target, 'tarot-portrait');
  portraitWoodcut.append(portraitEl, createMarseilleCornerTicksSvg());
  artworkBox.append(portraitWoodcut);

  // Name Band: Bold target.displayName
  const revealBand = document.createElement('span');
  revealBand.className = 'theme-tarot__reveal-band';

  const nameEl = document.createElement('span');
  nameEl.className = 'theme-tarot__target-name';
  if (displayName.length >= 9) {
    nameEl.classList.add('is-long-name');
  }
  nameEl.textContent = displayName;
  revealBand.append(nameEl);

  // Bottom Scroll Banner: target.arcaneName (Single-Line Uppercase Serif)
  const titleScroll = document.createElement('span');
  titleScroll.className = 'theme-tarot__title-scroll';
  if (arcaneName.length >= 13) {
    titleScroll.classList.add('is-long-arcane');
  }
  titleScroll.textContent = arcaneName;

  sheet.append(romanBar, artworkBox, revealBand, titleScroll);
  front.append(sheet);
  return front;
}

/**
 * Renders Alwena's full-viewport "Tarot de Marseille" 3-card fan & 3D Arcana flip theme.
 *
 * @param {HTMLElement} container
 * @param {{
 *   giver: { id: string, displayName: string, themeKey: string },
 *   target: { id: string, displayName: string, image?: string, arcaneNumber?: string, arcaneName?: string },
 *   participants?: readonly { id: string, displayName: string }[],
 *   onReveal: () => void
 * }} context
 * @returns {() => void}
 */
export function renderTheme(container, { target, onReveal }) {
  container.replaceChildren();

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const abortController = new AbortController();
  const { signal } = abortController;
  const activeTimers = new Set();

  let destroyed = false;
  let rafId = 0;
  /** @type {'spread' | 'gliding' | 'flipping' | 'revealed'} */
  let stageState = 'spread';
  let chosenIndex = -1;

  /** @type {AudioContext | null} */
  let audioCtx = null;

  // --- Build Scoped Full-Viewport DOM Tree (100% safe textContent / createElement) ---
  const root = document.createElement('div');
  root.className = 'theme-tarot';

  // 3-Card Fan Spread Container
  const spread = document.createElement('div');
  spread.className = 'tarot-spread';
  spread.setAttribute('role', 'group');
  spread.setAttribute('aria-label', 'Trois lames de tarot face cachée');

  const sparklesLayer = document.createElement('div');
  sparklesLayer.className = 'theme-tarot__sparkles';
  sparklesLayer.setAttribute('aria-hidden', 'true');

  /** @type {Array<{ btn: HTMLButtonElement, flipper: HTMLSpanElement, front: HTMLSpanElement | null }>} */
  const cards = [];

  for (let i = 0; i < 3; i += 1) {
    const cardBtn = document.createElement('button');
    cardBtn.type = 'button';
    cardBtn.className = `theme-tarot__card theme-tarot__card--pos-${i}`;
    cardBtn.setAttribute('aria-label', `Tirer la carte ${i + 1}`);

    const flipper = document.createElement('span');
    flipper.className = 'theme-tarot__flipper';

    const backFace = document.createElement('span');
    backFace.className = 'theme-tarot__face theme-tarot__face--back';

    const backFrame = document.createElement('span');
    backFrame.className = 'theme-tarot__back-frame';

    const rosette = document.createElement('span');
    rosette.className = 'theme-tarot__back-rosette';
    rosette.append(createBackRosetteSvg());

    backFrame.append(rosette);
    backFace.append(backFrame);
    flipper.append(backFace);
    cardBtn.append(flipper);

    spread.append(cardBtn);
    cards.push({ btn: cardBtn, flipper, front: null });
  }

  spread.append(sparklesLayer);

  // Polite Screen Reader Announcer
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Minimal Footer Controls
  const footer = document.createElement('div');
  footer.className = 'theme-tarot__footer';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'theme-tarot__skip-btn';
  skipBtn.textContent = 'Passer';

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn btn-primary theme-tarot__confirm-btn';
  confirmBtn.textContent = "C'est noté !";
  confirmBtn.hidden = true;

  footer.append(skipBtn, confirmBtn);
  root.append(spread, srStatus, footer);
  container.append(root);

  // --- Timer Helpers ---

  function scheduleTimer(callback, delayMs) {
    const id = window.setTimeout(() => {
      activeTimers.delete(id);
      if (!destroyed) {
        callback();
      }
    }, delayMs);
    activeTimers.add(id);
    return id;
  }

  function clearPendingTimers() {
    for (const id of activeTimers) {
      window.clearTimeout(id);
    }
    activeTimers.clear();
  }

  // --- Optional Procedural Web Audio (Parchment Slide + Warm Bell Chime) ---

  function ensureAudioContext() {
    if (destroyed) return null;
    try {
      const AudioCtor =
        window.AudioContext || window.webkitAudioContext || null;
      if (!AudioCtor) return null;

      if (!audioCtx) {
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playParchmentSlide() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const duration = 0.14;
      const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, ctx.currentTime);
      filter.Q.setValueAtTime(1.1, ctx.currentTime);

      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(t);
      source.stop(t + duration + 0.01);
    } catch {
      // Ignore Web Audio errors
    }
  }

  function playWarmBellChime() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const partials = [
        { freq: 587.33, offset: 0, vol: 0.05, dur: 0.55 },
        { freq: 880.0, offset: 0.09, vol: 0.038, dur: 0.62 },
        { freq: 1174.66, offset: 0.16, vol: 0.02, dur: 0.45 },
      ];

      for (const note of partials) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + note.offset;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(note.vol, start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + note.dur + 0.02);
      }
    } catch {
      // Ignore Web Audio errors
    }
  }

  // --- Restrained Woodblock Paper Stars & Gold-Dot Sparkles ---

  function spawnWoodblockSparkles() {
    if (prefersReducedMotion || destroyed) return;
    sparklesLayer.replaceChildren();

    const palette = ['#e3b448', '#c84332', '#f4ebd6', '#2b4f8c'];
    const total = 14;

    for (let i = 0; i < total; i += 1) {
      const angle = (i / total) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const distX = 86 + Math.random() * 52;
      const distY = 122 + Math.random() * 56;
      const tx = Math.cos(angle) * distX;
      const ty = Math.sin(angle) * distY;
      const color = palette[i % palette.length];
      const isStar = i % 2 === 0;

      const node = document.createElement('span');
      node.className = isStar
        ? 'theme-tarot__sparkle theme-tarot__sparkle--star'
        : 'theme-tarot__sparkle theme-tarot__sparkle--dot';

      if (isStar) {
        node.append(createSparkleStarSvg());
      }

      node.style.setProperty('--sp-tx', `${tx.toFixed(1)}px`);
      node.style.setProperty('--sp-ty', `${ty.toFixed(1)}px`);
      node.style.setProperty('--sp-color', color);
      node.style.setProperty(
        '--sp-rot',
        `${Math.round((Math.random() - 0.5) * 140)}deg`
      );
      node.style.setProperty('--sp-delay', `${Math.round(i * 18)}ms`);
      node.style.setProperty('--sp-dur', `${860 + Math.round(Math.random() * 260)}ms`);

      sparklesLayer.append(node);
    }

    scheduleTimer(() => {
      sparklesLayer.replaceChildren();
    }, SPARKLE_CLEANUP_MS);
  }

  // --- Card Selection & 3D Flip Sequence ---

  function ensureFrontFaceMounted(cardIdx) {
    const entry = cards[cardIdx];
    if (!entry) return null;
    if (!entry.front) {
      entry.front = buildArcanaFrontFace(target);
      entry.flipper.append(entry.front);
    }
    return entry;
  }

  function completeReveal({ focusConfirm = false, silent = false } = {}) {
    if (destroyed || stageState === 'revealed') return;
    clearPendingTimers();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    if (chosenIndex < 0) {
      chosenIndex = 1;
    }

    stageState = 'revealed';

    const arcaneLabel = target.arcaneName
      ? `${target.arcaneName} — ${target.displayName}`
      : target.displayName;

    cards.forEach((entry, idx) => {
      entry.btn.disabled = true;
      if (idx === chosenIndex) {
        ensureFrontFaceMounted(idx);
        entry.btn.classList.remove('is-dismissed');
        entry.btn.classList.add('is-chosen');
        entry.btn.setAttribute('aria-label', `Carte révélée : ${arcaneLabel}`);
        if (entry.front) {
          entry.front.classList.add('is-visible');
        }
        entry.flipper.classList.add('is-flipped');
      } else {
        entry.btn.classList.add('is-dismissed');
        entry.btn.setAttribute('aria-hidden', 'true');
        entry.btn.tabIndex = -1;
      }
    });

    skipBtn.hidden = true;
    confirmBtn.hidden = false;

    if (!silent) {
      pulseHaptic([8, 28, 12]);
      spawnWoodblockSparkles();
    }

    srStatus.textContent = `Carte révélée : ${arcaneLabel}.`;

    if (focusConfirm) {
      confirmBtn.focus();
    }
  }

  function selectCard(index) {
    if (destroyed || stageState !== 'spread') return;
    chosenIndex = index;
    stageState = 'gliding';

    ensureAudioContext();
    pulseHaptic(6);

    const chosen = ensureFrontFaceMounted(index);
    if (!chosen) return;

    cards.forEach((entry, idx) => {
      entry.btn.disabled = true;
      if (idx === index) {
        entry.btn.classList.add('is-chosen');
      } else {
        entry.btn.classList.add('is-dismissed');
        entry.btn.setAttribute('aria-hidden', 'true');
        entry.btn.tabIndex = -1;
      }
    });

    if (prefersReducedMotion) {
      if (chosen.front) {
        chosen.front.classList.add('is-arming');
      }
      chosen.flipper.classList.add('is-flipped');
      scheduleTimer(() => completeReveal({ focusConfirm: true, silent: true }), 180);
      return;
    }

    playParchmentSlide();

    // Glide to center first, then arm front visibility and run the 0.95s 3D flip
    scheduleTimer(() => {
      if (destroyed || stageState !== 'gliding') return;
      stageState = 'flipping';

      // Arm front face visibility only as the flip starts (zero Safari pre-flip flash)
      if (chosen.front) {
        chosen.front.classList.add('is-arming');
      }

      const onFlipEnd = (event) => {
        if (event.target !== chosen.flipper || event.propertyName !== 'transform') {
          return;
        }
        chosen.flipper.removeEventListener('transitionend', onFlipEnd);
        completeReveal({ focusConfirm: false, silent: false });
      };

      chosen.flipper.addEventListener('transitionend', onFlipEnd, { signal });

      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (destroyed || stageState !== 'flipping') return;
        playWarmBellChime();
        chosen.flipper.classList.add('is-flipped');

        scheduleTimer(() => {
          chosen.flipper.removeEventListener('transitionend', onFlipEnd);
          completeReveal({ focusConfirm: false, silent: false });
        }, FLIP_FALLBACK_MS);
      });
    }, GLIDE_DURATION_MS);
  }

  // --- Wire Event Listeners ---

  cards.forEach((entry, idx) => {
    entry.btn.addEventListener(
      'click',
      () => {
        selectCard(idx);
      },
      { signal }
    );
  });

  skipBtn.addEventListener(
    'click',
    () => {
      if (chosenIndex < 0) {
        chosenIndex = 1;
      }
      const chosen = ensureFrontFaceMounted(chosenIndex);
      if (chosen) {
        chosen.btn.classList.add('is-instant');
        chosen.flipper.classList.add('is-instant');
      }
      completeReveal({ focusConfirm: true, silent: true });
    },
    { signal }
  );

  confirmBtn.addEventListener(
    'click',
    () => {
      confirmBtn.disabled = true;
      onReveal();
    },
    { signal }
  );

  // --- Strict Cleanup Contract ---
  return () => {
    destroyed = true;
    abortController.abort();
    clearPendingTimers();

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    sparklesLayer.replaceChildren();

    if (audioCtx) {
      const ctxToClose = audioCtx;
      audioCtx = null;
      try {
        ctxToClose.close().catch(() => {});
      } catch {
        // Ignore AudioContext close errors
      }
    }

    container.replaceChildren();
  };
}

export default renderTheme;
