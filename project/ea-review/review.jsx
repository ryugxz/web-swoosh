import {createRoot} from 'react-dom/client';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import EaPlayers from '../../src/pages/admin/components/EaPlayers';
import {previewDatabase} from '../../src/lib/supabase';
import '../../src/styles/index.css';

if(import.meta.env.DEV && previewDatabase) {
  createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}>
    <main style={{minHeight:'100vh',background:'#0b0b0a',padding:'5vw'}}>
      <div className="match-sync" style={{maxWidth:1000,margin:'auto'}}>
        <small>SWOOSH · ข้อมูลจำลองเท่านั้น</small>
        <EaPlayers/>
        <a href="/statistics?season=2025%2F26">ดูอันดับฤดูกาล 2025/26 →</a>
      </div>
    </main>
  </QueryClientProvider>);
}
