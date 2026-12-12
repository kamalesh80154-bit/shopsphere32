import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

document.title = 'ShopSphere — Everything you love. All in one place.';
document.addEventListener(
  'error',
  (event) => {
    const image = event.target;
    if (image instanceof HTMLImageElement && !image.src.endsWith('/placeholder.svg'))
      image.src = '/placeholder.svg';
  },
  true,
);
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
