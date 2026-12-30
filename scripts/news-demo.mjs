const demoAdmin='00000000-0000-4000-8000-000000000023';

export function newsCommand(db,command,id=demoAdmin){
  return db.transaction(async tx=>{
    const editor=!['list','match'].includes(command.action);
    if(editor)await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
    await tx.exec(editor?'set local role authenticated':'set local role anon');
    if(command.action==='match')return (await tx.query('select public.match_news($1,$2) result',[command.cup,command.game])).rows[0].result;
    const read=['list','editor'].includes(command.action);
    const sql=read?'select public.club_news($1) result':'select public.save_club_news($1) result';
    return (await tx.query(sql,[read?editor:command])).rows[0].result;
  });
}

export async function initNews(db){
  if((await db.query('select 1 from football.news limit 1')).rows.length)return;
  const examples=[
    {cover:'keeper',title:'เบื้องหลังการเตรียมทีมก่อนลงสนาม',body:'ทีมกลับมาฝึกซ้อมหลังวันพัก โดยแบ่งกลุ่มทบทวนการส่งบอลในพื้นที่แคบ ก่อนลงเล่นเกมจำลองในช่วงท้าย'},
    {cover:'midfield',title:'จากสนามซ้อมสู่โอกาสในทีมชุดใหญ่',body:'ผู้เล่นสำรองได้ร่วมซ้อมกับทีมชุดใหญ่ในสัปดาห์นี้ ทีมงานเน้นการยืนตำแหน่งและการสื่อสารเมื่อเสียบอล'},
    {cover:'captains',cup:'A',game:2,title:'สวูชเก็บสามแต้มในบ้าน เฉือนนอร์ท ยูไนเต็ด 1–0',
      body:'ประตูเดียวในครึ่งหลังตัดสินเกม ขณะที่แนวรับสวูชรักษาคลีนชีตจนจบการแข่งขัน\n\nทั้งสองทีมจบครึ่งแรกโดยยังทำประตูไม่ได้ หลังพักครึ่ง สวูชขยับเกมขึ้นทางริมเส้นและได้ประตูขึ้นนำจากจังหวะเปิดเข้ากลาง\n\nนอร์ท ยูไนเต็ด เร่งเกมในช่วงท้าย แต่แนวรับเจ้าบ้านสกัดบอลได้ก่อนถึงเขตโทษ จบเกมสวูชคว้าสามแต้มในบ้าน'},
  ];
  for(const item of examples)await newsCommand(db,{...item,action:'publish'});
}
