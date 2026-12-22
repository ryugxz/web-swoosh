export const USER_ROLES = {
  ADMIN: 'admin',
  MEMBER: 'member',
};

export const USER_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
};

export const PLAYER_STATUS = {
  ACTIVE: 'active',
  INJURED: 'injured',
  LOANED: 'loaned',
  RETIRED: 'retired',
};

/** @deprecated Use PRIMARY_POSITIONS from './playerPositions' instead */
export { PRIMARY_POSITIONS as PLAYER_POSITIONS } from './playerPositions';

export const MATCH_STATUS = {
  SCHEDULED: 'scheduled',
  LIVE: 'live',
  COMPLETED: 'completed',
  POSTPONED: 'postponed',
  CANCELLED: 'cancelled',
};

export const MATCH_RESULT = {
  WIN: 'win',
  LOSS: 'loss',
  DRAW: 'draw',
};

export const ORDER_STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
};

export const PAYMENT_STATUS = {
  UNPAID: 'unpaid',
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
};

export const BUCKETS = {
  AVATARS: 'avatars',
  PLAYERS: 'players',
  PRODUCTS: 'products',
  MATCH_IMAGES: 'match-images',
  MISC: 'misc',
};
