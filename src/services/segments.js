const pad=n=>String(n).padStart(2,'0');
export function clock(t){
  const n=Math.round(t*10);
  return (n>=36000?Math.floor(n/36000)+':':'')+pad(Math.floor(n/600)%60)+':'+pad(Math.floor(n/10)%60)+(n%10?'.'+n%10:'');
}
export function seconds(value){
  if(!/^(?:\d+:)?\d{1,2}:[0-5]\d(?:\.\d)?$/.test(value.trim()))return NaN;
  const parts=value.trim().split(':').map(Number);
  if(parts.length===3&&parts[1]>=60)return NaN;
  return parts.reduce((s,n)=>s*60+n,0);
}

let api;
export function youtubeAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!api)api=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    window.onYouTubeIframeAPIReady=()=>resolve(window.YT);
    script.src='https://www.youtube.com/iframe_api';
    script.onerror=()=>{api=null;reject(Error());};document.head.append(script);
  });
  return api;
}
