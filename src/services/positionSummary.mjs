export function positionSummary(player, rows) {
  const roles = new Map();
  function add(pos,kind) {
    if (pos && !roles.has(pos)) roles.set(pos,{pos,kind,count:0});
  }
  add(player.position,'primary');
  add(player.secondary_position,'secondary');
  const seen = new Set();
  for (const {key,position} of rows) {
    if (!position || seen.has(key)) continue;
    seen.add(key);
    add(position,'other');
    roles.get(position).count++;
  }
  const values = [...roles.values()];
  return [...values.filter(p=>p.kind!=='other'), ...values.filter(p=>p.kind==='other')
    .sort((a,b)=>b.count-a.count || a.pos.localeCompare(b.pos))];
}
