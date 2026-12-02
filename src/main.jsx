import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import 'bootstrap/dist/css/bootstrap.min.css';
// Bootstrap JS (bundled Popper) powers dropdowns via data-bs-* attributes.
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './styles/theme.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/customer.css';

import App from './App';
import { AuthProvider } from './context/AuthContext';
import { installAudioUnlock } from './utils/sound';
import { initPwa } from './pwa/pwa';
import OfflineBanner from './pwa/OfflineBanner';

// Installable app: service worker (production only) and the install prompt.
initPwa();

// Browsers block sound until the first click/tap; unlock it then so live alerts can play.
installAudioUnlock();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <OfflineBanner />
        <App />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              fontSize: '14px',
              borderRadius: '10px',
              border: '1px solid var(--rm-border)',
              color: 'var(--rm-text)',
              boxShadow: 'var(--rm-shadow-md)',
            },
            success: { iconTheme: { primary: '#16A34A', secondary: '#fff' } },
            error: { iconTheme: { primary: '#DC2626', secondary: '#fff' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
