import React, { useMemo, useState } from 'react';
import {
  Search,
  Microscope,
  TrendingUp,
  TrendingDown,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Wallet,
  Trophy,
  BarChart3,
  ShoppingCart,
  CheckCircle2,
  XCircle,
  Building2,
  Globe,
  Bitcoin,
  Landmark,
  Shield,
  Briefcase,
} from 'lucide-react';
import {
  type Asset,
  type AssetClass,
} from '../../types/investments';
import {
  evaluateAssetChecklist,
  formatBRL,
  formatNumber,
  formatPercent,
  formatUSD,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
  getAssetProfitBrl,
  getAssetProfitPct,
} from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { useDialog } from '../ui/DialogProvider';

interface AssetsTableViewProps {
  assets: Asset[];
  targetAllocation?: Record<AssetClass, number>;
  privacyMode: boolean;
  onSelectAsset: (asset: Asset) => void;
  onCreateAsset: () => void;
  onEditAsset: (asset: Asset) => void;
  onDeleteAsset: (assetId: string) => void;
}

type GroupKey = 'ACAO_BR' | 'FII' | 'STOCK_US' | 'CRIPTO' | 'TESOURO_DIRETO' | 'RENDA_FIXA';

const GROUP_CONFIG: {
  key: GroupKey;
  label: string;
  targetClass: AssetClass;
  icon: React.ElementType;
  accent: string;
}[] = [
  { key: 'ACAO_BR', label: 'Ações', targetClass: 'ACAO_BR', icon: Briefcase, accent: '#8B5CF6' },
  { key: 'FII', label: 'FIIs', targetClass: 'FII', icon: Building2, accent: '#10B981' },
  { key: 'STOCK_US', label: 'Stocks', targetClass: 'STOCK_US', icon: Globe, accent: '#06B6D4' },
  { key: 'CRIPTO', label: 'Criptomoedas', targetClass: 'CRIPTO', icon: Bitcoin, accent: '#F59E0B' },
  { key: 'TESOURO_DIRETO', label: 'Tesouro Direto', targetClass: 'RENDA_FIXA', icon: Landmark, accent: '#3B82F6' },
  { key: 'RENDA_FIXA', label: 'Renda Fixa', targetClass: 'RENDA_FIXA', icon: Shield, accent: '#6366F1' },
];

function getAssetGroupKey(a: Asset): GroupKey {
  if (a.assetClass === 'RENDA_FIXA') {
    return a.subType === 'TESOURO_DIRETO' ? 'TESOURO_DIRETO' : 'RENDA_FIXA';
  }
  return a.assetClass;
}

export const AssetsTableView: React.FC<AssetsTableViewProps> = ({
  assets,
  targetAllocation = { ACAO_BR: 32, FII: 22, RENDA_FIXA: 24, STOCK_US: 14, CRIPTO: 8 },
  privacyMode,
  onSelectAsset,
  onCreateAsset,
  onEditAsset,
  onDeleteAsset,
}) => {
  const { confirm } = useDialog();
  const [search, setSearch] = useState('');
  const [onlyOpportunities, setOnlyOpportunities] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<GroupKey, boolean>>({
    ACAO_BR: true,
    FII: true,
    STOCK_US: true,
    CRIPTO: true,
    TESOURO_DIRETO: true,
    RENDA_FIXA: true,
  });

  const toggleGroup = (key: GroupKey) => {
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Global KPI stats (Investidor10 Posições top strip)
  const summary = useMemo(() => {
    const totalCurrent = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
    const totalInvested = assets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
    const totalProfitPct =
      totalInvested > 0 ? ((totalCurrent - totalInvested) / totalInvested) * 100 : 0;

    const withPerf = assets.map((a) => ({
      asset: a,
      profitPct: getAssetProfitPct(a),
      currentBrl: getAssetCurrentBrl(a),
    }));

    const sortedPerf = [...withPerf].sort((a, b) => b.profitPct - a.profitPct);
    const best = sortedPerf[0] ?? null;
    const worst = sortedPerf[sortedPerf.length - 1] ?? null;

    const inProfit = withPerf.filter((x) => x.profitPct >= 0).length;
    const inLoss = withPerf.length - inProfit;
    const inProfitPct = withPerf.length > 0 ? Math.round((inProfit / withPerf.length) * 100) : 0;

    // Count buy opportunities (% Carteira < % Ideal per asset)
    const countByClass = new Map<AssetClass, number>();
    for (const a of assets) {
      countByClass.set(a.assetClass, (countByClass.get(a.assetClass) ?? 0) + 1);
    }

    const assetIdealPct = new Map<string, number>();
    let buyOpportunities = 0;
    for (const a of assets) {
      const clsTarget = targetAllocation[a.assetClass] ?? 0;
      const clsCount = countByClass.get(a.assetClass) ?? 1;
      const ideal = clsCount > 0 ? clsTarget / clsCount : 0;
      assetIdealPct.set(a.id, ideal);
      const actual = totalCurrent > 0 ? (getAssetCurrentBrl(a) / totalCurrent) * 100 : 0;
      if (actual < ideal - 0.3) buyOpportunities++;
    }

    return {
      totalCurrent,
      totalInvested,
      totalProfitPct,
      best,
      worst,
      inProfit,
      inLoss,
      inProfitPct,
      buyOpportunities,
      assetIdealPct,
    };
  }, [assets, targetAllocation]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GROUP_CONFIG.map((cfg) => {
      const groupAssets = assets
        .filter((a) => getAssetGroupKey(a) === cfg.key)
        .filter((a) => {
          if (q && !a.ticker.toLowerCase().includes(q) && !a.name.toLowerCase().includes(q) && !a.sector.toLowerCase().includes(q)) {
            return false;
          }
          if (onlyOpportunities) {
            const actual =
              summary.totalCurrent > 0
                ? (getAssetCurrentBrl(a) / summary.totalCurrent) * 100
                : 0;
            const ideal = summary.assetIdealPct.get(a.id) ?? 0;
            return actual < ideal - 0.3;
          }
          return true;
        })
        .sort((a, b) => getAssetCurrentBrl(b) - getAssetCurrentBrl(a));

      const totalVal = groupAssets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
      const totalInv = groupAssets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
      const varPct = totalInv > 0 ? ((totalVal - totalInv) / totalInv) * 100 : 0;
      const actualPortfolioPct =
        summary.totalCurrent > 0 ? (totalVal / summary.totalCurrent) * 100 : 0;
      const targetPct =
        cfg.key === 'TESOURO_DIRETO' || cfg.key === 'RENDA_FIXA'
          ? Math.round((targetAllocation.RENDA_FIXA ?? 24) / 2)
          : targetAllocation[cfg.targetClass] ?? 0;

      return {
        ...cfg,
        assets: groupAssets,
        totalVal,
        varPct,
        actualPortfolioPct,
        targetPct,
      };
    }).filter((g) => g.assets.length > 0);
  }, [assets, search, onlyOpportunities, summary, targetAllocation]);

  return (
    <div className="space-y-6">
      {/* 4 KPI Summary Cards (Estilo Investidor10 Posições) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. Patrimônio Total */}
        <Card hover>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Wallet className="h-4 w-4 text-violet-500" />
            <span>Patrimônio total</span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
            <MoneyValue
              value={formatBRL(summary.totalCurrent)}
              privacyMode={privacyMode}
              className="text-xl font-bold text-slate-900 dark:text-white"
            />
            <span
              className={`font-mono-num text-xs font-semibold ${
                summary.totalProfitPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {formatPercent(summary.totalProfitPct, true)}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Valor investido:{' '}
            <MoneyValue
              value={formatBRL(summary.totalInvested)}
              privacyMode={privacyMode}
              className="font-semibold text-slate-700 dark:text-slate-300"
            />
          </p>
        </Card>

        {/* 2. Destaques da carteira */}
        <Card hover>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>Destaques da carteira</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] text-slate-400">Melhor posição</p>
              {summary.best ? (
                <button
                  onClick={() => onSelectAsset(summary.best!.asset)}
                  className="text-left group"
                >
                  <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white group-hover:text-violet-500">
                    {summary.best.asset.ticker}
                  </p>
                  <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-mono-num text-[11px] font-semibold">
                    {formatPercent(summary.best.profitPct, true)} ↗
                  </span>
                </button>
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
            <div>
              <p className="text-[10px] text-slate-400">Pior posição</p>
              {summary.worst ? (
                <button
                  onClick={() => onSelectAsset(summary.worst!.asset)}
                  className="text-left group"
                >
                  <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white group-hover:text-violet-500">
                    {summary.worst.asset.ticker}
                  </p>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.5 rounded font-mono-num text-[11px] font-semibold ${
                      summary.worst.profitPct >= 0
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {formatPercent(summary.worst.profitPct, true)} ↘
                  </span>
                </button>
              ) : (
                <span className="text-xs text-slate-400">—</span>
              )}
            </div>
          </div>
        </Card>

        {/* 3. Posições no lucro */}
        <Card hover>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <BarChart3 className="h-4 w-4 text-emerald-500" />
            <span>Posições no lucro</span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
              {summary.inProfit} de {assets.length}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-mono-num text-[11px] font-bold">
              {summary.inProfitPct}%
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-rose-500/80 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${summary.inProfitPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] font-medium">
            <span className="text-emerald-500">{summary.inProfit} no lucro ▲</span>
            <span className="text-rose-500">{summary.inLoss} no prejuízo ▼</span>
          </div>
        </Card>

        {/* 4. Oportunidades de compra */}
        <Card hover className="flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <ShoppingCart className="h-4 w-4 text-blue-500" />
              <span>Oportunidades de compra</span>
            </div>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-2.5">
              {summary.buyOpportunities} ativos
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Abaixo da % ideal definida na carteira
            </p>
          </div>
          <button
            onClick={() => {
              setOnlyOpportunities((v) => !v);
              setExpandedGroups({
                ACAO_BR: true,
                FII: true,
                STOCK_US: true,
                CRIPTO: true,
                TESOURO_DIRETO: true,
                RENDA_FIXA: true,
              });
            }}
            className={`mt-2 w-full py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              onlyOpportunities
                ? 'bg-emerald-600 text-white border-emerald-500'
                : 'border-slate-200 dark:border-[#1E2536] text-slate-700 dark:text-slate-300 hover:border-violet-500'
            }`}
          >
            {onlyOpportunities ? 'Mostrando oportunidades ✓' : 'Ver oportunidades →'}
          </button>
        </Card>
      </div>

      {/* Toolbar: Meus Ativos (N) + Search + Novo Ativo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Meus Ativos <span className="text-sm font-normal text-slate-400">({assets.length})</span>
          </h2>
          {onlyOpportunities && (
            <button
              onClick={() => setOnlyOpportunities(false)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 font-semibold"
            >
              Filtro: Comprar = Sim ✕
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ticker, nome ou setor..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
            />
          </div>
          <button
            onClick={onCreateAsset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold shrink-0 shadow-md shadow-violet-600/20"
          >
            <Plus className="h-4 w-4" />
            Novo Ativo
          </button>
        </div>
      </div>

      {/* Collapsible Class Accordions (Investidor10 Style) */}
      <div className="space-y-4">
        {grouped.map((group) => {
          const Icon = group.icon;
          const isOpen = expandedGroups[group.key];
          return (
            <Card key={group.key} className="p-0 overflow-hidden">
              {/* Accordion Header */}
              <button
                onClick={() => toggleGroup(group.key)}
                className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-[#181E2E] transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${group.accent}1F`, color: group.accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {group.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-6 sm:gap-8 text-xs">
                  <div>
                    <p className="text-[10px] text-slate-400">Ativos</p>
                    <p className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {group.assets.length}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-400">Valor total</p>
                    <MoneyValue
                      value={formatBRL(group.totalVal)}
                      privacyMode={privacyMode}
                      className="font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-400">Variação</p>
                    <p
                      className={`font-mono-num font-bold ${
                        group.varPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {formatPercent(group.varPct, true)} {group.varPct >= 0 ? '▲' : '▼'}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-400">% na carteira</p>
                    <p className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {group.actualPortfolioPct.toFixed(0)}%{' '}
                      <span className="text-slate-400">/ {group.targetPct}%</span>
                    </p>
                  </div>

                  <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0B0E14] text-slate-400">
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                </div>
              </button>

              {/* Accordion Body Table */}
              {isOpen && (
                <div className="overflow-x-auto border-t border-slate-200 dark:border-[#1E2536]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/70 dark:bg-[#0E121B] border-b border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4">Ativo</th>
                        <th className="py-3 px-3 text-right">Quant.</th>
                        <th className="py-3 px-3 text-right">Preço Médio</th>
                        <th className="py-3 px-3 text-right">Preço Atual</th>
                        <th className="py-3 px-3 text-right">Variação</th>
                        <th className="py-3 px-3 text-right">Saldo</th>
                        <th className="py-3 px-3 text-center">Nota</th>
                        <th className="py-3 px-3 text-right">% Carteira</th>
                        <th className="py-3 px-3 text-right">% Ideal</th>
                        <th className="py-3 px-3 text-center">Comprar?</th>
                        <th className="py-3 px-4 text-right">Opções</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-[#1E2536]/80">
                      {group.assets.map((asset) => {
                        const currentBrl = getAssetCurrentBrl(asset);
                        const profitBrl = getAssetProfitBrl(asset);
                        const profitPct = getAssetProfitPct(asset);
                        const weightPct =
                          summary.totalCurrent > 0
                            ? (currentBrl / summary.totalCurrent) * 100
                            : 0;
                        const idealPct = summary.assetIdealPct.get(asset.id) ?? 0;
                        const shouldBuy = weightPct < idealPct - 0.3;
                        const checklist = evaluateAssetChecklist(asset);
                        const nota10 = Math.round(checklist.percentage / 10);

                        return (
                          <tr
                            key={asset.id}
                            onClick={() => onSelectAsset(asset)}
                            className="hover:bg-violet-500/5 dark:hover:bg-[#181E2E] cursor-pointer transition-colors group"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="h-7 w-7 rounded-lg flex items-center justify-center font-mono-num text-[10px] font-extrabold shrink-0"
                                  style={{
                                    backgroundColor: `${group.accent}20`,
                                    color: group.accent,
                                  }}
                                >
                                  {asset.ticker.slice(0, 3)}
                                </div>
                                <div>
                                  <p className="font-mono-num text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-500">
                                    {asset.ticker}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate max-w-[160px]">
                                    {asset.name}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num text-slate-700 dark:text-slate-300">
                              {asset.assetClass === 'RENDA_FIXA'
                                ? asset.rateLabel
                                : formatNumber(
                                    asset.quantity,
                                    asset.assetClass === 'CRIPTO' ? 4 : 0
                                  )}
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num text-slate-600 dark:text-slate-300">
                              {asset.assetClass === 'RENDA_FIXA' ? (
                                <MoneyValue
                                  value={formatBRL(asset.investedAmount)}
                                  privacyMode={privacyMode}
                                />
                              ) : asset.currency === 'USD' ? (
                                formatUSD(asset.averagePrice)
                              ) : (
                                formatBRL(asset.averagePrice)
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num font-semibold text-slate-900 dark:text-white">
                              {asset.assetClass === 'RENDA_FIXA' ? (
                                <MoneyValue
                                  value={formatBRL(currentBrl)}
                                  privacyMode={privacyMode}
                                />
                              ) : asset.currency === 'USD' ? (
                                formatUSD(asset.currentPrice)
                              ) : (
                                formatBRL(asset.currentPrice)
                              )}
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num">
                              <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  profitPct >= 0
                                    ? 'bg-emerald-500/15 text-emerald-500'
                                    : 'bg-rose-500/15 text-rose-500'
                                }`}
                              >
                                {profitPct >= 0 ? (
                                  <TrendingUp className="h-3 w-3" />
                                ) : (
                                  <TrendingDown className="h-3 w-3" />
                                )}
                                {formatPercent(profitPct, true)}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right">
                              <MoneyValue
                                value={formatBRL(currentBrl)}
                                privacyMode={privacyMode}
                                className="font-bold text-slate-900 dark:text-white block"
                              />
                              <MoneyValue
                                value={`${profitBrl >= 0 ? '+' : ''}${formatBRL(profitBrl)}`}
                                privacyMode={privacyMode}
                                className="text-[10px] text-slate-400"
                              />
                            </td>

                            <td className="py-3 px-3 text-center">
                              <span className="inline-flex items-center justify-center h-6 w-7 rounded-md bg-slate-900 dark:bg-[#0B0E14] border border-slate-700 text-white font-mono-num text-[11px] font-bold">
                                {nota10}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                              {weightPct.toFixed(2).replace('.', ',')}%
                            </td>

                            <td className="py-3 px-3 text-right font-mono-num text-slate-500">
                              {idealPct.toFixed(2).replace('.', ',')}%
                            </td>

                            <td className="py-3 px-3 text-center">
                              {shouldBuy ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[11px] font-semibold">
                                  <CheckCircle2 className="h-3 w-3" /> Sim
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-400 border border-rose-500/25 text-[11px] font-semibold">
                                  <XCircle className="h-3 w-3" /> Não
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectAsset(asset);
                                  }}
                                  className="p-1.5 rounded-lg text-violet-500 hover:bg-violet-500/15"
                                  title="Abrir Raio-X"
                                >
                                  <Microscope className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditAsset(asset);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10"
                                  title="Editar ativo"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    const ok = await confirm({
                                      title: 'Excluir ativo',
                                      message: `Deseja excluir ${asset.ticker} da carteira?`,
                                      confirmLabel: 'Excluir',
                                      tone: 'danger',
                                    });
                                    if (ok) {
                                      onDeleteAsset(asset.id);
                                    }
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                                  title="Excluir ativo"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          );
        })}

        {grouped.length === 0 && (
          <Card className="py-12 text-center text-sm text-slate-400">
            Nenhum ativo encontrado para os filtros aplicados.
          </Card>
        )}
      </div>
    </div>
  );
};
