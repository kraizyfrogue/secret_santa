/**
 * Central theme registry mapping each participant's `themeKey` to its dynamic
 * ES module loader, plus a guaranteed fallback renderer if a module fails.
 *
 * Strict Theme Module Contract:
 *   export function renderTheme(container, { giver, target, onReveal }) -> (() => void) | void
 */

const THEME_LOADERS = Object.freeze({
  poker: () => import('./poker.js'),
  bottle: () => import('./bottle.js'),
  scratch: () => import('./scratch.js'),
  wheel: () => import('./wheel.js'),
  football: () => import('./football.js'),
  tarot: () => import('./tarot.js'),
  wikimaster: () => import('./wikimaster.js'),
});

/**
 * Safe fallback renderer displayed if a theme module is missing or throws on load.
 * Honors the exact theme module contract.
 *
 * @param {HTMLElement} container
 * @param {{ giver: object, target: object, onReveal: () => void }} context
 * @returns {() => void}
 */
export function renderFallbackTheme(container, { giver, onReveal }) {
  container.replaceChildren();

  const card = document.createElement('section');
  card.className = 'theme-placeholder';
  card.setAttribute('aria-labelledby', 'fallback-theme-title');

  const icon = document.createElement('div');
  icon.className = 'theme-placeholder-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '🎁';

  const badge = document.createElement('span');
  badge.className = 'theme-placeholder-badge';
  badge.textContent = 'Enveloppe de secours';

  const title = document.createElement('h1');
  title.id = 'fallback-theme-title';
  title.className = 'theme-placeholder-title';
  title.textContent = `Prêt pour ton tirage, ${giver.displayName} ?`;

  const teaser = document.createElement('p');
  teaser.className = 'theme-placeholder-teaser';
  teaser.textContent =
    'Ton animation personnalisée fait une petite sieste, mais ton destinataire est bien au chaud juste derrière ce bouton.';

  const cta = document.createElement('button');
  cta.type = 'button';
  cta.className = 'btn btn-primary theme-placeholder-cta';
  cta.textContent = 'Découvrir mon tirage';

  const handleClick = () => {
    cta.disabled = true;
    onReveal();
  };

  cta.addEventListener('click', handleClick);

  card.append(icon, badge, title, teaser, cta);
  container.append(card);

  return () => {
    cta.removeEventListener('click', handleClick);
    container.replaceChildren();
  };
}

/**
 * Dynamically loads a theme module by key and returns its `renderTheme` function.
 * Falls back cleanly to `renderFallbackTheme` on any load or contract error.
 *
 * @param {string} themeKey
 * @returns {Promise<(container: HTMLElement, context: object) => (() => void) | void>}
 */
export async function loadThemeRenderer(themeKey) {
  const loader = Object.prototype.hasOwnProperty.call(THEME_LOADERS, themeKey)
    ? THEME_LOADERS[themeKey]
    : null;

  if (!loader) {
    console.warn(`[ThemeRegistry] Unknown themeKey "${themeKey}". Using fallback.`);
    return renderFallbackTheme;
  }

  try {
    const mod = await loader();
    const renderer =
      typeof mod.renderTheme === 'function'
        ? mod.renderTheme
        : typeof mod.default === 'function'
          ? mod.default
          : null;

    if (!renderer) {
      console.warn(
        `[ThemeRegistry] Module "${themeKey}" does not export renderTheme(). Using fallback.`
      );
      return renderFallbackTheme;
    }

    return renderer;
  } catch (error) {
    console.warn(`[ThemeRegistry] Failed to load theme "${themeKey}":`, error);
    return renderFallbackTheme;
  }
}
