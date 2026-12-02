import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  CalendarClock,
  Wallet,
  TrendingUp,
  Microscope,
  ArrowLeftRight,
  Receipt,
  FileSpreadsheet,
  Target,
  Plus,
  Layers,
  ShieldCheck,
  X,
  Pencil,
  Settings2,
  Landmark,
  PieChart,
  CreditCard,
  BarChart3,
  ListOrdered,
  Settings,
} from 'lucide-react';
import type { AppProfile, NavigationTab, Portfolio } from '../../types/investments';
import { cn } from '../../utils/cn';

interface SidebarProps {
  activeProfile: AppProfile;
  onSelectProfile: (profile: AppProfile) => void;
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  portfolios: Portfolio[];
  selectedPortfolioId: string;
  onSelectPortfolio: (id: string) => void;
  onOpenNewPortfolio: () => void;
  onEditPortfolio: (portfolio: Portfolio) => void;
  onOpenIntegrations: () => void;
  liveRates: { cdi: number; ipca: number; usd: number };
  upcomingDividendsCount: number;
  pendingBillsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const INVEST_NAV: { id: NavigationTab; label: string; icon: React.ElementType; showBadge?: boolean }[] = [
  { id: 'resumo', label: 'Resumo', icon: LayoutDashboard },
  { id: 'posicoes', label: 'Posições', icon: Briefcase },
  { id: 'proventos', label: 'Proventos', icon: CalendarClock, showBadge: true },
  { id: 'patrimonio', label: 'Patrimônio', icon: Wallet },
  { id: 'rentabilidade', label: 'Rentabilidade', icon: TrendingUp },
  { id: 'analise', label: 'Análise', icon: Microscope },
  { id: 'lancamentos', label: 'Lançamentos', icon: ArrowLeftRight },
  { id: 'darfs', label: 'DARFs', icon: Receipt },
  { id: 'irpf', label: 'IRPF', icon: FileSpreadsheet },
  { id: 'metas', label: 'Metas', icon: Target },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

const FINANCE_NAV: { id: NavigationTab; label: string; icon: React.ElementType; showPendingBadge?: boolean }[] = [
  { id: 'pf-resumo', label: 'Dashboard / Resumo', icon: LayoutDashboard },
  { id: 'pf-transacoes', label: 'Transações', icon: ListOrdered, showPendingBadge: true },
  { id: 'pf-contas', label: 'Contas & Transf.', icon: Landmark },
  { id: 'pf-orcamentos', label: 'Orçamentos', icon: PieChart },
  { id: 'pf-dividas', label: 'Dívidas & Emprést.', icon: CreditCard },
  { id: 'pf-objetivos', label: 'Objetivos', icon: Target },
  { id: 'pf-relatorios', label: 'Análises & Relatórios', icon: BarChart3 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeProfile,
  onSelectProfile,
  activeTab,
  onSelectTab,
  portfolios,
  selectedPortfolioId,
  onSelectPortfolio,
  onOpenNewPortfolio,
  onEditPortfolio,
  onOpenIntegrations,
  liveRates,
  upcomingDividendsCount,
  pendingBillsCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems = activeProfile === 'investimentos' ? INVEST_NAV : FINANCE_NAV;

  const content = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0D1017] border-r border-slate-200 dark:border-[#1E2536] w-64 select-none overflow-y-auto">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 dark:border-[#1E2536]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-600/25">
              <span className="text-white font-extrabold text-sm tracking-tight">DK</span>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                Investidor DK
              </p>
              <p className="text-[11px] font-medium text-violet-600 dark:text-violet-400">
                {activeProfile === 'investimentos' ? 'Wealth Analytics' : 'Controle Financeiro'}
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
            aria-label="Fechar menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Profile Switcher (Perfis Separados & Integrados) */}
        <div className="px-3 pt-4">
          <p className="px-2 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Perfil Ativo
          </p>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <button
              onClick={() => onSelectProfile('financas')}
              className={cn(
                'py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1',
                activeProfile === 'financas'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Landmark className="h-3.5 w-3.5" />
              Finanças
            </button>
            <button
              onClick={() => onSelectProfile('investimentos')}
              className={cn(
                'py-2 px-2 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center gap-1',
                activeProfile === 'investimentos'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Investir
            </button>
          </div>
        </div>

        {/* Navigation for Active Profile */}
        <div className="px-3 pt-5">
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {activeProfile === 'investimentos' ? 'Carteira & Análise' : 'Gestão Pessoal'}
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                    isActive
                      ? activeProfile === 'financas'
                        ? 'bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shadow-xs'
                        : 'bg-violet-600/12 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B28] hover:text-slate-900 dark:hover:text-slate-200'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={cn(
                        'h-4 w-4',
                        isActive
                          ? activeProfile === 'financas'
                            ? 'text-emerald-500'
                            : 'text-violet-600 dark:text-violet-400'
                          : 'text-slate-400 dark:text-slate-500'
                      )}
                    />
                    {item.label}
                  </span>
                  {'showBadge' in item && item.showBadge && upcomingDividendsCount > 0 && (
                    <span className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      {upcomingDividendsCount}
                    </span>
                  )}
                  {'showPendingBadge' in item && item.showPendingBadge && pendingBillsCount > 0 && (
                    <span className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500">
                      {pendingBillsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Multi-Carteira Selector (when in Investments profile) */}
        {activeProfile === 'investimentos' && (
          <div className="px-3 pt-6">
            <div className="flex items-center justify-between px-3 mb-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Minhas Carteiras
              </p>
              <button
                onClick={onOpenNewPortfolio}
                className="p-1 rounded-md text-slate-400 hover:text-violet-500 hover:bg-violet-500/10 transition-colors"
                title="Nova carteira"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              <button
                onClick={() => {
                  onSelectPortfolio('all');
                  onCloseMobile();
                }}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all',
                  selectedPortfolioId === 'all'
                    ? 'bg-slate-900 text-white dark:bg-[#1A2030] dark:text-white border border-transparent dark:border-[#2A334B]'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B28]'
                )}
              >
                <Layers className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                <span className="truncate">Visão Consolidada</span>
              </button>
              {portfolios.map((p) => {
                const active = selectedPortfolioId === p.id;
                return (
                  <div key={p.id} className="group flex items-center gap-1">
                    <button
                      onClick={() => {
                        onSelectPortfolio(p.id);
                        onCloseMobile();
                      }}
                      className={cn(
                        'flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all min-w-0',
                        active
                          ? 'bg-slate-900 text-white dark:bg-[#1A2030] dark:text-white border border-transparent dark:border-[#2A334B]'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B28]'
                      )}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate">{p.name}</span>
                    </button>
                    <button
                      onClick={() => onEditPortfolio(p)}
                      className="p-1.5 rounded-lg text-slate-400 opacity-0 group-hover:opacity-100 hover:text-violet-500 hover:bg-violet-500/10 transition-all"
                      title={`Editar ${p.name}`}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer API Status */}
      <div className="p-4 border-t border-slate-200 dark:border-[#1E2536]">
        <button
          onClick={onOpenIntegrations}
          className="w-full text-left rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] hover:border-violet-500/40 p-3 transition-all"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
            <span className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Integrações & Backup
            </span>
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Yahoo · CoinGecko · Backup JSON
          </p>
          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-mono-num font-medium text-emerald-600 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            CDI {liveRates.cdi.toFixed(2)}% · USD R$ {liveRates.usd.toFixed(2)}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
