import { playerService } from './playerService';
import { matchService } from './matchService';
import { productService } from './productService';
import { orderService } from './orderService';
import { userService } from './userService';
import { notificationService } from './notificationService';
import { statsService } from './statsService';
import { supabase } from '../lib/supabase';
import { handleSupabaseError } from '../utils/errors';

class AdminService {
  async getDashboardStats() {
    try {
      const [{ count: membersCount }, { count: playersCount }, { count: matchesCount }, { count: productsCount }, { count: ordersCount }] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('players').select('*', { count: 'exact', head: true }),
        supabase.from('matches').select('*', { count: 'exact', head: true }),
        supabase.from('products').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('*', { count: 'exact', head: true }),
      ]);

      return {
        membersCount: membersCount ?? null,
        playersCount: playersCount ?? null,
        matchesCount: matchesCount ?? null,
        productsCount: productsCount ?? null,
        ordersCount: ordersCount ?? null,
      };
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch dashboard statistics');
    }
  }

  async getRecentActivity() {
    try {
      const [{ data: players }, { data: matches }, { data: orders }, { data: profiles }] = await Promise.all([
        supabase.from('players').select('id, first_name, last_name, nickname, created_at').order('created_at', { ascending: false }).limit(3),
        supabase.from('matches').select('id, home_team, away_team, created_at').order('created_at', { ascending: false }).limit(3),
        supabase.from('orders').select('id, status, created_at').order('created_at', { ascending: false }).limit(3),
        supabase.from('profiles').select('id, display_name, created_at').order('created_at', { ascending: false }).limit(3),
      ]);

      return [
        ...(players ?? []).map((item) => ({ type: 'player', label: `New player added: ${item.nickname || [item.first_name, item.last_name].filter(Boolean).join(' ')}`, created_at: item.created_at })),
        ...(matches ?? []).map((item) => ({ type: 'match', label: `Match added: ${item.home_team} vs ${item.away_team}`, created_at: item.created_at })),
        ...(orders ?? []).map((item) => ({ type: 'order', label: `Order ${item.id.slice(0, 8)} marked ${item.status}`, created_at: item.created_at })),
        ...(profiles ?? []).map((item) => ({ type: 'member', label: `Member joined: ${item.display_name || 'Unknown'}`, created_at: item.created_at })),
      ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6);
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch recent activity');
    }
  }

  async getUsers() {
    return userService.getUsers();
  }

  async updateUserRole(id, role) {
    return userService.updateUserRole(id, role);
  }

  async updateUserStatus(id, status) {
    return userService.updateUserStatus(id, status);
  }

  async getPlayers() {
    return playerService.getPlayers();
  }

  async createPlayer(playerData, imageFile) {
    return playerService.createPlayer(playerData, imageFile);
  }

  async updatePlayer(id, playerData, imageFile) {
    return playerService.updatePlayer(id, playerData, imageFile);
  }

  async deletePlayer(id) {
    return playerService.deletePlayer(id);
  }

  async getPlayerStats(playerId) {
    return statsService.getPlayerCareerStats(playerId);
  }

  async updatePlayerStats(playerId, payload) {
    return statsService.updatePlayerStats(playerId, payload);
  }

  async refreshPlayerStats(playerId) {
    return statsService.refreshPlayerStats(playerId);
  }

  async getMatches() {
    return matchService.getMatches();
  }

  async createMatch(matchData) {
    return matchService.createMatch(matchData);
  }

  async updateMatch(id, matchData) {
    return matchService.updateMatch(id, matchData);
  }

  async deleteMatch(id) {
    return matchService.deleteMatch(id);
  }

  async getMatchStats(matchId) {
    return statsService.getMatchStats(matchId);
  }

  async upsertMatchPlayerStats(payload) {
    return statsService.upsertMatchPlayerStats(payload);
  }

  async getProducts() {
    return productService.getProducts();
  }

  async createProduct(productData, imageFile) {
    return productService.createProduct(productData, imageFile);
  }

  async updateProduct(id, productData, imageFile) {
    return productService.updateProduct(id, productData, imageFile);
  }

  async deleteProduct(id) {
    return productService.deleteProduct(id);
  }

  async getOrders() {
    return orderService.getAdminOrders();
  }

  async updateOrderStatus(id, status) {
    return orderService.updateOrderStatus(id, status);
  }

  async createNotification(payload) {
    return notificationService.createNotification(payload);
  }
}

export const adminService = new AdminService();
