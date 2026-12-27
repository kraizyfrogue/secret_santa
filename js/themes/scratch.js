/**
 * Eva's Theme: Vintage French Astrology Scratch Card — Cancer ("Ticket à gratter").
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, onReveal }) -> () => void
 *
 * Features:
 *   - Full-viewport flat matte midnight-indigo backdrop (#162033) with zero header clutter
 *   - Vintage engraved French astrology print card: moon phases, inked crab emblem,
 *     connected Cancer constellation stars, and custom SVG Cancer glyph (♋)
 *   - Guaranteed 100% opaque brushed moonlight-silver foil (#bcc4d2) on HiDPI <canvas>
 *     layered strictly at z-index: 3 above the z-index: 1 reveal layer
 *   - Layout guard via requestAnimationFrame + ResizeObserver so target.displayName
 *     stays hidden until non-zero opaque foil paint completes
 *   - Smooth Pointer Events + setPointerCapture + touch-action: none + stippled brush edge
 *   - Throttled sampled getImageData progress tracking (>= 52% threshold, ultra-minimal % readout)
 *   - Silver foil crumbs + flat hand-cut paper confetti + fallback link + strict cleanup
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const SCRATCH_THRESHOLD = 52;
const CHECK_THROTTLE_MS = 140;
const CRUMB_THROTTLE_MS = 38;
const MAX_FOIL_CRUMBS = 45;
const CONFETTI_PALETTE = Object.freeze([
  '#d9b56c', // champagne ochre
  '#f4ebd6', // aged cream
  '#c7cdd9', // antique silver
  '#2b4f8c', // celestial indigo blue
  '#fbf6e9', // warm ivory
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
    // Ignore unsupported / blocked vibration calls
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
 * Creates a moon-phase ornament SVG (crescent + quarter/full moon phases).
 * @param {'left' | 'right'} side
 * @returns {SVGSVGElement}
 */
function createMoonPhasesSvg(side) {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 68 22',
    class: 'theme-scratch__moons-svg',
    'aria-hidden': 'true',
  });

  if (side === 'left') {
    svg.append(
      createSvgEl('path', {
        d: 'M12 4 A7 7 0 1 0 12 18 A4.8 7 0 1 1 12 4 Z',
        fill: '#d9b56c',
        stroke: '#162033',
        'stroke-width': 1.2,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('circle', {
        cx: 33,
        cy: 11,
        r: 6.5,
        fill: '#f4ebd6',
        stroke: '#162033',
        'stroke-width': 1.2,
      }),
      createSvgEl('path', {
        d: 'M33 4.5 A6.5 6.5 0 0 0 33 17.5 Z',
        fill: '#162033',
      }),
      createSvgEl('circle', {
        cx: 54,
        cy: 11,
        r: 6.5,
        fill: '#d9b56c',
        stroke: '#162033',
        'stroke-width': 1.2,
      }),
      createSvgEl('circle', {
        cx: 54,
        cy: 11,
        r: 4,
        fill: 'none',
        stroke: '#162033',
        'stroke-width': 0.7,
        'stroke-dasharray': '2 1.8',
      })
    );
  } else {
    svg.append(
      createSvgEl('circle', {
        cx: 14,
        cy: 11,
        r: 6.5,
        fill: '#d9b56c',
        stroke: '#162033',
        'stroke-width': 1.2,
      }),
      createSvgEl('circle', {
        cx: 14,
        cy: 11,
        r: 4,
        fill: 'none',
        stroke: '#162033',
        'stroke-width': 0.7,
        'stroke-dasharray': '2 1.8',
      }),
      createSvgEl('circle', {
        cx: 35,
        cy: 11,
        r: 6.5,
        fill: '#f4ebd6',
        stroke: '#162033',
        'stroke-width': 1.2,
      }),
      createSvgEl('path', {
        d: 'M35 4.5 A6.5 6.5 0 0 1 35 17.5 Z',
        fill: '#162033',
      }),
      createSvgEl('path', {
        d: 'M56 4 A7 7 0 1 1 56 18 A4.8 7 0 1 0 56 4 Z',
        fill: '#d9b56c',
        stroke: '#162033',
        'stroke-width': 1.2,
        'stroke-linejoin': 'round',
      })
    );
  }

  return svg;
}

/**
 * Creates a refined vintage inked French almanac crab emblem SVG.
 * @returns {SVGSVGElement}
 */
function createInkedCrabSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 80 58',
    class: 'theme-scratch__crab-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M40 3 L41.5 7.5 L46 9 L41.5 10.5 L40 15 L38.5 10.5 L34 9 L38.5 7.5 Z',
      fill: '#d9b56c',
      stroke: '#162033',
      'stroke-width': 0.9,
      'stroke-linejoin': 'round',
    })
  );

  const legs = [
    'M25 32 C17 29 11 31 7 35',
    'M24 37 C15 37 9 40 6 45',
    'M26 42 C19 45 14 49 12 54',
    'M55 32 C63 29 69 31 73 35',
    'M56 37 C65 37 71 40 74 45',
    'M54 42 C61 45 66 49 68 54',
  ];
  for (const d of legs) {
    svg.append(
      createSvgEl('path', {
        d,
        fill: 'none',
        stroke: '#162033',
        'stroke-width': 1.7,
        'stroke-linecap': 'round',
      })
    );
  }

  svg.append(
    createSvgEl('path', {
      d: 'M28 28 C21 23 18 17 22 11',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
    }),
    createSvgEl('path', {
      d: 'M22 11 C18 6 24 3 29 7 C26 9 25 11 28 13 C25 15 21 15 22 11 Z',
      fill: '#d9b56c',
      stroke: '#162033',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M52 28 C59 23 62 17 58 11',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
    }),
    createSvgEl('path', {
      d: 'M58 11 C62 6 56 3 51 7 C54 9 55 11 52 13 C55 15 59 15 58 11 Z',
      fill: '#d9b56c',
      stroke: '#162033',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('line', {
      x1: 35,
      y1: 24,
      x2: 33.5,
      y2: 20,
      stroke: '#162033',
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
    }),
    createSvgEl('line', {
      x1: 45,
      y1: 24,
      x2: 46.5,
      y2: 20,
      stroke: '#162033',
      'stroke-width': 1.4,
      'stroke-linecap': 'round',
    }),
    createSvgEl('circle', { cx: 33.5, cy: 19.5, r: 1.5, fill: '#162033' }),
    createSvgEl('circle', { cx: 46.5, cy: 19.5, r: 1.5, fill: '#162033' }),
    createSvgEl('path', {
      d: 'M40 23 C51 23 58 29 56 38 C54 45 48 48 40 48 C32 48 26 45 24 38 C22 29 29 23 40 23 Z',
      fill: '#c7cdd9',
      stroke: '#162033',
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M32 30 Q40 26 48 30 M30 36 Q40 40 50 36 M35 43 Q40 45 45 43',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1,
      'stroke-linecap': 'round',
      opacity: 0.7,
    }),
    createSvgEl('circle', {
      cx: 40,
      cy: 34,
      r: 2.3,
      fill: '#d9b56c',
      stroke: '#162033',
      'stroke-width': 1,
    })
  );

  return svg;
}

/**
 * Creates the authentic connected Cancer constellation star map SVG.
 * @returns {SVGSVGElement}
 */
function createCancerConstellationSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 76 42',
    class: 'theme-scratch__constellation-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M24 6 L35 16 L40 26 L64 34 M40 26 L12 35',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.15,
      'stroke-dasharray': '2.5 2',
      'stroke-linecap': 'round',
    }),
    createSvgEl('circle', { cx: 33, cy: 21, r: 0.9, fill: '#d9b56c' }),
    createSvgEl('circle', { cx: 31, cy: 23, r: 0.8, fill: '#162033', opacity: 0.55 }),
    createSvgEl('circle', { cx: 35, cy: 23.5, r: 0.8, fill: '#162033', opacity: 0.55 })
  );

  const stars = [
    { x: 24, y: 6, r: 2.4, fill: '#d9b56c' },
    { x: 35, y: 16, r: 2.2, fill: '#162033' },
    { x: 40, y: 26, r: 2.8, fill: '#d9b56c' },
    { x: 64, y: 34, r: 2.4, fill: '#162033' },
    { x: 12, y: 35, r: 2.6, fill: '#d9b56c' },
  ];

  for (const st of stars) {
    svg.append(
      createSvgEl('circle', {
        cx: st.x,
        cy: st.y,
        r: st.r,
        fill: st.fill,
        stroke: '#162033',
        'stroke-width': 1,
      })
    );
  }

  return svg;
}

/**
 * Creates a crisp vector Cancer zodiac glyph (♋) SVG — avoids OS purple emoji rendering.
 * @returns {SVGSVGElement}
 */
function createCancerGlyphSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 38 28',
    class: 'theme-scratch__glyph-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('circle', {
      cx: 11.5,
      cy: 10.5,
      r: 4.8,
      fill: '#d9b56c',
      stroke: '#162033',
      'stroke-width': 1.8,
    }),
    createSvgEl('path', {
      d: 'M11.5 5.7 C18.5 4.2 26.5 6.8 32 12',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
    }),
    createSvgEl('circle', {
      cx: 26.5,
      cy: 17.5,
      r: 4.8,
      fill: '#c7cdd9',
      stroke: '#162033',
      'stroke-width': 1.8,
    }),
    createSvgEl('path', {
      d: 'M26.5 22.3 C19.5 23.8 11.5 21.2 6 16',
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.9,
      'stroke-linecap': 'round',
    })
  );

  return svg;
}

/**
 * Creates the crisp astrological star border framing `target.displayName` underneath the foil.
 * @returns {SVGSVGElement}
 */
function createRevealStarBorderSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 320 176',
    preserveAspectRatio: 'none',
    class: 'theme-scratch__reveal-border-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('rect', {
      x: 7,
      y: 7,
      width: 306,
      height: 162,
      rx: 2,
      fill: 'none',
      stroke: '#162033',
      'stroke-width': 1.2,
    }),
    createSvgEl('rect', {
      x: 12,
      y: 12,
      width: 296,
      height: 152,
      rx: 1,
      fill: 'none',
      stroke: '#d9b56c',
      'stroke-width': 1.2,
      'stroke-dasharray': '4 3',
    })
  );

  const corners = [
    [22, 22],
    [298, 22],
    [22, 154],
    [298, 154],
  ];
  for (const [cx, cy] of corners) {
    svg.append(
      createSvgEl('path', {
        d: `M${cx} ${cy - 7} L${cx + 2} ${cy - 2} L${cx + 7} ${cy} L${cx + 2} ${cy + 2} L${cx} ${cy + 7} L${cx - 2} ${cy + 2} L${cx - 7} ${cy} L${cx - 2} ${cy - 2} Z`,
        fill: '#d9b56c',
        stroke: '#162033',
        'stroke-width': 1,
        'stroke-linejoin': 'round',
      })
    );
  }

  svg.append(
    createSvgEl('path', {
      d: 'M160 15 A5 5 0 1 0 160 25 A3.5 5 0 1 1 160 15 Z',
      fill: '#162033',
      opacity: 0.72,
    }),
    createSvgEl('path', {
      d: 'M160 151 A5 5 0 1 1 160 161 A3.5 5 0 1 0 160 151 Z',
      fill: '#162033',
      opacity: 0.72,
    })
  );

  return svg;
}

/**
 * Draws the guaranteed 100% opaque brushed moonlight-silver engraved foil onto `<canvas>`:
 * solid base coat (#bcc4d2) first, then brushed sheen, fine grain, Cancer constellation lines,
 * crescent/moon stars, vector Cancer glyph (`♋`), and minimal `"Gratte"` prompt.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width  CSS width
 * @param {number} height CSS height
 */
function drawFoilSurface(ctx, width, height) {
  ctx.save();

  // 1. Guaranteed 100% solid opaque base coat first
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#bcc4d2';
  ctx.fillRect(0, 0, width, height);

  // 2. Brushed diagonal moonlight-silver metallic sheen lines
  ctx.lineWidth = 1;
  for (let i = -height; i < width + height; i += 5) {
    ctx.strokeStyle =
      i % 10 === 0 ? 'rgba(251, 246, 233, 0.34)' : 'rgba(22, 32, 51, 0.065)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - height * 0.52, height);
    ctx.stroke();
  }

  // 3. Deterministic silver engraving grain / fine speckles
  let seed = 692027;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 340; i += 1) {
    const sx = nextRand() * width;
    const sy = nextRand() * height;
    const size = 1 + nextRand() * 1.3;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(251, 246, 233, 0.45)' : 'rgba(22, 32, 51, 0.13)';
    ctx.fillRect(sx, sy, size, size);
  }

  // 4. Inner engraved almanac silver border
  ctx.strokeStyle = 'rgba(22, 32, 51, 0.32)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(8, 8, Math.max(0, width - 16), Math.max(0, height - 16));

  ctx.strokeStyle = 'rgba(22, 32, 51, 0.18)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(13, 13, Math.max(0, width - 26), Math.max(0, height - 26));
  ctx.setLineDash([]);

  // 5. Faint engraved Cancer constellation lines on left & crescent/stars on right
  const cPts = [
    [width * 0.14, height * 0.24],
    [width * 0.22, height * 0.44],
    [width * 0.25, height * 0.62],
    [width * 0.37, height * 0.78],
  ];
  const branchPt = [width * 0.11, height * 0.79];

  ctx.strokeStyle = 'rgba(22, 32, 51, 0.22)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(cPts[0][0], cPts[0][1]);
  ctx.lineTo(cPts[1][0], cPts[1][1]);
  ctx.lineTo(cPts[2][0], cPts[2][1]);
  ctx.lineTo(cPts[3][0], cPts[3][1]);
  ctx.moveTo(cPts[2][0], cPts[2][1]);
  ctx.lineTo(branchPt[0], branchPt[1]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(22, 32, 51, 0.36)';
  for (const [px, py] of [...cPts, branchPt]) {
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const moonX = width * 0.83;
  const moonY = height * 0.36;
  ctx.save();
  ctx.strokeStyle = 'rgba(22, 32, 51, 0.32)';
  ctx.fillStyle = 'rgba(251, 246, 233, 0.28)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 11, -Math.PI * 0.42, Math.PI * 0.42, true);
  ctx.quadraticCurveTo(moonX - 3, moonY, moonX + 2.8, moonY - 10.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const drawMiniStar = (cx, cy, r) => {
    const rIn = r * 0.32;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + rIn, cy - rIn);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + rIn, cy + rIn);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - rIn, cy + rIn);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - rIn, cy - rIn);
    ctx.closePath();
    ctx.fill();
  };

  ctx.fillStyle = 'rgba(22, 32, 51, 0.34)';
  drawMiniStar(width * 0.78, height * 0.72, 6);
  drawMiniStar(width * 0.88, height * 0.62, 4.2);
  drawMiniStar(width * 0.24, height * 0.22, 4.4);
  drawMiniStar(width * 0.72, height * 0.24, 4);

  // 6. Engraved Vector Cancer Zodiac Glyph (♋) Above the Prompt
  const centerX = width / 2;
  const centerY = height / 2;
  const glyphY = centerY - 19;

  ctx.strokeStyle = 'rgba(22, 32, 51, 0.62)';
  ctx.lineWidth = 1.85;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.arc(centerX - 8.5, glyphY - 3.5, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centerX - 8.5, glyphY - 8.1);
  ctx.quadraticCurveTo(centerX + 4, glyphY - 9.2, centerX + 12.5, glyphY - 2.2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX + 8.5, glyphY + 3.5, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(centerX + 8.5, glyphY + 8.1);
  ctx.quadraticCurveTo(centerX - 4, glyphY + 9.2, centerX - 12.5, glyphY + 2.2);
  ctx.stroke();

  // 7. Minimal Engraved Prompt: "Gratte"
  ctx.fillStyle = 'rgba(22, 32, 51, 0.82)';
  ctx.font = '700 18px "Courier Prime", "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Gratte', centerX, centerY + 18);

  ctx.fillStyle = 'rgba(22, 32, 51, 0.45)';
  ctx.beginPath();
  ctx.arc(centerX - 46, centerY + 18, 2, 0, Math.PI * 2);
  ctx.arc(centerX + 46, centerY + 18, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders Eva's vintage French astrology (Cancer) scratch-off card theme.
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
  let initRafId = 0;
  let fxRafId = 0;
  let isCompleted = false;
  let isFoilPainted = false;
  let hasStartedScratching = false;
  let activePointerId = null;
  let lastPoint = null;
  let lastCheckTime = 0;
  let lastCrumbTime = 0;
  let lastProgressPct = 0;
  let canvasCssWidth = 0;
  let canvasCssHeight = 0;
  let canvasDpr = 1;
  let invMatrix = { a: 1, b: 0, c: 0, d: 1 };

  /** @type {ResizeObserver | null} */
  let resizeObserver = null;

  /** @type {Array<{ kind: 'crumb' | 'confetti', x: number, y: number, vx: number, vy: number, w: number, h: number, color: string, rot: number, vRot: number, tilt: number, vTilt: number, life: number, maxLife: number, outline: boolean }>} */
  const particles = [];

  // --- Build Scoped Minimal Astro DOM Tree (100% safe textContent / createElement) ---
  const root = document.createElement('div');
  root.className = 'theme-scratch';

  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'theme-scratch__fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');

  const ticket = document.createElement('article');
  ticket.className = 'theme-scratch__ticket';
  ticket.setAttribute('aria-label', 'Carte astrologique Cancer à gratter');

  const plate = document.createElement('div');
  plate.className = 'theme-scratch__plate';

  // Top Astro Ornament: Moon Phases + Inked Crab Emblem
  const astroTop = document.createElement('div');
  astroTop.className = 'theme-scratch__astro-top';

  const crabMedallion = document.createElement('div');
  crabMedallion.className = 'theme-scratch__crab-medallion';
  crabMedallion.append(createInkedCrabSvg());

  astroTop.append(
    createMoonPhasesSvg('left'),
    crabMedallion,
    createMoonPhasesSvg('right')
  );

  // Scratch Reveal Window (Starts WITHOUT `is-foil-ready` so name is hidden before frame 1 paint)
  const scratchWindow = document.createElement('div');
  scratchWindow.className = 'theme-scratch__window';

  const revealLayer = document.createElement('div');
  revealLayer.className = 'theme-scratch__reveal-layer';

  const targetNameEl = document.createElement('p');
  targetNameEl.className = 'theme-scratch__target-name';
  targetNameEl.textContent = target.displayName;

  revealLayer.append(createRevealStarBorderSvg(), targetNameEl);

  const scratchCanvas = document.createElement('canvas');
  scratchCanvas.className = 'theme-scratch__canvas';
  scratchCanvas.setAttribute('role', 'img');
  scratchCanvas.setAttribute(
    'aria-label',
    'Zone argentée gravée à gratter pour révéler le prénom caché'
  );

  scratchWindow.append(revealLayer, scratchCanvas);

  // Bottom Astro Ornament: Cancer Constellation + Ultra-Minimal % + Cancer Glyph ♋
  const astroBottom = document.createElement('div');
  astroBottom.className = 'theme-scratch__astro-bottom';

  const meter = document.createElement('div');
  meter.className = 'theme-scratch__meter';

  const meterText = document.createElement('span');
  meterText.className = 'theme-scratch__meter-text';
  meterText.textContent = '0%';

  const meterTrack = document.createElement('div');
  meterTrack.className = 'theme-scratch__meter-track';
  meterTrack.setAttribute('aria-hidden', 'true');

  const meterFill = document.createElement('div');
  meterFill.className = 'theme-scratch__meter-fill';
  meterTrack.append(meterFill);

  meter.append(meterText, meterTrack);

  const glyphBox = document.createElement('div');
  glyphBox.className = 'theme-scratch__glyph-box';
  glyphBox.append(createCancerGlyphSvg());

  astroBottom.append(createCancerConstellationSvg(), meter, glyphBox);

  plate.append(astroTop, scratchWindow, astroBottom);
  ticket.append(plate);

  // Accessible status announcer
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Footer controls (fallback link + post-reveal confirm button)
  const footer = document.createElement('div');
  footer.className = 'theme-scratch__footer';

  const fallbackBtn = document.createElement('button');
  fallbackBtn.type = 'button';
  fallbackBtn.className = 'theme-scratch__fallback-btn';
  fallbackBtn.textContent = 'Gratter ne marche pas ? Révéler directement';

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn theme-scratch__confirm-btn';
  confirmBtn.textContent = "C'est noté !";
  confirmBtn.hidden = true;

  footer.append(fallbackBtn, confirmBtn);
  root.append(fxCanvas, ticket, srStatus, footer);
  container.append(root);

  const scratchCtx = scratchCanvas.getContext('2d', {
    willReadFrequently: true,
  });
  const fxCtx = fxCanvas.getContext('2d');

  // --- Helpers: Rotation Matrix, HiDPI Sizing & Progress ---

  function refreshInverseTicketMatrix() {
    const computed = window.getComputedStyle(ticket).transform;
    if (!computed || computed === 'none') {
      invMatrix = { a: 1, b: 0, c: 0, d: 1 };
      return;
    }

    const match = computed.match(/^matrix\(([^)]+)\)$/);
    if (!match) {
      invMatrix = { a: 1, b: 0, c: 0, d: 1 };
      return;
    }

    const parts = match[1].split(',').map((n) => Number.parseFloat(n.trim()));
    if (parts.length >= 4 && parts.every(Number.isFinite)) {
      const [a, b, c, d] = parts;
      const det = a * d - b * c || 1;
      invMatrix = {
        a: d / det,
        b: -b / det,
        c: -c / det,
        d: a / det,
      };
    }
  }

  /**
   * Maps viewport pointer coordinates cleanly into unrotated local canvas CSS pixels.
   * @param {PointerEvent} event
   */
  function getLocalCanvasPoint(event) {
    const rect = scratchCanvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = event.clientX - cx;
    const dy = event.clientY - cy;

    const x = invMatrix.a * dx + invMatrix.c * dy + canvasCssWidth / 2;
    const y = invMatrix.b * dx + invMatrix.d * dy + canvasCssHeight / 2;
    return { x, y };
  }

  function resizeFxCanvas() {
    if (!fxCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    fxCanvas.width = Math.round(w * dpr);
    fxCanvas.height = Math.round(h * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Sizes and paints the opaque foil canvas, guarding against zero layout rects.
   * Unhides the reveal layer underneath ONLY after opaque paint succeeds.
   * @param {{ preserveExisting?: boolean }} [options]
   * @returns {boolean}
   */
  function setupScratchCanvas({ preserveExisting = false } = {}) {
    if (destroyed || !scratchCtx || isCompleted) return false;

    const rect = scratchWindow.getBoundingClientRect();
    const nextW = scratchWindow.clientWidth;
    const nextH = scratchWindow.clientHeight;

    if (rect.width === 0 || rect.height === 0 || nextW < 10 || nextH < 10) {
      return false;
    }

    // Ignore negligible mobile address-bar jitter once already painted
    if (
      preserveExisting &&
      isFoilPainted &&
      Math.abs(nextW - canvasCssWidth) < 3 &&
      Math.abs(nextH - canvasCssHeight) < 3
    ) {
      refreshInverseTicketMatrix();
      return true;
    }

    let snapshot = null;
    if (
      preserveExisting &&
      isFoilPainted &&
      hasStartedScratching &&
      scratchCanvas.width > 0 &&
      scratchCanvas.height > 0
    ) {
      snapshot = document.createElement('canvas');
      snapshot.width = scratchCanvas.width;
      snapshot.height = scratchCanvas.height;
      const snapCtx = snapshot.getContext('2d');
      if (snapCtx) {
        snapCtx.drawImage(scratchCanvas, 0, 0);
      }
    }

    canvasCssWidth = nextW;
    canvasCssHeight = nextH;
    canvasDpr = Math.min(window.devicePixelRatio || 1, 2);

    const pixelW = Math.round(canvasCssWidth * canvasDpr);
    const pixelH = Math.round(canvasCssHeight * canvasDpr);
    if (pixelW <= 0 || pixelH <= 0) {
      return false;
    }

    scratchCanvas.width = pixelW;
    scratchCanvas.height = pixelH;
    scratchCanvas.classList.remove('is-cleared');
    scratchCanvas.style.opacity = '';
    scratchCtx.setTransform(canvasDpr, 0, 0, canvasDpr, 0, 0);

    if (snapshot) {
      scratchCtx.globalCompositeOperation = 'source-over';
      scratchCtx.globalAlpha = 1;
      scratchCtx.clearRect(0, 0, canvasCssWidth, canvasCssHeight);
      scratchCtx.drawImage(snapshot, 0, 0, canvasCssWidth, canvasCssHeight);
    } else {
      drawFoilSurface(scratchCtx, canvasCssWidth, canvasCssHeight);
    }

    isFoilPainted = true;
    refreshInverseTicketMatrix();

    // Only now that the opaque z-index: 3 foil is painted do we allow the z-index: 1 name beneath it to become visible
    scratchWindow.classList.add('is-foil-ready');
    return true;
  }

  function updateProgressUI(pct) {
    const clamped = Math.max(lastProgressPct, Math.min(100, Math.round(pct)));
    lastProgressPct = clamped;
    meterText.textContent = `${clamped}%`;
    const visualBar = isCompleted
      ? 100
      : Math.min(100, Math.round((clamped / SCRATCH_THRESHOLD) * 100));
    meterFill.style.width = `${visualBar}%`;
  }

  /**
   * Samples every 5th pixel to compute cleared foil percentage fast on mobile.
   * @returns {number}
   */
  function computeScratchedPercent() {
    if (!scratchCtx || scratchCanvas.width === 0 || scratchCanvas.height === 0) {
      return 0;
    }

    const { width, height } = scratchCanvas;
    const imageData = scratchCtx.getImageData(0, 0, width, height).data;
    const stride = 5;
    let totalSampled = 0;
    let clearedCount = 0;

    for (let y = 0; y < height; y += stride) {
      const rowOffset = y * width * 4;
      for (let x = 0; x < width; x += stride) {
        const alpha = imageData[rowOffset + x * 4 + 3];
        totalSampled += 1;
        if (alpha < 128) {
          clearedCount += 1;
        }
      }
    }

    return totalSampled > 0 ? (clearedCount / totalSampled) * 100 : 0;
  }

  // --- Lightweight Particle Engine (Silver Foil Crumbs + Flat Paper Confetti) ---

  function ensureFxLoopRunning() {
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

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life += dt;

        if (p.life >= p.maxLife || p.y > viewH + 24) {
          particles.splice(i, 1);
          continue;
        }

        if (p.kind === 'crumb') {
          p.vy += 320 * dt;
          p.vx *= 0.96;
        } else {
          p.vy += 420 * dt;
          p.vx *= 0.985;
          p.tilt += p.vTilt * dt;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        const progress = p.life / p.maxLife;
        const alpha = progress > 0.7 ? Math.max(0, 1 - (progress - 0.7) / 0.3) : 1;

        fxCtx.save();
        fxCtx.globalAlpha = alpha;
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rot);

        const scaleY = p.kind === 'confetti' ? Math.max(0.22, Math.abs(Math.cos(p.tilt))) : 1;
        fxCtx.scale(1, scaleY);

        fxCtx.fillStyle = p.color;
        fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);

        if (p.outline) {
          fxCtx.strokeStyle = '#162033';
          fxCtx.lineWidth = 0.8;
          fxCtx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }

        fxCtx.restore();
      }

      if (particles.length > 0) {
        fxRafId = window.requestAnimationFrame(tick);
      } else {
        fxCtx.clearRect(0, 0, viewW, viewH);
        fxRafId = 0;
      }
    };

    fxRafId = window.requestAnimationFrame(tick);
  }

  function spawnFoilCrumbs(clientX, clientY) {
    if (prefersReducedMotion || destroyed) return;

    const now = performance.now();
    if (now - lastCrumbTime < CRUMB_THROTTLE_MS) return;
    lastCrumbTime = now;

    let activeCrumbs = 0;
    for (let i = 0; i < particles.length; i += 1) {
      if (particles[i].kind === 'crumb') activeCrumbs += 1;
    }
    if (activeCrumbs >= MAX_FOIL_CRUMBS) return;

    const count = 2 + (Math.random() > 0.5 ? 1 : 0);
    for (let i = 0; i < count; i += 1) {
      particles.push({
        kind: 'crumb',
        x: clientX + (Math.random() - 0.5) * 14,
        y: clientY + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 65,
        vy: -20 - Math.random() * 45,
        w: 2.5 + Math.random() * 2.5,
        h: 2 + Math.random() * 2,
        color: i % 2 === 0 ? '#aeb7c7' : '#e2e6ef',
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 8,
        tilt: 0,
        vTilt: 0,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        outline: false,
      });
    }

    ensureFxLoopRunning();
  }

  function spawnPaperConfetti() {
    if (prefersReducedMotion || destroyed) return;

    const rect = scratchWindow.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    for (let i = 0; i < 54; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.35;
      const speed = 150 + Math.random() * 260;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      particles.push({
        kind: 'confetti',
        x: originX + (Math.random() - 0.5) * (rect.width * 0.45),
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 3.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI,
        vTilt: 5 + Math.random() * 7,
        life: 0,
        maxLife: 1.35 + Math.random() * 0.8,
        outline: color === '#fbf6e9' || color === '#f4ebd6',
      });
    }

    ensureFxLoopRunning();
  }

  // --- Scratch Brush Physics ---

  function scratchStroke(from, to) {
    if (!scratchCtx || !isFoilPainted) return;

    const brushSize = Math.max(
      38,
      Math.min(46, Math.round(canvasCssWidth * 0.135))
    );
    const halfBrush = brushSize / 2;

    scratchCtx.save();
    scratchCtx.globalCompositeOperation = 'destination-out';
    scratchCtx.globalAlpha = 1;
    scratchCtx.lineCap = 'round';
    scratchCtx.lineJoin = 'round';
    scratchCtx.lineWidth = brushSize;

    scratchCtx.beginPath();
    scratchCtx.moveTo(from.x, from.y);
    scratchCtx.lineTo(to.x, to.y);
    scratchCtx.stroke();

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 10));

    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const px = from.x + dx * t;
      const py = from.y + dy * t;
      for (let j = 0; j < 2; j += 1) {
        const angle = Math.random() * Math.PI * 2;
        const offset = halfBrush * (0.72 + Math.random() * 0.32);
        const dabRadius = 2.5 + Math.random() * 3.2;
        scratchCtx.beginPath();
        scratchCtx.arc(
          px + Math.cos(angle) * offset,
          py + Math.sin(angle) * offset,
          dabRadius,
          0,
          Math.PI * 2
        );
        scratchCtx.fill();
      }
    }

    scratchCtx.restore();
  }

  // --- Reveal Completion Flow ---

  function completeReveal({ focusConfirm = false } = {}) {
    if (destroyed || isCompleted) return;
    isCompleted = true;
    activePointerId = null;
    lastPoint = null;

    pulseHaptic([12, 30, 18]);

    // Ensure reveal layer is visible even if user triggers fallback before first paint
    scratchWindow.classList.add('is-foil-ready');
    ticket.classList.add('is-completed');
    scratchCanvas.classList.add('is-cleared');

    meterFill.classList.add('is-complete');
    updateProgressUI(100);
    meterText.textContent = '100%';

    fallbackBtn.hidden = true;
    confirmBtn.hidden = false;

    srStatus.textContent = `Révélé ! Ta cible du Secret Santa est ${target.displayName}.`;
    spawnPaperConfetti();

    const clearTimer = window.setTimeout(() => {
      activeTimers.delete(clearTimer);
      if (!destroyed && scratchCtx) {
        scratchCtx.clearRect(0, 0, canvasCssWidth, canvasCssHeight);
      }
    }, 420);
    activeTimers.add(clearTimer);

    if (focusConfirm) {
      confirmBtn.focus();
    }
  }

  function evaluateScratchProgress(force = false) {
    if (destroyed || isCompleted || !isFoilPainted) return;

    const now = performance.now();
    if (!force && now - lastCheckTime < CHECK_THROTTLE_MS) {
      return;
    }
    lastCheckTime = now;

    const pct = computeScratchedPercent();
    updateProgressUI(pct);

    if (pct >= SCRATCH_THRESHOLD) {
      completeReveal();
    }
  }

  // --- Pointer & Control Event Listeners ---

  scratchCanvas.addEventListener(
    'pointerdown',
    (event) => {
      if (destroyed || isCompleted || !isFoilPainted) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      event.preventDefault();
      activePointerId = event.pointerId;
      try {
        scratchCanvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }

      if (!hasStartedScratching) {
        hasStartedScratching = true;
        pulseHaptic(6);
      }

      const pt = getLocalCanvasPoint(event);
      lastPoint = pt;
      scratchStroke(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
      spawnFoilCrumbs(event.clientX, event.clientY);
      evaluateScratchProgress(false);
    },
    { signal }
  );

  scratchCanvas.addEventListener(
    'pointermove',
    (event) => {
      if (
        destroyed ||
        isCompleted ||
        !isFoilPainted ||
        event.pointerId !== activePointerId
      ) {
        return;
      }

      event.preventDefault();
      const pt = getLocalCanvasPoint(event);
      const from = lastPoint ?? pt;
      scratchStroke(from, pt);
      lastPoint = pt;

      spawnFoilCrumbs(event.clientX, event.clientY);
      evaluateScratchProgress(false);
    },
    { signal }
  );

  const handlePointerEnd = (event) => {
    if (destroyed || event.pointerId !== activePointerId) return;

    try {
      if (scratchCanvas.hasPointerCapture?.(event.pointerId)) {
        scratchCanvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    activePointerId = null;
    lastPoint = null;
    evaluateScratchProgress(true);
  };

  scratchCanvas.addEventListener('pointerup', handlePointerEnd, { signal });
  scratchCanvas.addEventListener('pointercancel', handlePointerEnd, { signal });

  fallbackBtn.addEventListener(
    'click',
    () => {
      completeReveal({ focusConfirm: true });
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

  let resizeTimer = 0;
  const handleResize = () => {
    if (destroyed) return;
    if (resizeTimer) {
      window.clearTimeout(resizeTimer);
      activeTimers.delete(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      activeTimers.delete(resizeTimer);
      resizeTimer = 0;
      if (destroyed) return;
      if (particles.length > 0) {
        resizeFxCanvas();
      }
      if (!isCompleted) {
        setupScratchCanvas({ preserveExisting: isFoilPainted });
      }
    }, 120);
    activeTimers.add(resizeTimer);
  };

  window.addEventListener('resize', handleResize, { signal });
  window.addEventListener('orientationchange', handleResize, { signal });

  // Observe layout readiness reliably (handles delayed/hidden mount sizing too)
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => {
      if (destroyed || isCompleted) return;
      if (!isFoilPainted) {
        setupScratchCanvas({ preserveExisting: false });
      } else {
        handleResize();
      }
    });
    resizeObserver.observe(scratchWindow);
  }

  // Paint opaque foil immediately once layout is ready (anti-flash guarantee)
  let initAttempts = 0;
  const initPaint = () => {
    if (destroyed || isCompleted || isFoilPainted) {
      initRafId = 0;
      return;
    }
    const ready = setupScratchCanvas({ preserveExisting: false });
    if (!ready && initAttempts < 20) {
      initAttempts += 1;
      initRafId = window.requestAnimationFrame(initPaint);
    } else {
      initRafId = 0;
    }
  };
  initRafId = window.requestAnimationFrame(initPaint);

  // --- Strict Cleanup Contract (guarantees pristine reset on "Revoir") ---
  return () => {
    destroyed = true;
    isCompleted = false;
    isFoilPainted = false;
    abortController.abort();

    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }

    if (initRafId) {
      window.cancelAnimationFrame(initRafId);
      initRafId = 0;
    }

    if (fxRafId) {
      window.cancelAnimationFrame(fxRafId);
      fxRafId = 0;
    }

    for (const timerId of activeTimers) {
      window.clearTimeout(timerId);
    }
    activeTimers.clear();

    particles.length = 0;
    container.replaceChildren();
  };
}

export default renderTheme;
