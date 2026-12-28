export default function CompetitionOptions({cups,calendar}){
  const byId=new Map(calendar.map(m=>[m.cupId,m]));
  const info=c=>byId.get(c.id.replace(/^ft:/,''));
  const groups=Object.groupBy(cups,c=>info(c)?.parentId||'');
  return Object.entries(groups).map(([id,rows])=>{
    const options=rows.map(c=><option key={c.id} value={c.id}>{c.title}
      {cups.some(x=>x.title===c.title&&x.id!==c.id)?' · '+c.id.slice(-6):''}</option>);
    return id?<optgroup key={id} label={info(rows[0]).parent}>{options}</optgroup>:options;
  });
}