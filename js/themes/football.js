/**
 * Loïc's Theme: Vintage French Betting Slip / VAR ("Ticket de Pronostic SB29").
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, participants, onReveal }) -> () => void
 *
 * 3-Phase Interactive Flow:
 *   - Phase 1: Select an opponent from a dynamic odds grid (independently shuffled fake odds
 *              so odds never hint at `target.id`) + "Valider le pari" + discreet "Passer"
 *   - Phase 2: ~3.0s express live match simulation (0' -> 45' -> 78' -> 90'+3') with 3 playful
 *              monospace commentary flashes; target name & portrait stay unmounted & hidden
 *   - Phase 3: Final verdict ("PRONO VALIDÉ" + "+1 pt vs ta copine" on hit; crossed-out pick +
 *              "PRONO RATÉ" + "VAR · 90'+4'" on miss) + winning portrait, bold target name,
 *              "COTE 999.0" badge, flat hand-cut paper confetti, and manual "C'est noté !" CTA
 *
 * Guarantees:
 *   - Zero sound toggle button anywhere on screen (subtle optional whistle inside safe try/catch)
 *   - 100% safe DOM / inline SVG construction (zero unescaped innerHTML)
 *   - Strict cleanup of all RAF, timers, listeners, confetti, and AudioContext for clean "Revoir"
 */

import { createPortraitElement } from '../utils/portraits.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MATCH_DURATION_MS = 3000;

const FAKE_ODDS_POOL = Object.freeze([
  '1.85',
  '2.30',
  '3.40',
  '4.75',
  '6.10',
  '9.20',
  '11.50',
  '14.80',
  '18.50',
]);

const COMMENTARY_BEATS = Object.freeze([
  Object.freeze({ atMs: 420, text: "12' — Brendan Chardonnet tente le contre-pied…" }),
  Object.freeze({ atMs: 1420, text: "58' — Occasion franche dans la surface !" }),
  Object.freeze({ atMs: 2260, text: "89' — Check VAR en cours…" }),
]);

const CONFETTI_PALETTE = Object.freeze([
  '#ed1c24', // SB29 club red
  '#f6f1e6', // thermal ticket cream
  '#2d5c45', // pitch green
  '#e3b448', // muted gold
  '#1f1a16', // espresso ink
]);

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
 * Creates an SVG element strictly in the SVG namespace with attributes.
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
 * Returns a fresh Fisher-Yates shuffled copy of an array (non-mutating).
 * @template T
 * @param {readonly T[]} list
 * @returns {T[]}
 */
function shuffleCopy(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds the dynamic list of selectable opponents (`participants` minus `giver`),
 * with a defensive fallback if `participants` is missing or empty.
 *
 * @param {{ id: string, displayName: string }} giver
 * @param {{ id: string, displayName: string }} target
 * @param {readonly { id: string, displayName: string }[] | undefined} participants
 * @returns {{ id: string, displayName: string }[]}
 */
function buildOpponents(giver, target, participants) {
  const validList = Array.isArray(participants)
    ? participants.filter(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          typeof p.displayName === 'string' &&
          p.id !== giver.id
      )
    : [];

  if (validList.length === 0) {
    return [
      { id: '__fallback_1', displayName: 'Invité 1' },
      { id: '__fallback_2', displayName: 'Invité 2' },
      target,
      { id: '__fallback_3', displayName: 'Invité 3' },
    ];
  }

  if (!validList.some((p) => p.id === target.id)) {
    return [...validList, target];
  }

  return validList;
}

/**
 * Builds subtle low-opacity white chalk football pitch markings SVG
 * (halfway line, center circle, center spot & touchline penalty hints).
 * @returns {SVGSVGElement}
 */
function createPitchMarkingsSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 360 640',
    preserveAspectRatio: 'xMidYMid slice',
    class: 'fb-pitch-markings',
    'aria-hidden': 'true',
  });

  svg.append(
    // Outer touchlines
    createSvgEl('rect', {
      x: 16,
      y: 16,
      width: 328,
      height: 608,
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2.2,
    }),
    // Halfway line
    createSvgEl('line', {
      x1: 16,
      y1: 320,
      x2: 344,
      y2: 320,
      stroke: '#e8efe9',
      'stroke-width': 2.2,
    }),
    // Center circle & spot
    createSvgEl('circle', {
      cx: 180,
      cy: 320,
      r: 58,
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2.2,
    }),
    createSvgEl('circle', {
      cx: 180,
      cy: 320,
      r: 4,
      fill: '#e8efe9',
    }),
    // Top penalty box & arc
    createSvgEl('rect', {
      x: 84,
      y: 16,
      width: 192,
      height: 82,
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2,
    }),
    createSvgEl('path', {
      d: 'M136 98 A48 48 0 0 0 224 98',
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2,
    }),
    // Bottom penalty box & arc
    createSvgEl('rect', {
      x: 84,
      y: 542,
      width: 192,
      height: 82,
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2,
    }),
    createSvgEl('path', {
      d: 'M136 542 A48 48 0 0 1 224 542',
      fill: 'none',
      stroke: '#e8efe9',
      'stroke-width': 2,
    })
  );

  return svg;
}

/**
 * Builds the compact Stade Brestois 29 shield SVG (~28px height):
 * pointed red #ED1C24 shield, white inner contour, #1f1a16 outline,
 * white Breton ermine spot, stacked white serif "SB" / "29", tiny "1950".
 * @returns {SVGSVGElement}
 */
function createSb29ShieldSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 64 76',
    class: 'fb-sb29-svg',
    role: 'img',
    'aria-label': 'Blason Stade Brestois 29',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M7 6 H57 V36 C57 54 43.5 66 32 72.5 C20.5 66 7 54 7 36 Z',
      fill: '#ed1c24',
      stroke: '#1f1a16',
      'stroke-width': 3.2,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M11.4 10.4 H52.6 V35.5 C52.6 50.6 41.2 61 32 66.5 C22.8 61 11.4 50.6 11.4 35.5 Z',
      fill: 'none',
      stroke: '#ffffff',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }),
    // Stylized white Breton ermine spot
    createSvgEl('circle', { cx: 32, cy: 14.3, r: 1.55, fill: '#ffffff' }),
    createSvgEl('circle', { cx: 28.4, cy: 17.2, r: 1.45, fill: '#ffffff' }),
    createSvgEl('circle', { cx: 35.6, cy: 17.2, r: 1.45, fill: '#ffffff' }),
    createSvgEl('path', {
      d: 'M32 16.5 L35.8 24.4 L32 22.8 L28.2 24.4 Z',
      fill: '#ffffff',
      'stroke-linejoin': 'round',
    })
  );

  const sbText = createSvgEl('text', {
    x: 32,
    y: 40.5,
    'text-anchor': 'middle',
    fill: '#ffffff',
    'font-family': 'Fraunces, Georgia, "Times New Roman", serif',
    'font-size': 17.5,
    'font-weight': 900,
    'letter-spacing': '0.02em',
  });
  sbText.textContent = 'SB';

  const numText = createSvgEl('text', {
    x: 32,
    y: 55.2,
    'text-anchor': 'middle',
    fill: '#ffffff',
    'font-family': 'Fraunces, Georgia, "Times New Roman", serif',
    'font-size': 16.8,
    'font-weight': 900,
    'letter-spacing': '0.01em',
  });
  numText.textContent = '29';

  const yearText = createSvgEl('text', {
    x: 32,
    y: 63.3,
    'text-anchor': 'middle',
    fill: '#ffffff',
    'font-family': 'Courier Prime, Georgia, serif',
    'font-size': 6.4,
    'font-weight': 700,
    'letter-spacing': '0.06em',
  });
  yearText.textContent = '1950';

  svg.append(sbText, numText, yearText);
  return svg;
}

/**
 * Builds the crisp zigzag perforated paper tear edge SVG fused to the bottom of `.fb-slip`.
 * @returns {SVGSVGElement}
 */
function createZigzagEdgeSvg() {
  const teeth = 17;
  const width = 340;
  const step = width / teeth;
  const height = 11;

  const svg = createSvgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    preserveAspectRatio: 'none',
    class: 'fb-slip__zigzag',
    'aria-hidden': 'true',
  });

  const fillPoints = ['0,0', `${width},0`, `${width},2`];
  const strokePoints = [`${width},0`, `${width},2`];

  for (let i = teeth - 1; i >= 0; i -= 1) {
    const midX = (i * step + step / 2).toFixed(2);
    const leftX = (i * step).toFixed(2);
    fillPoints.push(`${midX},${height - 1.5}`, `${leftX},2`);
    strokePoints.push(`${midX},${height - 1.5}`, `${leftX},2`);
  }
  strokePoints.push('0,0');

  svg.append(
    createSvgEl('polygon', {
      points: fillPoints.join(' '),
      fill: '#f6f1e6',
    }),
    createSvgEl('polyline', {
      points: strokePoints.join(' '),
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 2,
      'stroke-linejoin': 'miter',
      'vector-effect': 'non-scaling-stroke',
    })
  );

  return svg;
}

/**
 * Formats normalized match progress [0..1] into football clock minutes (`0'` -> `90'+4'`).
 * @param {number} ratio
 * @returns {string}
 */
function formatMatchClock(ratio) {
  const clamped = Math.max(0, Math.min(1, ratio));
  if (clamped < 0.86) {
    const minute = Math.min(90, Math.round((clamped / 0.86) * 90));
    return `${minute}'`;
  }
  const extra = Math.min(4, Math.max(1, Math.round(((clamped - 0.86) / 0.14) * 4)));
  return `90'+${extra}'`;
}

/**
 * Renders Loïc's interactive "Ticket de Pronostic / VAR" theme.
 *
 * @param {HTMLElement} container
 * @param {{
 *   giver: { id: string, displayName: string, themeKey: string },
 *   target: { id: string, displayName: string, image?: string },
 *   participants?: readonly { id: string, displayName: string }[],
 *   onReveal: () => void
 * }} context
 * @returns {() => void}
 */
export function renderTheme(container, { giver, target, participants, onReveal }) {
  container.replaceChildren();

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const opponents = buildOpponents(giver, target, participants);
  // Shuffled independently of target.id on every mount -> zero odds leakage
  const shuffledOdds = shuffleCopy(FAKE_ODDS_POOL);
  const opponentEntries = opponents.map((opp, idx) => ({
    participant: opp,
    odd: shuffledOdds[idx % shuffledOdds.length],
  }));

  const abortController = new AbortController();
  const { signal } = abortController;
  const activeTimers = new Set();

  let destroyed = false;
  let isRevealed = false;
  /** @type {'bet' | 'live' | 'verdict'} */
  let phase = 'bet';
  /** @type {{ participant: { id: string, displayName: string }, odd: string } | null} */
  let selectedEntry = null;

  let matchRafId = 0;
  let fxRafId = 0;

  /** @type {AudioContext | null} */
  let audioCtx = null;

  /** @type {Array<{ x: number, y: number, vx: number, vy: number, w: number, h: number, color: string, rot: number, vRot: number, tilt: number, vTilt: number, life: number, maxLife: number, outline: boolean }>} */
  const confettiParticles = [];

  // --- Build Scoped DOM Tree (100% Safe createElement / textContent) ---
  const root = document.createElement('div');
  root.className = 'theme-football';

  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'fb-fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');

  const slipWrap = document.createElement('div');
  slipWrap.className = 'fb-slip-wrap';

  const slip = document.createElement('article');
  slip.className = 'fb-slip';
  slip.setAttribute('aria-label', 'Ticket de pronostic Secret Santa');

  const topStripe = document.createElement('div');
  topStripe.className = 'fb-slip__stripe';
  topStripe.setAttribute('aria-hidden', 'true');

  // Compact Ticket Header Row (Inside Card Only)
  const header = document.createElement('div');
  header.className = 'fb-slip__header';

  const brand = document.createElement('div');
  brand.className = 'fb-slip__brand';

  const stubCode = document.createElement('span');
  stubCode.className = 'fb-slip__stub-code';
  stubCode.textContent = 'PRONO #16';

  brand.append(createSb29ShieldSvg(), stubCode);

  const statusPill = document.createElement('span');
  statusPill.className = 'fb-status';

  const statusDot = document.createElement('span');
  statusDot.className = 'fb-status__dot';
  statusDot.setAttribute('aria-hidden', 'true');

  const statusText = document.createElement('span');
  statusText.textContent = 'À JOUER';

  statusPill.append(statusDot, statusText);
  header.append(brand, statusPill);

  const slipBody = document.createElement('div');
  slipBody.className = 'fb-slip__body';

  // --- PHASE 1: Selectable Prediction Odds Grid ---
  const phaseBetEl = document.createElement('div');
  phaseBetEl.className = 'fb-phase-bet';

  const oddsGrid = document.createElement('div');
  oddsGrid.className = 'fb-odds-grid';
  if (opponentEntries.length <= 4) {
    oddsGrid.classList.add('is-single-col');
  }
  oddsGrid.setAttribute('role', 'group');
  oddsGrid.setAttribute('aria-label', 'Choisis ton pronostic');

  /** @type {Array<{ btn: HTMLButtonElement, entry: { participant: { id: string, displayName: string }, odd: string } }>} */
  const oddButtons = [];

  for (const entry of opponentEntries) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fb-odd-btn';
    btn.setAttribute('aria-pressed', 'false');

    const nameSpan = document.createElement('span');
    nameSpan.className = 'fb-odd-btn__name';
    nameSpan.textContent = entry.participant.displayName;

    const metaSpan = document.createElement('span');
    metaSpan.className = 'fb-odd-btn__meta';

    const checkSpan = document.createElement('span');
    checkSpan.className = 'fb-odd-btn__check';
    checkSpan.setAttribute('aria-hidden', 'true');
    checkSpan.textContent = '✓';

    const oddSpan = document.createElement('span');
    oddSpan.className = 'fb-odd-btn__val';
    oddSpan.textContent = entry.odd;

    metaSpan.append(checkSpan, oddSpan);
    btn.append(nameSpan, metaSpan);
    oddsGrid.append(btn);
    oddButtons.push({ btn, entry });
  }

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'fb-submit-btn';
  submitBtn.disabled = true;
  submitBtn.textContent = 'Valider le pari';

  phaseBetEl.append(oddsGrid, submitBtn);

  // --- PHASE 2: Live Express Match Simulation ---
  const phaseLiveEl = document.createElement('div');
  phaseLiveEl.className = 'fb-phase-live';
  phaseLiveEl.hidden = true;

  const lockedPickRow = document.createElement('div');
  lockedPickRow.className = 'fb-locked-pick';

  const lockedPickLabel = document.createElement('span');
  lockedPickLabel.className = 'fb-locked-pick__label';
  lockedPickLabel.textContent = 'TON PRONO';

  const lockedPickVal = document.createElement('span');
  lockedPickVal.className = 'fb-locked-pick__val';

  const lockedPickName = document.createElement('span');
  const lockedPickOdd = document.createElement('span');
  lockedPickOdd.className = 'fb-locked-pick__odd';

  lockedPickVal.append(lockedPickName, lockedPickOdd);
  lockedPickRow.append(lockedPickLabel, lockedPickVal);

  const scoreboard = document.createElement('div');
  scoreboard.className = 'fb-scoreboard';

  const scoreboardTop = document.createElement('div');
  scoreboardTop.className = 'fb-scoreboard__top';

  const matchTag = document.createElement('span');
  matchTag.className = 'fb-scoreboard__match';
  matchTag.textContent = 'TIRAGE LIVE';

  const clockEl = document.createElement('span');
  clockEl.className = 'fb-scoreboard__clock';
  clockEl.textContent = "0'";

  scoreboardTop.append(matchTag, clockEl);

  const progressTrack = document.createElement('div');
  progressTrack.className = 'fb-progress-track';
  progressTrack.setAttribute('aria-hidden', 'true');

  const progressFill = document.createElement('div');
  progressFill.className = 'fb-progress-fill';
  progressTrack.append(progressFill);

  const milestones = document.createElement('div');
  milestones.className = 'fb-milestones';
  milestones.setAttribute('aria-hidden', 'true');
  for (const mark of ["0'", "45'", "78'", "90'+3'"]) {
    const span = document.createElement('span');
    span.textContent = mark;
    milestones.append(span);
  }

  scoreboard.append(scoreboardTop, progressTrack, milestones);

  const feedList = document.createElement('ul');
  feedList.className = 'fb-feed';
  feedList.setAttribute('aria-live', 'off');

  phaseLiveEl.append(lockedPickRow, scoreboard, feedList);

  // --- PHASE 3: Verdict Container (Target Nodes Mounted ONLY Upon Reveal) ---
  const phaseVerdictEl = document.createElement('div');
  phaseVerdictEl.className = 'fb-phase-verdict';
  phaseVerdictEl.hidden = true;

  slipBody.append(phaseBetEl, phaseLiveEl, phaseVerdictEl);
  slip.append(topStripe, header, slipBody);
  slipWrap.append(slip, createZigzagEdgeSvg());

  // Polite Screen Reader Live Region
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Below-Slip Controls ("Passer" in Phase 1/2 -> "C'est noté !" in Phase 3)
  const footer = document.createElement('div');
  footer.className = 'fb-footer';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'fb-skip-btn';
  skipBtn.textContent = 'Passer';

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'fb-confirm-btn';
  confirmBtn.textContent = "C'est noté !";
  confirmBtn.hidden = true;

  footer.append(skipBtn, confirmBtn);

  root.append(createPitchMarkingsSvg(), fxCanvas, slipWrap, srStatus, footer);
  container.append(root);

  const fxCtx = fxCanvas.getContext('2d');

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

  // --- Subtle Optional Procedural Referee Whistle (Zero UI Toggle) ---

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
   * Plays a quiet short referee whistle chirp on kick-off or final whistle.
   * @param {'kickoff' | 'final'} kind
   */
  function playWhistle(kind) {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      const bursts =
        kind === 'kickoff'
          ? [{ start: 0, dur: 0.14, freq: 2680 }]
          : [
              { start: 0, dur: 0.11, freq: 2720 },
              { start: 0.15, dur: 0.22, freq: 2620 },
            ];

      for (const burst of bursts) {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        const t0 = now + burst.start;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(burst.freq, t0);

        // Gentle pea-whistle warble
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(34, t0);
        lfoGain.gain.setValueAtTime(55, t0);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.022, t0 + 0.014);
        gain.gain.setValueAtTime(0.02, t0 + burst.dur - 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + burst.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t0);
        lfo.start(t0);
        osc.stop(t0 + burst.dur + 0.01);
        lfo.stop(t0 + burst.dur + 0.01);
      }
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  // --- Lightweight Flat Hand-Cut Paper Confetti ---

  function resizeFxCanvas() {
    if (!fxCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(window.innerWidth * dpr);
    fxCanvas.height = Math.round(window.innerHeight * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function startConfettiLoop() {
    if (destroyed || prefersReducedMotion || !fxCtx || fxRafId !== 0) return;
    resizeFxCanvas();

    let prevTime = performance.now();

    const tick = (now) => {
      if (destroyed) {
        fxRafId = 0;
        return;
      }

      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      fxCtx.clearRect(0, 0, viewW, viewH);

      for (let i = confettiParticles.length - 1; i >= 0; i -= 1) {
        const p = confettiParticles[i];
        p.life += dt;

        if (p.life >= p.maxLife || p.y > viewH + 24) {
          confettiParticles.splice(i, 1);
          continue;
        }

        p.vy += 420 * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        p.tilt += p.vTilt * dt;

        const progress = p.life / p.maxLife;
        const alpha =
          progress > 0.68 ? Math.max(0, 1 - (progress - 0.68) / 0.32) : 1;

        fxCtx.save();
        fxCtx.globalAlpha = alpha;
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);
        fxCtx.scale(1, Math.max(0.24, Math.abs(Math.cos(p.tilt))));

        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);

        if (p.outline) {
          fxCtx.strokeStyle = '#1f1a16';
          fxCtx.lineWidth = 0.8;
          fxCtx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }

        fxCtx.restore();
      }

      if (confettiParticles.length > 0) {
        fxRafId = window.requestAnimationFrame(tick);
      } else {
        fxCtx.clearRect(0, 0, viewW, viewH);
        fxRafId = 0;
      }
    };

    fxRafId = window.requestAnimationFrame(tick);
  }

  function spawnVerdictConfetti() {
    if (prefersReducedMotion || destroyed) return;

    const rect = slipWrap.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height * 0.36;

    for (let i = 0; i < 52; i += 1) {
      const angle = (Math.PI * 2 * i) / 52 + (Math.random() - 0.5) * 0.35;
      const speed = 115 + Math.random() * 235;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 24,
        y: originY + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        w: 6 + Math.random() * 4.5,
        h: 4 + Math.random() * 3.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI,
        vTilt: 5 + Math.random() * 7,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.78,
        outline: color === '#f6f1e6',
      });
    }

    startConfettiLoop();
  }

  // --- Phase 3: Mount Verdict & Winning Ticket (Zero Early DOM Leak) ---

  function enterVerdictPhase({ silent = false, focusConfirm = false } = {}) {
    if (destroyed || isRevealed) return;
    isRevealed = true;
    phase = 'verdict';

    clearPendingTimers();
    if (matchRafId) {
      window.cancelAnimationFrame(matchRafId);
      matchRafId = 0;
    }

    statusPill.classList.remove('is-live');
    statusPill.classList.add('is-final');
    statusText.textContent = 'FINAL';

    phaseBetEl.hidden = true;
    phaseLiveEl.hidden = true;
    phaseVerdictEl.replaceChildren();

    const selectedId = selectedEntry ? selectedEntry.participant.id : null;
    const guessedRight = selectedId !== null && selectedId === target.id;

    const verdictTop = document.createElement('div');
    verdictTop.className = 'fb-verdict-top';

    if (guessedRight) {
      // Case A — Right Guess
      const hitStamp = document.createElement('span');
      hitStamp.className = 'fb-stamp fb-stamp--hit';
      hitStamp.textContent = 'PRONO VALIDÉ';

      const hitSub = document.createElement('p');
      hitSub.className = 'fb-hit-sub';
      hitSub.textContent = '+1000 balles de budget';

      verdictTop.append(hitStamp, hitSub);
    } else {
      // Case B — Wrong Guess (or Direct Skip)
      if (selectedEntry) {
        const missRow = document.createElement('div');
        missRow.className = 'fb-miss-row';

        const crossedName = document.createElement('span');
        crossedName.className = 'fb-crossed-name';
        crossedName.textContent = selectedEntry.participant.displayName;

        const missStamp = document.createElement('span');
        missStamp.className = 'fb-stamp fb-stamp--miss';
        missStamp.textContent = 'PRONO RATÉ';

        missRow.append(crossedName, missStamp);
        verdictTop.append(missRow);
      }

      const varBar = document.createElement('div');
      varBar.className = 'fb-var-bar';

      const varTag = document.createElement('span');
      varTag.className = 'fb-var-bar__tag';
      varTag.textContent = 'BON PRONO';

      const varClock = document.createElement('span');
      varClock.textContent = "VAR · 90'+4'";

      varBar.append(varTag, varClock);
      verdictTop.append(varBar);
    }

    // Winning Ticket Reveal Box (Portrait + Bold Name + COTE 999.0)
    const winnerBox = document.createElement('div');
    winnerBox.className = 'fb-winner-box';

    const portraitEl = createPortraitElement(target, 'fb-portrait');

    const winnerName = document.createElement('p');
    winnerName.className = 'fb-winner-name';
    winnerName.textContent = target.displayName;

    const winnerMeta = document.createElement('div');
    winnerMeta.className = 'fb-winner-meta';

    const roleLabel = document.createElement('span');
    roleLabel.className = 'fb-winner-role';
    roleLabel.textContent = 'CIBLE';

    const coteBadge = document.createElement('span');
    coteBadge.className = 'fb-cote-badge';
    coteBadge.textContent = 'COTE 999.0';

    winnerMeta.append(roleLabel, coteBadge);
    winnerBox.append(portraitEl, winnerName, winnerMeta);

    phaseVerdictEl.append(verdictTop, winnerBox);
    phaseVerdictEl.hidden = false;
    phaseVerdictEl.classList.add('is-revealed');

    skipBtn.hidden = true;
    confirmBtn.hidden = false;

    if (!silent) {
      pulseHaptic([10, 30, 14]);
      playWhistle('final');
      spawnVerdictConfetti();
    }

    srStatus.textContent = guessedRight
      ? `Prono validé ! Ta cible du Secret Santa est ${target.displayName}.`
      : `Décision VAR à la 90'+4' : ta cible du Secret Santa est ${target.displayName}.`;

    if (focusConfirm) {
      confirmBtn.focus();
    }
  }

  // --- Phase 2: Express Live Match Simulation (~3.0s) ---

  function startLiveSimulation() {
    if (destroyed || phase !== 'bet' || !selectedEntry) return;

    ensureAudioContext();

    if (prefersReducedMotion) {
      enterVerdictPhase({ silent: true, focusConfirm: true });
      return;
    }

    phase = 'live';
    pulseHaptic(6);
    playWhistle('kickoff');

    statusPill.classList.add('is-live');
    statusText.textContent = 'EN DIRECT';

    lockedPickName.textContent = selectedEntry.participant.displayName;
    lockedPickOdd.textContent = selectedEntry.odd;

    clockEl.textContent = "0'";
    progressFill.style.width = '0%';
    feedList.replaceChildren();

    phaseBetEl.hidden = true;
    phaseLiveEl.hidden = false;

    srStatus.textContent = 'Match lancé en direct. Vérification du pronostic en cours.';

    // Schedule the 3 quick playful monospace commentary flashes
    for (const beat of COMMENTARY_BEATS) {
      scheduleTimer(() => {
        if (destroyed || phase !== 'live') return;
        const li = document.createElement('li');
        li.className = 'fb-feed__item';
        li.textContent = beat.text;
        feedList.append(li);
      }, beat.atMs);
    }

    const startTime = performance.now();

    const stepClock = (now) => {
      if (destroyed || phase !== 'live') {
        matchRafId = 0;
        return;
      }

      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / MATCH_DURATION_MS);

      progressFill.style.width = `${(ratio * 100).toFixed(1)}%`;
      clockEl.textContent = formatMatchClock(ratio);

      if (ratio < 1) {
        matchRafId = window.requestAnimationFrame(stepClock);
      } else {
        matchRafId = 0;
        progressFill.style.width = '100%';
        clockEl.textContent = "90'+4'";
        enterVerdictPhase({ silent: false, focusConfirm: false });
      }
    };

    matchRafId = window.requestAnimationFrame(stepClock);
  }

  // --- Event Listeners ---

  for (const { btn, entry } of oddButtons) {
    btn.addEventListener(
      'click',
      () => {
        if (destroyed || phase !== 'bet') return;
        selectedEntry = entry;

        for (const item of oddButtons) {
          const isMatch = item.entry === entry;
          item.btn.classList.toggle('is-selected', isMatch);
          item.btn.setAttribute('aria-pressed', String(isMatch));
        }

        submitBtn.disabled = false;
        pulseHaptic(4);
      },
      { signal }
    );
  }

  submitBtn.addEventListener(
    'click',
    () => {
      startLiveSimulation();
    },
    { signal }
  );

  skipBtn.addEventListener(
    'click',
    () => {
      enterVerdictPhase({ silent: true, focusConfirm: true });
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

  window.addEventListener(
    'resize',
    () => {
      if (!destroyed && confettiParticles.length > 0) {
        resizeFxCanvas();
      }
    },
    { signal }
  );

  // --- Strict Cleanup Contract (Clean Reset on "Revoir") ---
  return () => {
    destroyed = true;
    abortController.abort();
    clearPendingTimers();

    if (matchRafId) {
      window.cancelAnimationFrame(matchRafId);
      matchRafId = 0;
    }

    if (fxRafId) {
      window.cancelAnimationFrame(fxRafId);
      fxRafId = 0;
    }

    confettiParticles.length = 0;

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
