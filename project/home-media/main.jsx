import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import Home from './home';
createRoot(document.getElementById('root')).render(<BrowserRouter><QueryClientProvider client={new QueryClient()}><Home/></QueryClientProvider></BrowserRouter>);
