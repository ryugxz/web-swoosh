/**
 * Player Position Constants
 * ─────────────────────────
 * Single source of truth for all position-related data.
 *
 * The database stores REAL football positions (CB, CAM, ST, etc.).
 * The public-facing frontend displays GROUPED positions (GK, DEF, MID, FWD).
 * Admin interfaces allow selecting real positions.
 */

/** Grouped position categories shown to public users */
export const POSITION_GROUPS = {
  GK: 'GK',
  DEF: 'DEF',
  MID: 'MID',
  FWD: 'FWD',
};

/**
 * Maps every real football position to its display group.
 * This is the core mapping — all helpers derive from it.
 */
export const POSITION_GROUP_MAP = {
  GK:  POSITION_GROUPS.GK,

  LB:  POSITION_GROUPS.DEF,
  CB:  POSITION_GROUPS.DEF,
  RB:  POSITION_GROUPS.DEF,
  LWB: POSITION_GROUPS.DEF,
  RWB: POSITION_GROUPS.DEF,

  CDM: POSITION_GROUPS.MID,
  CM:  POSITION_GROUPS.MID,
  CAM: POSITION_GROUPS.MID,
  LM:  POSITION_GROUPS.MID,
  RM:  POSITION_GROUPS.MID,

  LW:  POSITION_GROUPS.FWD,
  RW:  POSITION_GROUPS.FWD,
  CF:  POSITION_GROUPS.FWD,
  ST:  POSITION_GROUPS.FWD,
};

/** All valid real positions — for admin dropdowns and validation */
export const PRIMARY_POSITIONS = Object.keys(POSITION_GROUP_MAP);

/**
 * Secondary position options — null represents "None".
 * Used in admin forms where secondary_position is optional.
 */
export const SECONDARY_POSITIONS = [null, ...PRIMARY_POSITIONS];

/** Grouped display options for public-facing filters (GK, DEF, MID, FWD) */
export const GROUP_OPTIONS = Object.values(POSITION_GROUPS);

/**
 * Positions organised by group — for <optgroup> dropdowns in admin forms.
 * Each entry has a group label and the real positions within it.
 */
export const GROUPED_POSITION_OPTIONS = [
  { group: POSITION_GROUPS.GK,  positions: ['GK'] },
  { group: POSITION_GROUPS.DEF, positions: ['LB', 'CB', 'RB', 'LWB', 'RWB'] },
  { group: POSITION_GROUPS.MID, positions: ['CDM', 'CM', 'CAM', 'LM', 'RM'] },
  { group: POSITION_GROUPS.FWD, positions: ['LW', 'RW', 'CF', 'ST'] },
];

/**
 * Get all real positions that belong to a display group.
 * @param {string} group - One of 'GK', 'DEF', 'MID', 'FWD'
 * @returns {string[]} Array of real position codes
 */
export function getPositionsForGroup(group) {
  return PRIMARY_POSITIONS.filter((pos) => POSITION_GROUP_MAP[pos] === group);
}
