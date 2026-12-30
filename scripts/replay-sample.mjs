import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {video} from './replay-reader.mjs';

// เฉพาะข้อมูลสมมติในปฏิทิน Dev สองนัดที่คู่แข่งซ้ำกัน
const key=createHash('sha256').update('DemoDesk001').digest('hex');
const dir='.dev-db/replays';
await mkdir(dir,{recursive:true});
const text=(label,x,y,size,color='white',when='1')=>
  "drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='"+label+"':x="+x+":y="+y+
    ':fontsize='+size+':fontcolor='+color+":enable='"+when+"'";
const layers=[
  'drawbox=x=32:y=22:w=816:h=452:c=white@0.24:t=2',
  'drawbox=x=439:y=22:w=2:h=452:c=white@0.24:t=fill',
  "drawbox=x=70:y=26:w=66:h=25:c=white:t=fill:enable='not(between(t,35,39))'",
  text('SWO',75,29,10,'black'),text('NU',75,40,10,'black'),
  text('0',121,29,10,'black','lt(t,10)+gte(t,36)'),
  text('1',121,29,10,'black','between(t,10,21)'),text('2',121,29,10,'black','between(t,22,34)'),
  text('0',121,40,10,'black','lt(t,52)'),text('1',121,40,10,'black','gte(t,52)'),
  text('SWOOSH    /    NORTH UNITED',175,205,32),
  text('DEMO     01',345,265,24,'gold','lt(t,36)'),text('DEMO     02',345,265,24,'gold','gte(t,36)'),
  text('GOAL',378,340,36,'gold','between(t,10,14)+between(t,22,26)+between(t,52,56)')
];
const source=await video(['-f','lavfi','-i','color=c=0x12342b:s=880x496:r=4:d=68',
  '-vf',layers.join(','),'-c:v','libx264','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
await writeFile(join(dir,key+'.mp4'),source,{flag:'wx'});
console.log('สร้างเกมสมมติ 2 นัดสำหรับ Dev แล้ว ใช้ https://youtu.be/DemoDesk001');
