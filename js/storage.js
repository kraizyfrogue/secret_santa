/**
 * Safe localStorage wrapper with graceful fallback for iOS Safari private mode,
 * disabled storage, or quota errors.
 *
 * Persisted keys:
 * - `selectedUserId`: string ID of the active participant
 * - `hasRevealed:<id>`: 'true' once the reveal animation has been completed
 */

const SELECTED_USER_KEY = 'selectedUserId';
const REVEAL_PREFIX = 'hasRevealed:';

/** In-memory fallback when localStorage is unavailable */
const memoryStore = new Map();

function safeGetItem(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  }
}

function safeSetItem(key, value) {
  memoryStore.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private browsing / restricted storage: in-memory fallback remains active
  }
}

function safeRemoveItem(key) {
  memoryStore.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors gracefully
  }
}

function getRevealKey(userId) {
  return `${REVEAL_PREFIX}${userId}`;
}

/**
 * Returns the persisted participant ID, or null if none is stored.
 * @returns {string | null}
 */
export function getSelectedUserId() {
  const value = safeGetItem(SELECTED_USER_KEY);
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

/**
 * Saves the selected participant ID.
 * @param {string} userId
 */
export function setSelectedUserId(userId) {
  if (typeof userId !== 'string' || !userId) return;
  safeSetItem(SELECTED_USER_KEY, userId);
}

/**
 * Clears the stored participant ID.
 */
export function clearSelectedUserId() {
  safeRemoveItem(SELECTED_USER_KEY);
}

/**
 * Checks whether the given user has already completed their reveal animation.
 * @param {string} userId
 * @returns {boolean}
 */
export function getHasRevealed(userId) {
  if (typeof userId !== 'string' || !userId) return false;
  return safeGetItem(getRevealKey(userId)) === 'true';
}

/**
 * Sets whether the given user has completed their reveal animation.
 * @param {string} userId
 * @param {boolean} revealed
 */
export function setHasRevealed(userId, revealed) {
  if (typeof userId !== 'string' || !userId) return;
  if (revealed) {
    safeSetItem(getRevealKey(userId), 'true');
  } else {
    safeRemoveItem(getRevealKey(userId));
  }
}

/**
 * Removes the reveal flag for a specific user.
 * @param {string} userId
 */
export function clearRevealState(userId) {
  if (typeof userId !== 'string' || !userId) return;
  safeRemoveItem(getRevealKey(userId));
}

/**
 * Clears the active user and any stored reveal state for all known participants.
 * @param {readonly { id: string }[]} [participants]
 */
export function clearAllSessionData(participants = []) {
  clearSelectedUserId();
  for (const participant of participants) {
    clearRevealState(participant.id);
  }
}
