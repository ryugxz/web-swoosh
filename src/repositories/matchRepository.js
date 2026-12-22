import { BaseRepository } from './baseRepository';

class MatchRepository extends BaseRepository {
  constructor() {
    super('matches');
  }

  async findAll() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .order('date', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async findRecent() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .lte('date', new Date().toISOString())
      .order('date', { ascending: false })
      .limit(5);

    if (error) throw error;
    return data;
  }

  async findUpcoming() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('status', 'scheduled')
      .gt('date', new Date().toISOString())
      .order('date', { ascending: true })
      .limit(5);

    if (error) throw error;
    return data;
  }
}

export const matchRepository = new MatchRepository();
