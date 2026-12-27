import { clubId } from '../src/services/fixtures.js';

// Dedicated synthetic demo only. Do not overwrite the administrator’s selections.
export async function initPlayerDemo(db){
  await db.transaction(async tx=>{
    const existing=(await tx.query("select 1 from football.fixtures where tournament='ft:B' and match_id=12")).rows.length;
    if (existing && (await tx.query("select 1 from football.fixtures where tournament='ft:B' and match_id=4 and home='demo-team-4' and away='demo-harbour'")).rows.length) return;
    const {rows:[{player}]}=await tx.query("select player from football.identities where person='demo-8'");
    if(!existing) await tx.exec(`
      update football.fixtures set away_name=case match_id when 1 then 'Atlas FC' else 'East City' end
        where tournament='ft:A';
      update football.fixtures set away_name='North United',source='FT' where tournament='ft:B' and match_id=1;
    `);
    for(let i=1;i<=12;i++){
      const former=i>=2 && i<=4;
      if(existing && !former) continue;
      const own=former?'demo-harbour':clubId;
      const ownName=former?'Harbour FC':'Swoosh';
      const away=i%2===0;
      const a=i%3,b=1;
      if (i>1) {
        const team='demo-team-'+i;
        const name=['Atlas FC','South Rangers','West City'][i%3];
        await tx.query(`insert into football.fixtures
          (tournament,match_id,home,away,kickoff,home_goals,away_goals,home_name,away_name,source)
          values ('ft:B',$1,$2,$3,$4,$5,$6,$7,$8,'FT') on conflict(tournament,match_id) do update set home=excluded.home,away=excluded.away,home_name=excluded.home_name,away_name=excluded.away_name`,
          [i,away?team:own,away?own:team,new Date(Date.UTC(2026,11,8+i,14,0)).toISOString(),
            away?b:a,away?a:b,away?name:ownName,away?ownName:name]);
        if(existing) await tx.query("update football.fixtures set source='FT' where tournament='ft:B' and match_id=$1",[i]);
      }
      await tx.query(`insert into football.appearances
        (tournament,match_id,player,person,role,position,rating,goals,assists,shots,passes,completed,tackles,won,played_home)
        values ('ft:B',$1,$2,'demo-8',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [i,player,i===4?'sub_on':'start',away?'CM':'CAM',i===1?null:6+i%4+0.2,
          i===1?null:Number(a===2),i===1?null:Number(a>0),i===1?null:i%4+1,
          i===1?null:16+i,i===1?null:14+i,away?3:null,away?2:null,!away]);
    }
  });
}

export function readPlayerDemo(db,player){
  return db.transaction(async tx=>{
    await tx.exec('set local role anon');
    const {rows:[{profile}]}=await tx.query('select public.player_football_profile($1) as profile',[player]);
    return profile;
  });
}
