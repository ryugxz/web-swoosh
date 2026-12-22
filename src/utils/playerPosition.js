/**
 * Player Position Utilities
 * ─────────────────────────
 * Helpers for mapping real positions to display groups,
 * filtering players by position, and validation.
 */

import {
  POSITION_GROUP_MAP,
  POSITION_GROUPS,
  PRIMARY_POSITIONS,
} from '../constants/playerPositions';

/**
 * Get the display group for a real position.
 * @param {string} position - Real position code (e.g. 'CB', 'CAM', 'ST')
 * @returns {string} Group label ('GK', 'DEF', 'MID', 'FWD') or the original value if unknown
 *
 * @example
 *   getPositionGroup('CB')  // → 'DEF'
 *   getPositionGroup('CAM') // → 'MID'
 *   getPositionGroup('ST')  // → 'FWD'
 *   getPositionGroup('GK')  // → 'GK'
 */
export function getPositionGroup(position) {
  if (!position) return '';
  return POSITION_GROUP_MAP[position] || position;
}

/**
 * Check whether a position string is a valid real position.
 * @param {string} position - Position code to validate
 * @returns {boolean}
 */
export function isValidPosition(position) {
  return PRIMARY_POSITIONS.includes(position);
}

/**
 * Get a user-friendly display label for a position.
 * Returns the grouped label (DEF instead of CB).
 * @param {string} position - Real position code
 * @returns {string} Display label
 */
export function getPositionDisplayLabel(position) {
  return getPositionGroup(position);
}

/**
 * Filter an array of players to only those matching a given group.
 * @param {Array} players - Array of player objects (must have .position)
 * @param {string} group - Group to filter by ('GK', 'DEF', 'MID', 'FWD') or 'All'
 * @returns {Array} Filtered players
 */
export function filterPlayersByGroup(players, group) {
  if (!group || group === 'All') return players;
  return players.filter((p) => getPositionGroup(p.position) === group);
}

/**
 * Check if a player's position matches a filter value.
 * Supports both group-level filters (DEF → matches CB, LB, RB, etc.)
 * and exact position filters (CB → matches only CB).
 *
 * @param {string} playerPosition - The player's real position
 * @param {string} filterValue - Filter value ('All', a group, or a real position)
 * @returns {boolean}
 */
export function matchesPositionFilter(playerPosition, filterValue) {
  if (!filterValue || filterValue === 'All') return true;

  // If filterValue is a group name, compare against the player's group
  if (Object.values(POSITION_GROUPS).includes(filterValue)) {
    return getPositionGroup(playerPosition) === filterValue;
  }

  // Otherwise compare exact position
  return playerPosition === filterValue;
}
