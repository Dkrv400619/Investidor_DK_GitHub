import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Wallet,
  PiggyBank,
  TrendingUp,
  Award,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Sliders,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type AssetClass,
  type DividendEvent,
  type EvolutionPoint,
} from '../../types/investments';
import {
  calculateRebalancing,
  formatBRL,
  formatPercent,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
  getAssetNetBrl,
  getAssetProfitPct,
} from '../../utils/finance';
import { Card, SkeletonBox } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';

interface DashboardViewProps {
  assets: Asset[];
  dividends: DividendEvent[];
  evolution: EvolutionPoint[];
  targetAllocation: Record<AssetClass, number>;
  privacyMode: boolean;
  isRefreshing: boolean;
  onSelectAsset: (asset: Asset) => void;
  onViewAllAssets: () => void;
}

const SECTOR_COLORS = [
  '#8B5CF6',
  '#10B981',
  '#3B82F6',
  '#06B6D4',
  '#F59E0B',
  '#EC4899',
  '#6366F1',
  '#14B8A6',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  assets,
  dividends,
  evolution,
  targetAllocation,
  privacyMode,
  isRefreshing,
  onSelectAsset,
  onViewAllAssets,
}) => {
  const [chartMode, setChartMode] = useState<'patrimony' | 'benchmarks'>('patrimony');
  const [patrimonyStyle, setPatrimonyStyle] = useState<'stacked' | 'area'>('stacked');
  const [allocationView, setAllocationView] = useState<'class' | 'sector'>('class');
  const [contributionInput, setContributionInput] = useState<number>(5000);
  const [activeBenchmarks, setActiveBenchmarks] = useState({
    cdi: true,
    ibov: true,
    ifix: false,
    ipca: true,
  });

  const totals = useMemo(() => {
    const gross = assets.reduce((sum, a) => sum + getAssetCurrentBrl(a), 0);
    const net = assets.reduce((sum, a) => sum + getAssetNetBrl(a), 0);
    const invested = assets.reduce((sum, a) => sum + getAssetInvestedBrl(a), 0);
    const profit = gross - invested;
    const profitPct = invested > 0 ? (profit / invested) * 100 : 0;

    const currentYm = new Date().toISOString().slice(0, 7);
    const paidThisMonth = dividends
      .filter((d) => d.status === 'PAGO' && d.paymentDate.startsWith(currentYm))
      .reduce((sum, d) => sum + d.totalAmount, 0);

    const upcoming = dividends
      .filter((d) => d.status === 'A_RECEBER')
      .reduce((sum, d) => sum + d.totalAmount, 0);

    return { gross, net, invested, profit, profitPct, paidThisMonth, upcoming };
  }, [assets, dividends]);

  // Evolução já é calculada diretamente dos dados reais do usuário
  const scaledEvolution = evolution;

  const rebalancing = useMemo(
    () => calculateRebalancing(assets, targetAllocation, contributionInput),
    [assets, targetAllocation, contributionInput]
  );

  const allocationData = useMemo(() => {
    if (allocationView === 'class') {
      return rebalancing
        .filter((r) => r.currentValue > 0)
        .map((r) => ({
          name: r.label,
          value: r.currentValue,
          pct: r.currentPct,
          color: r.color,
        }));
    }

    const sectorMap = new Map<string, number>();
    for (const a of assets) {
      sectorMap.set(a.sector, (sectorMap.get(a.sector) ?? 0) + getAssetCurrentBrl(a));
    }
    return Array.from(sectorMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], idx) => ({
        name,
        value,
        pct: totals.gross > 0 ? (value / totals.gross) * 100 : 0,
        color: SECTOR_COLORS[idx % SECTOR_COLORS.length],
      }));
  }, [allocationView, rebalancing, assets, totals.gross]);

  const topAssets = useMemo(() => {
    return [...assets]
      .sort((a, b) => getAssetCurrentBrl(b) - getAssetCurrentBrl(a))
      .slice(0, 5);
  }, [assets]);

  const latestBench = evolution[evolution.length - 1];
  const pctOfCdi =
    latestBench && latestBench.cdiPct > 0
      ? Math.round((latestBench.portfolioReturnPct / latestBench.cdiPct) * 100)
      : 0;

  if (isRefreshing) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="space-y-3">
              <SkeletonBox className="h-4 w-28" />
              <SkeletonBox className="h-7 w-36" />
              <SkeletonBox className="h-3 w-24" />
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2 h-96">
            <SkeletonBox className="h-full w-full" />
          </Card>
          <Card className="h-96">
            <SkeletonBox className="h-full w-full" />
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Patrimônio Bruto */}
        <Card hover className="relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Patrimônio Bruto
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <MoneyValue
              value={formatBRL(totals.gross)}
              privacyMode={privacyMode}
              className="text-xl font-bold text-slate-900 dark:text-white"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            Líquido est.:{' '}
            <MoneyValue
              value={formatBRL(totals.net)}
              privacyMode={privacyMode}
              className="text-slate-700 dark:text-slate-300 font-medium"
            />
          </p>
        </Card>

        {/* Valor Aplicado */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Valor Aplicado
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <MoneyValue
              value={formatBRL(totals.invested)}
              privacyMode={privacyMode}
              className="text-xl font-bold text-slate-900 dark:text-white"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {assets.length} ativos em carteira
          </p>
        </Card>

        {/* Lucro / Prejuízo */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ganho de Capital
            </span>
            <div
              className={`p-2 rounded-xl ${
                totals.profit >= 0
                  ? 'bg-emerald-500/12 text-emerald-500'
                  : 'bg-rose-500/12 text-rose-500'
              }`}
            >
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2 flex-wrap">
            <MoneyValue
              value={`${totals.profit >= 0 ? '+' : ''}${formatBRL(totals.profit)}`}
              privacyMode={privacyMode}
              className={`text-xl font-bold ${
                totals.profit >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-1 text-[11px] font-mono-num font-semibold">
            <span
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md ${
                totals.profitPct >= 0
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
              }`}
            >
              {totals.profitPct >= 0 ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {formatPercent(totals.profitPct, true)}
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-sans font-normal">
              sobre custo
            </span>
          </div>
        </Card>

        {/* Rentabilidade vs CDI */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rentabilidade (12m)
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/12 text-cyan-500">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span
              className={`font-mono-num text-xl font-bold ${
                (latestBench?.portfolioReturnPct ?? 0) >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {formatPercent(latestBench?.portfolioReturnPct ?? 0, true)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded-md bg-violet-500/15 text-violet-600 dark:text-violet-300 font-mono-num font-semibold">
              {pctOfCdi}% do CDI
            </span>
            <span>CDI {latestBench?.cdiPct.toFixed(2).replace('.', ',')}%</span>
          </p>
        </Card>

        {/* Proventos no Mês */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Proventos (Nov/26)
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <MoneyValue
              value={formatBRL(totals.paidThisMonth)}
              privacyMode={privacyMode}
              className="text-xl font-bold text-slate-900 dark:text-white"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            A receber:{' '}
            <MoneyValue
              value={formatBRL(totals.upcoming)}
              privacyMode={privacyMode}
              className="text-emerald-600 dark:text-emerald-400 font-semibold"
            />
          </p>
        </Card>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Patrimony Evolution & Benchmarks */}
        <Card className="xl:col-span-2 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {chartMode === 'patrimony'
                  ? 'Evolução Patrimonial'
                  : 'Rentabilidade vs. Benchmarks'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {chartMode === 'patrimony'
                  ? 'Crescimento mensal separado entre Valor Aplicado e Ganho de Capital'
                  : 'Comparativo acumulado nos últimos 12 meses'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
                <button
                  onClick={() => setChartMode('patrimony')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    chartMode === 'patrimony'
                      ? 'bg-white dark:bg-[#1E2536] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Patrimônio
                </button>
                <button
                  onClick={() => setChartMode('benchmarks')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    chartMode === 'benchmarks'
                      ? 'bg-white dark:bg-[#1E2536] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Benchmarks
                </button>
              </div>

              {chartMode === 'patrimony' && (
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
                  <button
                    onClick={() => setPatrimonyStyle('stacked')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
                      patrimonyStyle === 'stacked'
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Barras
                  </button>
                  <button
                    onClick={() => setPatrimonyStyle('area')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium ${
                      patrimonyStyle === 'area'
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Área
                  </button>
                </div>
              )}
            </div>
          </div>

          {chartMode === 'benchmarks' && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {(
                [
                  { key: 'cdi', label: 'CDI', color: '#3B82F6' },
                  { key: 'ibov', label: 'IBOV', color: '#10B981' },
                  { key: 'ifix', label: 'IFIX', color: '#06B6D4' },
                  { key: 'ipca', label: 'IPCA', color: '#F59E0B' },
                ] as const
              ).map((b) => (
                <button
                  key={b.key}
                  onClick={() =>
                    setActiveBenchmarks((prev) => ({ ...prev, [b.key]: !prev[b.key] }))
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                    activeBenchmarks[b.key]
                      ? 'border-slate-300 dark:border-[#2A334B] bg-slate-100 dark:bg-[#1A2030] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-400 opacity-50'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: b.color }}
                  />
                  {b.label}
                </button>
              ))}
            </div>
          )}

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'patrimony' && patrimonyStyle === 'stacked' ? (
                <BarChart data={scaledEvolution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
                    width={64}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(value: number, name: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(value),
                      name === 'applied' ? 'Valor Aplicado' : 'Ganho de Capital',
                    ]}
                  />
                  <Bar dataKey="applied" stackId="a" fill="#6366F1" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="capitalGain" stackId="a" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              ) : chartMode === 'patrimony' ? (
                <AreaChart data={scaledEvolution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradApplied" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradGain" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
                    width={64}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(value: number, name: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(value),
                      name === 'applied' ? 'Valor Aplicado' : 'Ganho de Capital',
                    ]}
                  />
                  <Area type="monotone" dataKey="applied" stackId="1" stroke="#6366F1" strokeWidth={2} fill="url(#gradApplied)" />
                  <Area type="monotone" dataKey="capitalGain" stackId="1" stroke="#10B981" strokeWidth={2} fill="url(#gradGain)" />
                </AreaChart>
              ) : (
                <LineChart data={evolution} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${v}%`}
                    width={46}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(value: number, name: string) => [
                      `+${value.toFixed(2).replace('.', ',')}%`,
                      name,
                    ]}
                  />
                  <Line type="monotone" dataKey="portfolioReturnPct" name="Carteira DK" stroke="#8B5CF6" strokeWidth={3} dot={false} />
                  {activeBenchmarks.cdi && (
                    <Line type="monotone" dataKey="cdiPct" name="CDI" stroke="#3B82F6" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                  )}
                  {activeBenchmarks.ibov && (
                    <Line type="monotone" dataKey="ibovPct" name="IBOV" stroke="#10B981" strokeWidth={2} dot={false} />
                  )}
                  {activeBenchmarks.ifix && (
                    <Line type="monotone" dataKey="ifixPct" name="IFIX" stroke="#06B6D4" strokeWidth={2} dot={false} />
                  )}
                  {activeBenchmarks.ipca && (
                    <Line type="monotone" dataKey="ipcaPct" name="IPCA" stroke="#F59E0B" strokeWidth={1.8} strokeDasharray="2 3" dot={false} />
                  )}
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>

          {chartMode === 'patrimony' && (
            <div className="mt-3 flex items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                Valor Aplicado
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Ganho de Capital
              </span>
            </div>
          )}
        </Card>

        {/* Allocation Donut */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Alocação
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribuição patrimonial atual
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
                <button
                  onClick={() => setAllocationView('class')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                    allocationView === 'class'
                      ? 'bg-white dark:bg-[#1E2536] text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Classe
                </button>
                <button
                  onClick={() => setAllocationView('sector')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                    allocationView === 'sector'
                      ? 'bg-white dark:bg-[#1E2536] text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Setor
                </button>
              </div>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={allocationData}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={84}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {allocationData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(value: number) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(value),
                      'Valor',
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="space-y-2 mt-2 max-h-44 overflow-y-auto pr-1">
            {allocationData.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-[#1E2536]/70 last:border-0"
              >
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <MoneyValue
                    value={formatBRL(item.value, true)}
                    privacyMode={privacyMode}
                    className="text-slate-500 dark:text-slate-400"
                  />
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white w-12 text-right">
                    {item.pct.toFixed(1).replace('.', ',')}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Row: Smart Rebalancing + Top Positions */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Smart Rebalancing */}
        <Card className="xl:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500 mt-0.5">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  Rebalanceamento Inteligente
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400">
                    <Sparkles className="h-3 w-3" /> Auto-Sugestão
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Informe seu próximo aporte para equilibrar a carteira rumo à meta
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] rounded-xl px-3 py-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Aporte:</span>
              <span className="text-xs font-mono-num text-slate-400">R$</span>
              <input
                type="number"
                min={0}
                step={500}
                value={contributionInput}
                onChange={(e) => setContributionInput(Math.max(0, Number(e.target.value)))}
                className="w-24 bg-transparent text-sm font-mono-num font-semibold text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3.5">
            {rebalancing.map((item) => (
              <div
                key={item.assetClass}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {item.label}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        item.status === 'COMPRAR'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : item.status === 'AGUARDAR'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {item.status === 'COMPRAR'
                        ? 'Abaixo da meta'
                        : item.status === 'AGUARDAR'
                        ? 'Acima da meta'
                        : 'Equilibrado'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 font-mono-num">
                      Atual: <strong className="text-slate-800 dark:text-slate-200">{item.currentPct.toFixed(1)}%</strong> · Meta:{' '}
                      <strong className="text-violet-500">{item.targetPct.toFixed(0)}%</strong>
                    </span>
                    {item.suggestedContribution > 10 ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold">
                        Aportar{' '}
                        <MoneyValue
                          value={formatBRL(item.suggestedContribution)}
                          privacyMode={privacyMode}
                        />
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-mono-num">
                        Aguardar
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress Bar Actual vs Target Marker */}
                <div className="relative h-2 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, item.currentPct)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                  {item.targetPct > 0 && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white dark:bg-white shadow"
                      style={{ left: `${Math.min(99, item.targetPct)}%` }}
                      title={`Meta: ${item.targetPct}%`}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Top Positions Quick Access */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Maiores Posições
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Clique para abrir o Raio-X do ativo
                </p>
              </div>
              <button
                onClick={onViewAllAssets}
                className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline flex items-center gap-0.5"
              >
                Ver todos
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {topAssets.map((asset) => {
                const current = getAssetCurrentBrl(asset);
                const profitPct = getAssetProfitPct(asset);
                const meta = ASSET_CLASS_META[asset.assetClass];
                return (
                  <button
                    key={asset.id}
                    onClick={() => onSelectAsset(asset)}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] hover:bg-violet-500/8 border border-slate-200/70 dark:border-[#1E2536] hover:border-violet-500/40 transition-all text-left group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white group-hover:text-violet-500 transition-colors">
                          {asset.ticker}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded-md border ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {asset.name}
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <MoneyValue
                        value={formatBRL(current)}
                        privacyMode={privacyMode}
                        className="text-sm font-semibold text-slate-900 dark:text-white block"
                      />
                      <span
                        className={`font-mono-num text-[11px] font-semibold ${
                          profitPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatPercent(profitPct, true)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#1E2536] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Concentração Top 5</span>
            <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
              {totals.gross > 0
                ? (
                    (topAssets.reduce((s, a) => s + getAssetCurrentBrl(a), 0) /
                      totals.gross) *
                    100
                  ).toFixed(1)
                : '0.0'}
              % do patrimônio
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
};
