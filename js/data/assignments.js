/**
 * Tirage Secret Santa généré via `scripts/generate_assignments.py` (cycle unique de Sattolo).
 * Ne pas éditer manuellement — relancer le script pour régénérer un tirage.
 */

export const IS_MOCK_DATA = false;

const ENCODED_ASSIGNMENTS = 'eyJtYXRoaXMiOiJtYXJ0aW4tYSIsIm1hcmlvbiI6ImZyZWRlcmljayIsImV2YSI6ImFsd2VuYSIsIm1hcnRpbi1zIjoibWF0aGlzIiwiYWx3ZW5hIjoibWFydGluLXMiLCJmcmVkZXJpY2siOiJsb2ljIiwibWFydGluLWEiOiJtYXJpb24iLCJsb2ljIjoiZXZhIn0=';

/**
 * Décode la table des attributions depuis Base64 (UTF-8) de manière défensive.
 * @param {string} encoded
 * @returns {Readonly<Record<string, string>> | null}
 */
function decodeAssignments(encoded) {
  if (typeof encoded !== 'string' || encoded.length === 0) {
    return null;
  }

  try {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed = JSON.parse(jsonText);

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    return Object.freeze(parsed);
  } catch {
    return null;
  }
}

const ASSIGNMENTS = decodeAssignments(ENCODED_ASSIGNMENTS);

/**
 * Retourne l'identifiant de la cible attribuée à `giverId`, ou `null` si invalide.
 * @param {string} giverId
 * @returns {string | null}
 */
export function getTargetId(giverId) {
  if (!ASSIGNMENTS || typeof giverId !== 'string') {
    return null;
  }

  const key = giverId.trim();
  if (!key || !Object.prototype.hasOwnProperty.call(ASSIGNMENTS, key)) {
    return null;
  }

  const targetId = ASSIGNMENTS[key];
  if (typeof targetId !== 'string' || targetId.length === 0 || targetId === key) {
    return null;
  }

  return targetId;
}

/**
 * Vérifie silencieusement l'intégrité du tirage (bijection, zéro auto-tirage, cycle unique).
 * @returns {{ valid: boolean, reason?: string }}
 */
export function validateAssignmentsIntegrity() {
  if (!ASSIGNMENTS) {
    return { valid: false, reason: 'Impossible de décoder les attributions.' };
  }

  const givers = Object.keys(ASSIGNMENTS);
  const total = givers.length;
  if (total < 2) {
    return { valid: false, reason: 'Moins de 2 participants dans le tirage.' };
  }

  const giverSet = new Set(givers);
  const targetSet = new Set();

  for (const giver of givers) {
    const target = ASSIGNMENTS[giver];
    if (typeof target !== 'string' || target.length === 0) {
      return { valid: false, reason: 'Cible invalide détectée.' };
    }
    if (giver === target) {
      return { valid: false, reason: 'Auto-attribution détectée.' };
    }
    if (!giverSet.has(target)) {
      return { valid: false, reason: 'Cible hors liste des participants.' };
    }
    targetSet.add(target);
  }

  if (targetSet.size !== total) {
    return { valid: false, reason: 'Doublon de cible détecté.' };
  }

  const start = givers[0];
  let current = start;
  const visited = new Set();

  for (let i = 0; i < total; i += 1) {
    if (visited.has(current)) {
      return { valid: false, reason: 'Sous-cycle isolé détecté.' };
    }
    visited.add(current);
    current = ASSIGNMENTS[current];
  }

  if (visited.size !== total || current !== start) {
    return { valid: false, reason: 'Le tirage ne forme pas un cycle unique.' };
  }

  return { valid: true };
}
