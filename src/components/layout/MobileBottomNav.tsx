import React from 'react';
import {
  LayoutDashboard,
  Briefcase,
  ArrowLeftRight,
  CalendarClock,
  Landmark,
  ListOrdered,
  PieChart,
  TrendingUp,
} from 'lucide-react';
import type { AppProfile, NavigationTab } from '../../types/investments';
import { cn } from '../../utils/cn';

interface MobileBottomNavProps {
  activeProfile: AppProfile;
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  onSelectProfile: (profile: AppProfile) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeProfile,
  activeTab,
  onSelectTab,
  onSelectProfile,
}) => {
  const items =
    activeProfile === 'financas'
      ? [
          { id: 'pf-resumo' as const, label: 'Resumo', icon: LayoutDashboard },
          { id: 'pf-transacoes' as const, label: 'Extrato', icon: ListOrdered },
          { id: 'pf-contas' as const, label: 'Contas', icon: Landmark },
          { id: 'pf-orcamentos' as const, label: 'Limites', icon: PieChart },
        ]
      : [
          { id: 'resumo' as const, label: 'Resumo', icon: LayoutDashboard },
          { id: 'posicoes' as const, label: 'Posições', icon: Briefcase },
          { id: 'lancamentos' as const, label: 'Lançar', icon: ArrowLeftRight },
          { id: 'proventos' as const, label: 'Proventos', icon: CalendarClock },
        ];

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0D1017]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#1E2536] px-2 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-16 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-semibold transition-colors',
                active
                  ? activeProfile === 'financas'
                    ? 'text-emerald-500'
                    : 'text-violet-500'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Quick Profile Switch */}
        <button
          onClick={() =>
            onSelectProfile(activeProfile === 'financas' ? 'investimentos' : 'financas')
          }
          className="flex flex-col items-center justify-center gap-1 py-1 text-[10px] font-bold text-violet-500 dark:text-violet-400"
        >
          {activeProfile === 'financas' ? (
            <>
              <TrendingUp className="h-5 w-5 text-violet-500" />
              <span>Investir</span>
            </>
          ) : (
            <>
              <Landmark className="h-5 w-5 text-emerald-500" />
              <span className="text-emerald-500">Finanças</span>
            </>
          )}
        </button>
      </div>
    </nav>
  );
};
