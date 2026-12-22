import { orderRepository } from '../repositories/orderRepository';
import { handleSupabaseError } from '../utils/errors';

class OrderService {
  async getAdminOrders() {
    try {
      return await orderRepository.findAll();
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch orders');
    }
  }

  async getCustomerOrders(profileId) {
    try {
      return await orderRepository.findByProfileId(profileId);
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch customer orders');
    }
  }

  async createOrder(profileId, cartItems, shippingAddress) {
    try {
      const total_price = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const tracking_number = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 1000)}`;

      const orderData = {
        profile_id: profileId,
        total_price,
        shipping_address: shippingAddress,
        tracking_number,
      };

      const itemsData = cartItems.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        price: item.price,
      }));

      return await orderRepository.createOrderWithItems(orderData, itemsData);
    } catch (error) {
      handleSupabaseError(error, 'Failed to place order');
    }
  }

  async updateOrderStatus(id, status) {
    try {
      return await orderRepository.update(id, { status });
    } catch (error) {
      handleSupabaseError(error, 'Failed to update order status');
    }
  }
}

export const orderService = new OrderService();
