/**
 * Frederick's Theme: Full-Viewport "Booster WikiMasters" Pack Opening.
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, participants, onReveal }) -> () => void
 *
 * 3-Phase Pack Opening Flow:
 *   - Phase 1: Sealed metallic-kraft booster pack with zig-zag crimped edges & interactive
 *              horizontal tear-strip (Pointer Events >= 55% snap) + accessible CTA button
 *   - Phase 2: 4 absurd ascending-rarity filler cards (C -> PC -> SR -> UR), dismissible via
 *              swipe left/right, tap, keyboard, or "Carte suivante" button
 *   - Phase 3: Legendary (`L`) foil card revealing `target.displayName` + personal portrait
 *              via `createPortraitElement(target, 'wm-portrait')` inside the gold artwork frame,
 *              subtle holographic foil gloss, flat hand-cut paper confetti, optional Web Audio,
 *              and manual "C'est noté !" confirmation
 *
 * Guarantees:
 *   - Zero early leak of `target.displayName` or portrait (Card #5 stays unmounted and
 *     `visibility: hidden` until Card #4 is dismissed)
 *   - 100% safe DOM / inline SVG construction (zero unescaped innerHTML)
 *   - Strict cleanup of all listeners, RAF, timers, confetti, and AudioContext for clean replay
 */

import { createPortraitElement } from '../utils/portraits.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const TEAR_SNAP_THRESHOLD = 0.55;
const CARD_SWIPE_DISMISS_PX = 54;
const CONFETTI_PALETTE = Object.freeze([
  '#f4c842', // legendary gold
  '#c84332', // postage vermilion
  '#fffdf7', // warm cream
  '#2b4f8c', // ballpoint sky/cobalt
  '#1f1a16', // espresso ink
]);

const RARITY_META = Object.freeze({
  c: { code: 'C', label: 'Commune', wave1: '#8dd4ab', wave2: '#78c598' },
  pc: { code: 'PC', label: 'Peu commune', wave1: '#86b7e2', wave2: '#70a5d6' },
  sr: { code: 'SR', label: 'Super rare', wave1: '#dc9bc0', wave2: '#cf84b0' },
  ur: { code: 'UR', label: 'Ultra rare', wave1: '#e68c74', wave2: '#db785e' },
  l: { code: 'L', label: 'Légendaire', wave1: '#ffdf73', wave2: '#d99614' },
});

const FILLER_CARDS = Object.freeze([
  Object.freeze({
    rarity: 'c',
    title: 'Tupperware orphelin',
    desc: 'boîte plastique dont le couvercle reste introuvable depuis 2019',
    atk: '1\u202f420',
    def: '2\u202f080',
    artKey: 'tupperware',
  }),
  Object.freeze({
    rarity: 'pc',
    title: 'Chaussette solitaire',
    desc: "artefact textile porté disparu au sortir d'un cycle à 40 °C",
    atk: '2\u202f740',
    def: '4\u202f190',
    artKey: 'sock',
  }),
  Object.freeze({
    rarity: 'sr',
    title: 'Rouleau de scotch',
    desc: 'système de blindage utilisé pour sécuriser les paquets cadeaux',
    atk: '5\u202f610',
    def: '6\u202f340',
    artKey: 'tape',
  }),
  Object.freeze({
    rarity: 'ur',
    title: 'Bilan du 16 janvier',
    desc: 'article collaboratif susceptible de générer des dossiers durables',
    atk: '7\u202f840',
    def: '7\u202f520',
    artKey: 'encyclopedia',
  }),
]);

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
 * Creates the crossed-swords inline SVG icon for the ATK stat.
 * @returns {SVGSVGElement}
 */
function createSwordsIconSvg() {
  const svg = createSvgEl('svg', { viewBox: '0 0 18 18', 'aria-hidden': 'true' });
  svg.append(
    createSvgEl('path', {
      d: 'M3 15 L14.5 3.5 M11.5 3 L15 3 L15 6.5 M4.2 11.2 L6.8 13.8 M15 15 L3.5 3.5 M6.5 3 L3 3 L3 6.5 M13.8 11.2 L11.2 13.8',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  );
  return svg;
}

/**
 * Creates the shield inline SVG icon for the DEF stat.
 * @returns {SVGSVGElement}
 */
function createShieldIconSvg() {
  const svg = createSvgEl('svg', { viewBox: '0 0 18 18', 'aria-hidden': 'true' });
  svg.append(
    createSvgEl('path', {
      d: 'M9 2 L14.8 4.4 V9.1 C14.8 12.6 12.3 15.1 9 16.2 C5.7 15.1 3.2 12.6 3.2 9.1 V4.4 Z',
      fill: 'rgba(255, 253, 247, 0.5)',
      stroke: 'currentColor',
      'stroke-width': 1.7,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('line', {
      x1: 9,
      y1: 3.5,
      x2: 9,
      y2: 14.8,
      stroke: 'currentColor',
      'stroke-width': 1.2,
      opacity: 0.65,
    })
  );
  return svg;
}

/**
 * Builds the editorial encyclopedic puzzle-globe emblem for the sealed booster wrapper.
 * @returns {SVGSVGElement}
 */
function createPackGlobeSvg() {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 80 80',
    class: 'theme-wikimaster__pack-globe',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('circle', {
      cx: 40,
      cy: 40,
      r: 30,
      fill: '#fffdf7',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
    }),
    createSvgEl('ellipse', {
      cx: 40,
      cy: 40,
      rx: 15,
      ry: 30,
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 1.4,
    }),
    createSvgEl('line', {
      x1: 10,
      y1: 40,
      x2: 70,
      y2: 40,
      stroke: '#1f1a16',
      'stroke-width': 1.4,
    }),
    createSvgEl('path', {
      d: 'M15 26 Q40 32 65 26 M15 54 Q40 48 65 54',
      fill: 'none',
      stroke: '#1f1a16',
      'stroke-width': 1.3,
    }),
    createSvgEl('path', {
      d: 'M46 11 L57 17 L52 27 L41 21 Z',
      fill: '#e3b448',
      stroke: '#1f1a16',
      'stroke-width': 1.5,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('circle', {
      cx: 40,
      cy: 40,
      r: 13.5,
      fill: '#c84332',
      stroke: '#1f1a16',
      'stroke-width': 1.8,
    })
  );

  const wLetter = createSvgEl('text', {
    x: 40,
    y: 45,
    'text-anchor': 'middle',
    fill: '#fffdf7',
    'font-family': 'Fraunces, Georgia, serif',
    'font-size': 15,
    'font-weight': 900,
  });
  wLetter.textContent = 'W';
  svg.append(wLetter);

  return svg;
}

/**
 * Creates the layered organic wave swirl backdrop SVG for a card's bottom panel.
 * @param {string} rarityKey
 * @returns {SVGSVGElement}
 */
function createWaveBackdropSvg(rarityKey) {
  const meta = RARITY_META[rarityKey] ?? RARITY_META.c;
  const svg = createSvgEl('svg', {
    viewBox: '0 0 260 170',
    preserveAspectRatio: 'none',
    class: 'theme-wikimaster__waves-svg',
    'aria-hidden': 'true',
  });

  svg.append(
    createSvgEl('path', {
      d: 'M0 24 C56 4, 118 52, 186 22 C222 6, 244 14, 260 26 L260 170 L0 170 Z',
      fill: meta.wave1,
      opacity: rarityKey === 'l' ? 0.55 : 0.65,
    }),
    createSvgEl('path', {
      d: 'M0 86 C64 60, 128 118, 200 84 C228 70, 246 76, 260 88 L260 170 L0 170 Z',
      fill: meta.wave2,
      opacity: rarityKey === 'l' ? 0.42 : 0.52,
    }),
    createSvgEl('path', {
      d: 'M0 54 C74 36, 140 78, 260 44',
      fill: 'none',
      stroke: 'rgba(255, 253, 247, 0.45)',
      'stroke-width': 2.2,
    })
  );

  return svg;
}

/**
 * Creates flat editorial inline SVG artwork for the 4 filler WikiMasters cards.
 * @param {'tupperware' | 'sock' | 'tape' | 'encyclopedia'} artKey
 * @returns {SVGSVGElement}
 */
function createCardArtworkSvg(artKey) {
  const svg = createSvgEl('svg', {
    viewBox: '0 0 240 180',
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  });

  if (artKey === 'tupperware') {
    svg.append(
      createSvgEl('rect', { x: 0, y: 126, width: 240, height: 54, fill: '#bfe8d0' }),
      createSvgEl('line', { x1: 0, y1: 126, x2: 240, y2: 126, stroke: '#1f1a16', 'stroke-width': 2 }),
      createSvgEl('ellipse', { cx: 120, cy: 146, rx: 56, ry: 9, fill: 'rgba(31, 26, 22, 0.14)' }),
      createSvgEl('rect', {
        x: 72,
        y: 26,
        width: 96,
        height: 22,
        rx: 6,
        fill: 'rgba(255, 253, 247, 0.72)',
        stroke: '#1f1a16',
        'stroke-width': 1.8,
        'stroke-dasharray': '5 4',
      }),
      createSvgEl('path', {
        d: 'M64 82 L176 82 L166 142 C165 146 161 148 156 148 L84 148 C79 148 75 146 74 142 Z',
        fill: '#fffdf7',
        stroke: '#1f1a16',
        'stroke-width': 2.4,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('rect', {
        x: 58,
        y: 74,
        width: 124,
        height: 12,
        rx: 4,
        fill: '#a5e0be',
        stroke: '#1f1a16',
        'stroke-width': 2.2,
      }),
      createSvgEl('circle', { cx: 103, cy: 112, r: 3.2, fill: '#1f1a16' }),
      createSvgEl('circle', { cx: 137, cy: 112, r: 3.2, fill: '#1f1a16' }),
      createSvgEl('path', {
        d: 'M112 126 Q120 120 128 126',
        fill: 'none',
        stroke: '#1f1a16',
        'stroke-width': 2.1,
        'stroke-linecap': 'round',
      }),
      createSvgEl('line', {
        x1: 78,
        y1: 96,
        x2: 83,
        y2: 135,
        stroke: '#a5e0be',
        'stroke-width': 4,
        'stroke-linecap': 'round',
      })
    );
    const qMark = createSvgEl('text', {
      x: 120,
      y: 43,
      'text-anchor': 'middle',
      fill: '#c84332',
      'font-family': 'Fraunces, Georgia, serif',
      'font-size': 18,
      'font-weight': 900,
    });
    qMark.textContent = '?';
    svg.append(qMark);
    return svg;
  }

  if (artKey === 'sock') {
    svg.append(
      createSvgEl('circle', {
        cx: 122,
        cy: 92,
        r: 62,
        fill: '#eff6fc',
        stroke: '#1f1a16',
        'stroke-width': 2.2,
      }),
      createSvgEl('circle', {
        cx: 122,
        cy: 92,
        r: 50,
        fill: '#c3ddf4',
        stroke: '#2b4f8c',
        'stroke-width': 1.5,
        'stroke-dasharray': '5 4',
      }),
      createSvgEl('circle', { cx: 64, cy: 52, r: 7, fill: '#fffdf7', stroke: '#1f1a16', 'stroke-width': 1.5 }),
      createSvgEl('circle', { cx: 178, cy: 48, r: 9, fill: '#fffdf7', stroke: '#1f1a16', 'stroke-width': 1.5 }),
      createSvgEl('circle', { cx: 186, cy: 126, r: 6, fill: '#fffdf7', stroke: '#1f1a16', 'stroke-width': 1.5 }),
      createSvgEl('path', {
        d: 'M108 38 L142 42 L134 106 L160 122 C170 129 167 146 154 148 C142 150 126 142 104 128 C96 123 94 114 96 102 Z',
        fill: '#fffdf7',
        stroke: '#1f1a16',
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('path', {
        d: 'M108 38 L142 42 L140 56 L106 52 Z',
        fill: '#2b4f8c',
        stroke: '#1f1a16',
        'stroke-width': 2,
      }),
      createSvgEl('path', {
        d: 'M104 66 L138 70 L137 79 L103 75 Z',
        fill: '#c84332',
      }),
      createSvgEl('path', {
        d: 'M101 85 L136 89 L135 97 L100 93 Z',
        fill: '#e3b448',
      }),
      createSvgEl('path', {
        d: 'M98 106 C106 108 110 116 104 126 C97 122 95 114 98 106 Z',
        fill: '#e3b448',
        stroke: '#1f1a16',
        'stroke-width': 1.6,
      }),
      createSvgEl('path', {
        d: 'M149 116 L160 122 C170 129 167 146 154 148 L144 146 C152 138 153 125 149 116 Z',
        fill: '#c84332',
        stroke: '#1f1a16',
        'stroke-width': 1.8,
      })
    );
    return svg;
  }

  if (artKey === 'tape') {
    svg.append(
      createSvgEl('path', {
        d: 'M0 132 L240 96 L240 180 L0 180 Z',
        fill: '#efc7dd',
      }),
      createSvgEl('path', {
        d: 'M132 52 L206 46 L201 55 L208 62 L202 70 L207 78 L136 82 Z',
        fill: 'rgba(255, 253, 247, 0.78)',
        stroke: '#1f1a16',
        'stroke-width': 2,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('path', {
        d: 'M56 144 C56 88 86 52 122 52 C154 52 172 78 172 110 L188 124 L188 144 Z',
        fill: '#e3b448',
        stroke: '#1f1a16',
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('path', {
        d: 'M182 120 L191 124 L184 128 L191 132 L184 136 L191 140 L184 144',
        fill: '#c5c1b8',
        stroke: '#1f1a16',
        'stroke-width': 1.8,
        'stroke-linejoin': 'round',
      }),
      createSvgEl('circle', {
        cx: 112,
        cy: 100,
        r: 36,
        fill: '#fffdf7',
        stroke: '#1f1a16',
        'stroke-width': 2.4,
      }),
      createSvgEl('circle', {
        cx: 112,
        cy: 100,
        r: 17,
        fill: '#e8b2cf',
        stroke: '#1f1a16',
        'stroke-width': 2.2,
      }),
      createSvgEl('path', {
        d: 'M62 40 L65 48 L73 51 L65 54 L62 62 L59 54 L51 51 L59 48 Z',
        fill: '#fffdf7',
        stroke: '#1f1a16',
        'stroke-width': 1.3,
      }),
      createSvgEl('path', {
        d: 'M198 92 L200 98 L206 100 L200 102 L198 108 L196 102 L190 100 L196 98 Z',
        fill: '#e3b448',
        stroke: '#1f1a16',
        'stroke-width': 1.2,
      })
    );
    return svg;
  }

  // Card 4 (UR): Open mini encyclopedia with bookmark & stamped "!" badge
  svg.append(
    createSvgEl('rect', { x: 0, y: 132, width: 240, height: 48, fill: '#f3c3b4' }),
    createSvgEl('line', { x1: 0, y1: 132, x2: 240, y2: 132, stroke: '#1f1a16', 'stroke-width': 2 }),
    createSvgEl('path', {
      d: 'M34 62 L120 74 L206 62 L212 142 L120 152 L28 142 Z',
      fill: '#2b4f8c',
      stroke: '#1f1a16',
      'stroke-width': 2.4,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M42 54 Q80 48 120 66 L120 144 Q80 128 38 134 Z',
      fill: '#fffdf7',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M198 54 Q160 48 120 66 L120 144 Q160 128 202 134 Z',
      fill: '#f8efc8',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('path', {
      d: 'M52 74 L106 80 M50 86 L106 92 M50 98 L98 104 M50 110 L102 116 M134 80 L188 74 M134 92 L186 86 M134 104 L182 98 M134 116 L176 110',
      stroke: '#1f1a16',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      opacity: 0.6,
    }),
    createSvgEl('path', {
      d: 'M148 56 L162 54 L162 112 L155 104 L148 112 Z',
      fill: '#c84332',
      stroke: '#1f1a16',
      'stroke-width': 1.8,
      'stroke-linejoin': 'round',
    }),
    createSvgEl('circle', {
      cx: 174,
      cy: 38,
      r: 17,
      fill: '#c84332',
      stroke: '#1f1a16',
      'stroke-width': 2.2,
    })
  );
  const bang = createSvgEl('text', {
    x: 174,
    y: 45,
    'text-anchor': 'middle',
    fill: '#fffdf7',
    'font-family': 'Fraunces, Georgia, serif',
    'font-size': 21,
    'font-weight': 900,
  });
  bang.textContent = '!';
  svg.append(bang);
  return svg;
}

/**
 * Builds a complete WikiMasters collector card DOM node using safe DOM APIs.
 * Accepts either a filler `artKey` (inline SVG) or a custom `artworkNode` (Card #5 portrait).
 *
 * @param {{
 *   rarity: 'c' | 'pc' | 'sr' | 'ur' | 'l',
 *   title: string,
 *   desc: string,
 *   atk: string,
 *   def: string,
 *   artKey?: 'tupperware' | 'sock' | 'tape' | 'encyclopedia',
 *   artworkNode?: HTMLElement
 * }} spec
 * @returns {HTMLDivElement}
 */
function buildCollectorCard(spec) {
  const rarityInfo = RARITY_META[spec.rarity];

  const card = document.createElement('div');
  card.className = `theme-wikimaster__card theme-wikimaster__card--${spec.rarity}`;

  // Top ~52% artwork panel
  const art = document.createElement('div');
  art.className = 'theme-wikimaster__card-art';

  const rarityPill = document.createElement('span');
  rarityPill.className = 'theme-wikimaster__rarity-pill';
  rarityPill.setAttribute('aria-label', `Rareté : ${rarityInfo.label}`);
  rarityPill.textContent = rarityInfo.code;

  const visualNode = spec.artworkNode ?? createCardArtworkSvg(spec.artKey);
  art.append(rarityPill, visualNode);

  // Bottom ~48% wave-swirl panel
  const body = document.createElement('div');
  body.className = 'theme-wikimaster__card-body';
  body.append(createWaveBackdropSvg(spec.rarity));

  const copy = document.createElement('div');
  copy.className = 'theme-wikimaster__card-copy';

  const titleEl = document.createElement('h2');
  titleEl.className = 'theme-wikimaster__card-title';
  if (spec.rarity === 'l' && spec.title.length >= 9) {
    titleEl.classList.add('is-long-name');
  }
  titleEl.textContent = spec.title;

  const descEl = document.createElement('p');
  descEl.className = 'theme-wikimaster__card-desc';
  descEl.textContent = spec.desc;

  copy.append(titleEl, descEl);

  // Bottom stats row: ATK (left) + DEF (right)
  const stats = document.createElement('div');
  stats.className = 'theme-wikimaster__stats';

  const atkStat = document.createElement('span');
  atkStat.className = 'theme-wikimaster__stat';
  atkStat.setAttribute('aria-label', `Attaque ${spec.atk}`);
  atkStat.append(createSwordsIconSvg(), document.createTextNode(spec.atk));

  const defStat = document.createElement('span');
  defStat.className = 'theme-wikimaster__stat';
  defStat.setAttribute('aria-label', `Défense ${spec.def}`);
  defStat.append(createShieldIconSvg(), document.createTextNode(spec.def));

  stats.append(atkStat, defStat);
  body.append(copy, stats);
  card.append(art, body);

  return card;
}

/**
 * Renders Frederick's full-viewport "Booster WikiMasters" 3-phase pack opening theme.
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
export function renderTheme(container, { target, onReveal }) {
  container.replaceChildren();

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const abortController = new AbortController();
  const { signal } = abortController;
  const activeTimers = new Set();

  let destroyed = false;
  let fxRafId = 0;
  /** @type {'sealed' | 'ripping' | 'deck' | 'legendary'} */
  let phase = 'sealed';
  let activeCardIdx = 0;
  let hasTriggeredLegendary = false;

  // Tear drag tracking
  let tearPointerId = null;
  let tearStartX = 0;
  let tearProgress = 0;

  // Card swipe tracking
  let swipePointerId = null;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeDx = 0;

  /** @type {AudioContext | null} */
  let audioCtx = null;

  /** @type {Array<{ x: number, y: number, vx: number, vy: number, w: number, h: number, color: string, rot: number, vRot: number, tilt: number, vTilt: number, life: number, maxLife: number, outline: boolean }>} */
  const confettiParticles = [];

  // --- Build Scoped Full-Viewport DOM Tree (100% safe DOM / textContent builders) ---
  const root = document.createElement('div');
  root.className = 'theme-wikimaster';

  const fxCanvas = document.createElement('canvas');
  fxCanvas.className = 'theme-wikimaster__fx-canvas';
  fxCanvas.setAttribute('aria-hidden', 'true');

  // Arena holding Phase 1 (Sealed Booster) and Phase 2/3 (Deck Stack)
  const arena = document.createElement('div');
  arena.className = 'theme-wikimaster__arena';

  // --- Phase 1: Sealed Booster Pack ---
  const packStage = document.createElement('div');
  packStage.className = 'theme-wikimaster__pack-stage';

  const packEl = document.createElement('div');
  packEl.className = 'theme-wikimaster__pack';

  const packTop = document.createElement('div');
  packTop.className = 'theme-wikimaster__pack-top';
  packTop.setAttribute('role', 'button');
  packTop.setAttribute('tabindex', '0');
  packTop.setAttribute('aria-label', 'Glisser ou appuyer pour déchirer le booster');

  const tearLabel = document.createElement('span');
  tearLabel.className = 'theme-wikimaster__tear-label';
  tearLabel.textContent = 'Glisse pour déchirer →';

  const tearTrack = document.createElement('div');
  tearTrack.className = 'theme-wikimaster__tear-track';
  tearTrack.setAttribute('aria-hidden', 'true');

  const tearFill = document.createElement('div');
  tearFill.className = 'theme-wikimaster__tear-fill';
  tearTrack.append(tearFill);
  packTop.append(tearLabel, tearTrack);

  const packBody = document.createElement('div');
  packBody.className = 'theme-wikimaster__pack-body';

  const packStamp = document.createElement('span');
  packStamp.className = 'theme-wikimaster__pack-stamp';
  packStamp.textContent = '100% ENCYCLOPÉDIQUE';

  const packEmblem = document.createElement('div');
  packEmblem.className = 'theme-wikimaster__pack-emblem';

  const packLogo = document.createElement('span');
  packLogo.className = 'theme-wikimaster__pack-logo';
  packLogo.textContent = 'WIKIMASTERS';

  const packSub = document.createElement('span');
  packSub.className = 'theme-wikimaster__pack-sub';
  packSub.textContent = 'ÉDITION SECRET SANTA • 5 CARTES';

  packEmblem.append(createPackGlobeSvg(), packLogo, packSub);

  const rarityRow = document.createElement('div');
  rarityRow.className = 'theme-wikimaster__pack-rarity-row';
  rarityRow.setAttribute('aria-hidden', 'true');
  for (const key of ['c', 'pc', 'sr', 'ur', 'l']) {
    const dot = document.createElement('span');
    dot.className = `theme-wikimaster__mini-dot theme-wikimaster__mini-dot--${key}`;
    dot.textContent = RARITY_META[key].code;
    rarityRow.append(dot);
  }

  packBody.append(packStamp, packEmblem, rarityRow);
  packEl.append(packTop, packBody);
  packStage.append(packEl);

  // --- Phase 2 & 3: 5-Card Stack ---
  const deckWrap = document.createElement('div');
  deckWrap.className = 'theme-wikimaster__deck-wrap';
  deckWrap.hidden = true;

  const counterEl = document.createElement('div');
  counterEl.className = 'theme-wikimaster__counter';

  const counterNum = document.createElement('span');
  counterNum.textContent = '1 / 5';

  const counterRarity = document.createElement('span');
  counterRarity.className = 'theme-wikimaster__counter-rarity';
  counterRarity.textContent = 'Commune';

  counterEl.append(counterNum, counterRarity);

  const deckEl = document.createElement('div');
  deckEl.className = 'theme-wikimaster__deck';

  // Mount the 4 filler cards now; Card #5 (name + portrait) stays unmounted & hidden until Card #4 leaves
  /** @type {Array<HTMLDivElement | null>} */
  const cardEls = FILLER_CARDS.map((spec, idx) => {
    const el = buildCollectorCard(spec);
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', idx === 0 ? '0' : '-1');
    el.setAttribute(
      'aria-label',
      `Carte ${idx + 1} sur 5 : ${spec.title}. Appuyer pour passer à la suivante.`
    );
    deckEl.append(el);
    return el;
  });

  // Slot 4 reserved for Legendary Card #5 (mounted only upon reveal so nothing flashes early)
  cardEls.push(null);

  deckWrap.append(counterEl, deckEl);
  arena.append(packStage, deckWrap);

  // Polite Live Region
  const srStatus = document.createElement('p');
  srStatus.className = 'sr-only';
  srStatus.setAttribute('aria-live', 'polite');

  // Compact Controls
  const controls = document.createElement('div');
  controls.className = 'theme-wikimaster__controls';

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  actionBtn.className = 'btn btn-primary theme-wikimaster__action-btn';
  actionBtn.textContent = 'Déchirer';

  const skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'theme-wikimaster__skip-btn';
  skipBtn.textContent = 'Passer';

  controls.append(actionBtn, skipBtn);
  root.append(fxCanvas, arena, srStatus, controls);
  container.append(root);

  const fxCtx = fxCanvas.getContext('2d');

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

  // --- Optional Procedural Web Audio (Foil Rip, Card Whoosh & Legendary Chord) ---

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

  function playFoilRipSound() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const duration = 0.24;
      const frameCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (0.7 + 0.3 * Math.sin(i * 0.08));
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      const t = ctx.currentTime;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(4200, t + duration);
      filter.Q.setValueAtTime(1.6, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start(t);
      source.stop(t + duration + 0.02);
    } catch {
      // Ignore Web Audio errors
    }
  }

  function playCardFlickSound(stepIndex) {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      const startFreq = 420 + stepIndex * 75;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 1.45, t + 0.06);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    } catch {
      // Ignore Web Audio errors
    }
  }

  function playLegendaryChord() {
    if (destroyed) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const t = ctx.currentTime;
      const notes = [
        { freq: 523.25, offset: 0, vol: 0.05, dur: 0.48 },
        { freq: 659.25, offset: 0.06, vol: 0.048, dur: 0.52 },
        { freq: 783.99, offset: 0.12, vol: 0.046, dur: 0.58 },
        { freq: 1046.5, offset: 0.18, vol: 0.04, dur: 0.68 },
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = t + note.offset;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(note.vol, start + 0.015);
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
        fxCtx.scale(1, Math.max(0.22, Math.abs(Math.cos(p.tilt))));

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

  function spawnLegendaryConfetti() {
    if (prefersReducedMotion || destroyed) return;

    const rect = deckEl.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height * 0.42;

    for (let i = 0; i < 56; i += 1) {
      const angle = (Math.PI * 2 * i) / 56 + (Math.random() - 0.5) * 0.32;
      const speed = 120 + Math.random() * 250;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 24,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 125,
        w: 6.5 + Math.random() * 4.5,
        h: 4 + Math.random() * 3.5,
        color,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI,
        vTilt: 5 + Math.random() * 7,
        life: 0,
        maxLife: 1.3 + Math.random() * 0.8,
        outline: color === '#fffdf7',
      });
    }

    startConfettiLoop();
  }

  // --- Legendary Card #5 Construction (Mounted Only When Card #4 Leaves) ---

  function ensureLegendaryCardMounted() {
    if (cardEls[4]) return cardEls[4];

    const portraitNode = createPortraitElement(target, 'wm-portrait');

    const legendaryCard = buildCollectorCard({
      rarity: 'l',
      title: target.displayName,
      desc: 'entité rare tirée au sort pour le Secret Santa du 16 janvier',
      atk: '9\u202f999',
      def: '9\u202f999',
      artworkNode: portraitNode,
    });

    legendaryCard.classList.add('is-sealed');
    legendaryCard.setAttribute(
      'aria-label',
      `Carte Légendaire : ${target.displayName}, Attaque 9 999, Défense 9 999.`
    );

    // Subtle Interactive Holographic Foil Tilt & Shine on Pointer Move / Touch Drag
    const updateFoilCoords = (event) => {
      if (destroyed || phase !== 'legendary') return;
      const rect = legendaryCard.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      const angle = 95 + nx * 55;

      legendaryCard.classList.add('is-foil-touch');
      legendaryCard.style.setProperty('--foil-x', `${(nx * 100).toFixed(1)}%`);
      legendaryCard.style.setProperty('--foil-y', `${(ny * 100).toFixed(1)}%`);
      legendaryCard.style.setProperty('--foil-angle', `${angle.toFixed(1)}deg`);

      if (!prefersReducedMotion) {
        const tiltY = (nx - 0.5) * 8;
        const tiltX = (0.5 - ny) * 8;
        legendaryCard.style.transform = `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
      }
    };

    const resetFoilTilt = () => {
      legendaryCard.classList.remove('is-foil-touch');
      legendaryCard.style.transform = '';
    };

    legendaryCard.addEventListener('pointerdown', updateFoilCoords, { signal });
    legendaryCard.addEventListener('pointermove', updateFoilCoords, { signal });
    legendaryCard.addEventListener('pointerup', resetFoilTilt, { signal });
    legendaryCard.addEventListener('pointercancel', resetFoilTilt, { signal });
    legendaryCard.addEventListener('pointerleave', resetFoilTilt, { signal });

    deckEl.append(legendaryCard);
    cardEls[4] = legendaryCard;
    return legendaryCard;
  }

  // --- Deck State Sync ---

  function updateCounterBadge(index) {
    const rarityKeys = ['c', 'pc', 'sr', 'ur', 'l'];
    const rKey = rarityKeys[Math.min(index, 4)];
    const info = RARITY_META[rKey];

    counterNum.textContent = `${index + 1} / 5`;
    counterRarity.textContent = info.label;

    const bgMap = {
      c: 'var(--wm-c-bg)',
      pc: 'var(--wm-pc-bg)',
      sr: 'var(--wm-sr-bg)',
      ur: 'var(--wm-ur-bg)',
      l: 'var(--wm-l-bg)',
    };
    counterRarity.style.backgroundColor = bgMap[rKey];
  }

  function syncDeckClasses() {
    for (let i = 0; i < 4; i += 1) {
      const card = cardEls[i];
      if (!card) continue;

      card.classList.remove('is-active', 'is-next', 'is-queued');

      if (i < activeCardIdx) {
        card.setAttribute('tabindex', '-1');
        card.setAttribute('aria-hidden', 'true');
      } else if (i === activeCardIdx) {
        card.classList.add('is-active');
        card.setAttribute('tabindex', '0');
        card.removeAttribute('aria-hidden');
      } else if (i === activeCardIdx + 1) {
        card.classList.add('is-next');
        card.setAttribute('tabindex', '-1');
      } else {
        card.classList.add('is-queued');
        card.setAttribute('tabindex', '-1');
      }
    }

    updateCounterBadge(activeCardIdx);
  }

  // --- Phase Transitions ---

  function enterLegendaryPhase({ silent = false, focusConfirm = false } = {}) {
    if (destroyed || hasTriggeredLegendary) return;
    hasTriggeredLegendary = true;
    phase = 'legendary';
    activeCardIdx = 4;

    clearPendingTimers();
    packStage.hidden = true;
    deckWrap.hidden = false;

    for (let i = 0; i < 4; i += 1) {
      const c = cardEls[i];
      if (!c) continue;
      if (
        !c.classList.contains('is-dismissed') &&
        !c.classList.contains('is-dismissed-left')
      ) {
        c.classList.remove('is-active', 'is-next', 'is-queued');
        c.classList.add('is-dismissed');
        c.setAttribute('aria-hidden', 'true');
        c.setAttribute('tabindex', '-1');
      }
    }

    const legendaryCard = ensureLegendaryCardMounted();
    legendaryCard.classList.remove('is-sealed', 'is-queued', 'is-next');
    legendaryCard.classList.add('is-active');

    updateCounterBadge(4);

    skipBtn.hidden = true;
    actionBtn.disabled = false;
    actionBtn.textContent = "C'est noté !";

    if (!silent) {
      pulseHaptic([8, 40, 12]);
      playLegendaryChord();
      spawnLegendaryConfetti();
    }

    srStatus.textContent = `Carte Légendaire tirée ! Ta cible du Secret Santa est ${target.displayName}.`;

    if (focusConfirm) {
      actionBtn.focus();
    }
  }

  function enterDeckPhase() {
    if (destroyed || phase === 'deck' || phase === 'legendary') return;
    phase = 'deck';
    activeCardIdx = 0;

    packStage.hidden = true;
    deckWrap.hidden = false;
    syncDeckClasses();

    actionBtn.disabled = false;
    actionBtn.textContent = 'Carte suivante';
    srStatus.textContent = `Booster ouvert ! Carte 1 sur 5 : ${FILLER_CARDS[0].title}.`;
  }

  function openBoosterPack() {
    if (destroyed || phase !== 'sealed') return;
    phase = 'ripping';
    tearPointerId = null;

    ensureAudioContext();
    pulseHaptic(8);
    playFoilRipSound();

    actionBtn.disabled = true;
    tearFill.style.width = '100%';
    packTop.classList.remove('is-dragging');
    packTop.style.transform = '';
    packTop.classList.add('is-ripped');

    if (prefersReducedMotion) {
      enterDeckPhase();
      return;
    }

    scheduleTimer(() => {
      packEl.classList.add('is-opening');
    }, 150);

    scheduleTimer(() => {
      enterDeckPhase();
    }, 390);
  }

  /**
   * Dismisses the current filler card (`0..3`) and advances to the next card.
   * @param {1 | -1} [direction]
   */
  function dismissCurrentCard(direction = 1) {
    if (destroyed || phase !== 'deck' || activeCardIdx >= 4) return;

    const currentCard = cardEls[activeCardIdx];
    if (!currentCard) return;

    ensureAudioContext();
    pulseHaptic(5);

    currentCard.classList.remove('is-active', 'is-dragging');
    currentCard.style.transform = '';
    currentCard.classList.add(
      direction < 0 ? 'is-dismissed-left' : 'is-dismissed'
    );
    currentCard.setAttribute('aria-hidden', 'true');
    currentCard.setAttribute('tabindex', '-1');

    const nextIdx = activeCardIdx + 1;
    activeCardIdx = nextIdx;

    if (nextIdx >= 4) {
      // Card #4 just left -> reveal Legendary Card #5 (portrait + name)!
      enterLegendaryPhase({ silent: false, focusConfirm: false });
      return;
    }

    playCardFlickSound(nextIdx);
    syncDeckClasses();

    const nextCardData = FILLER_CARDS[nextIdx];
    srStatus.textContent = `Carte ${nextIdx + 1} sur 5 : ${nextCardData.title}.`;
  }

  // --- Phase 1 Tear-Strip Pointer Physics ---

  function resetTearStripVisuals() {
    tearProgress = 0;
    packTop.classList.remove('is-dragging');
    packTop.style.transform = '';
    tearFill.style.width = '0%';
  }

  packTop.addEventListener(
    'pointerdown',
    (event) => {
      if (destroyed || phase !== 'sealed') return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;

      event.preventDefault();
      ensureAudioContext();

      tearPointerId = event.pointerId;
      tearStartX = event.clientX;
      tearProgress = 0;
      packTop.classList.add('is-dragging');

      try {
        packTop.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture issues
      }
    },
    { signal }
  );

  packTop.addEventListener(
    'pointermove',
    (event) => {
      if (destroyed || phase !== 'sealed' || event.pointerId !== tearPointerId) {
        return;
      }

      event.preventDefault();
      const rect = packTop.getBoundingClientRect();
      const width = Math.max(120, rect.width);
      const dx = event.clientX - tearStartX;
      const dir = dx >= 0 ? 1 : -1;

      tearProgress = Math.min(1, Math.abs(dx) / (width * 0.85));
      tearFill.style.width = `${Math.round(Math.min(1, tearProgress / TEAR_SNAP_THRESHOLD) * 100)}%`;

      const liftY = -tearProgress * 22;
      const shiftX = dir * tearProgress * 26;
      const peelRot = -dir * tearProgress * 15;
      packTop.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${peelRot.toFixed(1)}deg)`;

      if (tearProgress >= TEAR_SNAP_THRESHOLD) {
        try {
          if (packTop.hasPointerCapture?.(event.pointerId)) {
            packTop.releasePointerCapture(event.pointerId);
          }
        } catch {
          // Ignore release errors
        }
        openBoosterPack();
      }
    },
    { signal }
  );

  const handleTearPointerEnd = (event) => {
    if (destroyed || event.pointerId !== tearPointerId) return;

    try {
      if (packTop.hasPointerCapture?.(event.pointerId)) {
        packTop.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    tearPointerId = null;
    if (phase !== 'sealed') return;

    if (tearProgress >= TEAR_SNAP_THRESHOLD) {
      openBoosterPack();
    } else {
      resetTearStripVisuals();
    }
  };

  packTop.addEventListener('pointerup', handleTearPointerEnd, { signal });
  packTop.addEventListener('pointercancel', handleTearPointerEnd, { signal });

  packTop.addEventListener(
    'keydown',
    (event) => {
      if (destroyed || phase !== 'sealed') return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openBoosterPack();
      }
    },
    { signal }
  );

  // --- Phase 2 Card Tap / Swipe Pointer Physics ---

  for (let idx = 0; idx < 4; idx += 1) {
    const card = cardEls[idx];
    if (!card) continue;

    card.addEventListener(
      'pointerdown',
      (event) => {
        if (destroyed || phase !== 'deck' || activeCardIdx !== idx) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;

        event.preventDefault();
        ensureAudioContext();

        swipePointerId = event.pointerId;
        swipeStartX = event.clientX;
        swipeStartY = event.clientY;
        swipeDx = 0;
        card.classList.add('is-dragging');

        try {
          card.setPointerCapture(event.pointerId);
        } catch {
          // Ignore capture issues
        }
      },
      { signal }
    );

    card.addEventListener(
      'pointermove',
      (event) => {
        if (
          destroyed ||
          phase !== 'deck' ||
          activeCardIdx !== idx ||
          event.pointerId !== swipePointerId
        ) {
          return;
        }

        event.preventDefault();
        swipeDx = event.clientX - swipeStartX;
        const rot = Math.max(-14, Math.min(14, swipeDx * 0.065));
        const dropY = Math.min(18, Math.abs(swipeDx) * 0.08);
        card.style.transform = `translate3d(${swipeDx.toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      },
      { signal }
    );

    const handleCardPointerEnd = (event) => {
      if (destroyed || event.pointerId !== swipePointerId) return;

      try {
        if (card.hasPointerCapture?.(event.pointerId)) {
          card.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      swipePointerId = null;
      if (phase !== 'deck' || activeCardIdx !== idx) return;

      const dx = event.clientX - swipeStartX;
      const dy = event.clientY - swipeStartY;
      const moved = Math.hypot(dx, dy);

      if (Math.abs(dx) >= CARD_SWIPE_DISMISS_PX) {
        dismissCurrentCard(dx >= 0 ? 1 : -1);
      } else if (moved < 14) {
        dismissCurrentCard(idx % 2 === 0 ? 1 : -1);
      } else {
        card.classList.remove('is-dragging');
        card.style.transform = '';
      }
    };

    card.addEventListener('pointerup', handleCardPointerEnd, { signal });
    card.addEventListener('pointercancel', handleCardPointerEnd, { signal });

    card.addEventListener(
      'keydown',
      (event) => {
        if (destroyed || phase !== 'deck' || activeCardIdx !== idx) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          dismissCurrentCard(1);
        }
      },
      { signal }
    );
  }

  // --- Primary CTA, Skip & Sound Controls ---

  actionBtn.addEventListener(
    'click',
    () => {
      if (phase === 'sealed') {
        openBoosterPack();
      } else if (phase === 'deck') {
        dismissCurrentCard(activeCardIdx % 2 === 0 ? 1 : -1);
      } else if (phase === 'legendary') {
        actionBtn.disabled = true;
        onReveal();
      }
    },
    { signal }
  );

  skipBtn.addEventListener(
    'click',
    () => {
      enterLegendaryPhase({ silent: true, focusConfirm: true });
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
    clearPendingTimers();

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
