import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {sanitize} from './ea-collector.mjs';
import assert from 'node:assert/strict';

// Never use the installed collector, its token or its archive.
const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const apikey=process.env.VITE_DEV_ONLY_PUBLIC_KEY;
const endpoint=stage+'/functions/v1/verify-ea-staging';
const headers={apikey,'Content-Type':'application/json'};
const post=(url,body,h=headers)=>fetch(url,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
const sample={games:demoGames().map(sanitize),collectedAt:new Date().toISOString()};
assert(apikey?.startsWith('sb_publishable_')&&process.env.QAUSER&&process.env.QAPASS);
const denied=await post(endpoint,sample);
assert([401,403].includes(denied.status));
const auth=await post(stage+'/auth/v1/token?grant_type=password',{email:process.env.QAUSER,password:process.env.QAPASS});
assert.equal(auth.status,200);
const session={...headers,authorization:'Bearer '+(await auth.json()).access_token};
try{
  const response=await post(endpoint,sample,session);
  console.log('anonymous',denied.status,'admin',response.status);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{verified:2,renamed:true,publicReportClean:true});
  delete sample.games[1].players['671277'][0].identityKey;
  assert.equal((await post(endpoint,sample,session)).status,422);
  console.log('synthetic rename, public report and missing key OK');
}finally{
  await post(stage+'/auth/v1/logout?scope=local',{},session);
}
