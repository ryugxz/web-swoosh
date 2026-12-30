import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';

const root=fileURLToPath(new URL('../node_modules/.cache/swoosh-news-ai/',import.meta.url));
let busy=false;

// Compose Thai phrasing while keeping the result and opponent as verified slots.
function headlineRules(goals,against){
  const verbs=goals===against?['เสมอ','เจ๊า']:
    goals>against?['ชนะ','คว้าชัยเหนือ',...(goals-against===1?['เฉือน']:[])]:
    ['แพ้','พ่าย',...(against-goals===1?['พ่ายหวุดหวิดให้กับ']:[])];
  const prefixes=['สวูช',...(goals>0&&against===0?['สวูชเก็บคลีนชีต ','สวูชไม่เสียประตู ']:[])];
  const alternatives=words=>'('+words.map(w=>JSON.stringify(w)).join(' | ')+')';
  return alternatives(prefixes)+' '+alternatives(verbs)+' " TEAM SCORE"';
}

// Dev only. No URL, team identity, user text or private video enters the model.
export async function localEditor({scored,conceded,picture},{contactSheet=false,signal}={}){
  if(busy||![scored,conceded].every(n=>Number.isInteger(n)&&n>=0&&n<=999))throw Error('Invalid input or busy');
  if(picture&&(!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(picture)||picture.length>150000))throw Error('Invalid photo');
  busy=true;
  const key=randomBytes(24).toString('hex');
  const child=spawn(join(root,'bin','llama-server.exe'),[
    '--offline','--host','127.0.0.1','--port','0','--no-webui','--api-key',key,
    '-m','Qwen3.5-0.8B-Q4_K_M.gguf',...(picture?['--mmproj','mmproj-F16.gguf','--image-max-tokens','256']:[]),
    '--reasoning','off','-t','4','-c','2048','-np','1'
  ],{cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']});
  try{
    let port,failed=false;
    child.on('error',()=>{failed=true;});
    for(const stream of [child.stderr,child.stdout])stream.on('data',data=>{
      port ||= String(data).match(/listening on http:\/\/(?:127\.0\.0\.1|localhost):(\d+)/)?.[1];
    });
    for(let i=0;!port&&i<130;i++){
      signal?.throwIfAborted();
      if(failed||child.exitCode!==null)throw Error('Missing engine');
      await wait(150);
    }
    if(!port)throw Error('No local port');
    const prompt='You are a football editor. Our goals: '+scored+'. Opponent goals: '+conceded+
      '. Choose headline focus: attack for strong scoring, defence for a clean sheet, otherwise result. '+
      'Choose a lead: venue or score. Classify the photo: celebration, portrait, action, team, unclear. No photo = unclear. '+
      (contactSheet?'The image shows three candidate covers stacked vertically. Prefer the clearest celebration or player close-up, otherwise the best action. Start with top, middle or bottom followed by a comma. Classify only the chosen frame. ':'')+
      'Return focus,lead,photo then | and write a Thai news headline about สวูช using TEAM for the opponent and SCORE for the result.';
    const content=[{type:'text',text:prompt}];
    if(picture)content.push({type:'image_url',image_url:{url:picture}});
    const r=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
      method:'POST',redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(45000),...(signal?[signal]:[])]),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      body:JSON.stringify({model:'local',messages:[{role:'user',content}],temperature:0,max_tokens:96,
        grammar:'root ::= '+(contactSheet?'("top" | "middle" | "bottom") "," ':'')+
          '("attack" | "defence" | "result") "," ("venue" | "score") "," ("celebration" | "portrait" | "action" | "team" | "unclear") "|" '+headlineRules(scored,conceded)})
    });
    if(!r.ok)throw Error('Inference failed '+r.status);
    const [output,headline]=(await r.json()).choices[0].message.content.trim().split('|');
    const attributes=output.split(',');
    const frame=contactSheet?['top','middle','bottom'].indexOf(attributes.shift()):0;
    if(frame<0||!/^(attack|defence|result),(venue|score),(celebration|portrait|action|team|unclear)$/.test(attributes.join(',')))throw Error('Invalid selection');
    const [focus,lead,photo]=attributes;
    return {focus,lead,frame,photo:picture?photo:'unclear',headline:headline?.endsWith(' TEAM SCORE')?headline:null};
  }finally{child.kill();busy=false;}
}
