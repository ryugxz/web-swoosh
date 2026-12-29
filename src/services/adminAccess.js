export function canAccessAdmin(profile, accountId) {
  return Boolean(accountId && profile?.id === accountId &&
    profile.role === 'admin' && profile.status === 'active');
}
