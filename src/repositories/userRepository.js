import { BaseRepository } from './baseRepository';

class UserRepository extends BaseRepository {
  constructor() {
    super('profiles');
  }

  async findAll() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async findById(id) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async findByEmail(email) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('email', email)
      .maybeSingle();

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

  async create(profileData) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .insert(profileData)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
}

export const userRepository = new UserRepository();

