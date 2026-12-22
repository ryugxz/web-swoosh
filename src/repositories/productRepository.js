import { BaseRepository } from './baseRepository';

class ProductRepository extends BaseRepository {
  constructor() {
    super('products');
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
      .eq('active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async findBySlug(slug) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('slug', slug)
      .single();

    if (error) throw error;
    return data;
  }
}

export const productRepository = new ProductRepository();
