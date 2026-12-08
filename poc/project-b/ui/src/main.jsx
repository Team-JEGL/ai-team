import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

if (window.location.hash.startsWith('#/popup')) document.documentElement.classList.add('is-popup');
createRoot(document.getElementById('root')).render(<App />);
