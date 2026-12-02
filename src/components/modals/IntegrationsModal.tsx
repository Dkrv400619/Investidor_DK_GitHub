import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  KeyRound,
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Globe,
} from 'lucide-react';
import type { LiveSyncResult } from '../../services/marketApi';
import { useDialog } from '../ui/DialogProvider';

interface IntegrationsModalProps {
  open: boolean;
  brapiToken: string;
  onChangeBrapiToken: (token: string) => void;
  isSyncing: boolean;
  lastSync: LiveSyncResult | null;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonStr: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const IntegrationsModal: React.FC<IntegrationsModalProps> = ({
  open,
  brapiToken,
  onChangeBrapiToken,
  isSyncing,
  lastSync,
  onSyncNow,
  onExportBackup,
  onImportBackup,
  onResetDefaults,
  onClose,
}) => {
  const { confirm } = useDialog();
  const [tokenDraft, setTokenDraft] = useState(brapiToken);

  if (!open) return null;

  const handleSaveToken = () => {
    onChangeBrapiToken(tokenDraft.trim());
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportBackup(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-violet-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Integrações de Mercado & Backup de Dados
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live API Config */}
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-violet-500" />
                Token brapi.dev (Opcional para todos os ativos B3)
              </span>
              <a
                href="https://brapi.dev/dashboard"
                target="_blank"
                rel="noreferrer"
                className="text-violet-500 hover:underline text-[11px]"
              >
                Obter token grátis ↗
              </a>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                placeholder="Cole seu token da brapi.dev (salvo localmente)"
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white font-mono-num"
              />
              <button
                type="button"
                onClick={handleSaveToken}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-[#1E2536] text-white font-semibold hover:bg-violet-600 transition-colors"
              >
                Salvar
              </button>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              <strong>CoinGecko</strong> (Cripto), <strong>AwesomeAPI</strong> (Dólar USD/BRL) e{' '}
              <strong>Banco Central SGS</strong> (CDI/IPCA) funcionam automaticamente sem chave.
            </p>
          </div>

          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold flex items-center justify-center gap-2 shadow-md shadow-violet-600/20 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing
              ? 'Sincronizando APIs ao vivo...'
              : 'Sincronizar Cotações Ao Vivo Agora'}
          </button>

          {lastSync && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-1.5">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> Última sincronização às {lastSync.timestamp}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono-num">
                Cripto atualizadas: {lastSync.cryptoCount} · B3 atualizados: {lastSync.b3Count}
                {lastSync.usdToBrl ? ` · USD/BRL: R$ ${lastSync.usdToBrl.toFixed(2)}` : ''}
                {lastSync.cdiAnnual ? ` · CDI 12m: ${lastSync.cdiAnnual}%` : ''}
              </p>
              {lastSync.errors.length > 0 && (
                <div className="text-[11px] text-amber-500 flex items-start gap-1.5 pt-1">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{lastSync.errors.join(' · ')}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Backup & Reset */}
        <div className="pt-4 border-t border-slate-200 dark:border-[#1E2536] space-y-2.5 text-xs">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            Persistência Local & Backup JSON
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Todas as suas alterações (ativos, carteiras, proventos e lançamentos) são salvas
            automaticamente no navegador.
          </p>
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onExportBackup}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-[#1E2536] hover:border-violet-500 text-slate-700 dark:text-slate-200 font-medium"
            >
              <Download className="h-3.5 w-3.5" /> Exportar JSON
            </button>

            <label className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-[#1E2536] hover:border-violet-500 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Restaurar JSON
              <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
            </label>

            <button
              type="button"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Restaurar dados iniciais',
                  message: 'Restaurar a carteira de demonstração inicial? Alterações locais não salvas serão substituídas.',
                  confirmLabel: 'Restaurar',
                  tone: 'warning',
                });
                if (ok) {
                  onResetDefaults();
                  onClose();
                }
              }}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Resetar Dados
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
