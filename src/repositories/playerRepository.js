import { BaseRepository } from './baseRepository';

class PlayerRepository extends BaseRepository {
  constructor() {
    super('players');
  }

  async findAll() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async findActive() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('is_active', true)
      .order('shirt_number', { ascending: true });

    if (error) throw error;
    return data;
  }

  async create(playerData) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .insert(playerData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async update(id, updates) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async delete(id) {
    const { error } = await this.client
      .from(this.resourceName)
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
}

export const playerRepository = new PlayerRepository();
