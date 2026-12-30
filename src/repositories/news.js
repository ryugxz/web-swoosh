import {previewDatabase,supabase} from '../lib/supabase';
import {manageSeasons} from './seasonsRepository';

async function request(input){
  if(previewDatabase)return manageSeasons({action:'news',input});
  if(input.action==='match'){
    const {data,error}=await supabase.rpc('match_news',{cup_id:input.cup,game_id:input.game});
    if(error)throw error;
    return data;
  }
  const read=input.action==='editor'||input.action==='list';
  const {data,error}=read
    ? await supabase.rpc('club_news',{editor:input.action==='editor'})
    : await supabase.rpc('save_club_news',{command:input});
  if(error)throw error;
  return data;
}

export const newsQuery={
  queryKey:['club-news'],queryFn:()=>request({action:'list'}),retry:1,
  refetchOnMount:'always',refetchInterval:60000,gcTime:0,
};
export const readDesk=()=>request({action:'editor'});
export const studio=input=>previewDatabase?manageSeasons({action:'studio',input}):Promise.reject(Error('Dev only'));
export const suggestStory=input=>previewDatabase?manageSeasons({action:'news-local',input}):Promise.reject(Error('Dev only'));
export const readReport=(cup,game)=>request({action:'match',cup,game});
export async function saveStory(command){
  try{return await request(command);}
  catch(error){
    const messages={
      '23505':'นัดนี้มีรายงานแล้ว กรุณาแก้ไขรายงานเดิม',
      '40001':'มีการแก้ไขข่าวนี้แล้ว โปรดคัดลอกข้อความและโหลดใหม่',
      '22023':'กรุณาเลือกนัดที่จบแล้วและยังแสดงอยู่',
      '42501':'เฉพาะผู้ดูแลที่เปิดใช้งานเท่านั้น',
    };
    throw new Error(messages[error.code]||'บันทึกไม่ได้ โปรดตรวจข้อมูลและลองอีกครั้ง',{cause:error});
  }
}
