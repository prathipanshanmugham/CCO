import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/bodoni-moda/opsz.css';
import '@fontsource-variable/jost/wght.css';
import '@fontsource/bebas-neue/latin-400.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/site.css';
import './styles/studio.css';
import './styles/track.css';
import './styles/console.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
