import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const tools=fileURLToPath(new URL('../node_modules/.cache/swoosh-video-review/',import.meta.url));
const requireTool=createRequire(join(tools,'index.cjs'));
const binary=join(tools,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
const run=promisify(execFile);
export async function video(args,signal){
  const {stdout}=await run(binary,['-nostdin','-loglevel','error',...args],{
    windowsHide:true,encoding:'buffer',maxBuffer:36000000,timeout:240000,signal
  });
  return stdout;
}

// อ่านเฉพาะกรอบสกอร์ด้านซ้ายบนที่สัดส่วน 16:9 เท่านั้น
const width=132,height=48;
export async function scoreboard(file,signal){
  return video(['-protocol_whitelist','file','-i',file,'-t','10800','-an','-sn','-dn',
    '-vf','fps=1/2,scale=1760:992:flags=bicubic,crop=132:48:140:52,format=gray','-f','rawvideo','pipe:1'],signal);
}

export async function reader(){
  const {createWorker,PSM}=requireTool('tesseract.js');
  const bmp=requireTool('bmp-js');
  const langPath=join(tools,'node_modules/@tesseract.js-data/eng/4.0.0_best_int');
  const worker=await createWorker('eng',1,{langPath,cacheMethod:'none'});
  await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK,tessedit_char_whitelist:'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'});
  async function read(frame){
    const w=296,h=168;
    const pixels=Buffer.alloc(w*h*4,255);
    for(let row=0;row<2;row++)for(let y=0;y<22;y++)for(let x=6;x<126;x++){
      // เว้นช่องตราทีมระหว่างชื่อย่อกับสกอร์
      if(x>=61&&x<92)continue;
      const gray=frame[(2+row*22+y)*width+x];
      for(let j=0;j<3;j++){
        const start=((12+row*80+y*3+j)*w+12+x*2)*4;
        pixels.fill(gray,start,start+8);
      }
    }
    const {data}=await worker.recognize(bmp.encode({data:pixels,width:w,height:h}).data);
    return data.text.trim().split('\n').map(line=>line.replaceAll(' ',''));
  }
  return {read,close:()=>worker.terminate()};
}

export async function observations(file,signal,progress){
  const bytes=await scoreboard(file,signal);
  const size=width*height;
  const ocr=await reader(), result=[];
  try{
    for(let i=0;i<bytes.length;i+=size){
      signal?.throwIfAborted();
      progress?.(Math.floor(i*100/bytes.length));
      const frame=bytes.subarray(i,i+size);
      if(frame.subarray(0,height*width).filter(v=>v>180).length<3520)continue;
      const rows=await ocr.read(frame);
      if(rows.length===2)result.push({at:i/size*2+1,rows});
    }
    return result;
  }finally{await ocr.close();}
}
