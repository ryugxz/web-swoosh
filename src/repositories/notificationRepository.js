import { BaseRepository } from './baseRepository';

class NotificationRepository extends BaseRepository {
  constructor() {
    super('notifications');
  }

  async findByProfileId(profileId) {
    const { data, error } = await this.client
      .from(this.resourceName)
      .select('*')
      .eq('profile_id', profileId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data ?? [];
  }

  async create(payload) {
    if (Array.isArray(payload)) {
      const { error } = await this.client.from(this.resourceName).insert(payload);
      if (error) throw error;
      return;
    }
    const { data, error } = await this.client
      .from(this.resourceName)
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
}

export const notificationRepository = new NotificationRepository();
