import { BaseRepository } from './baseRepository';

class StatsRepository extends BaseRepository {
  constructor() {
    super('player_stats');
  }

  async getCareerStats(playerId) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('player_id', playerId)
      .maybeSingle();
      
    if (error) throw error;
    return data;
  }

  async getMatchStats(matchId) {
    const { data, error } = await this.client
      .from('match_player_stats')
      .select('*, players(*)')
      .eq('match_id', matchId);

    if (error) throw error;
    return data;
  }

  async createMatchStat(statData) {
    const { data, error } = await this.client
      .from('match_player_stats')
      .insert(statData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async upsertMatchPlayerStats(payload) {
    const { data, error } = await this.client
      .from('match_player_stats')
      .upsert(payload, { onConflict: 'match_id,player_id' })
      .select();

    if (error) throw error;
    return data;
  }

  async updatePlayerStats(playerId, payload) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .upsert({ ...payload, player_id: playerId }, { onConflict: 'player_id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async refreshPlayerStats(playerId) {
    // Match writes already recalculate totals via a database trigger.
    return this.getCareerStats(playerId);
  }
}

export const statsRepository = new StatsRepository();
