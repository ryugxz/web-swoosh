import { previewDatabase, supabase } from '../lib/supabase';

export async function reviewEaPlayers(input={}) {
  if (previewDatabase) return manageSeasons({action:'eaPlayers',input});
  const {data}=await supabase.rpc('review_ea_players',{command:input}).throwOnError();
  return data;
}

export async function playerFootballProfile(player) {
  if (previewDatabase) return manageSeasons({action:'profile',player});
  const {data,error}=await supabase.rpc('player_football_profile',{player_id:player});
  if (error) throw error;
  return data;
}

const messages = {
  '23505':'มีฤดูกาลหรือรายการนี้แล้ว',
  '23503':'ไม่พบฤดูกาลนี้ โปรดโหลดข้อมูลใหม่',
  '22023':'ตรวจสอบฤดูกาลและรายการที่เลือกอีกครั้ง',
  '40001':'ข้อมูลเปลี่ยนแล้ว โปรดโหลดใหม่ก่อนแก้ไข',
  '42501':'เฉพาะผู้ดูแลที่มีสถานะใช้งานเท่านั้น',
  EEXIST:'ฐานทดลองเปิดอยู่ในเซิร์ฟเวอร์อื่น',
};
export async function manageSeasons(command={}) {
  if (previewDatabase) {
    const response=await fetch('/__season_demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)});
    const data=await response.json();
    if (!response.ok) throw Object.assign(Error(messages[data.code] || 'เปิดฐานทดลองไม่สำเร็จ โปรดใช้ 127.0.0.1'),{code:data.code});
    return data;
  }
  if(command.action==='progress'){
    const {data,error}=await supabase.rpc('ft_archive_progress');
    if(error)throw error;
    return data;
  }
  const {data,error}=await supabase.rpc(command.action==='history'?'review_football_ft':'manage_football_seasons',{command});
  if (error) throw Error(messages[error.code] || 'ไม่สามารถดำเนินการได้ กรุณาลองอีกครั้ง');
  return data;
}
