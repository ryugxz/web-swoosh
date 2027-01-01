function displayDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}(-\d{2})?$/.test(value)) return '—';
  const month = value.length === 7;
  const date = new Date(month ? value + '-01' : value);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(value)) return '—';
  return date.toLocaleDateString('en-US', {month:'short', day:month ? undefined : 'numeric', year:'numeric', timeZone:'UTC'});
}

export function playerFacts(player) {
  return [
    ['Date of Birth', displayDate(player.birth_date)],
    ['Country', player.country?.trim() || '—'],
    ['Joined Team', displayDate(player.joined ?? player.join_date ?? player.joined_at?.slice(0,10))],
  ];
}
