export async function replayKey(id){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));
  return 'swoosh:replay:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}

export function youtubeId(value){
  try{
    const u=new URL(value.trim());
    if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
    const host=u.hostname.replace(/^(www|m)\./,'');
    const id=host==='youtu.be'?u.pathname.slice(1):
      host==='youtube.com'?(u.pathname==='/watch'?u.searchParams.get('v'):
        u.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)$/)?.[1]):null;
    return /^[a-zA-Z0-9_-]{11}$/.test(id??'')?id:null;
  }catch{return null;}
}

export function matchDraft(game,clubId,choice={}){
  const home=game.team[0]._id===clubId;
  const opponent=game.team[home?1:0].name;
  const [ours,theirs]=home?game.fullTime:[...game.fullTime].reverse();
  const score=ours+'–'+theirs;
  const outcome=ours===theirs?'เสมอ':ours>theirs?'ชนะ':'แพ้';
  const result='สวูช'+outcome+' '+opponent+' '+score;
  const venue=home?'เปิดบ้านรับ':'ออกไปเยือน';
  const title=choice.focus==='defence'&&theirs===0&&ours?'สวูชเก็บคลีนชีต ชนะ '+opponent+' '+score:
    choice.focus==='attack'&&ours>theirs?'สวูชยิง '+ours+' ประตู เก็บชัยเหนือ '+opponent:
    ours===0&&theirs===0?'สวูชเสมอ '+opponent+' แบบไร้สกอร์':result;
  const date=Number.isFinite(Date.parse(game.kickOff))?
    new Date(game.kickOff).toLocaleDateString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'long'}):'';
  const competition=game.tnm.fullName+' ฤดูกาล '+game.season;
  const lead=choice.lead==='venue'?'สวูช'+venue+' '+opponent+' ในรายการ '+competition:
    result+' ในรายการ '+competition;
  const detail=theirs===0?(ours?'สวูชรักษาคลีนชีตได้สำเร็จ':'ทั้งสองทีมรักษาคลีนชีตได้ตลอดเกม'):
    ours===theirs?'ทั้งสองทีมแบ่งกันไปทีมละ '+ours+' ประตู':
    ours>theirs?'สวูชจบเกมด้วยผลต่าง '+(ours-theirs)+' ประตู':
    ours?'สวูชทำได้ '+ours+' ประตู แต่เสียให้ '+opponent+' '+theirs+' ประตู':
    opponent+' เก็บคลีนชีตได้ในเกมนี้';
  const close=choice.lead==='venue'?'จบเกม '+result+' โดย '+detail:'เกม'+(home?'เหย้า':'เยือน')+'นัดนี้ '+detail;
  const headline=choice.headline?.replace('SCORE',score).replace('TEAM',()=>opponent);
  return {title:(headline||title).slice(0,120),body:(date?'เมื่อวันที่ '+date+' ':'')+lead+'\n\n'+close};
}

// Only the explicitly chosen, re-encoded still can become a public poster.
export async function posterFile(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8000000)throw Error();
  const bitmap=await createImageBitmap(file);
  try{
    const c=document.createElement('canvas');
    const scale=Math.min(1,960/bitmap.width,960/bitmap.height);
    c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale);
    if(!c.width||!c.height)throw Error();
    c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
    for(const quality of [.84,.68,.5,.32]){
      const picture=c.toDataURL('image/jpeg',quality);
      if(picture.length<=150000)return picture;
    }
    throw Error();
  }finally{bitmap.close();}
}
