import './persist';
import './presence';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './ui.css';
import './app.css';
import App from './App.jsx';
import Crash from './crash.jsx';
createRoot(document.getElementById('root')).render(<Crash><App /></Crash>);
