// เท็กซ์เจอร์กระดาษแบบคงที่ เพื่อให้ภาพตัวอย่างตรงกับภาพดาวน์โหลด
let paper;
function grain(ctx,h){
  if(!paper){
    const tile=document.createElement('canvas');
    tile.width=tile.height=210;
    const pen=tile.getContext('2d');
    const pixels=pen.createImageData(210,210);
    let s=2025;
    for(let i=0;i<pixels.data.length;i+=4){
      s=s*16807%2147483647;
      pixels.data.fill(s%256,i,i+3);
      pixels.data[i+3]=22;
    }
    pen.putImageData(pixels,0,0);
    paper=ctx.createPattern(tile,'repeat');
  }
  ctx.fillStyle=paper;ctx.fillRect(0,0,1080,h);
}

export function swooshPoster({ctx,game,kind,title,pic,teamLogo,sheets,formation,squad,hours,roles,focus}){
  const h=ctx.canvas.height,black='#191816',gold='#b29d68',sand='#d6c38b',white='#fffdf5';
  const {teams,score,md,date,time}=game;
  const xi=kind==='xi',result=kind==='result',trial=kind==='trial';
  const box=(x,y,w,d,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,d);};
  // วัดความสูงตัวพิมพ์จริงก่อนจัดบรรทัด เพื่อรองรับฟอนต์สำรองบนมือถือ
  function label(str,x,y,width,height,color=white,align='center',stretch=false,exact=false){
    const value=exact?String(str):String(str).toUpperCase();
    if(!value)return;
    ctx.save();
    ctx.font='bold 120px "Arial Narrow", Arial, Tahoma, sans-serif';
    const metrics=ctx.measureText(value),sy=height/ctx.measureText('H').actualBoundingBoxAscent;
    const sx=Math.min(stretch?Infinity:sy,width/metrics.width);
    ctx.translate(x,y+height);ctx.scale(sx,sy);
    ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(value,0,0);
    ctx.restore();
  }
  function badge(team,x,y,size){
    ctx.save();ctx.translate(x,y);ctx.scale(size/120,size/120);teamLogo(team,0,0);ctx.restore();
  }
  function photo(x,y,w,d){
    const ratio=Math.max(w/pic.width,d/pic.height);
    ctx.drawImage(pic,(pic.width-w/ratio)*focus,(pic.height-d/ratio)*.2,w/ratio,d/ratio,x,y,w,d);
  }
  function fade(x,y,w,d,from,to){
    const g=ctx.createLinearGradient(0,y,0,y+d);
    g.addColorStop(0,from);g.addColorStop(1,to);box(x,y,w,d,g);
  }
  box(0,0,1080,h,black);
  if(xi){
    fade(0,0,1080,h,'#0b0b0a','#88764f');
    ctx.globalAlpha=.11;photo(0,0,1080,h);ctx.globalAlpha=1;
    const bench=squad.slice(11),rows=Math.ceil(bench.length/3);
    const gap=Math.min(42,(h*.32-65)/Math.max(rows,1));
    const bottom=h-32-rows*gap,top=h*.181,step=(bottom-55-top)/3;
    badge(teams[0],99,top*.48,90);
    badge(teams[1],981,top*.48,90);
    if(title.toUpperCase()==='STARTING XI'){
      label('STARTING',168,top*.19,589,top*.54,white,'left',true);
      label('XI',784,top*.19,125,top*.54,sand,'left',true);
    }else label(title,540,top*.19,735,top*.54);
    label(game.league.toUpperCase()+'   /   MD '+md+'     •     '+formation,540,top*.81,720,22,sand);
    squad.slice(0,11).forEach(({i,num,name},index)=>{
      const x=48+(index%4)*250,y=top+Math.floor(index/4)*step+18;
      const d=step-25,img=sheets[Math.floor((i??0)/4)],w=img.width/2,b=img.height/2;
      const scale=Math.max(234/w,d/b);
      box(x,y,234,d,gold);
      if(i==null)label(num,x+117,y+d*.14,160,d*.45,black);
      else ctx.drawImage(img,(i%2)*w+(w-234/scale)*.5,(i%4>1?b:0)+(b-d/scale)*.12,234/scale,d/scale,x,y,234,d);
      fade(x,y+d*.46,234,d*.54,'#58422100','#2b2110');
      box(x,y+d-53,234,53,'#9c834ae6');
      label(num,x+26,y+d-37,36,21,black);
      label(name,x+54,y+d-41,168,23,white,'left',false,true);
    });
    const end=top+step*2+18;
    box(798,end,234,step-25,gold);
    label('MATCHDAY',915,end+step*.19,194,27,black);
    label(md,915,end+step*.36,170,step*.31);
    label(time+' ICT',915,end+step*.74,194,23,black);
    if(rows)label('SUBSTITUTES',540,bottom-39,450,21,sand);
    bench.forEach((p,i)=>{
      const col=i%3,row=Math.floor(i/3),count=Math.min(3,bench.length-row*3);
      label(p.name,540+(col-(count-1)/2)*330,bottom+row*gap,305,Math.min(23,gap*.57),white,'center',false,true);
    });
  }else if(result){
    const y=h*.155;
    ctx.globalAlpha=.07;
    label('SWOOSH',540,0,1390,h*.41,sand,'center',true);
    ctx.globalAlpha=1;
    photo(142,y,796,h-2*y);
    fade(142,y,796,h*.17,'#000b','#0000');
    fade(142,h-y-h*.2,796,h*.2,'#0000','#000c');
    const split=title.toUpperCase()==='FULL TIME';
    label(split?'FULL':title,540,h*.05,split?490:927,h*.17,sand,'center',split);
    if(split)label('TIME',540,h*.772,490,h*.17,sand,'center',true);
    ctx.save();ctx.translate(980,h/2);ctx.rotate(Math.PI/2);
    label(game.league.toUpperCase()+'     /     MATCHDAY '+md,0,-19,h*.65,36,sand,'center',true);
    ctx.restore();
    teams.forEach((team,i)=>{
      const base=h/2+(i-1)*143;
      box(0,base,272,143,team.startsWith('Swoosh')?gold:black);
      badge(team,74,base+71,97);
      label(score[i],197,base+25,103,93);
    });
    label(teams.join('   V   '),48,h-46,780,23,white,'left');
    label(date,1032,h-46,180,23,white,'right');
  }else{
    const top=h*.245;
    fade(0,0,1080,h,'#b8a471','#51452f');
    label(trial?'EA FC CLUBS':game.league.toUpperCase()+'   /   MD '+md,52,42,620,30,black,'left');
    label('SWOOSH',1028,40,298,35,white,'right');
    photo(0,top,1080,h-top);
    fade(0,top,1080,140,'#0008','#0000');
    fade(0,h*.54,1080,h*.46,'#0000','#060503');
    label(title,540,top*.36,990,top*.74,white,'center',true);
    if(trial){
      label('POSITIONS',54,h-316,900,29,sand,'left');
      const lines=roles.length>6?[roles.slice(0,6),roles.slice(6)]:[roles];
      lines.forEach((a,i)=>label(a.join('  /  ')||'—',52,h-253+i*77,972,lines.length===1?122:62,white,'left'));
      label(hours,54,h-78,676,29,white,'left');
      label('DM  /  FANPAGE',1026,h-78,262,29,sand,'right');
    }else{
      badge(teams[0],105,h-260,113);badge(teams[1],105,h-105,113);
      label('VS',105,h-199,70,28,sand);
      teams.forEach((name,i)=>label(name,203,h-286+i*155,530,49,white,'left'));
      label(date,1024,h-182,280,36,sand,'right');
      label(time,1024,h-120,275,72,white,'right');
    }
  }
  grain(ctx,h);
}
