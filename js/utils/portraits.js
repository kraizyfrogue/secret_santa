/**
 * Safe portrait DOM builder with automatic handcrafted monogram fallback.
 * Prevents broken-image icons when portrait PNG assets are not yet present.
 */

const TINT_COUNT = 4;

/**
 * Extracts 1–2 uppercase initials from a participant's display name.
 * Examples: "Mathis" -> "M", "Martin S." -> "MS", "Loïc" -> "L".
 *
 * @param {string | undefined} displayName
 * @returns {string}
 */
function extractInitials(displayName) {
  const cleaned = String(displayName ?? '').trim();
  if (!cleaned) return '?';

  const parts = cleaned
    .split(/[\s-]+/)
    .map((part) => part.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, ''))
    .filter(Boolean);

  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();

  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

/**
 * Returns a deterministic paper tint index (0..3) from a participant's ID/name.
 *
 * @param {string} seed
 * @returns {number}
 */
function getTintIndex(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % TINT_COUNT;
}

/**
 * Builds a portrait wrapper containing an `<img>` element that automatically
 * falls back to a handcrafted ink-bordered monogram card on error.
 *
 * @param {{ id?: string, displayName?: string, image?: string } | null | undefined} participant
 * @param {string} [className]
 * @returns {HTMLDivElement}
 */
export function createPortraitElement(participant, className = '') {
  const displayName = participant?.displayName ?? '';
  const imageSrc = typeof participant?.image === 'string' ? participant.image.trim() : '';
  const tintIndex = getTintIndex(participant?.id ?? displayName);

  const wrapper = document.createElement('div');
  wrapper.className = [
    'portrait-frame',
    `portrait-frame--tint-${tintIndex}`,
    className.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  let fallbackRendered = false;

  const showMonogramFallback = () => {
    if (fallbackRendered) return;
    fallbackRendered = true;
    wrapper.classList.add('is-fallback');

    const monogram = document.createElement('span');
    monogram.className = 'portrait-fallback';
    monogram.setAttribute('role', 'img');
    monogram.setAttribute(
      'aria-label',
      displayName ? `Portrait de ${displayName}` : 'Portrait'
    );

    const initialsEl = document.createElement('span');
    initialsEl.className = 'portrait-fallback__initials';
    initialsEl.setAttribute('aria-hidden', 'true');
    initialsEl.textContent = extractInitials(displayName);

    monogram.append(initialsEl);
    wrapper.append(monogram);
  };

  if (!imageSrc) {
    showMonogramFallback();
    return wrapper;
  }

  const img = document.createElement('img');
  img.src = imageSrc;
  img.alt = displayName ? `Portrait de ${displayName}` : 'Portrait';
  img.className = 'portrait-frame__img';
  img.loading = 'lazy';
  img.decoding = 'async';
  img.style.objectFit = 'cover';
  img.style.objectPosition = 'center';

  img.addEventListener(
    'error',
    () => {
      img.hidden = true;
      showMonogramFallback();
    },
    { once: true }
  );

  wrapper.append(img);
  return wrapper;
}
