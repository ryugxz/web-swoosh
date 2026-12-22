import { supabase } from '../lib/supabase';

/**
 * Base boundary for future PostgreSQL repositories.
 * Phase S1 deliberately does not define tables or CRUD operations.
 */
export class BaseRepository {
  constructor(resourceName) {
    this.resourceName = resourceName;
    this.client = supabase;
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

  async create(payload) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .insert(payload)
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
