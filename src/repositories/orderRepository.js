import { BaseRepository } from './baseRepository';

class OrderRepository extends BaseRepository {
  constructor() {
    super('orders');
  }

  async findAll() {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async findByProfileId(profileId) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*, order_items(*, products(*))')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async createOrderWithItems(orderData, itemsData) {
    // We create the order, then items
    const { data: order, error: orderError } = await this.client
      .from(this.resourceName)
      .insert(orderData)
      .select()
      .single();

    if (orderError) throw orderError;

    const items = itemsData.map(item => ({ ...item, order_id: order.id }));
    const { error: itemsError } = await this.client
      .from('order_items')
      .insert(items);

    if (itemsError) throw itemsError;

    return order;
  }
}

export const orderRepository = new OrderRepository();
