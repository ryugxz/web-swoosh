import { statsRepository } from '../repositories/statsRepository';
import { handleSupabaseError } from '../utils/errors';

/**
 * Retrieves career stats for a player from Supabase (Admin).
 */
const getPlayerCareerStats = async (playerId) => {
  try {
    return await statsRepository.getCareerStats(playerId);
  } catch (error) {
    handleSupabaseError(error, 'Failed to fetch player career stats');
  }
};

/**
 * Updates player stats in Supabase (Admin).
 */
const updatePlayerStats = async (playerId, payload) => {
  try {
    return await statsRepository.updatePlayerStats(playerId, payload);
  } catch (error) {
    handleSupabaseError(error, 'Failed to update player stats');
  }
};

/**
 * Reads totals recalculated by the match statistics trigger.
 */
const refreshPlayerStats = async (playerId) => {
  try {
    return await statsRepository.refreshPlayerStats(playerId);
  } catch (error) {
    handleSupabaseError(error, 'Failed to refresh player stats');
  }
};

/**
 * Retrieves match player stats from Supabase (Admin).
 */
const getMatchStats = async (matchId) => {
  try {
    return await statsRepository.getMatchStats(matchId);
  } catch (error) {
    handleSupabaseError(error, 'Failed to fetch match stats');
  }
};

/**
 * Upserts match player stats in Supabase (Admin).
 */
const upsertMatchPlayerStats = async (payload) => {
  try {
    return await statsRepository.upsertMatchPlayerStats(payload);
  } catch (error) {
    handleSupabaseError(error, 'Failed to upsert match player stats');
  }
};

// ---------------------------------------------------------------------------
// Namespace export — consumed by adminService & services/index.js
// ---------------------------------------------------------------------------

export const statsService = {
  getPlayerCareerStats,
  updatePlayerStats,
  refreshPlayerStats,
  getMatchStats,
  upsertMatchPlayerStats,
};
