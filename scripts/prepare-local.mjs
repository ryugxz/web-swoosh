import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { localSchema } from './dev-db.mjs';

// Use only the dedicated CLI workdir. Never link to a hosted project.
const root = new URL('../node_modules/.cache/swoosh-local-tools/supabase/', import.meta.url);
const config = new URL('config.jsonc', root);
let settings = await readFile(config, 'utf8');
if (!/"project_id": "swoosh-local-tools"/.test(settings) ||
    (await readdir(new URL('.temp/',root)).catch(e=>{
      if (e.code==='ENOENT') return [];
      throw e;
    })).some(name=>name!=='cli-latest')) {
  throw Error('Expected a fresh isolated CLI workdir');
}
settings = settings.replace('"enable_signup": true', '"enable_signup": false')
  .replaceAll('http://127.0.0.1:3000','http://127.0.0.1:5178')
  .replace('https://127.0.0.1:3000','http://127.0.0.1:5178/reset-password');
if (!settings.includes('"hook": {"custom_access_token"')) {
  settings = settings.replace('"auth": {', '"auth": {\n    "hook": {"custom_access_token": {"enabled": true, "uri": "pg-functions://postgres/public/swoosh_admin_only"}},');
}
if (!settings.includes('"enable_signup": false') || !settings.includes('/public/swoosh_admin_only')) {
  throw Error('Auth configuration needs review');
}
const files = await localSchema();
const migrations = new URL('migrations/', root);
await mkdir(migrations, { recursive:true });
const names = files.map(f=>f.name+'.sql');
if ((await readdir(migrations)).some(name=>!names.includes(name))) throw Error('Unexpected migration');
await writeFile(config, settings);
for (const {name,sql} of files) {
  await writeFile(name==='local-players' ? new URL('seed.sql',root) : new URL(name+'.sql',migrations),sql);
}
console.log('Prepared local schema and synthetic players. No database connection.');
