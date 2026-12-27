/**
 * Lightweight state machine and view manager.
 *
 * Supported states:
 *   - `picker`       : Minimal participant selector (title + large touch buttons)
 *   - `confirm`      : Accessible confirmation dialog layered over current view
 *   - `theme-stage`  : Edge-to-edge full-viewport stage with floating corner controls
 *   - `revealed`     : Ultra-minimal post-reveal view (portrait, target name, 2 actions)
 *   - `error`        : Graceful fallback if assignment data is corrupt or missing
 *
 * Guarantees:
 *   - Every view and theme cleanup hook runs before transitioning away.
 *   - Per-view AbortController prevents stale DOM listener leaks.
 *   - Monotonic navigation token prevents async dynamic import race conditions.
 *   - All dynamic text is injected via `textContent` (zero unescaped `innerHTML`).
 */

import { EVENT_CONFIG, PARTICIPANTS, getParticipantById } from './config.js';
import { getTargetId } from './data/assignments.js';
import {
  clearAllSessionData,
  clearRevealState,
  clearSelectedUserId,
  getHasRevealed,
  getSelectedUserId,
  setHasRevealed,
  setSelectedUserId,
} from './storage.js';
import { loadThemeRenderer } from './themes/registry.js';
import { createPortraitElement } from './utils/portraits.js';

/**
 * Helper to create an element safely with textContent and attributes.
 * @param {string} tag
 * @param {{ className?: string, text?: string, attrs?: Record<string, string> }} [options]
 */
function createEl(tag, options = {}) {
  const el = document.createElement(tag);
  if (options.className) el.className = options.className;
  if (options.text !== undefined) el.textContent = options.text;
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      el.setAttribute(key, value);
    }
  }
  return el;
}

/**
 * Returns focusable elements inside a container for modal focus trapping.
 * @param {HTMLElement} container
 * @returns {HTMLElement[]}
 */
function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
}

/**
 * Creates the Secret Santa router/state manager.
 * @param {{ rootEl: HTMLElement, modalRootEl: HTMLElement, demoBadgeEl: HTMLElement | null }} mounts
 */
export function createRouter({ rootEl, modalRootEl }) {
  let currentState = 'picker';
  let activeUserId = null;
  let navigationToken = 0;

  /** @type {(() => void) | null} */
  let activeThemeCleanup = null;

  /** @type {AbortController | null} */
  let viewAbortController = null;

  /** @type {AbortController | null} */
  let modalAbortController = null;

  /** @type {HTMLElement | null} */
  let modalReturnFocusEl = null;

  /**
   * Cleans up any active theme module and view-scoped listeners.
   */
  function cleanupActiveView() {
    if (activeThemeCleanup) {
      const fn = activeThemeCleanup;
      activeThemeCleanup = null;
      try {
        fn();
      } catch (error) {
        console.warn('[Router] Theme cleanup threw an error:', error);
      }
    }

    if (viewAbortController) {
      viewAbortController.abort();
      viewAbortController = null;
    }
  }

  /**
   * Closes any open modal and restores focus to its trigger element.
   */
  function closeModal({ restoreFocus = true } = {}) {
    if (modalAbortController) {
      modalAbortController.abort();
      modalAbortController = null;
    }

    modalRootEl.replaceChildren();
    modalRootEl.hidden = true;
    rootEl.removeAttribute('aria-hidden');

    const returnTarget = modalReturnFocusEl;
    modalReturnFocusEl = null;

    if (restoreFocus && returnTarget && document.contains(returnTarget)) {
      returnTarget.focus();
    }
  }

  /**
   * Moves keyboard/screen-reader focus smoothly to the new view's heading.
   * @param {HTMLElement | null} focusTarget
   */
  function focusViewHeading(focusTarget) {
    if (!focusTarget) return;
    focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /**
   * Opens an accessible modal dialog (used for identity confirmation and user switch).
   * @param {{
   *   title: string,
   *   body: string,
   *   confirmLabel: string,
   *   cancelLabel: string,
   *   triggerEl?: HTMLElement | null,
   *   onConfirm: () => void,
   *   onCancel?: () => void
   * }} config
   */
  function openConfirmModal(config) {
    closeModal({ restoreFocus: false });

    const previousState = currentState;
    currentState = 'confirm';
    modalReturnFocusEl = config.triggerEl ?? document.activeElement;
    modalAbortController = new AbortController();
    const { signal } = modalAbortController;

    const hasBody = typeof config.body === 'string' && config.body.trim().length > 0;
    const dialogAttrs = {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'confirm-modal-title',
    };
    if(hasBody){
      dialogAttrs['aria-describedby'] = 'confirm-modal-body';
    }

    const dialog = createEl('div', {
      className: 'modal-card',
      attrs: dialogAttrs,
    });

    const titleEl = createEl('h2', {
      className: 'modal-title',
      text: config.title,
      attrs: { id: 'confirm-modal-title' },
    });

    const bodyEl = hasBody
    ? createEl('p', {
      className: 'modal-body',
      text: config.body,
      attrs: { id: 'confirm-modal-body' },
    })
    : null;

    const actionsEl = createEl('div', { className: 'modal-actions' });

    const confirmBtn = createEl('button', {
      className: 'btn btn-primary',
      text: config.confirmLabel,
      attrs: { type: 'button' },
    });

    const cancelBtn = createEl('button', {
      className: 'btn btn-secondary',
      text: config.cancelLabel,
      attrs: { type: 'button' },
    });

    const handleCancel = () => {
      currentState = previousState;
      closeModal({ restoreFocus: true });
      if (config.onCancel) config.onCancel();
    };

    const handleConfirm = () => {
      closeModal({ restoreFocus: false });
      config.onConfirm();
    };

    confirmBtn.addEventListener('click', handleConfirm, { signal });
    cancelBtn.addEventListener('click', handleCancel, { signal });

    modalRootEl.addEventListener(
      'click',
      (event) => {
        if (event.target === modalRootEl) {
          handleCancel();
        }
      },
      { signal }
    );

    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          handleCancel();
          return;
        }

        if (event.key === 'Tab') {
          const focusables = getFocusableElements(dialog);
          if (focusables.length === 0) return;

          const first = focusables[0];
          const last = focusables[focusables.length - 1];

          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      },
      { signal }
    );

    actionsEl.append(confirmBtn, cancelBtn);
    if (bodyEl) {
      dialog.append(titleEl, bodyEl, actionsEl);
    } else {
      dialog.append(titleEl, actionsEl);
    }

    modalRootEl.replaceChildren(dialog);
    modalRootEl.hidden = false;
    rootEl.setAttribute('aria-hidden', 'true');

    confirmBtn.focus();
  }

  /**
   * Prompts for quick confirmation before switching to another participant.
   * @param {HTMLElement | null} triggerEl
   */
  function requestUserSwitch(triggerEl) {
    openConfirmModal({
      title: 'Changer de prénom ?',
      confirmLabel: 'Oui',
      cancelLabel: 'Non',
      triggerEl,
      onConfirm: () => {
        if (activeUserId) {
          clearRevealState(activeUserId);
        }
        clearSelectedUserId();
        activeUserId = null;
        goToPicker();
      },
    });
  }

  /**
   * Resolves giver & target objects for a user ID.
   * Returns null if either is missing or corrupted.
   * @param {string} userId
   */
  function resolvePair(userId) {
    const giver = getParticipantById(userId);
    if (!giver) return null;

    const targetId = getTargetId(giver.id);
    if (!targetId) return null;

    const target = getParticipantById(targetId);
    if (!target) return null;

    return { giver, target };
  }

  /**
   * Renders a graceful error view if assignment data is corrupted.
   * @param {string} message
   */
  function goToError(message) {
    navigationToken += 1;
    closeModal({ restoreFocus: false });
    cleanupActiveView();
    currentState = 'error';
    viewAbortController = new AbortController();
    const { signal } = viewAbortController;

    const view = createEl('section', { className: 'view' });
    const card = createEl('div', { className: 'error-card' });

    const title = createEl('h1', {
      className: 'error-title',
      text: 'Oups, petit souci dans les enveloppes',
    });

    const text = createEl('p', {
      className: 'error-text',
      text: message,
    });

    const resetBtn = createEl('button', {
      className: 'btn btn-primary',
      text: 'Revenir à la liste des prénoms',
      attrs: { type: 'button' },
    });

    resetBtn.addEventListener(
      'click',
      () => {
        clearSelectedUserId();
        activeUserId = null;
        goToPicker();
      },
      { signal }
    );

    card.append(title, text, resetBtn);
    view.append(card);
    rootEl.replaceChildren(view);
    focusViewHeading(title);
  }

  /**
   * VIEW 1: Decluttered Picker — short title + tappable participant buttons only.
   */
  function goToPicker() {
    navigationToken += 1;
    closeModal({ restoreFocus: false });
    cleanupActiveView();
    currentState = 'picker';
    viewAbortController = new AbortController();
    const { signal } = viewAbortController;

    const view = createEl('section', {
      className: 'view view-picker',
      attrs: { 'aria-labelledby': 'picker-heading' },
    });

    const header = createEl('header', { className: 'picker-header' });
    const heading = createEl('h1', {
      className: 'picker-title',
      text: EVENT_CONFIG.title,
      attrs: { id: 'picker-heading' },
    });

    header.append(heading);

    const list = createEl('ul', {
      className: 'picker-grid',
      attrs: { 'aria-label': 'Liste des participants' },
    });

    for (const participant of PARTICIPANTS) {
      const item = createEl('li');
      const btn = createEl('button', {
        className: 'participant-btn',
        attrs: {
          type: 'button',
          'data-user-id': participant.id,
        },
      });

      const nameEl = createEl('span', {
        className: 'participant-name',
        text: participant.displayName,
      });

      const chevron = createEl('span', {
        className: 'participant-chevron',
        text: '→',
        attrs: { 'aria-hidden': 'true' },
      });

      btn.append(nameEl, chevron);
      btn.addEventListener(
        'click',
        () => {
          openConfirmModal({
            title: "C'est bien toi ?",
            body: `${participant.displayName} ?`,
            confirmLabel: 'Oui',
            cancelLabel: 'Non',
            triggerEl: btn,
            onConfirm: () => {
              setSelectedUserId(participant.id);
              activeUserId = participant.id;
              if (getHasRevealed(participant.id)) {
                goToRevealed(participant.id);
              } else {
                goToThemeStage(participant.id);
              }
            },
          });
        },
        { signal }
      );

      item.append(btn);
      list.append(item);
    }

    view.append(header, list);
    rootEl.replaceChildren(view);
    focusViewHeading(heading);
  }

  /**
   * VIEW 3: Full-viewport Theme Stage with compact floating corner controls.
   * @param {string} userId
   */
  async function goToThemeStage(userId) {
    const token = ++navigationToken;
    closeModal({ restoreFocus: false });
    cleanupActiveView();

    const pair = resolvePair(userId);
    if (!pair) {
      goToError(
        'Impossible de lire ton tirage pour le moment. Préviens l’organisateur pour qu’il vérifie le fichier des attributions.'
      );
      return;
    }

    currentState = 'theme-stage';
    activeUserId = pair.giver.id;
    viewAbortController = new AbortController();
    const { signal } = viewAbortController;

    const view = createEl('section', {
      className: 'view view-stage',
      attrs: { 'aria-label': `Animation Secret Santa de ${pair.giver.displayName}` },
    });

    const switchBtn = createEl('button', {
      className: 'stage-floating-btn stage-floating-switch',
      text: 'Changer',
      attrs: {
        type: 'button',
        'aria-label': 'Changer de prénom',
      },
    });
    switchBtn.addEventListener(
      'click',
      () => requestUserSwitch(switchBtn),
      { signal }
    );
    

    const stageHost = createEl('div', {
       className: 'stage-host',
       attrs: { id: 'theme-stage-host' },
     });
 
     const loadingEl = createEl('p', {
       className: 'stage-loading',
       text: 'Préparation de ton tirage…',
     });
     stageHost.append(loadingEl);

    view.append(switchBtn, stageHost);
    rootEl.replaceChildren(view);

    const renderTheme = await loadThemeRenderer(pair.giver.themeKey);

    if (token !== navigationToken) {
      return;
    }

    let revealedOnce = false;
    const handleReveal = () => {
      if (revealedOnce || token !== navigationToken) return;
      revealedOnce = true;
      setHasRevealed(pair.giver.id, true);
      goToRevealed(pair.giver.id);
    };

    try {
      stageHost.replaceChildren();
      const maybeCleanup = renderTheme(stageHost, {
        giver: pair.giver,
        target: pair.target,
        participants: PARTICIPANTS,
        onReveal: handleReveal,
      });

      if (typeof maybeCleanup === 'function') {
        activeThemeCleanup = maybeCleanup;
      }
    } catch (error) {
      console.error('[Router] Theme module crashed during render:', error);
      goToError(
        'Une petite erreur s’est glissée dans l’animation. Recharge la page ou réessaie dans un instant.'
      );
      return;
    }

    const stageHeading = stageHost.querySelector('h1, h2');
    focusViewHeading(stageHeading ?? stageHost);
  }

  /**
   * VIEW 4: Ultra-minimal Post-Reveal View — portrait, bold target name, "Revoir" & "Changer".
   * @param {string} userId
   */
  function goToRevealed(userId) {
    navigationToken += 1;
    closeModal({ restoreFocus: false });
    cleanupActiveView();

    const pair = resolvePair(userId);
    if (!pair) {
      goToError(
        'Impossible d’afficher les détails de ton tirage. Vérifie avec l’organisateur.'
      );
      return;
    }

    currentState = 'revealed';
    activeUserId = pair.giver.id;
    viewAbortController = new AbortController();
    const { signal } = viewAbortController;

    const { giver, target } = pair;

    const view = createEl('section', {
      className: 'view view-revealed',
      attrs: { 'aria-labelledby': 'revealed-heading' },
    });

    const portraitEl = createPortraitElement(target, 'reveal-portrait');

    const targetName = createEl('h1', {
      className: 'reveal-target-name',
      text: target.displayName,
      attrs: { id: 'revealed-heading' },
    });

    const actions = createEl('div', { className: 'reveal-actions' });

    const replayBtn = createEl('button', {
      className: 'btn btn-secondary reveal-action-btn',
      text: 'Revoir',
      attrs: { type: 'button' },
    });
    replayBtn.addEventListener(
      'click',
      () => {
        clearRevealState(giver.id);
        goToThemeStage(giver.id);
      },
      { signal }
    );

    const switchBtn = createEl('button', {
      className: 'btn btn-secondary reveal-action-btn',
      text: 'Changer',
      attrs: { type: 'button' },
    });
    switchBtn.addEventListener(
      'click',
      () => requestUserSwitch(switchBtn),
      { signal }
    );

    actions.append(replayBtn, switchBtn);
    view.append(portraitEl, targetName, actions);
    rootEl.replaceChildren(view);
    focusViewHeading(targetName);
  }

  /**
   * Handles optional `?reset=1` query param and removes stray tracking params/hashes
   * without altering the app base path.
   */
  function processAndCleanUrl() {
    const url = new URL(window.location.href);
    const shouldReset = url.searchParams.get('reset') === '1';

    if (shouldReset) {
      clearAllSessionData(PARTICIPANTS);
    }

    if (url.search || url.hash) {
      try {
        window.history.replaceState(null, '', url.pathname);
      } catch {
        // Ignore History API restrictions on unusual file/sandbox origins
      }
    }
  }

  /**
   * Initializes the router, updates the demo badge, and resolves initial route.
   */
  function init() {

    processAndCleanUrl();

    const savedUserId = getSelectedUserId();
    if (!savedUserId) {
      goToPicker();
      return;
    }

    const participant = getParticipantById(savedUserId);
    if (!participant) {
      clearSelectedUserId();
      goToPicker();
      return;
    }

    activeUserId = participant.id;
    if (getHasRevealed(participant.id)) {
      goToRevealed(participant.id);
    } else {
      goToThemeStage(participant.id);
    }
  }

  return {
    init,
    getState: () => currentState,
  };
}
