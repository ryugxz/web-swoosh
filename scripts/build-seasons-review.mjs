import { build } from 'vite';
import { gzipSync } from 'node:zlib';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const result=await build({
  configFile:false,envFile:false,publicDir:false,logLevel:'error',
  define:{'import.meta.env.DEV':'true','import.meta.env.VITE_DEV_ONLY_BACKEND':'false'},
  resolve:{alias:[{find:/^.*\/(repositories\/seasonsRepository|hooks\/queries\/usePlayerQueries)$/,replacement:resolve('scripts/seasons-offline.js')}]},
  plugins:[{name:'synthetic-portraits',load(id){
    if(id.endsWith('/utils/portraitSheets.js')) return 'export function portraitSheet(){return null} export function sheetStyle(){return {}}';
  }}],
  build:{write:false,assetsInlineLimit:0,rollupOptions:{input:'project/seasons/admin/offline.jsx',output:{codeSplitting:false}}}
});
const js=result.output.find(x=>x.isEntry).code;
if(js.includes('manage_football_seasons')===false || js.includes('__season_demo')) throw Error('Expected isolated offline build');
const css=result.output.filter(x=>x.fileName.endsWith('.css')).map(x=>x.source).join('\n');
let html=(await readFile('project/seasons/admin/index.html','utf8')).replace('<script type="module" src="./main.jsx"></script>','');
let source=js;
for(const item of result.output.filter(x=>x.fileName.endsWith('.png'))){
  source=source.replaceAll('/'+item.fileName,'data:image/png;base64,'+Buffer.from(item.source).toString('base64'));
}
let assets='';
for(const [id,file] of Object.entries({postgres:'pglite.wasm',initdb:'initdb.wasm',bundle:'pglite.data'})){
  const data=await readFile('node_modules/@electric-sql/pglite/dist/'+file);
  assets+='<script type="application/octet-stream" id="'+id+'">'+gzipSync(data).toString('base64')+'</script>';
}
html=html.replace('</body>',()=>'<style>'+css+'header a{display:none}</style>'+assets+'<script type="module">'+source.replaceAll('</script','<\\/script')+'</script></body>');
await mkdir('club-preview',{recursive:true});
await writeFile('club-preview/Seasons.html',html);
