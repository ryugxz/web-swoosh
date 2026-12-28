// Jersey print in the same 800 x 1000 cell coordinates as the back print.
const digits = {
  1:'M4 11L16 0H28V80H9V19L4 22Z',
  2:'M0 9L9 0H33L42 9V32L16 54V65H42V80H0V47L26 25V15H16V26H0Z',
  6:'M0 10L10 0H33L42 9V23H26V15H16V32H34L42 40V71L33 80H9L0 71ZM16 46V65H26V46Z',
  7:'M0 0H42V15L23 80H6L26 15H0Z',
};

// Reconstruct only old foil strokes from nearby cloth. Preserve seams and shadows.
function clearFoil(pixels,width,height,halfWidth) {
  const original = pixels.slice();
  const mask = new Uint8Array(width*height);
  for (let y=22;y<height-22;y++) for(let x=width/2-halfWidth;x<width/2+halfWidth;x++) {
    const k=y*width+x, i=4*k;
    if(original[i]<48 || original[i]-original[i+2]<17) continue;
    for(let dy=-3;dy<=3;dy++) mask.fill(1,k+dy*width-3,k+dy*width+4);
  }
  for(let k=0;k<mask.length;k++){
    if(!mask[k]) continue;
    const rgb=[0,0,0];
    let weight=0;
    for(const step of [-1,1,-width,width,width+1,width-1,1-width,-1-width]){
      let d=1;
      while(mask[k+step*d]) d++;
      const sample=4*(k+step*d), w=1/(d*d);
      weight+=w;
      for(let c=0;c<3;c++) rgb[c]+=original[sample+c]*w;
    }
    for(let c=0;c<3;c++) pixels[k*4+c]=rgb[c]/weight;
  }
}

export function printChest(canvas,image,shot,centre,number){
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const {width,height}=canvas;
  const w=image.naturalWidth/shot.cols, h=image.naturalHeight/2;
  ctx.drawImage(image,w*(shot.x+centre[0]/100-.12),h*(shot.y+centre[1]/100-.075),
    w*.24,h*.15,0,0,width,height);
  const cloth=ctx.getImageData(0,0,width,height);
  clearFoil(cloth.data,width,height,shot.number===22?55:36);
  ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.translate(width/2,height/2);
  ctx.rotate(({5:.045,6:-.015,22:-.035})[shot.number]);
  const text=String(number??'');
  const gold=ctx.createLinearGradient(0,-40,0,40);
  gold.addColorStop(0,'#d5b16c');
  gold.addColorStop(.55,'#ac8346');
  gold.addColorStop(1,'#c8a05d');
  ctx.fillStyle=gold;
  ctx.strokeStyle='#e3c281';
  ctx.lineWidth=2;
  if(text && [...text].every(n=>digits[n])){
    ctx.translate(-((text.length-1)*47+42)/2,-40);
    for(const n of text){
      const path=new Path2D(digits[n]);
      ctx.fill(path,'evenodd');
      ctx.stroke(path);
      ctx.translate(47,0);
    }
  }else{
    ctx.font='bold 110px Arial';
    ctx.textAlign='center';
    ctx.fillText(text,0,39,Math.min(115,text.length*45));
  }
  ctx.restore();
  const ink=ctx.getImageData(0,0,width,height).data;
  const fabric=cloth.data;
  for(let i=0;i<ink.length;i+=4){
    const alpha=ink[i+3]/255;
    const light=Math.max(.78,Math.min(1.09,.95+(fabric[i+1]-23)*.008));
    for(let c=0;c<3;c++) fabric[i+c]=fabric[i+c]*(1-alpha)+ink[i+c]*light*alpha;
  }
  ctx.putImageData(cloth,0,0);
}
