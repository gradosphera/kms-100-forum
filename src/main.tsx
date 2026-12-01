import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import App from './App';
import theme from './theme';

const rootElement = document.getElementById('root')!;
const loadingElement = document.getElementById('loading');

const base = import.meta.env.VITE_BASE_URL || './';

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter basename={base === './' ? undefined : base}>
        <App />
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);

loadingElement?.classList.add('hidden');
