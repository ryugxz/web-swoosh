import {useEffect,useRef} from 'react';
import template from '../../../../project/club-studio/index.html?raw';
import css from '../../../../project/club-studio/style.css?inline';
import {mountStudio} from '../../../../project/club-studio/studio';
import hero from '../../../assets/images/roster/hero.webp';
import captains from '../../../assets/images/roster/captains.webp';
import crest from '../../../assets/images/logo-swoosh.png';

export default function ClubStudio({data}){
  const host=useRef(null);
  useEffect(()=>{
    const shadow=host.current.shadowRoot||host.current.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent=css.replaceAll(':root',':host').replaceAll('body','.studio')+
      ':host{display:block;min-width:0;container-type:inline-size}.brand,.demo{display:none}.wrap{width:100%}nav{flex-wrap:wrap}select{max-width:100%}.player span{overflow:hidden;text-overflow:ellipsis}@container(max-width:850px){.layout{grid-template-columns:minmax(0,1fr)}.stage{position:static}.heading{flex-wrap:wrap}nav{gap:12px}}';
    const root=document.createElement('div');
    root.className='studio';
    // เฉพาะโครง HTML ในโครงการ ข้อมูลจากฐานแสดงด้วย textContent และ Canvas
    root.innerHTML=template.split('<body>')[1].split('<script')[0]
      .replace('/src/assets/images/logo-swoosh.png',crest)
      .replace('/src/assets/images/roster/hero.webp',hero)
      .replace('/src/assets/images/roster/captains.webp',captains);
    root.querySelector('.demo').remove();
    root.querySelector('nav').setAttribute('aria-label','Club Studio');
    root.querySelector('footer').textContent='ตรวจรายชื่อก่อนดาวน์โหลด · ระบบจัดตัวเบื้องต้นตามตำแหน่ง · เปลี่ยนหน้าแล้วเริ่มใหม่';
    root.querySelector('#hours').value='';
    root.querySelector('#hours').placeholder='ระบุเวลา';
    root.querySelector('#details').value='สนใจทัก Fanpage พร้อมตำแหน่งที่ถนัดและคลิปการเล่น';
    root.querySelector('#primary').disabled=true;
    shadow.replaceChildren(style,root);
    mountStudio(root,data.games,data.people).catch(error=>{
      root.textContent='โหลดภาพไม่ได้ กรุณาเปิด Club Studio อีกครั้ง';
      if(import.meta.env.DEV)console.error(error);
    });
    return ()=>shadow.replaceChildren();
  },[data]);
  return <div ref={host} data-studio="admin"/>;
}
