import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  Cloud,
  CloudOff,
  LogOut,
  Mail,
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import {
  clearSavedFirebaseConfig,
  getSavedFirebaseConfig,
  reinitializeFirebase,
  type FirebaseConfigInput,
} from '../../services/firebase';
import { cloudAuth } from '../../services/cloudSync';

interface CloudAuthModalProps {
  open: boolean;
  user: User | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncAt: string | null;
  onClose: () => void;
  onFirebaseReady: () => void;
  onForcePushToCloud: () => Promise<void>;
}

export const CloudAuthModal: React.FC<CloudAuthModalProps> = ({
  open,
  user,
  syncStatus,
  lastCloudSyncAt,
  onClose,
  onFirebaseReady,
  onForcePushToCloud,
}) => {
  const existingCfg = getSavedFirebaseConfig();
  const [showConfig, setShowConfig] = useState(!existingCfg);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Auth form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Firebase config form
  const [apiKey, setApiKey] = useState(existingCfg?.apiKey ?? '');
  const [authDomain, setAuthDomain] = useState(existingCfg?.authDomain ?? '');
  const [projectId, setProjectId] = useState(existingCfg?.projectId ?? '');
  const [appId, setAppId] = useState(existingCfg?.appId ?? '');
  const [jsonPaste, setJsonPaste] = useState('');

  if (!open) return null;

  const handleParseJsonPaste = (raw: string) => {
    setJsonPaste(raw);
    try {
      // Allow pasting JS object literal from Firebase Console too
      const normalized = raw
        .replace(/const\s+\w+\s*=\s*/, '')
        .replace(/;\s*$/, '')
        .replace(/(\w+)\s*:/g, '"$1":')
        .replace(/'/g, '"');
      const parsed = JSON.parse(normalized);
      if (parsed.apiKey) setApiKey(parsed.apiKey);
      if (parsed.authDomain) setAuthDomain(parsed.authDomain);
      if (parsed.projectId) setProjectId(parsed.projectId);
      if (parsed.appId) setAppId(parsed.appId);
      setError(null);
    } catch {
      // Wait for user to finish pasting
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !authDomain.trim() || !projectId.trim() || !appId.trim()) {
      setError('Preencha apiKey, authDomain, projectId e appId do seu projeto Firebase.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cfg: FirebaseConfigInput = {
        apiKey: apiKey.trim(),
        authDomain: authDomain.trim(),
        projectId: projectId.trim(),
        appId: appId.trim(),
      };
      await reinitializeFirebase(cfg);
      onFirebaseReady();
      setShowConfig(false);
      setInfo('Firebase conectado! Agora faça login para ativar a sincronização em tempo real.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao inicializar Firebase.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (authMode === 'login') {
        await cloudAuth.loginEmail(email.trim(), password);
      } else {
        await cloudAuth.registerEmail(email.trim(), password);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setError(null);
    try {
      await cloudAuth.loginGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao entrar com Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await cloudAuth.logout();
    setInfo('Você saiu da conta na nuvem. Seus dados locais continuam salvos neste aparelho.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3">
          <div className="flex items-center gap-2">
            {user ? (
              <Cloud className="h-5 w-5 text-emerald-500" />
            ) : (
              <CloudOff className="h-5 w-5 text-violet-500" />
            )}
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Sincronização em Nuvem (PC ↔ Celular)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Firebase Auth + Cloud Firestore em tempo real
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{info}</span>
          </div>
        )}

        {/* CASE 1: LOGGED IN */}
        {user && !showConfig && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-500 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" /> Conta Conectada em Tempo Real
                </span>
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                  {syncStatus === 'syncing' ? 'Sincronizando...' : 'Sincronizado'}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{user.email}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                Último sync: {lastCloudSyncAt ?? 'Ativo agora'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onForcePushToCloud();
                  setBusy(false);
                  setInfo('Todos os seus dados locais foram enviados para a nuvem!');
                }}
                className="py-2.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                Enviar Dados p/ Nuvem
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="py-2.5 px-3 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="h-3.5 w-3.5" /> Sair da Conta
              </button>
            </div>
          </div>
        )}

        {/* CASE 2: FIREBASE CONFIGURED, NOT LOGGED IN */}
        {!user && !showConfig && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2 rounded-lg font-semibold ${
                  authMode === 'login' ? 'bg-violet-600 text-white' : 'text-slate-500'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2 rounded-lg font-semibold ${
                  authMode === 'register' ? 'bg-violet-600 text-white' : 'text-slate-500'
                }`}
              >
                Criar Conta
              </button>
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">E-mail</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Senha (mín. 6 caracteres)</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold"
              >
                {busy
                  ? 'Aguarde...'
                  : authMode === 'login'
                  ? 'Entrar e Sincronizar'
                  : 'Criar Conta na Nuvem'}
              </button>
            </form>

            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 dark:border-[#1E2536] w-full" />
              <span className="px-2 text-[10px] text-slate-400 bg-white dark:bg-[#131722] absolute">
                ou
              </span>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleLogin}
              className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-[#1E2536] hover:border-violet-500 text-slate-800 dark:text-slate-200 font-semibold"
            >
              Continuar com Google
            </button>

            <button
              type="button"
              onClick={() => setShowConfig(true)}
              className="w-full text-[11px] text-slate-400 hover:text-violet-400 inline-flex items-center justify-center gap-1 pt-1"
            >
              <Settings className="h-3.5 w-3.5" /> Alterar configuração do Firebase
            </button>
          </div>
        )}

        {/* CASE 3: CONFIGURE FIREBASE */}
        {showConfig && (
          <form onSubmit={handleSaveConfig} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Como conectar (grátis no Firebase):</strong> Crie um projeto em{' '}
              <a
                href="https://console.firebase.google.com"
                target="_blank"
                rel="noreferrer"
                className="text-violet-500 underline font-semibold"
              >
                console.firebase.google.com
              </a>
              , ative <strong>Authentication</strong> (E-mail/Senha e/ou Google) +{' '}
              <strong>Cloud Firestore</strong>, e cole abaixo o objeto <code>firebaseConfig</code>{' '}
              (ou configure em <code>.env.local</code>).
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Colar firebaseConfig (preenchimento automático)
              </label>
              <textarea
                rows={3}
                value={jsonPaste}
                onChange={(e) => handleParseJsonPaste(e.target.value)}
                placeholder='{ apiKey: "...", authDomain: "...", projectId: "...", appId: "..." }'
                className="w-full px-3 py-2 rounded-xl font-mono-num text-[11px] bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">apiKey *</label>
                <input
                  required
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">authDomain *</label>
                <input
                  required
                  value={authDomain}
                  onChange={(e) => setAuthDomain(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">projectId *</label>
                <input
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">appId *</label>
                <input
                  required
                  value={appId}
                  onChange={(e) => setAppId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {existingCfg ? (
                <button
                  type="button"
                  onClick={() => {
                    clearSavedFirebaseConfig();
                    setApiKey('');
                    setAuthDomain('');
                    setProjectId('');
                    setAppId('');
                  }}
                  className="text-rose-500 hover:underline text-[11px]"
                >
                  Limpar config
                </button>
              ) : (
                <div />
              )}
              <div className="flex gap-2">
                {existingCfg && (
                  <button
                    type="button"
                    onClick={() => setShowConfig(false)}
                    className="px-3 py-2 rounded-xl text-slate-500"
                  >
                    Voltar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                >
                  Conectar Servidor Firebase
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
