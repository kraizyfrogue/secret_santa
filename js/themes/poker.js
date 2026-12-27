/**
 * Mathis's Theme: Full-Viewport Smoky Vintage Poker Felt ("Tapis de poker sombre").
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, onReveal }) -> () => void
 *
 * Features:
 *   - Edge-to-edge matte baize felt (#163024) with wool cloth grain & lamp vignette
 *   - Minimal micro-UI: "Tirer" / "Retourner" / "C'est noté !", "Passer", floating 🔊/🔇
 *   - 2-stage tactile interaction:
 *       1) Tap deck or "Tirer" -> card slides smoothly off stack into center chalk slot
 *       2) Tap card or "Retourner" -> dramatic 3D CSS flip into Ace of Clubs collector card
 *   - 100% clubs (♣) motif across corner indices, engraved Ace of Clubs centerpiece,
 *     card back medallion, and subtle felt watermark (zero dates or header clutter)
 *   - iOS Safari anti-flash guarantee (front face stays `visibility: hidden` until flip)
 *   - Optional procedural Web Audio card slide, flip snap & muted chip clink + haptics
 *   - Strict cleanup of listeners, RAF, timers, and AudioContext for clean replay
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEAL_DURATION_MS = 560;
const FLIP_FALLBACK_MS = 920;

/**
 * Safely triggers subtle haptic feedback on supported mobile devices.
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
 * Creates a crisp inline SVG club (♣) pip icon.
 * @param {string} [className]
 * @returns {SVGSVGElement}
 */
function createClubPipSvg(className = '') {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 24 24',
    class: className,
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('circle', { cx: 12, cy: 7.2, r: 4.1, fill: 'currentColor' }),
    createSvgEl('circle', { cx: 7.4, cy: 13.1, r: 4.1, fill: 'currentColor' }),
    createSvgEl('circle', { cx: 16.6, cy: 13.1, r: 4.1, fill: 'currentColor' }),
    createSvgEl('circle', { cx: 12, cy: 11.9, r: 2.6, fill: 'currentColor' }),
    createSvgEl('path', {
      d: 'M11.6 13.2 C11.3 17.2 10.3 19.9 8.4 22 L15.6 22 C13.7 19.9 12.7 17.2 12.4 13.2 Z',
      fill: 'currentColor',
    })
  );

  return svg;
}

/**
 * Creates the engraved vintage Ace of Clubs (♣) centerpiece SVG for the card face.
 * @returns {SVGSVGElement}
 */
function createEngravedAceClubSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 120 132',
    class: 'theme-poker__ace-club-svg',
    'aria-hidden': 'true',
  });

  // 1. Solid charcoal trefoil club silhouette + flared pedestal stem
  svg.append(
    createSvgEl('circle', {
      cx: 60,
      cy: 34,
      r: 23.5,
      fill: '#1c1815',
      stroke: '#100d0a',
      'stroke-width': 2,
    }),
    createSvgEl('circle', {
      cx: 35,
      cy: 71,
      r: 23.5,
      fill: '#1c1815',
      stroke: '#100d0a',
      'stroke-width': 2,
    }),
    createSvgEl('circle', {
      cx: 85,
      cy: 71,
      r: 23.5,
      fill: '#1c1815',
      stroke: '#100d0a',
      'stroke-width': 2,
    }),
    createSvgEl('circle', {
      cx: 60,
      cy: 63,
      r: 17,
      fill: '#1c1815',
    }),
    createSvgEl('path', {
      d: 'M57.5 72 C56 95 49.5 111 38.5 124 L81.5 124 C70.5 111 64 95 62.5 72 Z',
      fill: '#1c1815',
      stroke: '#100d0a',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    })
  );

  // 2. Inner antique-gold engraved filigree circles inside the three club lobes
  svg.append(
    createSvgEl('circle', {
      cx: 60,
      cy: 34,
      r: 17.5,
      fill: 'none',
      stroke: '#c7a04b',
      'stroke-width': 1.4,
      'stroke-dasharray': '3 2.2',
    }),
    createSvgEl('circle', {
      cx: 35,
      cy: 71,
      r: 17.5,
      fill: 'none',
      stroke: '#c7a04b',
      'stroke-width': 1.4,
      'stroke-dasharray': '3 2.2',
    }),
    createSvgEl('circle', {
      cx: 85,
      cy: 71,
      r: 17.5,
      fill: 'none',
      stroke: '#c7a04b',
      'stroke-width': 1.4,
      'stroke-dasharray': '3 2.2',
    }),
    // Small gold finial diamond in top lobe + pedestal accent
    createSvgEl('path', {
      d: 'M60 22 L64 28 L60 34 L56 28 Z',
      fill: '#c7a04b',
    }),
    createSvgEl('line', {
      x1: 47,
      y1: 118.5,
      x2: 73,
      y2: 118.5,
      stroke: '#c7a04b',
      'stroke-width': 1.5,
    })
  );

  return svg;
}

/**
 * Builds the inlaid faint chalk/gold betting arc & subtle club watermark on the felt.
 * Zero dates or promotional text.
 * @returns {SVGSVGElement}
 */
function createFeltMarkingsSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 360 316',
    preserveAspectRatio: 'none',
    class: 'theme-poker__felt-markings',
    'aria-hidden': 'true',
  });

  // Subtle inlaid gold betting oval frame
  svg.append(
    createSvgEl('rect', {
      x: 10,
      y: 10,
      width: 340,
      height: 296,
      rx: 18,
      fill: 'none',
      stroke: 'rgba(199, 160, 75, 0.2)',
      'stroke-width': 1.3,
      'stroke-dasharray': '6 5',
    }),
    // Faint chalk betting arc along bottom curve
    createSvgEl('path', {
      d: 'M 40 278 Q 180 306 320 278',
      fill: 'none',
      stroke: 'rgba(246, 239, 224, 0.14)',
      'stroke-width': 1.2,
      'stroke-dasharray': '4 4',
    })
  );

  // Subtle top-right & bottom-left club corner watermarks
  const watermarkCoords = [
    [326, 34, 0.72],
    [34, 282, 0.72],
  ];
  for (const [wx, wy, scale] of watermarkCoords) {
    const g = createSvgEl('g', {
      transform: `translate(${wx - 12 * scale}, ${wy - 12 * scale}) scale(${scale})`,
      fill: 'rgba(199, 160, 75, 0.2)',
    });
    g.append(
      createSvgEl('circle', { cx: 12, cy: 7.2, r: 4.1 }),
      createSvgEl('circle', { cx: 7.4, cy: 13.1, r: 4.1 }),
      createSvgEl('circle', { cx: 16.6, cy: 13.1, r: 4.1 }),
      createSvgEl('circle', { cx: 12, cy: 11.9, r: 2.6 }),
      createSvgEl('path', {
        d: 'M11.6 13.2 C11.3 17.2 10.3 19.9 8.4 22 L15.6 22 C13.7 19.9 12.7 17.2 12.4 13.2 Z',
      })
    );
    svg.append(g);
  }

  return svg;
}

/**
 * Creates the vintage geometric crimson & antique-gold card back with a club medallion.
 * @returns {HTMLDivElement}
 */
function createCardBackPattern() {
  const pattern = document.createElement('div');
  pattern.className = 'theme-poker__back-pattern';

  const medallion = document.createElement('div');
  medallion.className = 'theme-poker__back-medallion';
  medallion.append(createClubPipSvg());

  pattern.append(medallion);
  return pattern;
}

/**
 * Creates a corner playing card index ("A" + club pip).
 * @param {'tl' | 'br'} cornerClass
 * @returns {HTMLDivElement}
 */
function createCardCorner(cornerClass) {
  const corner = document.createElement('div');
  corner.className = `theme-poker__corner theme-poker__corner--${cornerClass}`;
  corner.setAttribute('aria-hidden', 'true');

  const rank = document.createElement('span');
  rank.className = 'theme-poker__rank';
  rank.textContent = 'A';

  corner.append(rank, createClubPipSvg('theme-poker__pip'));
  return corner;
}

/**
 * Renders Mathis's full-viewport smoky vintage poker table theme.
 *
 * @param {HTMLElement} container
 * @param {{ giver: { id: string, displayName: string, themeKey: string }, target: { id: string, displayName: string }, onReveal: () => void }} context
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
  /** @type {'idle' | 'dealing' | 'dealt' | 'flipping' | 'revealed'} */

  let stageState = 'idle';

  /** @type {AudioContext | null} */
  let audioCtx = null;

  // --- Build Scoped Minimal DOM Tree (100% safe textContent / createElement) ---
  const root = document.createElement('div');
  root.className = 'theme-poker';

  // Centered Felt Table Interaction Area
  const felt = document.createElement('div');
  felt.className = 'poker-felt';

  const feltMarkings = createFeltMarkingsSvg();

  // Two decorative stacked vintage poker chips on lower-right edge
  const chips = document.createElement('div');
  chips.className = 'theme-poker__chips';
  chips.setAttribute('aria-hidden', 'true');

  const darkChip = document.createElement('div');
  darkChip.className = 'theme-poker__chip theme-poker__chip--dark';
  const crimsonChip = document.createElement('div');
  crimsonChip.className = 'theme-poker__chip theme-poker__chip--crimson';
  chips.append(darkChip, crimsonChip);

  // Deck / Pioche on left side
  const deckZone = document.createElement('div');
  deckZone.className = 'theme-poker__deck-zone';

  const deckBtn = document.createElement('button');
  deckBtn.type = 'button';
  deckBtn.className = 'poker-deck';
  deckBtn.setAttribute('aria-label', 'Tirer une carte de la pioche');
  deckBtn.append(createCardBackPattern());

  deckZone.append(deckBtn);

  // Center Chalk Deal Slot + 3D Card Container
  const slot = document.createElement('div');
  slot.className = 'theme-poker__slot';

  const slotMark = createClubPipSvg('theme-poker__slot-mark');

  const cardStage = document.createElement('div');
  cardStage.className = 'theme-poker__card-stage';
  cardStage.hidden = true;

  const cardMotionBtn = document.createElement('button');
  cardMotionBtn.type = 'button';
  cardMotionBtn.className = 'theme-poker__card-motion';
  cardMotionBtn.disabled = true;
  cardMotionBtn.setAttribute('aria-label', 'Retourner la carte');

  const cardFlipper = document.createElement('span');
  cardFlipper.className = 'theme-poker__card-flipper';

  // Card Back Face
  const cardBack = document.createElement('span');
  cardBack.className = 'theme-poker__card-face theme-poker__card-back';
  cardBack.append(createCardBackPattern());

  // Card Front Face — Ace of Clubs Collector Card (No Dates, Name Sharp & Bold)
  const cardFront = document.createElement('span');
  cardFront.className = 'theme-poker__card-face theme-poker__card-front';

  const cardFrame = document.createElement('span');
  cardFrame.className = 'theme-poker__card-frame';
  cardFrame.setAttribute('aria-hidden', 'true');

  const cardSheen = document.createElement('span');
  cardSheen.className = 'theme-poker__card-sheen';
  cardSheen.setAttribute('aria-hidden', 'true');

  const aceEmblem = document.createElement('span');
  aceEmblem.className = 'theme-poker__ace-emblem';
  aceEmblem.append(createEngravedAceClubSvg());

  const namePlaque = document.createElement('span');
  namePlaque.className = 'theme-poker__name-plaque';

  const targetNameEl = document.createElement('span');
  targetNameEl.className = 'theme-poker__target-name';
  if (target.displayName.length >= 9) {
    targetNameEl.classList.add('is-long-name');
  }
  targetNameEl.textContent = target.displayName;

  namePlaque.append(targetNameEl);
  aceEmblem.append(namePlaque);

  cardFront.append(
    cardFrame,
    createCardCorner('tl'),
    createCardCorner('br'),
    aceEmblem,
    cardSheen
  );

  cardFlipper.append(cardBack, cardFront);
  cardMotionBtn.append(cardFlipper);
  cardStage.append(cardMotionBtn);
  slot.append(slotMark, cardStage);

  felt.append(feltMarkings, chips, deckZone, slot);

  // Screen Reader Live Region
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Minimal Micro-UI Controls
  const controls = document.createElement('div');
  controls.className = 'theme-poker__controls';

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  actionBtn.className = 'btn btn-primary theme-poker__action-btn';
  actionBtn.textContent = 'Tirer';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'theme-poker__skip-btn';
  skipBtn.textContent = 'Passer';

  controls.append(actionBtn, skipBtn);
  root.append(felt, srStatus, controls);
  container.append(root);

  // --- Timer Helper ---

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

  // --- Optional Procedural Web Audio (Card Slide, Flip Snap & Chip Clink) ---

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

  /**
   * Plays a short bandpass-filtered noise swoosh mimicking a playing card sliding on felt.
   * @param {{ duration?: number, freq?: number, gainPeak?: number }} [opts]
   */
  function playCardNoise({ duration = 0.095, freq = 1450, gainPeak = 0.08 } = {}) {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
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
      filter.frequency.setValueAtTime(freq, ctx.currentTime);
      filter.Q.setValueAtTime(1.4, ctx.currentTime);

      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(gainPeak, t + duration * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(t);
      source.stop(t + duration + 0.01);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  /**
   * Plays a restrained double clay poker-chip clink when the Ace of Clubs lands.
   */
  function playChipClink() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const tones = [
        { freq: 1960, offset: 0, dur: 0.055, vol: 0.032 },
        { freq: 2480, offset: 0.048, dur: 0.075, vol: 0.026 },
      ];
      for (const note of tones) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + note.offset;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.freq, start);
        osc.frequency.exponentialRampToValueAtTime(note.freq * 0.86, start + note.dur);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(note.vol, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + note.dur + 0.01);
      }
    } catch {
      // Ignore Web Audio errors
    }
  }

  // --- Stage Transitions ---

  /**
   * Stage 1 -> 2: Slide card off the deck into the center chalk slot.
   */
  function dealCard() {
    if (destroyed || stageState !== 'idle') return;
    stageState = 'dealing';

    ensureAudioContext();
    pulseHaptic(6);

    deckBtn.disabled = true;
    actionBtn.disabled = true;
    actionBtn.textContent = '…';
    slot.classList.add('has-card');

    const deckRect = deckBtn.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    const dx =
      deckRect.left + deckRect.width / 2 - (slotRect.left + slotRect.width / 2);
    const dy =
      deckRect.top + deckRect.height / 2 - (slotRect.top + slotRect.height / 2);
    const scale =
      slotRect.width > 0 ? Math.max(0.28, deckRect.width / slotRect.width) : 0.4;

    cardMotionBtn.style.setProperty('--deal-dx', `${dx.toFixed(1)}px`);
    cardMotionBtn.style.setProperty('--deal-dy', `${dy.toFixed(1)}px`);
    cardMotionBtn.style.setProperty('--deal-scale', scale.toFixed(3));

    cardStage.hidden = false;
    playCardNoise({ duration: 0.11, freq: 1350, gainPeak: 0.075 });

    const finishDeal = () => {
      if (destroyed || stageState !== 'dealing') return;
      stageState = 'dealt';
      cardMotionBtn.classList.remove('is-dealing');
      cardMotionBtn.disabled = false;
      actionBtn.disabled = false;
      actionBtn.textContent = 'Retourner';
      srStatus.textContent =
        'Carte distribuée face cachée. Touche la carte ou le bouton pour la retourner.';
    };

    if (prefersReducedMotion) {
      finishDeal();
      return;
    }

    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      if (destroyed || stageState !== 'dealing') return;
      cardMotionBtn.classList.add('is-dealing');
      scheduleTimer(finishDeal, DEAL_DURATION_MS);
    });
  }

  /**
   * Finalizes the revealed state (called after flip finishes or on skip).
   */
  function completeReveal({ focusConfirm = false, silent = false } = {}) {
    if (destroyed || stageState === 'revealed') return;
    clearPendingTimers();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    stageState = 'revealed';
    deckBtn.disabled = true;
    slot.classList.add('has-card');
    cardStage.hidden = false;

    cardMotionBtn.classList.remove('is-dealing', 'is-flipping');
    cardMotionBtn.disabled = true;
    cardMotionBtn.setAttribute(
      'aria-label',
      `As de trèfle révélé : ${target.displayName}`
    );

    cardFront.classList.add('is-visible');
    cardFlipper.classList.add('is-flipped');
    root.classList.add('is-revealed');

    skipBtn.hidden = true;
    actionBtn.disabled = false;
    actionBtn.textContent = "C'est noté !";

    if (!silent) {
      pulseHaptic([8, 26, 12]);
      playChipClink();
    }

    srStatus.textContent = `As de trèfle révélé : ${target.displayName}.`;

    if (focusConfirm) {
      actionBtn.focus();
    }
  }

  /**
   * Stage 2 -> 3: Dramatic 3D CSS flip revealing the Ace of Clubs.
   */
  function flipCard() {
    if (destroyed || stageState !== 'dealt') return;
    stageState = 'flipping';

    ensureAudioContext();
    pulseHaptic(6);
    playCardNoise({ duration: 0.085, freq: 1850, gainPeak: 0.085 });

    cardMotionBtn.disabled = true;
    actionBtn.disabled = true;
    actionBtn.textContent = '…';

    // Reveal front face into 3D compositing only now (prevents Safari pre-flip flash)
    cardFront.classList.add('is-arming');

    if (prefersReducedMotion) {
      cardFlipper.classList.add('is-flipped');
      scheduleTimer(() => completeReveal({ focusConfirm: true }), 180);
      return;
    }

    const onFlipTransitionEnd = (event) => {
      if (event.target !== cardFlipper || event.propertyName !== 'transform') {
        return;
      }
      cardFlipper.removeEventListener('transitionend', onFlipTransitionEnd);
      completeReveal({ focusConfirm: false });
    };

    cardFlipper.addEventListener('transitionend', onFlipTransitionEnd, {
      signal,
    });

    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      if (destroyed || stageState !== 'flipping') return;
      cardMotionBtn.classList.add('is-flipping');
      cardFlipper.classList.add('is-flipped');

      scheduleTimer(() => {
        cardFlipper.removeEventListener('transitionend', onFlipTransitionEnd);
        completeReveal({ focusConfirm: false });
      }, FLIP_FALLBACK_MS);
    });
  }

  // --- Event Listeners ---

  deckBtn.addEventListener(
    'click',
    () => {
      dealCard();
    },
    { signal }
  );

  cardMotionBtn.addEventListener(
    'click',
    () => {
      flipCard();
    },
    { signal }
  );

  actionBtn.addEventListener(
    'click',
    () => {
      if (stageState === 'idle') {
        dealCard();
      } else if (stageState === 'dealt') {
        flipCard();
      } else if (stageState === 'revealed') {
        actionBtn.disabled = true;
        onReveal();
      }
    },
    { signal }
  );

  skipBtn.addEventListener(
    'click',
    () => {
      cardFlipper.classList.add('is-instant');
      completeReveal({ focusConfirm: true, silent: true });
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
