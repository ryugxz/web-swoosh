export function formerCommand(db,input,user='00000000-0000-4000-8000-000000000023'){
  return db.transaction(async tx=>{
    const editor=input.action!=='list';
    if(editor)await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[user]);
    await tx.exec(editor?'set local role authenticated':'set local role anon');
    const read=['list','editor'].includes(input.action);
    const sql=read?'select public.former_players($1) result':'select public.save_former_player($1) result';
    return (await tx.query(sql,[read?editor:input])).rows[0].result;
  });
}

export async function initFormer(db){
  await db.transaction(async tx=>{
    if((await tx.query("select 1 from dev_local.applied where name='former-demo'")).rows.length)return;
    const examples=[
      ['Orion','ST','2022-06','2025-08',81,42,11],
      ['Sable','CB','2021-04','2025-03',64,0,null],
      ['Atlas','CAM','2023-02','2024-12',52,12,28],
      ['Echo','GK',null,'2024-02',null,null,null],
      ['Nova','LW',null,null,null,null,null],
    ];
    const {rows:[cup]}=await tx.query("insert into public.club_honours(name,edition,type) values ('Demo Cup','2024','cup') returning id");
    for(const [name,pos,joined,left,apps,goals,assists] of examples){
      const {rows:[player]}=await tx.query("insert into public.players(first_name,last_name,nickname,position,status,is_active) values('Demo','Archive',$1,$2,'retired',false) returning id",[name,pos]);
      if(name==='Nova')continue;
      const {rows:[record]}=await tx.query("insert into football.former_players(player_id,display_name,joined,left_on,apps,goals,assists,published) values ($1,$2,$3,$4,$5,$6,$7,true) returning id",
        [player.id,name,joined&&joined+'-01',left+'-01',apps,goals,assists]);
      if(name==='Orion'||name==='Atlas')await tx.query('insert into football.former_honours values($1,$2)',[record.id,cup.id]);
    }
    await tx.exec("insert into dev_local.applied values ('former-demo')");
  });
}
