import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import process from 'node:process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// https://vite.dev/config/
export default defineConfig(({command}) => ({
  plugins: [react(), localDatabase()],
  ...(command === 'serve' && {
    envPrefix: 'VITE_DEV_ONLY_',
    define: {
      'import.meta.env.VITE_BRANCH': JSON.stringify(execFileSync('git', ['branch','--show-current'], {encoding:'utf8'}).trim()),
    },
  }),
  server: {
    host: '127.0.0.1',
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.dev-db/**', '**/.cache/swoosh-local-tools/**', '**/.cache/swoosh-seasons/**'] },
    watch: { ignored: ['**/.dev-db/**'] },
  },
}))

function localDatabase() {
  let snapshot
  return {
    name: 'local-database',
    apply: 'serve',
    async configureServer(server) {
      if (!server.config.env.VITE_DEV_ONLY_BACKEND) {
        const url = pathToFileURL(join(server.config.root,'scripts/seasons-dev.mjs'))
        const { installSeasons } = await import(url.href)
        installSeasons(server)
      }
      // Local counters only. Keep the actual match archive outside Vite's root.
      server.middlewares.use('/__ea_status', async (req,res) => {
        res.setHeader('Content-Type','application/json')
        res.setHeader('Cache-Control','no-store')
        if(req.method!=='GET' || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
          || req.headers['sec-fetch-site']!=='same-origin' || !process.env.LOCALAPPDATA ||
          !existsSync(join(process.env.LOCALAPPDATA,'Swoosh','EA','archive.sqlite'))) {
          res.statusCode=404
          return res.end('{}')
        }
        try {
          const {stdout}=await promisify(execFile)(process.execPath,['scripts/ea-collector.mjs','--status'],{windowsHide:true})
          const {archived,queued,lastSuccess,lastNew,lastAttempt}=JSON.parse(stdout)
          const devConfigured=existsSync(join(process.env.LOCALAPPDATA,'Swoosh','EA','dev-upload.xml'))
          res.end(JSON.stringify({archived,queued,lastSuccess,lastNew,lastAttempt,devConfigured}))
        } catch {
          res.statusCode=503
          res.end('{}')
        }
      })
      server.middlewares.use('/__dev_db', async (req,res) => {
        const table = /^\/rest\/v1\/(players|club_reports|club_honours|club_lineups)$/.exec(req.url.split('?')[0])?.[1]
        res.setHeader('Content-Type', 'application/json')
        if (!table || req.method !== 'GET') {
          res.statusCode = 403
          return res.end(JSON.stringify({message:'Local preview is read-only. Auth and Storage require a separate Supabase development project.'}))
        }
        try {
          snapshot ??= promisify(execFile)(process.execPath, ['scripts/dev-db.mjs','--snapshot'])
            .then(({stdout}) => JSON.parse(stdout))
          res.end(JSON.stringify((await snapshot)[table]))
        } catch (error) {
          snapshot = undefined
          server.config.logger.error(error.message)
          res.statusCode = 503
          res.end(JSON.stringify({message:'Check npm run db:check'}))
        }
      })
    },
  }
}
