/**
 * Application entry point.
 *
 * DEV TESTING NOTE:
 * - Test all 7 themes cleanly from the Picker by clicking any participant,
 *   simulating the reveal, then clicking "Ce n'est pas moi (changer)" (or
 *   opening `/?reset=1` in the address bar to wipe localStorage instantly).
 * - In Step 5, overwrite `js/data/assignments.js` with the real Sattolo cycle
 *   and set `export const IS_MOCK_DATA = false;` to hide the "Mode démo" badge.
 */

import { createRouter } from './router.js';
import { IS_MOCK_DATA, validateAssignmentsIntegrity } from './data/assignments.js';

function bootstrap() {
  const rootEl = document.getElementById('app');
  const modalRootEl = document.getElementById('modal-root');

  if (!rootEl || !modalRootEl) {
    console.error('[App] Missing required DOM mount nodes (#app or #modal-root).');
    return;
  }

  if (IS_MOCK_DATA) {
    const check = validateAssignmentsIntegrity();
    if (!check.valid) {
      console.warn('[App] Assignment integrity check failed:', check.reason);
    }
  }

  const router = createRouter({ rootEl, modalRootEl });
  router.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
