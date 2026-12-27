/**
 * Event metadata and participant directory.
 * Includes portrait paths and Marseille Tarot metadata for each participant.
 */

export const EVENT_CONFIG = Object.freeze({
  title: 'Secret Santa',
  eventDateShort: '16 janvier',
  eventDateFull: 'Samedi 16 janvier 2027',
});

export const PARTICIPANTS = Object.freeze([
  Object.freeze({
    id: 'mathis',
    displayName: 'Mathis',
    themeKey: 'poker',
    themeLabel: 'Tapis de poker',
    image: 'assets/portraits/mathis.svg',
    arcaneNumber: 'XVI',
    arcaneName: 'Le Pistolero',
  }),
  Object.freeze({
    id: 'marion',
    displayName: 'Marion',
    themeKey: 'bottle',
    themeLabel: 'Jeu de la bouteille',
    image: 'assets/portraits/marion.svg',
    arcaneNumber: '•',
    arcaneName: 'La Fêtarde',
  }),
  Object.freeze({
    id: 'eva',
    displayName: 'Eva',
    themeKey: 'scratch',
    themeLabel: 'Ticket à gratter',
    image: 'assets/portraits/eva.svg',
    arcaneNumber: 'XVII',
    arcaneName: 'La Diva',
  }),
  Object.freeze({
    id: 'martin-a',
    displayName: 'Martin A.',
    themeKey: 'wheel',
    themeLabel: 'Roue de la fortune',
    image: 'assets/portraits/martin-a.svg',
    arcaneNumber: 'XIX',
    arcaneName: 'Le Chauve',
  }),
  Object.freeze({
    id: 'martin-s',
    displayName: 'Martin S.',
    themeKey: 'wheel',
    themeLabel: 'Roue de la fortune',
    image: 'assets/portraits/martin-s.svg',
    arcaneNumber: 'VII',
    arcaneName: 'Le Coureur',
  }),
  Object.freeze({
    id: 'loic',
    displayName: 'Loïc',
    themeKey: 'football',
    themeLabel: 'Pronostic de foot',
    image: 'assets/portraits/loic.svg',
    arcaneNumber: 'XII',
    arcaneName: 'Le Pêcheur',
  }),
  Object.freeze({
    id: 'alwena',
    displayName: 'Alwena',
    themeKey: 'tarot',
    themeLabel: 'Tarot de Marseille',
    image: 'assets/portraits/alwena.svg',
    arcaneNumber: 'II',
    arcaneName: 'La Cartomancienne',
  }),
  Object.freeze({
    id: 'frederick',
    displayName: 'Frederick',
    themeKey: 'wikimaster',
    themeLabel: 'Booster WikiMaster',
    image: 'assets/portraits/frederick.svg',
    arcaneNumber: 'XIV',
    arcaneName: 'Le Plongeon',
  }),
]);

const PARTICIPANT_MAP = new Map(PARTICIPANTS.map((p) => [p.id, p]));

/**
 * Returns a participant record by ID, or null if not found.
 * @param {string | null | undefined} id
 */
export function getParticipantById(id) {
  if (typeof id !== 'string') return null;
  return PARTICIPANT_MAP.get(id) ?? null;
}

/**
 * Checks whether an ID belongs to the configured participant list.
 * @param {string | null | undefined} id
 */
export function isValidParticipantId(id) {
  return typeof id === 'string' && PARTICIPANT_MAP.has(id);
}
