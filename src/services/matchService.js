import { matchRepository } from '../repositories/matchRepository';
import { handleSupabaseError } from '../utils/errors';

/**
 * Retrieves all matches for Admin listing.
 */
const getMatches = async () => {
  try {
    return await matchRepository.findAll();
  } catch (error) {
    handleSupabaseError(error, 'Failed to fetch matches');
  }
};

/**
 * Creates a new match (Admin).
 */
const createMatch = async (matchData) => {
  try {
    return await matchRepository.create(matchData);
  } catch (error) {
    handleSupabaseError(error, 'Failed to create match');
  }
};

/**
 * Updates an existing match (Admin).
 */
const updateMatch = async (id, matchData) => {
  try {
    return await matchRepository.update(id, matchData);
  } catch (error) {
    handleSupabaseError(error, 'Failed to update match');
  }
};

/**
 * Deletes a match (Admin).
 */
const deleteMatch = async (id) => {
  try {
    return await matchRepository.delete(id);
  } catch (error) {
    handleSupabaseError(error, 'Failed to delete match');
  }
};

// ---------------------------------------------------------------------------
// Namespace export — consumed by adminService & services/index.js
// ---------------------------------------------------------------------------

export const matchService = {
  getMatches,
  createMatch,
  updateMatch,
  deleteMatch,
};
