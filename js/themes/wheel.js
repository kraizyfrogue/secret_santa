/**
 * Martin S.'s Theme: Full-Viewport Bicycle Wheel — Stade Brestois 29 ("Roue de la fortune").
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, participants, onReveal }) -> () => void
 *
 * Features:
 *   - Full-screen clean matte monochrome backdrop (#f2eee6) with zero header clutter
 *   - Handcrafted bicycle wheel SVG (viewBox="0 0 360 360") in strict DOM paint order:
 *       1) Outer charcoal rubber tire, tread ticks, red Brest pinstripe & silver alloy rim
 *       2) Opaque painted SB29-inspired wedge <path> slices
 *       3) Subtle low-opacity crossed metallic bicycle spokes (fill="none")
 *       4) Slice divider lines, inner rim ring, Presta valve stem & rim pegs
 *       5) <g class="wheel-labels"> appended LAST with explicit high-contrast SVG <text> attributes
 *   - Stationary upright SB29 center hub overlaid outside the SVG (diameter 24% -> r <= 43.2)
 *   - Compact red brake-caliper pennant flapper at 12 o'clock with spring-damped peg-crossing kick
 *   - Exact top-origin (12 o'clock = 0°) polar & modular spin math (clockwise + counter-clockwise)
 *   - Pointer Events drag/flick/tap + "Tourner" CTA + "Passer" + floating 🔊/🔇 Web Audio + cleanup
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const WINDUP_DURATION_MS = 160;
const WINDUP_ANGLE_DEG = 10;
const MIN_CLACK_INTERVAL_MS = 34;
const SB29_LOGO_PATH = 'assets/logos/sb29.png';

/**
 * SB29-inspired high-contrast matte vintage slice palette (WCAG-AA text contrast).
 */
const SLICE_PALETTE = Object.freeze([
  Object.freeze({ fill: '#d62828', text: '#fffdf7' }), // club red -> ivory
  Object.freeze({ fill: '#f4efe4', text: '#1f1a16' }), // cream -> espresso ink
  Object.freeze({ fill: '#2c333d', text: '#fffdf7' }), // slate -> ivory
  Object.freeze({ fill: '#d7dce2', text: '#1f1a16' }), // silver-grey -> espresso ink
  Object.freeze({ fill: '#1e334d', text: '#fffdf7' }), // navy -> ivory
]);

const CONFETTI_PALETTE = Object.freeze([
  '#ed1c24', // SB29 club red
  '#f4efe4', // cream
  '#2c333d', // slate
  '#d7dce2', // alloy silver
  '#1e334d', // maritime navy
]);

/**
 * Normalizes any degree angle into [0, 360).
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
 * Creates an SVG element strictly in the SVG namespace with explicit attributes.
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
 * Builds the dynamic list of wheel opponents (`participants` minus `giver`),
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
      { id: '__fallback_4', displayName: 'Invité 4' },
    ];
  }

  if (!validList.some((p) => p.id === target.id)) {
    return [...validList, target];
  }

  return validList;
}

/**
 * Assigns SB29-inspired matte fills to N slices so no two adjacent slices
 * (including wrap-around between slice N-1 and slice 0) share the same fill.
 *
 * @param {number} count
 * @returns {Array<{ fill: string, text: string }>}
 */
function assignSliceStyles(count) {
  const paletteLen = SLICE_PALETTE.length;
  const indices = [];

  for (let i = 0; i < count; i += 1) {
    let idx = i % paletteLen;
    if (i === count - 1 && count > 1 && idx === indices[0]) {
      const prevIdx = indices[i - 1];
      for (let candidate = 0; candidate < paletteLen; candidate += 1) {
        if (candidate !== indices[0] && candidate !== prevIdx) {
          idx = candidate;
          break;
        }
      }
    }
    indices.push(idx);
  }

  return indices.map((idx) => SLICE_PALETTE[idx]);
}

/**
 * Computes crisp SVG user-unit font size (13–15) inside viewBox="0 0 360 360",
 * trimming slightly only for long names or high slice counts.
 * @param {number} sliceCount
 * @param {string} displayName
 * @returns {number}
 */
function computeLabelFontSize(sliceCount, displayName) {
  const len = displayName.length;
  let size = sliceCount >= 8 ? 13.8 : 15;
  if (len >= 9) size -= 1.2;
  else if (len >= 8) size -= 0.6;
  return Number(Math.max(13, Math.min(15, size)).toFixed(1));
}

/**
 * Builds the complete dynamic bicycle wheel SVG in strict bottom-to-top DOM paint order:
 *   1. Outer rubber tire, tread ticks, red Brest pinstripe & metallic alloy rim
 *   2. Opaque painted wedge <path> slices
 *   3. Subtle thin crossed metallic bicycle spokes (fill="none", low stroke-opacity)
 *   4. Slice divider lines, inner rim border, Presta valve stem, eyelets & boundary pegs
 *   5. <g class="wheel-labels"> — appended LAST so nothing ever paints over the names
 *
 * Exact Top-Origin Convention (0° = 12 o'clock, clockwise):
 *   rad = (deg - 90) * Math.PI / 180
 *   x = cx + r * Math.cos(rad)
 *   y = cy + r * Math.sin(rad)
 *
 * @param {readonly { id: string, displayName: string }[]} opponents
 * @returns {{ svg: SVGSVGElement, sliceEntries: Array<{ wedge: SVGPathElement, label: SVGTextElement }> }}
 */
function createBicycleWheelSvg(opponents) {
  const size = 360;
  const cx = 180;
  const cy = 180;
  const tireOuterR = 178;
  const tireInnerR = 158;
  const rimInnerR = 140;
  const hubFlangeR = 42;
  const pegR = 149;
  const labelRadius = 92;
  const sliceCount = opponents.length;
  const sliceAngle = 360 / sliceCount;
  const styles = assignSliceStyles(sliceCount);

  const svg = createSvgEl('svg', {
    viewBox: `0 0 ${size} ${size}`,
    class: 'theme-wheel__svg',
    'aria-hidden': 'true',
  });

  // =========================================================================
  // LAYER 1: Outer Rubber Tire, Tread Ticks, Red Pinstripe & Alloy Rim
  // =========================================================================
  const tireAndRimLayer = createSvgEl('g', { class: 'wheel-tire-rim' });

  tireAndRimLayer.append(
    createSvgEl('circle', {
      cx,
      cy,
      r: tireOuterR,
      fill: '#1e1f22',
    })
  );

  // Subtle radial rubber tread ticks around outer edge
  const treadCount = 48;
  for (let t = 0; t < treadCount; t += 1) {
    const rad = (((t / treadCount) * 360 - 90) * Math.PI) / 180;
    const x1 = cx + 171.5 * Math.cos(rad);
    const y1 = cy + 171.5 * Math.sin(rad);
    const x2 = cx + 177.5 * Math.cos(rad);
    const y2 = cy + 177.5 * Math.sin(rad);

    tireAndRimLayer.append(
      createSvgEl('line', {
        x1: x1.toFixed(2),
        y1: y1.toFixed(2),
        x2: x2.toFixed(2),
        y2: y2.toFixed(2),
        stroke: '#35383f',
        'stroke-width': 1.8,
        'stroke-linecap': 'round',
      })
    );
  }

  // Thin classic Brest red pinstripe around tire sidewall
  tireAndRimLayer.append(
    createSvgEl('circle', {
      cx,
      cy,
      r: 164.5,
      fill: 'none',
      stroke: '#ed1c24',
      'stroke-width': 2.4,
    }),
    // Crisp silver/aluminum alloy rim
    createSvgEl('circle', {
      cx,
      cy,
      r: tireInnerR,
      fill: '#cfd5dd',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
    }),
    // Subtle machined rim highlight track
    createSvgEl('circle', {
      cx,
      cy,
      r: 149.5,
      fill: 'none',
      stroke: '#eef2f6',
      'stroke-width': 2.6,
      'stroke-opacity': 0.72,
    })
  );

  svg.append(tireAndRimLayer);

  // =========================================================================
  // LAYER 2: Opaque Painted Wedge <path> Slices
  // =========================================================================
  const wedgesLayer = createSvgEl('g', { class: 'wheel-slices' });
  /** @type {SVGPathElement[]} */
  const wedgePaths = [];

  for (let i = 0; i < sliceCount; i += 1) {
    const startDeg = i * sliceAngle;
    const endDeg = (i + 1) * sliceAngle;
    const style = styles[i];

    const startRad = ((startDeg - 90) * Math.PI) / 180;
    const endRad = ((endDeg - 90) * Math.PI) / 180;

    const x1 = cx + rimInnerR * Math.cos(startRad);
    const y1 = cy + rimInnerR * Math.sin(startRad);
    const x2 = cx + rimInnerR * Math.cos(endRad);
    const y2 = cy + rimInnerR * Math.sin(endRad);
    const largeArc = sliceAngle > 180 ? 1 : 0;

    const pathD =
      sliceCount === 1
        ? `M ${cx} ${cy - rimInnerR} A ${rimInnerR} ${rimInnerR} 0 1 1 ${cx - 0.01} ${cy - rimInnerR} Z`
        : `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rimInnerR} ${rimInnerR} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;

    const wedge = createSvgEl('path', {
      d: pathD,
      fill: style.fill,
      stroke: style.fill,
      'stroke-width': 0.6,
      class: 'theme-wheel__slice-path',
    });

    wedgesLayer.append(wedge);
    wedgePaths.push(wedge);
  }
  svg.append(wedgesLayer);

  // =========================================================================
  // LAYER 3: Subtle Thin Crossed Metallic Bicycle Spokes (fill="none")
  // =========================================================================
  const spokesLayer = createSvgEl('g', {
    class: 'wheel-spokes',
    fill: 'none',
  });
  const spokeCount = Math.max(16, sliceCount * 2);

  for (let s = 0; s < spokeCount; s += 1) {
    const rimDeg = (s / spokeCount) * 360;
    const hubDeg = rimDeg + (s % 2 === 0 ? 34 : -34);

    const rimRad = ((rimDeg - 90) * Math.PI) / 180;
    const hubRad = ((hubDeg - 90) * Math.PI) / 180;

    const hx = cx + hubFlangeR * Math.cos(hubRad);
    const hy = cy + hubFlangeR * Math.sin(hubRad);
    const rx = cx + rimInnerR * Math.cos(rimRad);
    const ry = cy + rimInnerR * Math.sin(rimRad);

    spokesLayer.append(
      createSvgEl('line', {
        x1: hx.toFixed(2),
        y1: hy.toFixed(2),
        x2: rx.toFixed(2),
        y2: ry.toFixed(2),
        fill: 'none',
        stroke: '#1f1a16',
        'stroke-opacity': 0.16,
        'stroke-width': 1.4,
        'stroke-linecap': 'round',
      }),
      createSvgEl('line', {
        x1: hx.toFixed(2),
        y1: hy.toFixed(2),
        x2: rx.toFixed(2),
        y2: ry.toFixed(2),
        fill: 'none',
        stroke: '#eef2f6',
        'stroke-opacity': 0.34,
        'stroke-width': 0.9,
        'stroke-linecap': 'round',
      })
    );
  }
  svg.append(spokesLayer);

  // =========================================================================
  // LAYER 4: Slice Divider Lines, Inner Rim Contour, Presta Valve & Rim Pegs
  // =========================================================================
  const structureLayer = createSvgEl('g', { class: 'wheel-dividers' });

  // Crisp slice divider lines from center to inner alloy rim
  for (let k = 0; k < sliceCount; k += 1) {
    const divDeg = k * sliceAngle;
    const divRad = ((divDeg - 90) * Math.PI) / 180;
    const dx = cx + rimInnerR * Math.cos(divRad);
    const dy = cy + rimInnerR * Math.sin(divRad);

    structureLayer.append(
      createSvgEl('line', {
        x1: cx,
        y1: cy,
        x2: dx.toFixed(2),
        y2: dy.toFixed(2),
        stroke: '#1f1a16',
        'stroke-width': 2,
        'stroke-linecap': 'round',
      })
    );
  }

  // Inner alloy rim crisp contour
  structureLayer.append(
    createSvgEl('circle', {
      cx,
      cy,
      r: rimInnerR,
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 2.4,
    })
  );

  // Metallic Presta valve stem anchored along a lower slice divider line
  const valveBoundaryIdx = Math.max(1, Math.floor(sliceCount / 2));
  const valveDeg = valveBoundaryIdx * sliceAngle;
  const valveGroup = createSvgEl('g', {
    transform: `rotate(${valveDeg.toFixed(2)} ${cx} ${cy})`,
  });

  valveGroup.append(
    createSvgEl('rect', {
      x: cx - 4,
      y: cy - rimInnerR - 1,
      width: 8,
      height: 3.8,
      rx: 0.9,
      fill: '#9aa4b2',
      stroke: '#1f1a16',
      'stroke-width': 1.2,
    }),
    createSvgEl('rect', {
      x: cx - 2.3,
      y: cy - rimInnerR + 2.6,
      width: 4.6,
      height: 12.5,
      rx: 0.9,
      fill: '#e2e7ee',
      stroke: '#1f1a16',
      'stroke-width': 1.2,
    }),
    createSvgEl('rect', {
      x: cx - 1.4,
      y: cy - rimInnerR + 15,
      width: 2.8,
      height: 4,
      rx: 0.6,
      fill: '#d9b56c',
      stroke: '#1f1a16',
      'stroke-width': 1,
    })
  );
  structureLayer.append(valveGroup);

  // Subtle spoke eyelets around alloy rim
  for (let s = 0; s < spokeCount; s += 1) {
    const eyeletDeg = (s / spokeCount) * 360;
    const rad = ((eyeletDeg - 90) * Math.PI) / 180;
    const ex = cx + (rimInnerR + 4.5) * Math.cos(rad);
    const ey = cy + (rimInnerR + 4.5) * Math.sin(rad);

    structureLayer.append(
      createSvgEl('circle', {
        cx: ex.toFixed(2),
        cy: ey.toFixed(2),
        r: 2,
        fill: '#8a94a2',
        stroke: '#1f1a16',
        'stroke-width': 0.9,
      })
    );
  }

  // Crisp boundary pegs at exact multiples `k * sliceAngle`
  for (let k = 0; k < sliceCount; k += 1) {
    const pegDeg = k * sliceAngle;
    const pegRad = ((pegDeg - 90) * Math.PI) / 180;
    const px = cx + pegR * Math.cos(pegRad);
    const py = cy + pegR * Math.sin(pegRad);

    structureLayer.append(
      createSvgEl('circle', {
        cx: px.toFixed(2),
        cy: py.toFixed(2),
        r: 4.5,
        fill: '#f4efe4',
        stroke: '#1f1a16',
        'stroke-width': 1.8,
      }),
      createSvgEl('circle', {
        cx: px.toFixed(2),
        cy: py.toFixed(2),
        r: 1.7,
        fill: '#ed1c24',
      })
    );
  }

  svg.append(structureLayer);

  // =========================================================================
  // LAYER 5: Participant <g class="wheel-labels"> — STRICTLY LAST IN SVG DOM
  // =========================================================================
  const labelsLayer = createSvgEl('g', { class: 'wheel-labels' });
  /** @type {Array<{ wedge: SVGPathElement, label: SVGTextElement }>} */
  const sliceEntries = [];

  for (let i = 0; i < sliceCount; i += 1) {
    const centerDeg = (i + 0.5) * sliceAngle;
    const style = styles[i];
    const labelName = opponents[i].displayName;
    const fontSize = computeLabelFontSize(sliceCount, labelName);

    // Keep left-side names upright:
    //   centerDeg <= 180: rotate by (centerDeg - 90), place outward at x = +92
    //   centerDeg >  180: flip by +180 -> (centerDeg - 270), place outward at x = -92
    const isRightHalf = centerDeg <= 180;
    const textAngle = isRightHalf ? centerDeg - 90 : centerDeg - 270;
    const textX = isRightHalf ? labelRadius : -labelRadius;

    const textEl = createSvgEl('text', {
      x: textX,
      y: 0,
      transform: `translate(${cx} ${cy}) rotate(${textAngle.toFixed(2)})`,
      fill: style.text,
      'font-family': 'DM Sans, system-ui, sans-serif',
      'font-weight': '700',
      'font-size': fontSize,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      opacity: '1',
      class: 'theme-wheel__slice-label',
    });
    textEl.textContent = labelName;

    labelsLayer.append(textEl);
    sliceEntries.push({ wedge: wedgePaths[i], label: textEl });
  }

  svg.append(labelsLayer);

  return { svg, sliceEntries };
}

/**
 * Builds the stationary machined brake-caliper mounting yoke SVG at 12 o'clock.
 * @returns {SVGSVGElement}
 */
function createCaliperYokeSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 48 24',
    class: 'theme-wheel__caliper-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M6 18 C6 7 13 2 24 2 C35 2 42 7 42 18 L36 18 C36 11 31 8 24 8 C17 8 12 11 12 18 Z',
      fill: '#2c333d',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('circle', {
      cx: 10.5,
      cy: 14.5,
      r: 2.3,
      fill: '#cfd5dd',
      stroke: '#1f1a16',
      'stroke-width': 1.2,
    }),
    createSvgEl('circle', {
      cx: 37.5,
      cy: 14.5,
      r: 2.3,
      fill: '#cfd5dd',
      stroke: '#1f1a16',
      'stroke-width': 1.2,
    })
  );

  return svg;
}

/**
 * Builds the hinged red pennant / brake-caliper flapper SVG at 12 o'clock.
 * Pivot bolt sits at (24, 12.8) matching CSS `transform-origin: 50% 22%`.
 * @returns {SVGSVGElement}
 */
function createClapperSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 48 58',
    class: 'theme-wheel__clapper-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M15.5 13 C15.5 7.5 19.2 5 24 5 C28.8 5 32.5 7.5 32.5 13 L26.6 50.5 C26.1 53.5 21.9 53.5 21.4 50.5 Z',
      fill: '#ed1c24',
      stroke: '#1f1a16',
      'stroke-width': 2.4,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M19.8 18 L23.2 44.5 L24.8 44.5 L28.2 18',
      fill: 'none',
      stroke: '#fffdf7',
      'stroke-width': 1.25,
      opacity: 0.82,
    }),
    createSvgEl('circle', {
      cx: 24,
      cy: 13,
      r: 5,
      fill: '#cfd5dd',
      stroke: '#1f1a16',
      'stroke-width': 2,
    }),
    createSvgEl('circle', {
      cx: 24,
      cy: 13,
      r: 1.8,
      fill: '#1f1a16',
    })
  );

  return svg;
}

/**
 * Builds a clean, faithful inline SVG Stade Brestois 29 crest shield.
 * @returns {SVGSVGElement}
 */
function createSb29ShieldSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 64 76',
    class: 'theme-wheel__hub-shield-svg',
    role: 'img',
    'aria-label': 'Blason Stade Brestois 29',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M7 6 H57 V36 C57 54 43.5 66 32 72.5 C20.5 66 7 54 7 36 Z',
      fill: '#ed1c24',
      stroke: '#1f1a16',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M11.2 10.2 H52.8 V35.5 C52.8 50.8 41.2 61.2 32 66.8 C22.8 61.2 11.2 50.8 11.2 35.5 Z',
      fill: 'none',
      stroke: '#ffffff',
      'stroke-width': 2,
      'stroke-linejoin': 'round',
    }),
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
 * Builds the stationary upright SB29 center hub element overlaid outside the SVG.
 * Attempts to load `assets/logos/sb29.png`, falling back seamlessly to the inline SVG.
 * @returns {HTMLDivElement}
 */
function createSb29HubElement() {
  const hub = document.createElement('div');
  hub.className = 'theme-wheel__hub';

  const fallbackSvg = createSb29ShieldSvg();

  const img = document.createElement('img');
  img.src = SB29_LOGO_PATH;
  img.alt = 'Blason Stade Brestois 29';
  img.className = 'theme-wheel__hub-logo-img';
  img.decoding = 'async';
  img.hidden = true;

  img.addEventListener(
    'load',
    () => {
      if (img.naturalWidth > 0) {
        img.hidden = false;
        fallbackSvg.hidden = true;
      }
    },
    { once: true }
  );

  img.addEventListener(
    'error',
    () => {
      img.hidden = true;
      fallbackSvg.hidden = false;
    },
    { once: true }
  );

  hub.append(img, fallbackSvg);
  return hub;
}

/**
 * Renders Martin S.'s interactive bicycle wheel (Stade Brestois 29) theme.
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
  const sliceCount = opponents.length;
  const sliceAngle = 360 / sliceCount;
  const winnerIndex = opponents.findIndex((p) => p.id === target.id);
  const safeWinnerIndex = winnerIndex >= 0 ? winnerIndex : 0;

  // Exact top-origin stop math:
  // Center of winning slice sits at `centerDeg = (winnerIndex + 0.5) * sliceAngle`.
  // Rotating wheel by `targetStopMod = (360 - centerDeg) mod 360` places it at 12 o'clock (0°).
  const winnerCenterDeg = (safeWinnerIndex + 0.5) * sliceAngle;
  const targetStopMod = normalizeDeg(360 - winnerCenterDeg);

  const abortController = new AbortController();
  const { signal } = abortController;
  const activeTimers = new Set();

  let destroyed = false;
  let isSpinning = false;
  let isCompleted = false;

  let currentAngle = 0;
  let spinRafId = 0;
  let clapperRafId = 0;
  let fxRafId = 0;
  let lastPassingSlice = -1;
  let lastClackTime = 0;

  // Spring-damped flapper physics state
  let clapperAngle = 0;
  let clapperVel = 0;

  // Pointer drag/flick tracking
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
  root.className = 'theme-wheel';

  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'theme-wheel__fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');

  // Wheel Stage Assembly
  const wheelStage = document.createElement('div');
  wheelStage.className = 'wheel-stage';

  const wheelFrame = document.createElement('div');
  wheelFrame.className = 'theme-wheel__frame';
  wheelFrame.setAttribute('role', 'button');
  wheelFrame.setAttribute('tabindex', '0');
  wheelFrame.setAttribute('aria-label', 'Faire tourner la roue');

  const wheelRotor = document.createElement('div');
  wheelRotor.className = 'theme-wheel__rotor';

  const { svg: wheelSvg, sliceEntries } = createBicycleWheelSvg(opponents);
  wheelRotor.append(wheelSvg);

  // Stationary upright Stade Brestois 29 center hub (outside SVG, diameter 24%)
  const hub = createSb29HubElement();

  wheelFrame.append(wheelRotor, hub);

  // 12 o'clock brake-caliper yoke + physically hinged red pennant flapper
  const clapperMount = document.createElement('div');
  clapperMount.className = 'theme-wheel__clapper-mount';
  clapperMount.setAttribute('aria-hidden', 'true');

  const clapperEl = document.createElement('div');
  clapperEl.className = 'theme-wheel__clapper';
  clapperEl.append(createClapperSvg());

  clapperMount.append(createCaliperYokeSvg(), clapperEl);
  wheelStage.append(wheelFrame, clapperMount);

  // Polite Screen Reader Status
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Minimal Micro-UI Controls
  const controls = document.createElement('div');
  controls.className = 'theme-wheel__controls';

  const spinBtn = document.createElement('button');
  spinBtn.type = 'button';
  spinBtn.className = 'btn btn-primary theme-wheel__spin-btn';
  spinBtn.textContent = 'Tourner';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'theme-wheel__skip-btn';
  skipBtn.textContent = 'Passer';

  // Minimal Post-Spin Result Block: target.displayName + "C'est noté !"
  const resultCard = document.createElement('div');
  resultCard.className = 'theme-wheel__result-card';
  resultCard.hidden = true;

  const resultName = document.createElement('p');
  resultName.className = 'theme-wheel__result-name';
  resultName.textContent = target.displayName;

  const confirmBtn = document.createElement('button');
  confirmBtn.type = 'button';
  confirmBtn.className = 'btn btn-primary theme-wheel__confirm-btn';
  confirmBtn.textContent = "C'est noté !";

  resultCard.append(resultName, confirmBtn);
  controls.append(spinBtn, skipBtn, resultCard);

  root.append(fxCanvas, wheelStage, srStatus, controls);
  container.append(root);

  const fxCtx = fxCanvas.getContext('2d');

  // --- Optional Procedural Web Audio (Freehub / Peg Click + Soft Reveal Chime) ---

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
   * Emits a crisp metallic/wooden spoke-peg click scaled gently by angular speed.
   * @param {number} speedRatio Normalized speed in [0, 1]
   */
  function playPegClack(speedRatio) {
    if (destroyed) return;
    const nowMs = performance.now();
    if (nowMs - lastClackTime < MIN_CLACK_INTERVAL_MS) return;
    lastClackTime = nowMs;

    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, speedRatio));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startFreq = 720 + clamped * 260;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.024);

      const peakVol = 0.042 + clamped * 0.028;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peakVol, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.034);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  function playRevealChime() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + idx * 0.065;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // Ignore Web Audio errors
    }
  }

  // --- Physical Hinged Flapper Spring Simulation ---

  function ensureClapperLoop() {
    if (destroyed || prefersReducedMotion || clapperRafId !== 0) return;

    let prev = performance.now();

    const stepClapper = (now) => {
      if (destroyed) {
        clapperRafId = 0;
        return;
      }

      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;

      const stiffness = 260;
      const damping = 16;
      const accel = -stiffness * clapperAngle - damping * clapperVel;
      clapperVel += accel * dt;
      clapperAngle += clapperVel * dt;

      if (clapperAngle > 34) {
        clapperAngle = 34;
        clapperVel *= -0.25;
      } else if (clapperAngle < -34) {
        clapperAngle = -34;
        clapperVel *= -0.25;
      }

      clapperEl.style.transform = `rotate(${clapperAngle.toFixed(2)}deg)`;

      if (Math.abs(clapperAngle) > 0.15 || Math.abs(clapperVel) > 0.8) {
        clapperRafId = window.requestAnimationFrame(stepClapper);
      } else {
        clapperAngle = 0;
        clapperVel = 0;
        clapperEl.style.transform = 'rotate(0deg)';
        clapperRafId = 0;
      }
    };

    clapperRafId = window.requestAnimationFrame(stepClapper);
  }

  /**
   * Kicks the hinged red pennant flapper opposite the spin direction on every peg crossing.
   * @param {1 | -1} spinDir
   * @param {number} intensity 0.25..1
   */
  function flickClapper(spinDir, intensity = 1) {
    if (destroyed || prefersReducedMotion) return;
    const kickAngle = -spinDir * (14 + intensity * 12);
    clapperAngle = kickAngle;
    clapperVel = -spinDir * (70 + intensity * 120);
    clapperEl.style.transform = `rotate(${clapperAngle.toFixed(2)}deg)`;
    ensureClapperLoop();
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

    const rect = wheelStage.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height * 0.26;

    for (let i = 0; i < 52; i += 1) {
      const angle = (Math.PI * 2 * i) / 52 + (Math.random() - 0.5) * 0.35;
      const speed = 115 + Math.random() * 235;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 20,
        y: originY + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 115,
        w: 6 + Math.random() * 4.5,
        h: 4 + Math.random() * 3.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI,
        vTilt: 5 + Math.random() * 7,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.78,
        outline: color === '#f4efe4' || color === '#d7dce2',
      });
    }

    startConfettiLoop();
  }

  // --- Wheel Rotation & Active-Under-Flapper Highlight ---

  function applyWheelRotation(deg) {
    currentAngle = deg;
    wheelRotor.style.transform = `rotate(${deg.toFixed(3)}deg)`;
  }

  function clearPassingHighlight() {
    if (lastPassingSlice >= 0 && sliceEntries[lastPassingSlice]) {
      sliceEntries[lastPassingSlice].wedge.classList.remove('is-passing');
    }
    lastPassingSlice = -1;
  }

  function updatePassingSliceHighlight(theta) {
    const wheelPosAtTop = normalizeDeg(-theta);
    const activeIdx = Math.floor(wheelPosAtTop / sliceAngle) % sliceCount;
    if (activeIdx !== lastPassingSlice) {
      if (lastPassingSlice >= 0 && sliceEntries[lastPassingSlice]) {
        sliceEntries[lastPassingSlice].wedge.classList.remove('is-passing');
      }
      lastPassingSlice = activeIdx;
      if (sliceEntries[activeIdx]) {
        sliceEntries[activeIdx].wedge.classList.add('is-passing');
      }
    }
  }

  // --- Reveal Completion ---

  function finalizeReveal({
    focusConfirm = false,
    instant = false,
    settleDir = 1,
  } = {}) {
    if (destroyed || isCompleted) return;
    isCompleted = true;
    isSpinning = false;
    activePointerId = null;

    if (spinRafId) {
      window.cancelAnimationFrame(spinRafId);
      spinRafId = 0;
    }

    wheelFrame.classList.add('is-locked');
    wheelFrame.setAttribute('aria-disabled', 'true');

    if (instant) {
      applyWheelRotation(targetStopMod);
      clapperAngle = 0;
      clapperVel = 0;
      clapperEl.style.transform = 'rotate(0deg)';
    } else {
      flickClapper(settleDir, 0.25);
    }

    clearPassingHighlight();
    sliceEntries.forEach(({ wedge, label }, idx) => {
      if (idx === safeWinnerIndex) {
        wedge.classList.add('is-winner');
        label.classList.add('is-winner');
      } else {
        wedge.classList.add('is-dimmed');
        label.classList.add('is-dimmed');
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

    srStatus.textContent = `La roue s’est arrêtée ! C’est tombé sur ${target.displayName}.`;

    if (focusConfirm) {
      confirmBtn.focus();
    }
  }

  // --- Spin Physics Engine (Wind-up + easeOutQuint + Exact Peg Crossing Detection) ---

  /**
   * Launches the wheel toward `targetStopMod` with exact modular landing math.
   * @param {{ direction?: 1 | -1, withWindup?: boolean, extraSpeed?: boolean }} [options]
   */
  function launchSpin({
    direction = 1,
    withWindup = true,
    extraSpeed = false,
  } = {}) {
    if (destroyed || isSpinning || isCompleted) return;

    ensureAudioContext();

    if (prefersReducedMotion) {
      finalizeReveal({ focusConfirm: true, instant: true });
      return;
    }

    isSpinning = true;
    wheelFrame.classList.add('is-locked');
    spinBtn.disabled = true;
    spinBtn.textContent = 'Ça tourne…';
    pulseHaptic(5);

    const startAngle = currentAngle;
    const windupEndAngle = withWindup
      ? startAngle - direction * WINDUP_ANGLE_DEG
      : startAngle;

    // Strictly bounded organic jitter (±28% of slice width) so flapper never lands on a peg
    const safeJitter = (Math.random() * 2 - 1) * (sliceAngle * 0.28);
    const desiredMod = normalizeDeg(targetStopMod + safeJitter);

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

    // Suspenseful randomized duration: 4.6s to 5.4s
    const spinDurationMs = 4600 + Math.random() * 800;
    const windupDurationMs = withWindup ? WINDUP_DURATION_MS : 0;
    const animationStart = performance.now();

    let prevAngle = startAngle;

    const step = (now) => {
      if (destroyed || isCompleted) {
        spinRafId = 0;
        return;
      }

      const elapsed = now - animationStart;

      if (windupDurationMs > 0 && elapsed < windupDurationMs) {
        const u = elapsed / windupDurationMs;
        const easedWindup =
          u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const angle = startAngle + (windupEndAngle - startAngle) * easedWindup;
        applyWheelRotation(angle);
        prevAngle = angle;
        spinRafId = window.requestAnimationFrame(step);
        return;
      }

      const spinElapsed = Math.max(0, elapsed - windupDurationMs);
      const t = Math.min(1, spinElapsed / spinDurationMs);
      // Fast launch -> dramatic slow suspenseful crawl at the end (easeOutQuint)
      const eased = 1 - Math.pow(1 - t, 5);
      const angle = windupEndAngle + (finalAngle - windupEndAngle) * eased;

      // Exact boundary peg crossing check: pegs sit at integer multiples of `sliceAngle`
      const prevSector = Math.floor(prevAngle / sliceAngle);
      const nextSector = Math.floor(angle / sliceAngle);
      if (nextSector !== prevSector) {
        const speedRatio = Math.pow(1 - t, 4);
        flickClapper(direction, 0.45 + speedRatio * 0.55);
        playPegClack(speedRatio);
      }

      if (t > 0.62) {
        updatePassingSliceHighlight(angle);
      }

      applyWheelRotation(angle);
      prevAngle = angle;

      if (t < 1) {
        spinRafId = window.requestAnimationFrame(step);
      } else {
        spinRafId = 0;
        applyWheelRotation(finalAngle);
        const settleTimer = window.setTimeout(() => {
          activeTimers.delete(settleTimer);
          finalizeReveal({
            focusConfirm: false,
            instant: false,
            settleDir: direction,
          });
        }, 140);
        activeTimers.add(settleTimer);
      }
    };

    spinRafId = window.requestAnimationFrame(step);
  }

  // --- Pointer Events on Wheel (Tap or Directional Flick/Drag) ---

  function getPointerAngleDeg(event) {
    const rect = wheelFrame.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(event.clientY - cy, event.clientX - cx);
    return normalizeDeg((rad * 180) / Math.PI + 90);
  }

  wheelFrame.addEventListener(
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

      try {
        wheelFrame.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    },
    { signal }
  );

  wheelFrame.addEventListener(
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

      const rect = wheelFrame.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const distFromCenter = Math.hypot(event.clientX - cx, event.clientY - cy);

      let delta = 0;
      if (distFromCenter > 20) {
        const ptrAngle = getPointerAngleDeg(event);
        delta = shortestAngleDelta(lastPtrAngle, ptrAngle);
        lastPtrAngle = ptrAngle;
      } else {
        delta = (event.clientX - dragStartX) * 0.22;
      }

      accumulatedDragDeg += delta;
      if (Math.abs(delta) > 0.35) {
        lastSignedDelta = delta;
      }

      const previewAngle = Math.max(-24, Math.min(24, accumulatedDragDeg * 0.45));
      const prevSector = Math.floor(currentAngle / sliceAngle);
      const nextSector = Math.floor(previewAngle / sliceAngle);
      if (nextSector !== prevSector) {
        const dir = previewAngle >= currentAngle ? 1 : -1;
        flickClapper(dir, 0.35);
        playPegClack(0.2);
      }
      applyWheelRotation(previewAngle);
    },
    { signal }
  );

  const handleWheelPointerEnd = (event) => {
    if (destroyed || event.pointerId !== activePointerId) return;

    try {
      if (wheelFrame.hasPointerCapture?.(event.pointerId)) {
        wheelFrame.releasePointerCapture(event.pointerId);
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

  wheelFrame.addEventListener('pointerup', handleWheelPointerEnd, { signal });
  wheelFrame.addEventListener('pointercancel', handleWheelPointerEnd, { signal });

  // Keyboard support directly on the wheel
  wheelFrame.addEventListener(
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

    if (clapperRafId) {
      window.cancelAnimationFrame(clapperRafId);
      clapperRafId = 0;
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
