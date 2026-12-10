import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './lib/auth';
import { FxProvider } from './lib/fx';
import { LocaleProvider } from './lib/i18n';
import { CACHE_MAX_AGE, persistOptions } from './lib/offline';
import './index.css';

const queryClient = new QueryClient({
  // gcTime acoperă durata cache-ului salvat, ca datele să rămână disponibile offline.
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, gcTime: CACHE_MAX_AGE } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <BrowserRouter>
        <FxProvider>
          <AuthProvider>
            <LocaleProvider>
              <App />
            </LocaleProvider>
          </AuthProvider>
        </FxProvider>
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
);
