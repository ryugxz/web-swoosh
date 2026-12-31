// Alternate artwork for the review. All dimensions are in output pixels.
export function campaign({ctx,game,kind,title,image,crest,teamLogo,formation,rows,squad,hours,roles,focus}){
  const h=ctx.canvas.height,extra=h-1080;
  const cream='#fff8e9',gold='#edc778',black='#10100e';
  const {teams,score,date,time,md}=game;
  const xi=kind==='xi',trial=kind==='trial',result=kind==='result';
  const footer=h-102;
  const box=(x,y,w,d,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,d);};
  function type(s,x,y,size,max,c=cream,align='left',font='bold'){
    ctx.font=(font==='900'?'normal':font)+' '+size+'px '+(font==='900'?'Impact, "Arial Black", Arial':font==='italic'?'Georgia':'Arial');
    ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(s,x,y,max);
  }
  function cut(x,y,w,d,c){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w-d*.34,y+d);ctx.lineTo(x-d*.34,y+d);ctx.closePath();
    ctx.fillStyle=c;ctx.fill();
  }
  function photo(x,y,w,d){
    const r=Math.max(w/image.width,d/image.height);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,d);ctx.clip();
    ctx.drawImage(image,x+(w-image.width*r)*focus,y+(d-image.height*r)*.22,image.width*r,image.height*r);
    ctx.restore();
  }
  function fade(x,y,w,d,vertical,from,to){
    const g=ctx.createLinearGradient(x,y,vertical?x:x+w,vertical?y+d:y);
    g.addColorStop(0,from);g.addColorStop(1,to);box(x,y,w,d,g);
  }
  function badge(x,y,size){
    ctx.drawImage(crest,x-size*.5,y-size*.5,size,size);
  }
  box(0,0,1080,h,black);
  if(xi){
    const top=278+extra*.28;
    photo(0,0,1080,top+135);
    fade(0,0,920,top+135,false,'#070704ff','#07070400');
    fade(0,top-145,1080,280,true,'#10100e00',black);
    type('S W O O S H    /    '+formation,57,76,29,495,gold);
    ctx.save();ctx.translate(956,82);ctx.scale(.68,.68);
    teamLogo(teams[0],-87,0);teamLogo(teams[1],87,0);ctx.restore();
    type(title.toUpperCase(),48,top-75,Math.min(144,top-144),473,cream,'left','900');
    type(teams.join('   /   ').toUpperCase(),57,top-16,34,870);
    const y=top+28,d=footer-y-24;
    ctx.strokeStyle='#b59a615e';ctx.lineWidth=3;
    ctx.strokeRect(58,y,964,d);
    ctx.strokeRect(58,y,964,d/2);
    ctx.strokeRect(304,y,472,d*.14);
    ctx.strokeRect(304,y+d*.86,472,d*.14);
    ctx.beginPath();ctx.arc(540,y+d/2,85,0,Math.PI*2);ctx.stroke();
    let n=0;
    rows.forEach((row,i)=>row.forEach((pos,col)=>{
      const p=squad[n++];
      const x=58+964*(col+.5)/row.length;
      const cy=y+d*(i+.5)/rows.length;
      const k=Math.min(1.2,d/rows.length/154,964/row.length/182);
      ctx.save();ctx.translate(x,cy);ctx.scale(k,k);
      ctx.fillStyle=pos==='GK'?cream:gold;
      ctx.fill(new Path2D('M-15 -61 Q0 -46 15 -61 L39 -52 L55 -25 L37 -14 L30 -24 V22 H-30 V-24 L-37 -14 L-55 -25 L-39 -52 Z'));
      type(p.num,0,1,43,49,black,'center','900');
      box(-86,29,172,43,black);
      type(p.name.toUpperCase(),0,60,32,162,cream,'center');
      ctx.restore();
    }));
  }else{
    const edge=trial?footer-220-extra*.12:footer-181-extra*.10;
    photo(0,0,1080,edge+70);
    fade(0,0,1080,222,true,'#000c','#0000');
    fade(0,edge-440,1080,490,true,'#07070500','#070705fa');
    badge(85,92,173);
    type('SWOOSH',158,86,39,300);
    type('F O O T B A L L   C L U B',160,119,16,304,gold);
    type(trial?'EA FC   /   CLUBS':game.league.toUpperCase()+'   /   MD '+md,1022,90,26,420,cream,'right');
    for(let i=0;i<3;i++)cut(1060+i*31,edge-290,18,290,gold);
    if(trial){
      type('OPEN',41,edge-248,240,720,cream,'left','900');
      type('TRIALS',38,edge-22,242,910,gold,'left','900');
      box(0,edge,1080,footer-edge,gold);
      type('ตำแหน่งที่เปิดรับ',57,edge+56,32,470,black);
      const lines=roles.length>6?[roles.slice(0,6),roles.slice(6)]:[roles];
      lines.forEach((a,i)=>type(a.join('   /   ')||'—',49,edge+(lines.length===1?166:124+i*70),lines.length===1?109:65,967,black,'left','900'));
      if(extra>200&&lines.length===1)type('SWOOSH   /   PRO CLUBS',57,footer-18,21,640,black);
    }else{
      if(result){
        type(title.toUpperCase(),61,edge-323,53,790,gold,'left','900');
        type(score.join(' – '),38,edge-36,304,910,cream,'left','900');
      }else{
        type('KICK OFF    /    '+time+' ICT',61,edge-277,33,780,gold);
        type(title.toUpperCase(),42,edge-38,250,938,cream,'left','900');
      }
      box(0,edge,1080,footer-edge,'#11110f');
      box(0,edge,1080,5,gold);
      const mid=(edge+footer)/2;
      teamLogo(teams[0],99,mid);teamLogo(teams[1],980,mid);
      type(teams[0].toUpperCase(),191,mid+16,49,293,cream,'left','900');
      type('VS',540,mid+11,32,64,gold,'center','italic');
      type(teams[1].toUpperCase(),891,mid+16,49,293,cream,'right','900');
    }
  }
  box(0,footer,1080,h-footer,trial?black:gold);
  const ink=trial?cream:black;
  type(trial?hours:date+'    /    '+time+' ICT',55,h-38,trial?30:34,trial?650:565,ink);
  type(trial?'DM  /  FANPAGE':'SWOOSH FC',1023,h-38,30,278,ink,'right');
  if(!trial)for(let i=0;i<4;i++)cut(725+i*18,footer+31,10,42,black);
}
