import { notificationRepository } from '../repositories/notificationRepository';
import { handleSupabaseError } from '../utils/errors';

class NotificationService {
  async createNotification(payload) {
    try {
      return await notificationRepository.create(payload);
    } catch (error) {
      handleSupabaseError(error, 'Failed to create notification');
    }
  }
}

export const notificationService = new NotificationService();
