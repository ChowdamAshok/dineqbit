import React from 'react';
import { createRoot } from 'react-dom/client';
import './ui.css';
import './kitchen.css';
import App from './App.jsx';
import Crash from './crash.jsx';
createRoot(document.getElementById('root')).render(<Crash><App /></Crash>);
