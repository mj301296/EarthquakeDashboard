import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import './index.css'
import App from './App.jsx'
import Charts from './Charts.jsx';


const qc = new QueryClient();
createRoot(document.getElementById('root')).render(
  <StrictMode>
      {/* <App /> */}
      <Charts />
  </StrictMode>,
)
