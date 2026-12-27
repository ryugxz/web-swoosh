import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter } from 'react-router-dom';
import Review from './Review';
import './review.css';

const client=new QueryClient();
createRoot(document.getElementById('root')).render(
  <QueryClientProvider client={client}><HashRouter><Review/></HashRouter></QueryClientProvider>
);
