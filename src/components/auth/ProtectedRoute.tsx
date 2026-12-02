import React from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePin } from '../../contexts/PinContext';
import { AuthScreen } from './AuthScreen';
import { PinLockScreen } from './PinLockScreen';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Rota protegida em duas camadas:
 * 1. Exige sessão válida no Firebase Authentication.
 * 2. Exige desbloqueio por PIN local (SHA-256 + salt) a cada acesso ou retorno do segundo plano.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, loading } = useAuth();
  const { hasPin, isUnlocked } = usePin();

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#0B0E14] text-slate-200 flex flex-col items-center justify-center gap-3">
        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white font-extrabold text-lg shadow-lg shadow-violet-600/25">
          DK
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
          Verificando sessão segura...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!hasPin || !isUnlocked) {
    return <PinLockScreen />;
  }

  return <>{children}</>;
};
