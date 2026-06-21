import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider, SignedIn, SignedOut, ClerkLoading, ClerkLoaded } from '@clerk/clerk-react';
import { esES } from '@clerk/localizations';
import App from './App.jsx';
import Login from './modules/Login.jsx';
import { CLERK_PUBLISHABLE_KEY } from './constants/auth.js';
import './index.css';

// El simulador queda detrás de un portón de autenticación (Clerk):
//  · ClerkLoading  → mientras carga la sesión, pantalla neutra (evita parpadeo).
//  · SignedIn      → usuario autenticado: se muestra la aplicación.
//  · SignedOut     → sin sesión: se muestra la pantalla de inicio de sesión.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      afterSignOutUrl="/"
      localization={esES}
    >
      <ClerkLoading>
        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ramp-900 to-ramp-700 text-sm text-white/80">
          Cargando…
        </div>
      </ClerkLoading>
      <ClerkLoaded>
        <SignedIn>
          <App />
        </SignedIn>
        <SignedOut>
          <Login />
        </SignedOut>
      </ClerkLoaded>
    </ClerkProvider>
  </React.StrictMode>
);
