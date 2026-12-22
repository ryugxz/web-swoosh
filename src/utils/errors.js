/**
 * Standardized error handling for Supabase operations.
 * Throws a formatted error message that can be caught by the UI/Services.
 * 
 * @param {Object} error - The error object returned by Supabase
 * @param {string} customMessage - An optional custom message prefix
 */
export const handleSupabaseError = (error, customMessage = 'An error occurred') => {
  console.error(`${customMessage}:`, error);
  
  if (error?.message) {
    throw new Error(`${customMessage}: ${error.message}`);
  }
  
  throw new Error(customMessage);
};

/**
 * Custom application error class if needed for specific logic errors
 */
export class AppError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}
