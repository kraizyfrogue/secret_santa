/**
 * Placeholder theme module for Loïc — Football prediction ("Pronostic de foot").
 * Header text stripped for decluttered stage; full theme arrives in Step 2.7.
 *
 * @param {HTMLElement} container
 * @param {{ giver: object, target: object, onReveal: () => void }} context
 * @returns {() => void}
 */
export function renderTheme(container, { onReveal }) {
  container.replaceChildren();

  const card = document.createElement('section');
  card.className = 'theme-placeholder';
  card.setAttribute('aria-label', 'Tirage de foot');

  const icon = document.createElement('div');
  icon.className = 'theme-placeholder-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '⚽';

  const cta = document.createElement('button');
  cta.type = 'button';
  cta.className = 'btn btn-primary theme-placeholder-cta';
  cta.textContent = 'Révéler';

  const handleReveal = () => {
    cta.disabled = true;
    onReveal();
  };

  cta.addEventListener('click', handleReveal);
  card.append(icon, cta);
  container.append(card);

  return () => {
    cta.removeEventListener('click', handleReveal);
    container.replaceChildren();
  };
}

export default renderTheme;
