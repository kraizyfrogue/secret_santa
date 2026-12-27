/**
 * Marion's Theme: Handcrafted Café Coaster + La Mordue Original Hard Cider
 * Spin-the-Bottle ("Jeu de la bouteille").
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, participants, onReveal }) -> () => void
 *
 * Features:
 *   - Full-viewport matte warm-linen stage with minimal micro-UI
 *   - Custom woodcut-style inline SVG of a La Mordue Original (27.5 cl) bottle
 *   - Dynamic polar seat layout adapting cleanly to 4, 5, 6, 7+ participants
 *   - Tactile Pointer Events tap/flick on the bottle + compact "Tourner" CTA button
 *   - 180ms wind-up + easeOutQuint 4.4s–5.2s deceleration landing exact mod 360°
 *   - Procedural wooden/glass Web Audio ticks + floating 🔊/🔇 sound toggle
 *   - Flat hand-cut paper confetti + strict cleanup
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const WINDUP_DURATION_MS = 180;
const WINDUP_ANGLE_DEG = 12;
const MIN_TICK_INTERVAL_MS = 44;
const CONFETTI_PALETTE = Object.freeze([
  '#c84332', // postage vermilion
  '#e3b448', // masking-tape ochre
  '#b5cc3b', // La Mordue apple green
  '#1c3e6e', // La Mordue navy blue
  '#fffdf7', // warm cream
]);

/**
 * Normalizes any angle in degrees into [0, 360).
 * @param {number} deg
 * @returns {number}
 */
function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Returns shortest signed angular difference from a to b in (-180, 180].
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function shortestAngleDelta(a, b) {
  let delta = ((b - a + 540) % 360) - 180;
  if (delta <= -180) delta += 360;
  return delta;
}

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
 * Builds the dynamic perimeter list of other participants.
 * Falls back gracefully if `participants` is missing or empty, and always
 * ensures `target` sits on the ring.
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
      { id: '__fallback_4', displayName: 'Invité 4' },
    ];
  }

  if (!validList.some((p) => p.id === target.id)) {
    return [...validList, target];
  }

  return validList;
}

/**
 * Creates an SVG element with attributes safely.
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
 * Builds the printed vintage pub coaster rings & radial seat ticks SVG.
 * @param {number} seatCount
 * @returns {SVGSVGElement}
 */
function createBoardSvg(seatCount) {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 200 200',
    class: 'theme-bottle__board-svg',
    'aria-hidden': 'true',
  });

  // Outer dashed pub coaster trim
  svg.append(
    createSvgEl('circle', {
      cx: 100,
      cy: 100,
      r: 93,
      fill: 'none',
      stroke: 'rgba(31, 26, 22, 0.28)',
      'stroke-width': 1.4,
      'stroke-dasharray': '4 4',
    })
  );

  // Inner faint compass ring
  svg.append(
    createSvgEl('circle', {
      cx: 100,
      cy: 100,
      r: 51,
      fill: 'none',
      stroke: 'rgba(31, 26, 22, 0.2)',
      'stroke-width': 1.2,
      'stroke-dasharray': '2 4',
    })
  );

  // Tiny radial ink tick marks pointing to every seat
  for (let i = 0; i < seatCount; i += 1) {
    const angleRad = ((i / seatCount) * 360 * Math.PI) / 180;
    const sinA = Math.sin(angleRad);
    const cosA = Math.cos(angleRad);

    svg.append(
      createSvgEl('line', {
        x1: (100 + 45 * sinA).toFixed(2),
        y1: (100 - 45 * cosA).toFixed(2),
        x2: (100 + 55 * sinA).toFixed(2),
        y2: (100 - 55 * cosA).toFixed(2),
        stroke: '#1f1a16',
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
        opacity: 0.45,
      })
    );

    svg.append(
      createSvgEl('circle', {
        cx: (100 + 59 * sinA).toFixed(2),
        cy: (100 - 59 * cosA).toFixed(2),
        r: 1.7,
        fill: '#c84332',
        opacity: 0.72,
      })
    );
  }

  return svg;
}

/**
 * Builds the custom handcrafted woodcut-style "La Mordue Original Hard Cider" (27.5 cl)
 * inline SVG bottle pointing straight UP (12 o'clock = 0deg).
 *
 * @returns {SVGSVGElement}
 */
function createLaMordueBottleSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 110 264',
    class: 'theme-bottle__bottle-svg',
    'aria-hidden': 'true',
  });

  const defs = createSvgEl('defs');

  const ciderGrad = createSvgEl('linearGradient', {
    id: 'mordue-cider-grad',
    x1: '0%',
    y1: '0%',
    x2: '0%',
    y2: '100%',
  });
  ciderGrad.append(
    createSvgEl('stop', { offset: '0%', 'stop-color': '#f5be35' }),
    createSvgEl('stop', { offset: '42%', 'stop-color': '#f2b529' }),
    createSvgEl('stop', { offset: '100%', 'stop-color': '#e59518' })
  );

  const glassClip = createSvgEl('clipPath', { id: 'mordue-glass-clip' });
  glassClip.append(
    createSvgEl('path', {
      d: 'M46 33 L64 33 L64 81 C64 98 86 108 86 134 L86 232 C86 241 79 246 70 246 L40 246 C31 246 24 241 24 232 L24 134 C24 108 46 98 46 81 Z',
    })
  );

  const bannerArcPath = createSvgEl('path', {
    id: 'mordue-banner-arc',
    d: 'M24 172 Q55 162 86 172',
  });

  defs.append(ciderGrad, glassClip, bannerArcPath);
  svg.append(defs);

  // 1. Subtle vermilion pointer dart directly above the crown cap (12 o'clock)
  svg.append(
    createSvgEl('path', {
      d: 'M55 2 L61.5 12.5 L48.5 12.5 Z',
      fill: '#c84332',
      stroke: '#1f1a16',
      'stroke-width': 1.9,
      'stroke-linejoin': 'round',
    })
  );

  // 2. Clear glass bottle base tint
  svg.append(
    createSvgEl('path', {
      d: 'M44 30 L66 30 L66 80 C66 99 89 108 89 134 L89 235 C89 246 81 253 70 253 L40 253 C29 253 21 246 21 235 L21 134 C21 108 44 99 44 80 Z',
      fill: '#f7f2e5',
    })
  );

  // 3. Golden-amber / honey-orange cider fill clipped inside glass walls
  const liquidGroup = createSvgEl('g', {
    'clip-path': 'url(#mordue-glass-clip)',
  });

  liquidGroup.append(
    createSvgEl('rect', {
      x: 20,
      y: 66,
      width: 70,
      height: 184,
      fill: 'url(#mordue-cider-grad)',
    }),
    createSvgEl('path', {
      d: 'M49 68 L49 82 C49 101 30 109 30 135 L30 236 L25 236 L25 134 C25 107 46 98 46 81 L46 68 Z',
      fill: '#ffe07a',
      opacity: 0.78,
    }),
    createSvgEl('path', {
      d: 'M81 124 C84 128 86 132 86 136 L86 244 L78 244 L78 134 C78 128 79 125 81 124 Z',
      fill: '#cc7c0c',
      opacity: 0.32,
    }),
    createSvgEl('path', {
      d: 'M45 67 Q49 63 53 66.5 Q57 63 61 66.5 Q63.5 64.5 65 67 L65 70 L45 70 Z',
      fill: '#fffdf7',
      stroke: '#1f1a16',
      'stroke-width': 0.9,
      opacity: 0.9,
    }),
    createSvgEl('circle', { cx: 40, cy: 122, r: 1.4, fill: '#fffdf7', opacity: 0.65 }),
    createSvgEl('circle', { cx: 70, cy: 118, r: 1.1, fill: '#fffdf7', opacity: 0.6 }),
    createSvgEl('circle', { cx: 34, cy: 218, r: 1.5, fill: '#fffdf7', opacity: 0.55 }),
    createSvgEl('circle', { cx: 76, cy: 222, r: 1.2, fill: '#fffdf7', opacity: 0.55 })
  );

  svg.append(liquidGroup);

  // 4. Clear glass specular streaks & thick bottom glass punt
  svg.append(
    createSvgEl('path', {
      d: 'M47.5 39 L47.5 79 C47.5 96 29 107 28 131',
      fill: 'none',
      stroke: '#fffdf7',
      'stroke-width': 3.2,
      'stroke-linecap': 'round',
      opacity: 0.78,
    }),
    createSvgEl('line', {
      x1: 28,
      y1: 142,
      x2: 28,
      y2: 227,
      stroke: '#fffdf7',
      'stroke-width': 2.6,
      'stroke-linecap': 'round',
      opacity: 0.55,
    }),
    createSvgEl('path', {
      d: 'M62 42 L62 76 C62 90 78 102 82 121',
      fill: 'none',
      stroke: '#fffdf7',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      opacity: 0.52,
    }),
    createSvgEl('path', {
      d: 'M27 238 C34 246 76 246 83 238',
      fill: 'none',
      stroke: '#fffdf7',
      'stroke-width': 2.8,
      'stroke-linecap': 'round',
      opacity: 0.75,
    }),
    createSvgEl('path', {
      d: 'M36 246 Q55 241 74 246',
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 1.3,
      opacity: 0.45,
    })
  );

  // 5. Crisp bottle outer contour + glass neck lip
  svg.append(
    createSvgEl('path', {
      d: 'M44 30 L66 30 L66 80 C66 99 89 108 89 134 L89 235 C89 246 81 253 70 253 L40 253 C29 253 21 246 21 235 L21 134 C21 108 44 99 44 80 Z',
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 2.7,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M42.5 31.5 L67.5 31.5',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
    })
  );

  // 6. Matte black crimped metal crown cap at top
  svg.append(
    createSvgEl('path', {
      d: 'M43 17 C43 14.5 46 14 55 14 C64 14 67 14.5 67 17 L68.5 27.5 L65.5 29.5 L62.5 27.5 L59.5 29.5 L56.5 27.5 L53.5 29.5 L50.5 27.5 L47.5 29.5 L44.5 27.5 L41.5 27.5 Z',
      fill: '#1f1a16',
      stroke: '#1f1a16',
      'stroke-width': 1.6,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('line', {
      x1: 47,
      y1: 18,
      x2: 47,
      y2: 24.5,
      stroke: '#f4efe4',
      'stroke-width': 1.2,
      'stroke-linecap': 'round',
      opacity: 0.45,
    }),
    createSvgEl('line', {
      x1: 52.5,
      y1: 17.5,
      x2: 52.5,
      y2: 24.5,
      stroke: '#f4efe4',
      'stroke-width': 1.1,
      'stroke-linecap': 'round',
      opacity: 0.35,
    }),
    createSvgEl('line', {
      x1: 59,
      y1: 18,
      x2: 59,
      y2: 24.5,
      stroke: '#f4efe4',
      'stroke-width': 1.1,
      'stroke-linecap': 'round',
      opacity: 0.28,
    })
  );

  // 7. Tiny crisp condensation droplets on glass shoulders & lower body
  const droplets = [
    [35, 114, 1.9],
    [74, 108, 1.6],
    [79, 126, 1.4],
    [32, 224, 1.7],
    [77, 214, 1.8],
    [40, 232, 1.2],
  ];
  for (const [dx, dy, dr] of droplets) {
    svg.append(
      createSvgEl('circle', {
        cx: dx,
        cy: dy,
        r: dr,
        fill: '#fffdf7',
        stroke: '#1f1a16',
        'stroke-width': 0.85,
        opacity: 0.85,
      })
    );
  }

  // =========================================================================
  // 8. DIRECT PRINTED WOODCUT EMBLEM: Bitten Apple + Coiled Serpent + Banner
  // =========================================================================
  const emblem = createSvgEl('g');

  // 8a. Coiled deep navy-blue serpent body wrapping behind & around the apple
  emblem.append(
    createSvgEl('path', {
      d: 'M36 144 C26 136 33 122 48 124 C63 126 78 131 82 145 C86 158 76 168 68 175 L64 167 C71 161 75 154 73 146 C70 137 59 133 47 132 C39 131 35 137 41 142 Z',
      fill: '#1c3e6e',
      stroke: '#1f1a16',
      'stroke-width': 1.7,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M76 177 C85 186 81 200 69 204 C61 207 52 204 47 199 L52 191 C57 195 63 197 68 195 C73 193 74 187 70 183 Z',
      fill: '#2b558f',
      stroke: '#1f1a16',
      'stroke-width': 1.7,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M38 129 L41 132 M47 126 L49 130 M58 128 L59 132 M71 134 L70 139 M77 145 L73 147 M75 188 L71 190 M67 197 L66 201',
      stroke: '#1f1a16',
      'stroke-width': 1,
      'stroke-linecap': 'round',
      opacity: 0.75,
    })
  );

  // 8b. Chartreuse / apple-green bitten apple with crisp left bite mark & top-right leaf
  emblem.append(
    createSvgEl('path', {
      d: 'M55 141 C55 135 58 130 61 128',
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
      'stroke-linecap': 'round',
    }),
    createSvgEl('path', {
      d: 'M59 135 C64 127 74 127 76 133 C71 138 63 139 59 135 Z',
      fill: '#8ea82a',
      stroke: '#1f1a16',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M61 135 L72 132',
      stroke: '#1f1a16',
      'stroke-width': 0.9,
      'stroke-linecap': 'round',
    }),
    createSvgEl('path', {
      d: 'M55 143 C63 139 75 144 77 158 C79 173 70 190 59 191 C56.5 191 55.5 189.5 55 189.5 C54.5 189.5 53.5 191 51 191 C43 190 36 182 34 174 C39 173 41 169 39.5 166 C43 164 43 159 39.5 157 C41.5 153 39 149 35.5 149 C40 142 48 139 55 143 Z',
      fill: '#b5cc3b',
      stroke: '#1f1a16',
      'stroke-width': 1.9,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M65 144 C73 148 76 159 74 171 C72 181 65 188 58 189 C64 184 68 175 68 164 C68 154 67 148 65 144 Z',
      fill: '#8ea82a',
      opacity: 0.72,
    }),
    createSvgEl('path', {
      d: 'M36 150 C39.5 150.5 41.2 153.5 39.5 157 C42.8 159 42.8 164 39.5 166 C41.2 169 39.2 172.5 34.8 173.5',
      fill: 'none',
      stroke: '#f4efe4',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
    }),
    createSvgEl('path', {
      d: 'M65 148 L71 151 M67 153 L74 156 M67 179 L71 181 M62 184 L67 186 M46 146 L49 149',
      stroke: '#1f1a16',
      'stroke-width': 0.95,
      'stroke-linecap': 'round',
      opacity: 0.65,
    })
  );

  // 8c. Fierce open-mouthed navy serpent head emerging BELOW the apple
  emblem.append(
    createSvgEl('path', {
      d: 'M51 193 C44 192 36 196 31 203 L38 205 L44 202 L54 203 C57 199 56 194 51 193 Z',
      fill: '#1c3e6e',
      stroke: '#1f1a16',
      'stroke-width': 1.6,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M52 203 L42 206 L34 212 C39 214 48 212 54 207 Z',
      fill: '#162f54',
      stroke: '#1f1a16',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M37 204 L45 203 L42 207 L35 210 Z',
      fill: '#1f1a16',
    }),
    createSvgEl('path', {
      d: 'M34.5 203.5 L35.5 207.5 L37.5 204 Z M39.5 203.5 L40.3 206.8 L41.8 203.5 Z',
      fill: '#fffdf7',
    }),
    createSvgEl('circle', {
      cx: 45,
      cy: 197.5,
      r: 1.6,
      fill: '#ffe07a',
      stroke: '#1f1a16',
      'stroke-width': 0.7,
    }),
    createSvgEl('path', {
      d: 'M36 208 C31 210 28 212 24.5 213 M28 211.5 L25 208.5 M28 211.5 L26 216',
      fill: 'none',
      stroke: '#c84332',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  );

  // 8d. Curved dark navy-blue banner arching horizontally across the middle of the apple
  emblem.append(
    createSvgEl('path', {
      d: 'M24 162 L18 164 L21 169 L17 175 L25 174 Z M86 162 L92 164 L89 169 L93 175 L85 174 Z',
      fill: '#122544',
      stroke: '#1f1a16',
      'stroke-width': 1.4,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M22 160 Q55 150 88 160 L88 184 Q55 174 22 184 Z',
      fill: '#162f54',
      stroke: '#1f1a16',
      'stroke-width': 1.9,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M25 162.8 Q55 153.5 85 162.8 M25 181.2 Q55 171.8 85 181.2',
      fill: 'none',
      stroke: '#ffe07a',
      'stroke-width': 0.9,
      opacity: 0.85,
    })
  );

  const brandText = createSvgEl('text', {
    x: 55,
    y: 168.5,
    'text-anchor': 'middle',
    fill: '#fffdf7',
    'font-family': 'Fraunces, Georgia, serif',
    'font-size': 9.8,
    'font-weight': 900,
    'letter-spacing': '0.03em',
  });
  brandText.textContent = 'LA MORDUE';

  const subText = createSvgEl('text', {
    x: 55,
    y: 176.2,
    'text-anchor': 'middle',
    fill: '#ffe07a',
    'font-family': 'Courier Prime, Courier New, monospace',
    'font-size': 5.5,
    'font-weight': 700,
    'letter-spacing': '0.16em',
  });
  subText.textContent = 'HARD CIDER';

  emblem.append(brandText, subText);
  svg.append(emblem);

  return svg;
}

/**
 * Renders Marion's interactive "La Mordue" Spin-the-Bottle theme.
 *
 * @param {HTMLElement} container
 * @param {{
 *   giver: { id: string, displayName: string, themeKey: string },
 *   target: { id: string, displayName: string },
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
  const seatCount = opponents.length;
  const winnerIndex = opponents.findIndex((p) => p.id === target.id);
  const safeWinnerIndex = winnerIndex >= 0 ? winnerIndex : 0;
  const targetAngleDeg = (safeWinnerIndex / seatCount) * 360;

  // Give slightly wider perimeter radius when 7+ seats are around the coaster
  const seatRadiusPercent = seatCount >= 7 ? 38.2 : 36.5;

  const abortController = new AbortController();
  const { signal } = abortController;
  const activeTimers = new Set();

  let destroyed = false;
  let isSpinning = false;
  let isCompleted = false;
  let currentAngle = 0;
  let spinRafId = 0;
  let fxRafId = 0;
  let lastPassedSeat = -1;
  let lastTickTime = 0;

  // Pointer drag/flick state
  let activePointerId = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartTime = 0;
  let lastPtrAngle = 0;
  let accumulatedDragDeg = 0;
  let lastSignedDelta = 0;

  /** @type {AudioContext | null} */
  let audioCtx = null;

  /** @type {Array<{ x: number, y: number, vx: number, vy: number, w: number, h: number, color: string, rot: number, vRot: number, tilt: number, vTilt: number, life: number, maxLife: number, outline: boolean }>} */
  const confettiParticles = [];

  // --- Build Scoped Minimal DOM Tree (100% safe textContent / createElement) ---
  const root = document.createElement('div');
  root.className = 'theme-bottle';

  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'theme-bottle__fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');

  // Circular Pub Coaster Arena
  const arena = document.createElement('div');
  arena.className = 'bottle-arena';

  const boardSvg = createBoardSvg(seatCount);
  const coaster = document.createElement('div');
  coaster.className = 'theme-bottle__coaster';
  coaster.setAttribute('aria-hidden', 'true');

  // Dynamic Seats Ring (exact top-origin polar math, upright tags, zero winner leak)
  const seatsLayer = document.createElement('div');
  seatsLayer.className = 'theme-bottle__seats';
  seatsLayer.setAttribute('aria-label', 'Participants autour de la table');

  /** @type {HTMLDivElement[]} */
  const seatEls = [];

  for (let i = 0; i < seatCount; i += 1) {
    const person = opponents[i];
    const angleDeg = (i / seatCount) * 360;
    const angleRad = (angleDeg * Math.PI) / 180;
    const xPercent = 50 + seatRadiusPercent * Math.sin(angleRad);
    const yPercent = 50 - seatRadiusPercent * Math.cos(angleRad);

    const seatEl = document.createElement('div');
    seatEl.className = `theme-bottle__seat theme-bottle__seat--tint-${i % 4}`;
    seatEl.style.left = `${xPercent.toFixed(3)}%`;
    seatEl.style.top = `${yPercent.toFixed(3)}%`;
    seatEl.textContent = person.displayName;

    seatsLayer.append(seatEl);
    seatEls.push(seatEl);
  }

  // Interactive La Mordue Bottle Element
  const bottleWrap = document.createElement('div');
  bottleWrap.className = 'theme-bottle__bottle-wrap is-idle';
  bottleWrap.setAttribute('role', 'button');
  bottleWrap.setAttribute('tabindex', '0');
  bottleWrap.setAttribute('aria-label', 'Faire tourner la bouteille');

  const bottleRotor = document.createElement('div');
  bottleRotor.className = 'theme-bottle__bottle-rotor';
  bottleRotor.append(createLaMordueBottleSvg());
  bottleWrap.append(bottleRotor);

  arena.append(boardSvg, coaster, seatsLayer, bottleWrap);

  // Screen Reader Status Announcer
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Compact Controls & Minimal Result Block
  const controls = document.createElement('div');
  controls.className = 'theme-bottle__controls';

  const spinBtn = document.createElement('button');
  spinBtn.type = 'button';
  spinBtn.className = 'btn btn-primary theme-bottle__spin-btn';
  spinBtn.textContent = 'Tourner';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'theme-bottle__skip-btn';
  skipBtn.textContent = 'Passer';

  // Minimal Post-Spin Result Block: target.displayName + "C'est noté !"
  const resultCard = document.createElement('div');
  resultCard.className = 'theme-bottle__result-card';
  resultCard.hidden = true;

  const resultName = document.createElement('p');
  resultName.className = 'theme-bottle__result-name';
  resultName.textContent = target.displayName;

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn btn-primary theme-bottle__confirm-btn';
  confirmBtn.textContent = "C'est noté !";

  resultCard.append(resultName, confirmBtn);
  controls.append(spinBtn, skipBtn, resultCard);

  root.append(fxCanvas, arena, srStatus, controls);
  container.append(root);

  const fxCtx = fxCanvas.getContext('2d');

  // --- Optional Procedural Web Audio (Gentle Wooden / Glass Click) ---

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

  function playPassTick(seatIndex) {
    if (destroyed) return;
    const nowMs = performance.now();
    if (nowMs - lastTickTime < MIN_TICK_INTERVAL_MS) return;
    lastTickTime = nowMs;

    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const baseFreq = 560 + (seatIndex % 4) * 48;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(195, t + 0.028);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.036);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  function playRevealChime() {
    if (!isSoundEnabled || destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const notes = [523.25, 659.25]; // C5 -> E5 soft celebratory glass clink
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + idx * 0.075;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.065, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // Ignore Web Audio errors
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

        p.vy += 410 * dt;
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

  function spawnWinnerConfetti() {
    if (prefersReducedMotion || destroyed) return;

    const winnerSeatEl = seatEls[safeWinnerIndex];
    const seatRect = winnerSeatEl
      ? winnerSeatEl.getBoundingClientRect()
      : arena.getBoundingClientRect();
    const arenaRect = arena.getBoundingClientRect();

    const originX =
      (seatRect.left + seatRect.width / 2 + (arenaRect.left + arenaRect.width / 2)) / 2;
    const originY =
      (seatRect.top + seatRect.height / 2 + (arenaRect.top + arenaRect.height / 2)) / 2;

    for (let i = 0; i < 48; i += 1) {
      const angle = (Math.PI * 2 * i) / 48 + (Math.random() - 0.5) * 0.35;
      const speed = 110 + Math.random() * 230;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 18,
        y: originY + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 110,
        w: 6 + Math.random() * 4.5,
        h: 4 + Math.random() * 3.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI,
        vTilt: 5 + Math.random() * 7,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.75,
        outline: color === '#fffdf7',
      });
    }

    startConfettiLoop();
  }

  // --- Bottle Rotation & Sector Highlighting ---

  function applyBottleRotation(deg) {
    currentAngle = deg;
    bottleRotor.style.transform = `rotate(${deg.toFixed(3)}deg)`;
  }

  function updatePassingHighlight(deg, withAudio) {
    const norm = normalizeDeg(deg);
    const sectorSize = 360 / seatCount;
    const closestIdx = Math.round(norm / sectorSize) % seatCount;

    if (closestIdx !== lastPassedSeat) {
      if (lastPassedSeat >= 0 && seatEls[lastPassedSeat]) {
        seatEls[lastPassedSeat].classList.remove('is-passing');
      }
      lastPassedSeat = closestIdx;
      if (seatEls[closestIdx]) {
        seatEls[closestIdx].classList.add('is-passing');
      }
      if (withAudio) {
        playPassTick(closestIdx);
      }
    }
  }

  function clearPassingHighlights() {
    for (const el of seatEls) {
      el.classList.remove('is-passing');
    }
    lastPassedSeat = -1;
  }

  // --- Stop & Reveal Completion ---

  function finalizeReveal({ focusConfirm = false, instant = false } = {}) {
    if (destroyed || isCompleted) return;
    isCompleted = true;
    isSpinning = false;
    activePointerId = null;

    if (spinRafId) {
      window.cancelAnimationFrame(spinRafId);
      spinRafId = 0;
    }

    bottleWrap.classList.remove('is-idle');
    bottleWrap.classList.add('is-locked');
    bottleWrap.setAttribute('aria-disabled', 'true');

    if (instant) {
      applyBottleRotation(targetAngleDeg);
    }

    clearPassingHighlights();
    seatEls.forEach((el, idx) => {
      if (idx === safeWinnerIndex) {
        el.classList.add('is-winner');
      } else {
        el.classList.add('is-dimmed');
      }
    });

    spinBtn.hidden = true;
    skipBtn.hidden = true;
    resultCard.hidden = false;

    pulseHaptic([12, 28, 16]);
    playRevealChime();

    if (!instant) {
      spawnWinnerConfetti();
    }

    srStatus.textContent = `La Mordue s’est arrêtée ! C’est tombé sur ${target.displayName}.`;

    if (focusConfirm) {
      confirmBtn.focus();
    }
  }

  // --- Spin Physics Engine (Wind-up + easeOutQuint Deceleration) ---

  /**
   * Launches the bottle spin toward `targetAngleDeg` with exact modular alignment.
   * @param {{ direction?: 1 | -1, withWindup?: boolean, extraSpeed?: boolean }} [options]
   */
  function launchSpin({
    direction = 1,
    withWindup = true,
    extraSpeed = false,
  } = {}) {
    if (destroyed || isSpinning || isCompleted) return;

    ensureAudioContext();
    bottleWrap.classList.remove('is-idle');

    if (prefersReducedMotion) {
      finalizeReveal({ focusConfirm: true, instant: true });
      return;
    }

    isSpinning = true;
    bottleWrap.classList.add('is-locked');
    spinBtn.disabled = true;
    spinBtn.textContent = 'Ça tourne…';
    pulseHaptic(5);

    const startAngle = currentAngle;
    const windupEndAngle = withWindup
      ? startAngle - direction * WINDUP_ANGLE_DEG
      : startAngle;

    // Strictly bounded organic jitter (±2.6°) so cap points cleanly at winner
    const safeJitter = (Math.random() * 2 - 1) * 2.6;
    const desiredMod = normalizeDeg(targetAngleDeg + safeJitter);

    // 5 to 7 full revolutions (6 to 7 on brisk flicks)
    const minTurns = extraSpeed ? 6 : 5;
    const fullTurns = minTurns + Math.floor(Math.random() * (8 - minTurns));

    const launchMod = normalizeDeg(windupEndAngle);
    const deltaToTarget =
      direction === 1
        ? normalizeDeg(desiredMod - launchMod)
        : normalizeDeg(launchMod - desiredMod);

    const finalAngle =
      direction === 1
        ? windupEndAngle + fullTurns * 360 + deltaToTarget
        : windupEndAngle - (fullTurns * 360 + deltaToTarget);

    // Randomized suspenseful duration: 4.4s to 5.2s
    const spinDurationMs = 4400 + Math.random() * 800;
    const windupDurationMs = withWindup ? WINDUP_DURATION_MS : 0;
    const animationStart = performance.now();

    const step = (now) => {
      if (destroyed || isCompleted) {
        spinRafId = 0;
        return;
      }

      const elapsed = now - animationStart;

      if (windupDurationMs > 0 && elapsed < windupDurationMs) {
        const u = elapsed / windupDurationMs;
        const easedWindup = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const angle = startAngle + (windupEndAngle - startAngle) * easedWindup;
        applyBottleRotation(angle);
        spinRafId = window.requestAnimationFrame(step);
        return;
      }

      const spinElapsed = Math.max(0, elapsed - windupDurationMs);
      const t = Math.min(1, spinElapsed / spinDurationMs);
      // Fast launch -> dramatic slow crawl at the end (easeOutQuint)
      const eased = 1 - Math.pow(1 - t, 5);
      const angle = windupEndAngle + (finalAngle - windupEndAngle) * eased;

      applyBottleRotation(angle);
      updatePassingHighlight(angle, true);

      if (t < 1) {
        spinRafId = window.requestAnimationFrame(step);
      } else {
        spinRafId = 0;
        applyBottleRotation(finalAngle);
        const settleTimer = window.setTimeout(() => {
          activeTimers.delete(settleTimer);
          finalizeReveal({ focusConfirm: false, instant: false });
        }, 120);
        activeTimers.add(settleTimer);
      }
    };

    spinRafId = window.requestAnimationFrame(step);
  }

  // --- Pointer Events on Bottle (Tap or Directional Flick) ---

  function getPointerAngleDeg(event) {
    const rect = arena.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(event.clientY - cy, event.clientX - cx);
    return normalizeDeg((rad * 180) / Math.PI + 90);
  }

  bottleWrap.addEventListener(
    'pointerdown',
    (event) => {
      if (destroyed || isSpinning || isCompleted) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      event.preventDefault();
      ensureAudioContext();

      activePointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragStartTime = performance.now();
      lastPtrAngle = getPointerAngleDeg(event);
      accumulatedDragDeg = 0;
      lastSignedDelta = 0;

      bottleWrap.classList.remove('is-idle');

      try {
        bottleWrap.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    },
    { signal }
  );

  bottleWrap.addEventListener(
    'pointermove',
    (event) => {
      if (
        destroyed ||
        isSpinning ||
        isCompleted ||
        event.pointerId !== activePointerId
      ) {
        return;
      }

      event.preventDefault();

      const rect = arena.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const distFromCenter = Math.hypot(event.clientX - cx, event.clientY - cy);

      let delta = 0;
      if (distFromCenter > 18) {
        const ptrAngle = getPointerAngleDeg(event);
        delta = shortestAngleDelta(lastPtrAngle, ptrAngle);
        lastPtrAngle = ptrAngle;
      } else {
        delta = (event.clientX - dragStartX) * 0.25;
      }

      accumulatedDragDeg += delta;
      if (Math.abs(delta) > 0.35) {
        lastSignedDelta = delta;
      }

      const previewTilt = Math.max(-28, Math.min(28, accumulatedDragDeg * 0.5));
      applyBottleRotation(previewTilt);
    },
    { signal }
  );

  const handleBottlePointerEnd = (event) => {
    if (destroyed || event.pointerId !== activePointerId) return;

    try {
      if (bottleWrap.hasPointerCapture?.(event.pointerId)) {
        bottleWrap.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    activePointerId = null;
    if (isSpinning || isCompleted) return;

    const dx = event.clientX - dragStartX;
    const dy = event.clientY - dragStartY;
    const movedDist = Math.hypot(dx, dy);
    const dragMs = Math.max(16, performance.now() - dragStartTime);

    if (movedDist >= 10) {
      let direction = 1;
      if (Math.abs(lastSignedDelta) > 0.5) {
        direction = lastSignedDelta >= 0 ? 1 : -1;
      } else if (Math.abs(accumulatedDragDeg) > 2) {
        direction = accumulatedDragDeg >= 0 ? 1 : -1;
      } else {
        direction = dx >= 0 ? 1 : -1;
      }

      const velocity = movedDist / dragMs;
      launchSpin({
        direction,
        withWindup: false,
        extraSpeed: velocity > 0.45,
      });
    } else {
      launchSpin({ direction: 1, withWindup: true, extraSpeed: false });
    }
  };

  bottleWrap.addEventListener('pointerup', handleBottlePointerEnd, { signal });
  bottleWrap.addEventListener('pointercancel', handleBottlePointerEnd, { signal });

  // Keyboard support on the bottle itself
  bottleWrap.addEventListener(
    'keydown',
    (event) => {
      if (destroyed || isSpinning || isCompleted) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        launchSpin({ direction: 1, withWindup: true, extraSpeed: false });
      }
    },
    { signal }
  );

  // --- Button & Utility Listeners ---

  spinBtn.addEventListener(
    'click',
    () => {
      launchSpin({ direction: 1, withWindup: true, extraSpeed: false });
    },
    { signal }
  );

  skipBtn.addEventListener(
    'click',
    () => {
      finalizeReveal({ focusConfirm: true, instant: true });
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

  // --- Strict Cleanup Contract ---
  return () => {
    destroyed = true;
    abortController.abort();

    if (spinRafId) {
      window.cancelAnimationFrame(spinRafId);
      spinRafId = 0;
    }

    if (fxRafId) {
      window.cancelAnimationFrame(fxRafId);
      fxRafId = 0;
    }

    for (const timerId of activeTimers) {
      window.clearTimeout(timerId);
    }
    activeTimers.clear();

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
