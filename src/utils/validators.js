/**
 * Validation utilities
 */

/**
 * Check if a value is not empty
 * @param {*} value - Value to check
 * @returns {boolean}
 */
export const validateRequired = (value) => {
  if (typeof value === 'string') return value.trim().length > 0;
  return value != null;
};

/**
 * Validate email format
 * @param {string} email - Email to validate
 * @returns {boolean}
 */
export const validateEmail = (email) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email);
};

/**
 * Validate URL format
 * @param {string} url - URL to validate
 * @returns {boolean}
 */
export const validateUrl = (url) => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

export const normalizeUsername = (username) => username.trim().toLowerCase();

export const validateUsername = (username) => /^[a-z0-9_]{4,30}$/.test(normalizeUsername(username));

export const validatePassword = (password) => typeof password === 'string' && password.length >= 8;

export const validateDisplayName = (displayName) => typeof displayName === 'string' && displayName.trim().length >= 2 && displayName.trim().length <= 80;

export const validatePhone = (phone) => !phone || /^[+0-9()\-\s]{7,24}$/.test(phone);
