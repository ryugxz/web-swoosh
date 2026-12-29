export function summarizeOffice(calendar, reviews) {
  const season = calendar?.defaults?.season ?? calendar?.seasons?.[0];
  const competitions = season && Array.isArray(calendar?.competitions)
    ? calendar.competitions.filter(item => item.season === season && !item.hidden).length
    : null;
  const waiting = Array.isArray(reviews) ? reviews.filter(row => !row.player || row.conflict || row.needsReview) : null;
  return {
    season, competitions, pending: waiting?.length ?? null,
    games: waiting ? new Set(waiting.map(row => row.game)).size : null,
  };
}

export function syncStatus(state, now) {
  if (state?.status === 'running' && now - Date.parse(state.started_at) > 120000) return 'expired';
  return state?.status;
}
