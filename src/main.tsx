import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { rememberAppVersion } from './lib/releases';

rememberAppVersion(window.location.search);
import '@fontsource-variable/roboto-flex';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
