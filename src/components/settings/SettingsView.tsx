import React, { useMemo, useState } from 'react';
import { updateProfile, signOut, type User } from 'firebase/auth';
import {
  User as UserIcon,
  Shield,
  Database,
  Info,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Cloud,
  CloudOff,
  RefreshCw,
  LogOut,
  Trash2,
  AlertTriangle,
  Download,
  RotateCcw,
  Save,
  CheckCircle2,
  Sliders,
  HardDrive,
  Server,
  Sparkles,
  Lock,
  KeyRound,
} from 'lucide-react';
import type { AppProfile } from '../../types/investments';
import { getFirebaseServices, getSavedFirebaseConfig } from '../../services/firebase';
import { usePin } from '../../contexts/PinContext';
import { COLOR_PALETTE } from '../../utils/categoryVisuals';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { Card } from '../ui/Card';
import { useDialog } from '../ui/DialogProvider';
import { InfoTooltip } from '../ui/InfoTooltip';

export interface UserProfileSettings {
  displayName: string;
  roleOrTitle: string;
  riskProfile: 'CONSERVADOR' | 'MODERADO' | 'ARROJADO';
  mainGoal: string;
  avatarColor: string;
  defaultProfile: AppProfile;
}

const DEFAULT_USER_PROFILE: UserProfileSettings = {
  displayName: 'Investidor DK',
  roleOrTitle: 'Investidor Pessoa Física',
  riskProfile: 'MODERADO',
  mainGoal: 'Independência Financeira',
  avatarColor: '#8B5CF6',
  defaultProfile: 'financas',
};

export interface DatabaseStats {
  personalTxs: number;
  bankAccounts: number;
  budgets: number;
  debts: number;
  personalGoals: number;
  portfolios: number;
  assets: number;
  transactions: number;
  dividends: number;
  goals: number;
}

interface SettingsViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  liveRates: { cdi: number; ipca: number; usd: number };
  onUpdateLiveRates: (rates: { cdi: number; ipca: number; usd: number }) => void;
  onRefreshQuotes: () => void;
  isRefreshing: boolean;
  cloudUser: User | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncAt: string | null;
  onOpenCloudAuth: () => void;
  onForceCloudSync: () => void;
  onOpenIntegrations: () => void;
  onExportFullBackup: () => void;
  onClearFinanceOnly: () => void;
  onClearInvestmentsOnly: () => void;
  onClearAllData: () => void;
  onRestoreDemoData: () => void;
  onRestorePreSyncBackup?: () => void;
  hasPreSyncBackup?: boolean;
  dbStats: DatabaseStats;
  onToast: (msg: string) => void;
}

function computeLocalStorageUsage(): { keysCount: number; kbUsed: number } {
  try {
    let bytes = 0;
    let keysCount = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      keysCount++;
      const v = window.localStorage.getItem(k) ?? '';
      bytes += (k.length + v.length) * 2; // UTF-16
    }
    return { keysCount, kbUsed: Number((bytes / 1024).toFixed(1)) };
  } catch {
    return { keysCount: 0, kbUsed: 0 };
  }
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onToggleTheme,
  privacyMode,
  onTogglePrivacy,
  liveRates,
  onUpdateLiveRates,
  onRefreshQuotes,
  isRefreshing,
  cloudUser,
  cloudSyncStatus,
  lastCloudSyncAt,
  onOpenCloudAuth,
  onForceCloudSync,
  onOpenIntegrations,
  onExportFullBackup,
  onClearFinanceOnly,
  onClearInvestmentsOnly,
  onClearAllData,
  onRestoreDemoData,
  onRestorePreSyncBackup,
  hasPreSyncBackup = false,
  dbStats,
  onToast,
}) => {
  const { confirm } = useDialog();
  const { hasPin, pinLength, changePin, lockNow } = usePin();
  const [section, setSection] = useState<'perfil' | 'conta' | 'dados' | 'sobre'>('perfil');
  const [curPinInput, setCurPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [profile, setProfile] = useLocalStorage<UserProfileSettings>(
    'dk_user_profile_v1',
    DEFAULT_USER_PROFILE
  );
  const [draftName, setDraftName] = useState(
    profile.displayName || cloudUser?.displayName || 'Investidor DK'
  );
  const [draftRole, setDraftRole] = useState(profile.roleOrTitle);
  const [draftRisk, setDraftRisk] = useState(profile.riskProfile);
  const [draftGoal, setDraftGoal] = useState(profile.mainGoal);
  const [draftColor, setDraftColor] = useState(profile.avatarColor);
  const [draftDefaultProfile, setDraftDefaultProfile] = useState<AppProfile>(
    profile.defaultProfile
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Market reference rates draft
  const [cdiInput, setCdiInput] = useState(liveRates.cdi);
  const [ipcaInput, setIpcaInput] = useState(liveRates.ipca);
  const [usdInput, setUsdInput] = useState(liveRates.usd);

  const firebaseCfg = useMemo(() => getSavedFirebaseConfig(), []);
  const storageInfo = useMemo(() => computeLocalStorageUsage(), [dbStats]);

  const totalRecords =
    dbStats.personalTxs +
    dbStats.bankAccounts +
    dbStats.budgets +
    dbStats.debts +
    dbStats.personalGoals +
    dbStats.portfolios +
    dbStats.assets +
    dbStats.transactions +
    dbStats.dividends +
    dbStats.goals;

  const initials = (draftName || 'DK')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'DK';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const next: UserProfileSettings = {
      displayName: draftName.trim() || 'Investidor DK',
      roleOrTitle: draftRole.trim() || 'Investidor Pessoa Física',
      riskProfile: draftRisk,
      mainGoal: draftGoal.trim() || 'Independência Financeira',
      avatarColor: draftColor,
      defaultProfile: draftDefaultProfile,
    };
    setProfile(next);

    if (cloudUser) {
      try {
        await updateProfile(cloudUser, { displayName: next.displayName });
      } catch {
        // local profile still saved
      }
    }
    setSavingProfile(false);
    onToast('Perfil atualizado com sucesso!');
  };

  const handleSaveRates = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateLiveRates({
      cdi: Math.max(0, Number(cdiInput) || 0),
      ipca: Math.max(0, Number(ipcaInput) || 0),
      usd: Math.max(0.1, Number(usdInput) || 5.78),
    });
    onToast('Taxas de referência (CDI, IPCA e Dólar) atualizadas!');
  };

  const handleSignOut = async () => {
    const ok = await confirm({
      title: 'Sair da conta na nuvem',
      message:
        'Seus dados locais permanecerão salvos neste navegador, mas a sincronização em tempo real será pausada até o próximo login.',
      confirmLabel: 'Sair da conta',
      tone: 'warning',
    });
    if (!ok) return;
    const auth = getFirebaseServices()?.auth;
    if (auth) {
      await signOut(auth);
      onToast('Você saiu da sua conta na nuvem.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
        {(
          [
            { id: 'perfil', label: 'Perfil & Ajustes', Icon: UserIcon },
            { id: 'conta', label: 'Conta & Nuvem', Icon: Shield },
            { id: 'dados', label: 'Banco de Dados & Limpeza', Icon: Database },
            { id: 'sobre', label: 'Sobre', Icon: Info },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              section === id
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* ================= 1. PERFIL & AJUSTES ================= */}
      {section === 'perfil' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Edit Profile Card */}
          <Card className="xl:col-span-2 space-y-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-slate-200 dark:border-[#1E2536]">
              <div
                className="h-14 w-14 rounded-2xl flex items-center justify-center text-white text-lg font-extrabold shadow-md shrink-0"
                style={{ backgroundColor: draftColor }}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {draftName || 'Investidor DK'}
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  {draftRole} · Perfil {draftRisk.toLowerCase()}
                </p>
                {cloudUser?.email && (
                  <p className="text-[11px] text-emerald-500 font-mono-num mt-0.5 truncate">
                    {cloudUser.email}
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Nome de Exibição</label>
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Descrição / Profissão
                  </label>
                  <input
                    value={draftRole}
                    onChange={(e) => setDraftRole(e.target.value)}
                    placeholder="Ex: Investidor PF, MEI, Empreendedor..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Perfil de Investidor
                  </label>
                  <select
                    value={draftRisk}
                    onChange={(e) =>
                      setDraftRisk(e.target.value as UserProfileSettings['riskProfile'])
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    <option value="CONSERVADOR">Conservador</option>
                    <option value="MODERADO">Moderado</option>
                    <option value="ARROJADO">Arrojado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Objetivo Principal</label>
                  <input
                    value={draftGoal}
                    onChange={(e) => setDraftGoal(e.target.value)}
                    placeholder="Ex: Independência Financeira"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Perfil Inicial ao Abrir
                  </label>
                  <select
                    value={draftDefaultProfile}
                    onChange={(e) => setDraftDefaultProfile(e.target.value as AppProfile)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    <option value="financas">Controle Financeiro</option>
                    <option value="investimentos">Investimentos</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Cor do Avatar</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {COLOR_PALETTE.slice(0, 12).map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setDraftColor(c.hex)}
                      className={`h-6 w-6 rounded-full transition-transform ${
                        draftColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-violet-500 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label className="h-6 px-2 rounded-full border border-dashed border-slate-400/70 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer">
                    <input
                      type="color"
                      value={draftColor}
                      onChange={(e) => setDraftColor(e.target.value)}
                      className="h-4 w-4 border-0 bg-transparent p-0 cursor-pointer"
                    />
                    + Cor
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-[#1E2536]">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingProfile ? 'Salvando...' : 'Salvar Perfil'}
                </button>
              </div>
            </form>
          </Card>

          {/* Preferences + Market Rates */}
          <div className="space-y-6">
            <Card className="space-y-3.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sliders className="h-4 w-4 text-violet-500" /> Preferências Visuais
              </h3>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536]">
                <div className="flex items-center gap-2.5 text-xs">
                  {theme === 'dark' ? (
                    <Moon className="h-4 w-4 text-violet-400" />
                  ) : (
                    <Sun className="h-4 w-4 text-amber-500" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Tema da Interface</p>
                    <p className="text-[10px] text-slate-400">
                      Atual: {theme === 'dark' ? 'Escuro' : 'Claro'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold"
                >
                  Alternar
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536]">
                <div className="flex items-center gap-2.5 text-xs">
                  {privacyMode ? (
                    <EyeOff className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Eye className="h-4 w-4 text-emerald-500" />
                  )}
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">Modo Privacidade</p>
                    <p className="text-[10px] text-slate-400">
                      {privacyMode ? 'Valores ocultos' : 'Valores visíveis'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onTogglePrivacy}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:border-violet-500"
                >
                  {privacyMode ? 'Mostrar' : 'Ocultar'}
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenIntegrations}
                className="w-full py-2.5 px-3 rounded-xl border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 text-xs font-semibold transition-colors"
              >
                Configurar APIs (Brapi / Yahoo / Backup)
              </button>
            </Card>

            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Taxas de Referência
                  <InfoTooltip
                    title="Benchmarks de Mercado"
                    text="Usados para cálculos de Renda Fixa (CDI/IPCA), conversão de ativos em Dólar e simuladores. Você pode atualizar automaticamente ou ajustar manualmente."
                  />
                </h3>
                <button
                  type="button"
                  onClick={onRefreshQuotes}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-500 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>
              <form onSubmit={handleSaveRates} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">CDI (% a.a.)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={cdiInput}
                      onChange={(e) => setCdiInput(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">IPCA (% a.a.)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={ipcaInput}
                      onChange={(e) => setIpcaInput(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">USD (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={usdInput}
                      onChange={(e) => setUsdInput(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-slate-900 dark:bg-[#1E2536] hover:bg-violet-600 text-white font-semibold transition-colors"
                >
                  Aplicar Taxas
                </button>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* ================= 2. CONTA & NUVEM ================= */}
      {section === 'conta' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {cloudUser ? (
                  <Cloud className="h-4 w-4 text-emerald-500" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-400" />
                )}
                Status da Conta na Nuvem
              </h3>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                  cloudUser
                    ? cloudSyncStatus === 'error'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-slate-200 dark:bg-[#1E2536] text-slate-500'
                }`}
              >
                {cloudUser
                  ? cloudSyncStatus === 'syncing'
                    ? 'Sincronizando...'
                    : cloudSyncStatus === 'error'
                    ? 'Erro de Sync'
                    : 'Conectado'
                  : 'Modo Local (Offline)'}
              </span>
            </div>

            {cloudUser ? (
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">E-mail:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {cloudUser.email}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">ID do Usuário (UID):</span>
                    <span className="font-mono-num text-[11px] text-slate-500 truncate max-w-[200px]">
                      {cloudUser.uid}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Última sincronização:</span>
                    <span className="font-mono-num text-emerald-500 font-semibold">
                      {lastCloudSyncAt
                        ? new Date(lastCloudSyncAt).toLocaleString('pt-BR')
                        : 'Aguardando...'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onForceCloudSync}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Sincronizar Agora
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCloudAuth}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-[#1E2536] text-slate-700 dark:text-slate-200 font-semibold hover:border-violet-500"
                  >
                    Gerenciar
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-semibold"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sair
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Você está usando o armazenamento local deste navegador. Faça login para sincronizar
                  automaticamente suas transações, contas, orçamentos e carteira de investimentos entre
                  celular e computador.
                </p>
                <button
                  type="button"
                  onClick={onOpenCloudAuth}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold"
                >
                  <Cloud className="h-4 w-4" /> Entrar / Criar Conta na Nuvem
                </button>
              </div>
            )}
          </Card>

          <Card className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-violet-500" /> Bloqueio por PIN (App Lock)
              </h3>
              {hasPin && (
                <button
                  type="button"
                  onClick={lockNow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500/12 hover:bg-violet-500/20 text-violet-500 font-semibold text-[11px]"
                >
                  <Lock className="h-3 w-3" /> Bloquear Agora
                </button>
              )}
            </div>

            <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
              Seu PIN ({pinLength} dígitos) é protegido com hash <strong>SHA-256 + salt único</strong>{' '}
              via Web Crypto API e é solicitado sempre que você abre ou retorna ao aplicativo.
            </p>

            {pinMsg && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold ${
                  pinMsg.type === 'ok'
                    ? 'bg-emerald-500/12 text-emerald-500 border border-emerald-500/25'
                    : 'bg-rose-500/12 text-rose-500 border border-rose-500/25'
                }`}
              >
                {pinMsg.text}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPinMsg(null);
                if (!/^\d{4,6}$/.test(newPinInput)) {
                  setPinMsg({ type: 'err', text: 'O novo PIN deve ter entre 4 e 6 dígitos numéricos.' });
                  return;
                }
                if (newPinInput !== confirmNewPinInput) {
                  setPinMsg({ type: 'err', text: 'A confirmação do novo PIN não coincide.' });
                  return;
                }
                const res = await changePin(curPinInput, newPinInput);
                if (res.ok) {
                  setCurPinInput('');
                  setNewPinInput('');
                  setConfirmNewPinInput('');
                  setPinMsg({ type: 'ok', text: 'PIN alterado com sucesso!' });
                  onToast('PIN de acesso atualizado!');
                } else {
                  setPinMsg({ type: 'err', text: res.error ?? 'Erro ao alterar PIN.' });
                }
              }}
              className="space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">PIN Atual</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={curPinInput}
                    onChange={(e) => setCurPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Novo PIN (4-6 díg.)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Confirmar Novo PIN</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={confirmNewPinInput}
                    onChange={(e) => setConfirmNewPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
              >
                Alterar PIN de Acesso
              </button>
            </form>

            <div className="pt-2 border-t border-slate-200 dark:border-[#1E2536] space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                Firestore Rules com isolamento estrito por usuário (<code>ownerId == auth.uid</code>).
              </p>
              <p className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                Persistência offline IndexedDB ativa para uso contínuo no PWA.
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* ================= 3. BANCO DE DADOS & LIMPEZA ================= */}
      {section === 'dados' && (
        <div className="space-y-6">
          {/* DB Engine + Storage Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5 text-violet-500" /> Banco na Nuvem
                </span>
                <InfoTooltip
                  title="Cloud Firestore"
                  text="Banco NoSQL em tempo real do Firebase onde seu cofre fica sincronizado quando você está logado."
                />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
                {firebaseCfg?.projectId ?? 'investidordk'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                Coleção: <code>users/{cloudUser?.uid ? cloudUser.uid.slice(0, 8) + '…' : 'local'}</code>
              </p>
            </Card>

            <Card className="p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <HardDrive className="h-3.5 w-3.5 text-emerald-500" /> Armazenamento Local
                </span>
                <InfoTooltip
                  title="LocalStorage do Navegador"
                  text="Cache local imediato usado para abertura instantânea e modo offline (PWA)."
                />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
                {storageInfo.kbUsed} KB usados
              </p>
              <p className="text-[11px] text-slate-400">
                {storageInfo.keysCount} chaves persistidas no dispositivo
              </p>
            </Card>

            <Card className="p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-3.5 w-3.5 text-blue-500" /> Total de Registros
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white font-mono-num">
                {totalRecords} registros
              </p>
              <p className="text-[11px] text-slate-400">
                Finanças + Investimentos combinados
              </p>
            </Card>
          </div>

          {/* Records Breakdown Table */}
          <Card className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Database className="h-4 w-4 text-violet-500" /> Detalhes das Coleções no Banco
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {hasPreSyncBackup && onRestorePreSyncBackup && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: 'Restaurar Backup Local (Pré-Sync)',
                        message:
                          'Restaura os dados que estavam salvos neste navegador antes da última sincronização da nuvem e envia de volta para o Firestore. Deseja continuar?',
                        confirmLabel: 'Restaurar e Sincronizar',
                        tone: 'warning',
                      });
                      if (ok) onRestorePreSyncBackup();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restaurar Dados Locais (Pré-Sync)
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExportFullBackup}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> Exportar Backup Completo (.json)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
              {[
                { label: 'Transações Finanças', count: dbStats.personalTxs, color: 'text-emerald-500' },
                { label: 'Contas Bancárias', count: dbStats.bankAccounts, color: 'text-blue-500' },
                { label: 'Orçamentos', count: dbStats.budgets, color: 'text-violet-500' },
                { label: 'Dívidas', count: dbStats.debts, color: 'text-rose-500' },
                { label: 'Objetivos Pessoais', count: dbStats.personalGoals, color: 'text-amber-500' },
                { label: 'Carteiras Invest.', count: dbStats.portfolios, color: 'text-indigo-500' },
                { label: 'Ativos em Carteira', count: dbStats.assets, color: 'text-cyan-500' },
                { label: 'Ordens B3 / Cripto', count: dbStats.transactions, color: 'text-purple-500' },
                { label: 'Proventos', count: dbStats.dividends, color: 'text-emerald-500' },
                { label: 'Metas Invest.', count: dbStats.goals, color: 'text-sky-500' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536]"
                >
                  <p className="text-[10px] text-slate-400 truncate">{item.label}</p>
                  <p className={`font-mono-num text-lg font-extrabold mt-0.5 ${item.color}`}>
                    {item.count}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Danger Zone: Clear Data */}
          <Card className="border-rose-500/35 bg-rose-500/[0.03] space-y-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-rose-500">
                  Zona de Perigo — Limpeza & Reset de Dados
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Recomendamos exportar um backup JSON antes de limpar. Se você estiver logado na nuvem, a
                  limpeza também será sincronizada com sua conta.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Limpar Finanças Pessoais',
                    message:
                      'Isso apagará todas as transações pessoais, orçamentos, dívidas e objetivos pessoais (mantendo sua carteira de investimentos). Deseja continuar?',
                    confirmLabel: 'Limpar Finanças',
                    tone: 'danger',
                  });
                  if (ok) onClearFinanceOnly();
                }}
                className="p-3.5 rounded-xl border border-rose-500/30 bg-white dark:bg-[#0E121B] hover:bg-rose-500/10 text-left space-y-1 transition-colors"
              >
                <p className="font-bold text-rose-500 flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Limpar Finanças
                </p>
                <p className="text-[11px] text-slate-400">
                  Zera transações, orçamentos, dívidas e objetivos pessoais.
                </p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Limpar Investimentos',
                    message:
                      'Isso apagará todos os ativos, lançamentos B3/Cripto, proventos, DARFs e metas de investimento (mantendo suas finanças pessoais). Deseja continuar?',
                    confirmLabel: 'Limpar Investimentos',
                    tone: 'danger',
                  });
                  if (ok) onClearInvestmentsOnly();
                }}
                className="p-3.5 rounded-xl border border-rose-500/30 bg-white dark:bg-[#0E121B] hover:bg-rose-500/10 text-left space-y-1 transition-colors"
              >
                <p className="font-bold text-rose-500 flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Limpar Investimentos
                </p>
                <p className="text-[11px] text-slate-400">
                  Zera ativos, ordens, proventos, DARFs e metas.
                </p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Limpar TUDO (Zerar Plataforma)',
                    message:
                      'ATENÇÃO: Isso apagará TODOS os seus dados de Finanças Pessoais E Investimentos para começar 100% do zero. Tem certeza absoluta?',
                    confirmLabel: 'Sim, zerar tudo',
                    tone: 'danger',
                  });
                  if (ok) onClearAllData();
                }}
                className="p-3.5 rounded-xl border border-rose-600 bg-rose-600 hover:bg-rose-500 text-white text-left space-y-1 transition-colors"
              >
                <p className="font-bold flex items-center gap-1.5">
                  <Trash2 className="h-3.5 w-3.5" /> Limpar TUDO
                </p>
                <p className="text-[11px] text-rose-100">
                  Apaga finanças e investimentos por completo (começar do zero).
                </p>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Restaurar dados de demonstração',
                    message:
                      'Substitui seus dados atuais pelos dados iniciais de exemplo da plataforma. Deseja continuar?',
                    confirmLabel: 'Restaurar exemplo',
                    tone: 'warning',
                  });
                  if (ok) onRestoreDemoData();
                }}
                className="p-3.5 rounded-xl border border-amber-500/35 bg-white dark:bg-[#0E121B] hover:bg-amber-500/10 text-left space-y-1 transition-colors"
              >
                <p className="font-bold text-amber-500 flex items-center gap-1.5">
                  <RotateCcw className="h-3.5 w-3.5" /> Restaurar Exemplo
                </p>
                <p className="text-[11px] text-slate-400">
                  Recarrega a carteira e movimentações iniciais de demonstração.
                </p>
              </button>
            </div>
          </Card>
        </div>
      )}

      {/* ================= 4. SOBRE ================= */}
      {section === 'sobre' && (
        <Card className="space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 flex items-center justify-center text-white font-extrabold text-lg shadow-lg shadow-violet-600/25">
              DK
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Investidor DK <span className="text-xs font-mono-num px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-500">v2.0 PWA</span>
              </h2>
              <p className="text-xs text-slate-400">
                Plataforma integrada de Controle Financeiro Pessoal & Wealth Analytics
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] space-y-2">
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-violet-500" /> Principais Módulos
              </p>
              <ul className="space-y-1 text-slate-500 dark:text-slate-400 list-disc pl-4">
                <li>Controle Financeiro com contas, cartões, recorrências e orçamentos por % do salário</li>
                <li>Motor de Insights em Linguagem Natural, Z-Score e Fluxo Projetado D+30/90/365</li>
                <li>Carteira Multi-Ativos (Ações B3, FIIs, Renda Fixa, Stocks US e Cripto) com cotações ao vivo</li>
                <li>Apuração de DARF, IRPF, Análise Quantitativa (Sharpe, HHI, Monte Carlo) e Simulador IF</li>
                <li>Importação interativa de CSV, OFX, QR Code NFC-e e extratos B3</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] space-y-2">
              <p className="font-bold text-slate-900 dark:text-white">Arquitetura & Tecnologia</p>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-white dark:bg-[#131722]">
                  <span className="text-slate-400 block">Frontend</span>
                  <strong className="text-slate-800 dark:text-slate-200">React + TypeScript</strong>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#131722]">
                  <span className="text-slate-400 block">Estilo & Gráficos</span>
                  <strong className="text-slate-800 dark:text-slate-200">Tailwind v4 + Recharts</strong>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#131722]">
                  <span className="text-slate-400 block">Nuvem & Auth</span>
                  <strong className="text-slate-800 dark:text-slate-200">Firebase Firestore</strong>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#131722]">
                  <span className="text-slate-400 block">Offline / Mobile</span>
                  <strong className="text-slate-800 dark:text-slate-200">PWA Instalável</strong>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 pt-1">
                Aviso: esta plataforma é uma ferramenta de organização e análise financeira pessoal e não
                constitui recomendação de investimento.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
