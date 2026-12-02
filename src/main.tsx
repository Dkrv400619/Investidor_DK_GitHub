import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { DialogProvider } from './components/ui/DialogProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { PinProvider } from './contexts/PinContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallbackTitle="Ocorreu um erro inesperado no Investidor DK">
      <DialogProvider>
        <AuthProvider>
          <PinProvider>
            <ProtectedRoute>
              <App />
            </ProtectedRoute>
          </PinProvider>
        </AuthProvider>
      </DialogProvider>
    </ErrorBoundary>
  </StrictMode>
);
