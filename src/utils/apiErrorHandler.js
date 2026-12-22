const ERROR_MESSAGES = {
  AUTH: 'Your session could not be verified.',
  DATABASE: 'The requested data could not be processed.',
  STORAGE: 'The file operation could not be completed.',
  UNEXPECTED: 'An unexpected error occurred. Please try again.',
};

export class AppError extends Error {
  constructor(type = 'UNEXPECTED', message, cause) {
    super(message || ERROR_MESSAGES[type] || ERROR_MESSAGES.UNEXPECTED);
    this.name = 'AppError';
    this.type = type;
    this.cause = cause;
  }
}

export const toAppError = (error, type = 'UNEXPECTED') => {
  if (error instanceof AppError) return error;
  return new AppError(type, ERROR_MESSAGES[type] || ERROR_MESSAGES.UNEXPECTED, error);
};

export const getErrorMessage = (error) => toAppError(error).message;

export const logError = (context, error) => {
  console.error(`[${context}]`, error);
};

const AUTH_ERROR_MESSAGES = {
  'invalid login credentials': 'Email or password is incorrect.',
  'email not confirmed': 'Please verify your email address before signing in.',
  'user already registered': 'An account already exists for this email address.',
  'password should be at least': 'Password must be at least 8 characters.',
  'jwt expired': 'Your session has expired. Please sign in again.',
  'not authenticated': 'Please sign in to continue.',
};

export const toSafeAuthError = (error) => {
  const rawMessage = error?.message?.toLowerCase() || '';
  const message = Object.entries(AUTH_ERROR_MESSAGES).find(([key]) => rawMessage.includes(key))?.[1]
    || (rawMessage.includes('network') || rawMessage.includes('fetch') ? 'Network error. Please check your connection and try again.' : 'Authentication could not be completed. Please try again.');
  return new AppError('AUTH', message, error);
};
