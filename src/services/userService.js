import { userRepository } from '../repositories/userRepository';
import { authService } from './authService';
import { handleSupabaseError } from '../utils/errors';
import { canAccessAdmin } from './adminAccess';

class UserService {

  async getUsers() {
    try {
      return await userRepository.findAll();
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch users');
    }
  }

  async getProfile(id) {
    try {
      return await userRepository.findById(id);
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch profile');
    }
  }

  async getCurrentProfile() {
    try {
      const session = await authService.getCurrentSession();
      if (!session) return null;
      
      // Profiles are now uniquely linked to auth.uid() in the new v2 schema
      return await userRepository.findById(session.user.id);
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch current profile');
    }
  }

  async isAdmin() {
    try {
      const session = await authService.getCurrentSession();
      const id = session?.user?.id;
      return id ? canAccessAdmin(await this.getProfile(id), id) : false;
    } catch (error) {
      handleSupabaseError(error, 'Failed to check admin status');
    }
  }

  async updateProfile(id, data) {
    try {
      return await userRepository.update(id, data);
    } catch (error) {
      handleSupabaseError(error, 'Failed to update profile');
    }
  }

  async createProfile(data) {
    try {
      return await userRepository.create(data);
    } catch (error) {
      handleSupabaseError(error, 'Failed to create profile');
    }
  }

  async updateUserRole(id, role) {
    try {
      return await userRepository.update(id, { role });
    } catch (error) {
      handleSupabaseError(error, 'Failed to update user role');
    }
  }

  async updateUserStatus(id, status) {
    try {
      return await userRepository.update(id, { status });
    } catch (error) {
      handleSupabaseError(error, 'Failed to update user status');
    }
  }
}

export const userService = new UserService();
