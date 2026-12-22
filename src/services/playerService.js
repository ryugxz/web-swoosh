import { playerRepository } from '../repositories/playerRepository';
import { handleSupabaseError } from '../utils/errors';
import { uploadFile } from '../utils/storageHelper';
import { BUCKETS } from '../constants/types';

/**
 * Retrieves all players for Admin listing.
 */
const getPlayers = async () => {
  try {
    return await playerRepository.findAll();
  } catch (error) {
    handleSupabaseError(error, 'Failed to fetch players');
  }
};

/**
 * Creates a new player (Admin).
 * Optionally uploads a player image to Supabase Storage.
 */
const createPlayer = async (playerData, imageFile = null) => {
  try {
    const player = await playerRepository.create(playerData);

    if (imageFile) {
      const path = `${player.id}/player-${Date.now()}`;
      const url = await uploadFile(BUCKETS.PLAYERS, path, imageFile);
      return await playerRepository.update(player.id, { photo_url: url });
    }

    return player;
  } catch (error) {
    handleSupabaseError(error, 'Failed to create player');
  }
};

/**
 * Updates an existing player (Admin).
 * Optionally uploads a new player image to Supabase Storage.
 */
const updatePlayer = async (id, playerData, imageFile = null) => {
  try {
    let data = { ...playerData };

    if (imageFile) {
      const path = `${id}/player-${Date.now()}`;
      const url = await uploadFile(BUCKETS.PLAYERS, path, imageFile);
      data.photo_url = url;
      data.thumbnail_url = null;
    }

    return await playerRepository.update(id, data);
  } catch (error) {
    handleSupabaseError(error, 'Failed to update player');
  }
};

/**
 * Deletes a player (Admin).
 */
const deletePlayer = async (id) => {
  try {
    return await playerRepository.delete(id);
  } catch (error) {
    handleSupabaseError(error, 'Failed to delete player');
  }
};

// ---------------------------------------------------------------------------
// Namespace export — consumed by adminService & services/index.js
// ---------------------------------------------------------------------------

export const playerService = {
  getPlayers,
  createPlayer,
  updatePlayer,
  deletePlayer,
};
