import React, { useEffect, useState } from 'react';
import {
  Eye,
  EyeOff,
  Sun,
  Moon,
  RefreshCw,
  Plus,
  Menu,
  Sparkles,
  Cloud,
  CloudOff,
  Maximize2,
  Minimize2,
  Undo2,
} from 'lucide-react';
import type { NavigationTab, Portfolio } from '../../types/investments';

interface HeaderProps {
  activeTab: NavigationTab;
  selectedPortfolio: Portfolio | null;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isRefreshing: boolean;
  onRefreshQuotes: () => void;
  onQuickAddTransaction: () => void;
  onOpenMobileMenu: () => void;
  cloudUserEmail: string | null;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onOpenCloudAuth: () => void;
  canUndo?: boolean;
  undoCount?: number;
  lastUndoLabel?: string;
  onUndo?: () => void;
}

const TAB_TITLES: Record<NavigationTab, { title: string; subtitle: string }> = {
  resumo: {
    title: 'Resumo',
    subtitle: 'Visão consolidada do patrimônio, alocação e maiores posições',
  },
  posicoes: {
    title: 'Posições',
    subtitle: 'Todos os ativos da carteira com filtros, edição e Raio-X fundamentalista',
  },
  proventos: {
    title: 'Proventos',
    subtitle: 'Dividendos, JCP, rendimentos de FIIs e Yield on Cost (YoC)',
  },
  patrimonio: {
    title: 'Patrimônio',
    subtitle: 'Evolução patrimonial mês a mês, valor aplicado vs. ganho de capital',
  },
  rentabilidade: {
    title: 'Rentabilidade',
    subtitle: 'Performance real e nominal comparada a CDI, IBOV, IFIX e IPCA',
  },
  analise: {
    title: 'Análise',
    subtitle: 'Nota geral da carteira, diversificação, alertas e Checklist fundamentalista',
  },
  lancamentos: {
    title: 'Lançamentos',
    subtitle: 'Cadastro rápido com cotação ao vivo, preço médio automático e importação B3',
  },
  darfs: {
    title: 'DARFs',
    subtitle: 'Apuração mensal de ganho de capital, isenções e compensação de prejuízos',
  },
  irpf: {
    title: 'IRPF',
    subtitle: 'Ficha Bens e Direitos, Rendimentos Isentos, Tributação Exclusiva e exportação CSV',
  },
  metas: {
    title: 'Metas',
    subtitle: 'Rebalanceamento inteligente, objetivos financeiros e simulador de independência',
  },
  'pf-resumo': {
    title: 'Dashboard Financeiro',
    subtitle: 'Resumo completo com gráficos, fluxo mensal, orçamentos e contas previstas',
  },
  'pf-transacoes': {
    title: 'Transações',
    subtitle: 'Receitas, despesas, parcelas de cartão e importação CSV do Financy',
  },
  'pf-contas': {
    title: 'Contas & Transferências',
    subtitle: 'Bancos, corretoras e transferências integradas direto com seus investimentos',
  },
  'pf-orcamentos': {
    title: 'Orçamentos Mensais',
    subtitle: 'Limites de gasto por categoria com alertas automáticos',
  },
  'pf-dividas': {
    title: 'Dívidas & Empréstimos',
    subtitle: 'Controle de parcelas, saldo devedor e estratégias Avalanche / Bola de Neve',
  },
  'pf-objetivos': {
    title: 'Objetivos Pessoais',
    subtitle: 'Caixinhas e metas financeiras com depósitos rápidos',
  },
  'pf-relatorios': {
    title: 'Análises & Relatórios',
    subtitle: 'Insights em linguagem natural, evolução de contas, projeções e exportação',
  },
  configuracoes: {
    title: 'Configurações',
    subtitle: 'Editar perfil, conta na nuvem, detalhes do banco de dados, limpeza e ajustes gerais',
  },
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  selectedPortfolio,
  privacyMode,
  onTogglePrivacy,
  theme,
  onToggleTheme,
  isRefreshing,
  onRefreshQuotes,
  onQuickAddTransaction,
  onOpenMobileMenu,
  cloudUserEmail,
  cloudSyncStatus,
  onOpenCloudAuth,
  canUndo = false,
  undoCount = 0,
  lastUndoLabel,
  onUndo,
}) => {
  const meta = TAB_TITLES[activeTab];
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/80 dark:bg-[#0B0E14]/85 backdrop-blur-md border-b border-slate-200 dark:border-[#1E2536] px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] text-slate-600 dark:text-slate-300"
          aria-label="Abrir menu"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {meta.title}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/25">
              <Sparkles className="h-3 w-3" />
              {selectedPortfolio ? selectedPortfolio.name : 'Todas as Carteiras'}
            </span>
          </div>
          <p className="hidden md:block text-xs text-slate-500 dark:text-slate-400 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {onUndo && (
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
              canUndo
                ? 'border-amber-500/45 bg-amber-500/12 text-amber-600 dark:text-amber-300 hover:bg-amber-500/20'
                : 'border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-400 opacity-45 cursor-not-allowed'
            }`}
            title={
              canUndo
                ? `Reverter última ação: "${lastUndoLabel ?? ''}" (Ctrl+Z)`
                : 'Nenhuma ação recente para reverter'
            }
          >
            <Undo2 className="h-4 w-4" />
            <span className="hidden md:inline">Reverter</span>
            {canUndo && undoCount > 0 && (
              <span className="text-[10px] font-mono-num px-1.5 py-0.2 rounded-full bg-amber-500/25">
                {undoCount}
              </span>
            )}
          </button>
        )}

        <button
          onClick={onOpenCloudAuth}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
            cloudUserEmail
              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
              : 'border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-600 dark:text-slate-300 hover:border-violet-500/40'
          }`}
          title={
            cloudUserEmail
              ? `Sincronizado na nuvem (${cloudUserEmail})`
              : 'Conectar conta na nuvem (PC ↔ Celular)'
          }
        >
          {cloudUserEmail ? (
            <Cloud className={`h-4 w-4 ${cloudSyncStatus === 'syncing' ? 'animate-pulse' : ''}`} />
          ) : (
            <CloudOff className="h-4 w-4 text-slate-400" />
          )}
          <span className="hidden md:inline">
            {cloudUserEmail
              ? cloudSyncStatus === 'syncing'
                ? 'Sincronizando...'
                : 'Nuvem ON'
              : 'Nuvem'}
          </span>
        </button>

        <button
          onClick={onRefreshQuotes}
          disabled={isRefreshing}
          className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-600 dark:text-slate-300 hover:border-violet-500/40 hover:text-violet-500 transition-all"
          title="Atualizar cotações"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-violet-500' : ''}`} />
        </button>

        <button
          onClick={onTogglePrivacy}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all ${
            privacyMode
              ? 'border-violet-500/50 bg-violet-500/15 text-violet-600 dark:text-violet-300'
              : 'border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-600 dark:text-slate-300 hover:border-violet-500/40'
          }`}
          title={privacyMode ? 'Mostrar valores' : 'Ocultar valores (Modo Privacidade)'}
        >
          {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          <span className="hidden sm:inline">
            {privacyMode ? 'Privacidade ON' : 'Privacidade'}
          </span>
        </button>

        <button
          onClick={handleToggleFullscreen}
          className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-600 dark:text-slate-300 hover:border-violet-500/40 hover:text-violet-500 transition-all"
          title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia (ocultar barra do navegador)'}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] text-slate-600 dark:text-slate-300 hover:border-violet-500/40 hover:text-amber-400 transition-all"
          title={theme === 'dark' ? 'Alternar para Light Mode' : 'Alternar para Dark Mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <button
          onClick={onQuickAddTransaction}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-violet-600/20 transition-all"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Novo Aporte</span>
        </button>
      </div>
    </header>
  );
};
