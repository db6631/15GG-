import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { PatchProvider } from './PatchContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PatchProvider>
      <App />
    </PatchProvider>
  </StrictMode>,
);
