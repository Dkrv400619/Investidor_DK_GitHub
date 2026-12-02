import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import {
  Award,
  ShieldAlert,
  CheckCircle2,
  Microscope,
  Layers,
  Gauge,
  Trophy,
  TrendingUp,
  PiggyBank,
  Target,
  Activity,
  Flame,
  Sparkles,
} from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type DividendEvent,
  type Transaction,
} from '../../types/investments';
import {
  evaluateAssetChecklist,
  formatBRL,
  formatPercent,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
  getAssetProfitBrl,
  getAssetProfitPct,
} from '../../utils/finance';
import { buildRealEvolution } from '../../utils/portfolioAnalytics';
import {
  computePortfolioRiskMetrics,
  runMonteCarloSimulation,
  runPortfolioStressTests,
} from '../../utils/advancedAnalytics';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';

interface AnalysisViewProps {
  assets: Asset[];
  transactions: Transaction[];
  dividends: DividendEvent[];
  privacyMode: boolean;
  onSelectAsset: (asset: Asset) => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  assets,
  transactions,
  dividends,
  privacyMode,
  onSelectAsset,
}) => {
  // Monte Carlo interactive controls
  const [mcMonthly, setMcMonthly] = useState<number>(1000);
  const [mcYears, setMcYears] = useState<number>(10);
  const [mcTarget, setMcTarget] = useState<number>(250000);

  const quantRisk = useMemo(() => {
    const evo = buildRealEvolution(assets, transactions);
    const risk = computePortfolioRiskMetrics(assets, evo);
    const stress = runPortfolioStressTests(assets);
    const totalCurrent = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
    return { risk, stress, totalCurrent };
  }, [assets, transactions]);

  const monteCarlo = useMemo(
    () =>
      runMonteCarloSimulation({
        initialPatrimony: quantRisk.totalCurrent,
        monthlyContribution: mcMonthly,
        expectedAnnualReturnPct: Math.max(8, Math.min(20, quantRisk.risk.annualizedReturnPct || 12)),
        annualVolatilityPct: Math.max(8, Math.min(35, quantRisk.risk.annualizedVolatilityPct || 15)),
        years: mcYears,
        targetAmount: mcTarget,
        runs: 800,
      }),
    [quantRisk.totalCurrent, quantRisk.risk, mcMonthly, mcYears, mcTarget]
  );
  const analysis = useMemo(() => {
    const totalBrl = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
    const totalInvestedAll = assets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);

    // Map contributions count & paid dividends per ticker
    const txCountByTicker = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type === 'COMPRA') {
        const key = tx.ticker.toUpperCase();
        txCountByTicker.set(key, (txCountByTicker.get(key) ?? 0) + 1);
      }
    }

    const divByTicker = new Map<string, number>();
    for (const d of dividends) {
      if (d.status === 'PAGO') {
        const key = d.ticker.toUpperCase();
        divByTicker.set(key, (divByTicker.get(key) ?? 0) + d.totalAmount);
      }
    }

    const scored = assets.map((a) => {
      const val = getAssetCurrentBrl(a);
      const invested = getAssetInvestedBrl(a);
      const capitalGain = getAssetProfitBrl(a);
      const capitalGainPct = getAssetProfitPct(a);
      const paidDivs = divByTicker.get(a.ticker.toUpperCase()) ?? 0;
      const totalReturnBrl = capitalGain + paidDivs;
      const totalReturnPct = invested > 0 ? (totalReturnBrl / invested) * 100 : 0;
      const impactPct = totalInvestedAll > 0 ? (totalReturnBrl / totalInvestedAll) * 100 : 0;
      const contributionsCount = txCountByTicker.get(a.ticker.toUpperCase()) ?? 1;
      const weight = totalBrl > 0 ? (val / totalBrl) * 100 : 0;
      const check = evaluateAssetChecklist(a);
      return {
        asset: a,
        val,
        invested,
        capitalGain,
        capitalGainPct,
        paidDivs,
        totalReturnBrl,
        totalReturnPct,
        impactPct,
        contributionsCount,
        weight,
        check,
      };
    });

    const weightedScore =
      totalBrl > 0
        ? Math.round(scored.reduce((s, x) => s + x.check.percentage * (x.weight / 100), 0))
        : 0;

    // Fundamental averages for stocks
    const stocks = assets.filter(
      (a): a is Extract<Asset, { assetClass: 'ACAO_BR' | 'STOCK_US' }> =>
        a.assetClass === 'ACAO_BR' || a.assetClass === 'STOCK_US'
    );
    const avgPL = stocks.length > 0 ? stocks.reduce((s, a) => s + a.pl, 0) / stocks.length : 0;
    const avgROE = stocks.length > 0 ? stocks.reduce((s, a) => s + a.roe, 0) / stocks.length : 0;
    const avgDY = stocks.length > 0 ? stocks.reduce((s, a) => s + a.dy, 0) / stocks.length : 0;

    // Performance insights based on contributions & returns
    const topProfitBrl = [...scored].sort((a, b) => b.totalReturnBrl - a.totalReturnBrl)[0] ?? null;
    const topReturnPct = [...scored].sort((a, b) => b.totalReturnPct - a.totalReturnPct)[0] ?? null;
    const topInvested = [...scored].sort((a, b) => b.invested - a.invested)[0] ?? null;
    const biggestDiscount = [...scored].sort((a, b) => a.capitalGainPct - b.capitalGainPct)[0] ?? null;

    // Concentration alerts
    const alerts: { severity: 'warn' | 'ok'; title: string; detail: string }[] = [];
    const maxAsset = [...scored].sort((a, b) => b.weight - a.weight)[0];
    if (maxAsset && maxAsset.weight > 18) {
      alerts.push({
        severity: 'warn',
        title: `Concentração elevada em ${maxAsset.asset.ticker}`,
        detail: `Representa ${maxAsset.weight.toFixed(1)}% da carteira (recomendado ≤ 15% por ativo).`,
      });
    } else if (maxAsset) {
      alerts.push({
        severity: 'ok',
        title: 'Boa pulverização por ativo',
        detail: `Maior posição (${maxAsset.asset.ticker}) está em ${maxAsset.weight.toFixed(1)}% da carteira.`,
      });
    }

    const sectorMap = new Map<string, number>();
    for (const x of scored) {
      sectorMap.set(x.asset.sector, (sectorMap.get(x.asset.sector) ?? 0) + x.weight);
    }
    const topSector = Array.from(sectorMap.entries()).sort((a, b) => b[1] - a[1])[0];
    if (topSector && topSector[1] > 30) {
      alerts.push({
        severity: 'warn',
        title: `Exposição concentrada no setor ${topSector[0]}`,
        detail: `Setor representa ${topSector[1].toFixed(1)}% do patrimônio.`,
      });
    } else if (topSector) {
      alerts.push({
        severity: 'ok',
        title: 'Diversificação setorial equilibrada',
        detail: `Maior setor (${topSector[0]}) possui ${topSector[1].toFixed(1)}% da carteira.`,
      });
    }

    const lowScoreAssets = scored.filter((x) => x.check.percentage < 70);
    if (lowScoreAssets.length > 0) {
      alerts.push({
        severity: 'warn',
        title: `${lowScoreAssets.length} ativo(s) com nota abaixo de 70 no Checklist`,
        detail: `Revisar fundamentos de: ${lowScoreAssets.map((x) => x.asset.ticker).join(', ')}.`,
      });
    } else {
      alerts.push({
        severity: 'ok',
        title: 'Qualidade fundamentalista sólida',
        detail: 'Todos os ativos atingiram nota ≥ 70% nos critérios quantitativos.',
      });
    }

    const chartByAsset = [...scored]
      .sort((a, b) => b.invested - a.invested)
      .map((x) => ({
        ticker: x.asset.ticker,
        aportado: Number(x.invested.toFixed(2)),
        atual: Number(x.val.toFixed(2)),
      }));

    return {
      totalBrl,
      scoredByReturn: [...scored].sort((a, b) => b.totalReturnBrl - a.totalReturnBrl),
      scoredByChecklist: [...scored].sort((a, b) => b.check.percentage - a.check.percentage),
      weightedScore,
      avgPL,
      avgROE,
      avgDY,
      alerts,
      sectorsCount: sectorMap.size,
      topProfitBrl,
      topReturnPct,
      topInvested,
      biggestDiscount,
      chartByAsset,
    };
  }, [assets, transactions, dividends]);

  return (
    <div className="space-y-6">
      {/* Top Score & Fundamental Averages */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Nota Geral da Carteira
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-2xl font-extrabold text-emerald-500 mt-3">
            {analysis.weightedScore}
            <span className="text-sm font-normal text-slate-400"> / 100</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Média ponderada do Checklist fundamentalista
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              P/L Médio (Ações)
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <Gauge className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-3">
            {analysis.avgPL.toFixed(1).replace('.', ',')}x
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            DY médio das ações: {formatPercent(analysis.avgDY)}
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              ROE Médio (Qualidade)
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-2xl font-bold text-emerald-500 mt-3">
            {formatPercent(analysis.avgROE)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Retorno médio sobre patrimônio líquido
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Diversificação
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-3">
            {assets.length} ativos
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Distribuídos em {analysis.sectorsCount} setores distintos
          </p>
        </Card>
      </div>

      {/* Análise de Aportes vs. Rendimento (Destaques) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="border-emerald-500/20">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Trophy className="h-4 w-4 text-emerald-500" />
            <span>Maior Gerador de Retorno (R$)</span>
          </div>
          {analysis.topProfitBrl ? (
            <div className="mt-2">
              <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                {analysis.topProfitBrl.asset.ticker}
              </p>
              <MoneyValue
                value={`${analysis.topProfitBrl.totalReturnBrl >= 0 ? '+' : ''}${formatBRL(
                  analysis.topProfitBrl.totalReturnBrl
                )}`}
                privacyMode={privacyMode}
                className="text-sm font-bold text-emerald-500"
              />
              <span className="ml-1.5 text-[11px] font-mono-num text-slate-400">
                (capital + proventos)
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">—</p>
          )}
        </Card>

        <Card className="border-violet-500/20">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <TrendingUp className="h-4 w-4 text-violet-500" />
            <span>Maior Rentabilidade Total (%)</span>
          </div>
          {analysis.topReturnPct ? (
            <div className="mt-2">
              <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                {analysis.topReturnPct.asset.ticker}
              </p>
              <span className="font-mono-num text-sm font-bold text-emerald-500">
                {formatPercent(analysis.topReturnPct.totalReturnPct, true)}
              </span>
              <span className="ml-1.5 text-[11px] text-slate-400">sobre o aportado</span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">—</p>
          )}
        </Card>

        <Card className="border-blue-500/20">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <PiggyBank className="h-4 w-4 text-blue-500" />
            <span>Maior Volume Aportado</span>
          </div>
          {analysis.topInvested ? (
            <div className="mt-2">
              <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                {analysis.topInvested.asset.ticker}
              </p>
              <MoneyValue
                value={formatBRL(analysis.topInvested.invested)}
                privacyMode={privacyMode}
                className="text-sm font-bold text-blue-500"
              />
              <span className="ml-1.5 text-[11px] text-slate-400">
                ({analysis.topInvested.contributionsCount} aporte(s))
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">—</p>
          )}
        </Card>

        <Card className="border-amber-500/20">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Target className="h-4 w-4 text-amber-500" />
            <span>Maior Desconto vs. Preço Médio</span>
          </div>
          {analysis.biggestDiscount ? (
            <div className="mt-2">
              <p className="font-mono-num text-base font-extrabold text-slate-900 dark:text-white">
                {analysis.biggestDiscount.asset.ticker}
              </p>
              <span className="font-mono-num text-sm font-bold text-rose-500">
                {formatPercent(analysis.biggestDiscount.capitalGainPct, true)}
              </span>
              <span className="ml-1.5 text-[11px] text-slate-400">
                (potencial p/ baixar PM)
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-400 mt-2">—</p>
          )}
        </Card>
      </div>

      {/* Gráfico Comparativo: Total Aportado vs Saldo Atual por Ativo */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Aportado vs. Saldo Atual por Ativo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Compare visualmente o capital investido (azul) com o valor de mercado atual (violeta) em
            cada ativo da carteira
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analysis.chartByAsset} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis dataKey="ticker" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                formatter={(v: number, name: string) => [
                  privacyMode ? 'R$ ••••••' : formatBRL(v),
                  name === 'aportado' ? 'Total Aportado' : 'Saldo Atual',
                ]}
              />
              <Bar dataKey="aportado" fill="#3B82F6" radius={[5, 5, 0, 0]} />
              <Bar dataKey="atual" fill="#8B5CF6" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" /> Total Aportado
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-violet-500" /> Saldo Atual
          </span>
        </div>
      </Card>

      {/* Tabela Analítica: Aportes, Proventos e Rendimento Total por Ativo */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Análise Detalhada de Aportes & Rendimento por Ativo
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Retorno total considera valorização/desvalorização de capital somada aos proventos pagos
            e o impacto real na carteira
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Ativo</th>
                <th className="py-3 px-3 text-center">Aportes</th>
                <th className="py-3 px-3 text-right">Total Aportado</th>
                <th className="py-3 px-3 text-right">Saldo Atual</th>
                <th className="py-3 px-3 text-right">Ganho Capital</th>
                <th className="py-3 px-3 text-right">Proventos</th>
                <th className="py-3 px-3 text-right">Retorno Total</th>
                <th className="py-3 px-3 text-right">Impacto Carteira</th>
                <th className="py-3 px-3 text-right">Checklist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
              {analysis.scoredByReturn.map((row) => {
                const meta = ASSET_CLASS_META[row.asset.assetClass];
                return (
                  <tr
                    key={row.asset.id}
                    onClick={() => onSelectAsset(row.asset)}
                    className="hover:bg-violet-500/5 dark:hover:bg-[#181E2E] cursor-pointer"
                  >
                    <td className="py-3 px-3">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white mr-2">
                        {row.asset.ticker}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.badgeClass}`}>
                        {meta.shortLabel}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">{row.asset.sector}</p>
                    </td>
                    <td className="py-3 px-3 text-center font-mono-num text-slate-600 dark:text-slate-300">
                      {row.contributionsCount}x
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={formatBRL(row.invested)}
                        privacyMode={privacyMode}
                        className="text-slate-600 dark:text-slate-300"
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={formatBRL(row.val)}
                        privacyMode={privacyMode}
                        className="font-bold text-slate-900 dark:text-white"
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={`${row.capitalGain >= 0 ? '+' : ''}${formatBRL(row.capitalGain)}`}
                        privacyMode={privacyMode}
                        className={`font-semibold ${
                          row.capitalGain >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={formatBRL(row.paidDivs)}
                        privacyMode={privacyMode}
                        className="text-emerald-500"
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={`${row.totalReturnBrl >= 0 ? '+' : ''}${formatBRL(
                          row.totalReturnBrl
                        )}`}
                        privacyMode={privacyMode}
                        className={`font-bold block ${
                          row.totalReturnBrl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      />
                      <span
                        className={`font-mono-num text-[10px] font-semibold ${
                          row.totalReturnPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {formatPercent(row.totalReturnPct, true)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          row.impactPct >= 0
                            ? 'bg-emerald-500/12 text-emerald-500'
                            : 'bg-rose-500/12 text-rose-500'
                        }`}
                      >
                        {row.impactPct >= 0 ? '+' : ''}
                        {row.impactPct.toFixed(2).replace('.', ',')} p.p.
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAsset(row.asset);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-500/12 text-violet-500 hover:bg-violet-600 hover:text-white text-[11px] font-semibold"
                      >
                        <Microscope className="h-3.5 w-3.5" /> {row.check.score}/{row.check.maxScore}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Diagnóstico & Alertas */}
      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
          Diagnóstico Inteligente da Carteira
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {analysis.alerts.map((al, i) => (
            <div
              key={i}
              className={`p-3.5 rounded-xl border text-xs ${
                al.severity === 'warn'
                  ? 'bg-amber-500/10 border-amber-500/25'
                  : 'bg-emerald-500/10 border-emerald-500/25'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                {al.severity === 'warn' ? (
                  <ShieldAlert className="h-4 w-4 text-amber-500 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                )}
                <span>{al.title}</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {al.detail}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* FASE B: RISCO QUANTITATIVO (HHI, VOLATILIDADE, DRAWDOWN, SHARPE) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center">
              Diversificação (HHI & N Efetivo)
              <InfoTooltip
                title="Índice HHI e N Efetivo"
                text="O Índice Herfindahl-Hirschman (HHI) mede a concentração da carteira de 0 a 1 (quanto menor, melhor). N Efetivo = 1/HHI mostra a quantos ativos de peso igual sua carteira equivale."
              />
            </span>
            <Activity className="h-4 w-4 text-violet-500" />
          </div>
          <p className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white mt-2">
            HHI {quantRisk.risk.hhiAsset.toFixed(2)}{' '}
            <span className="text-xs font-semibold text-violet-500">
              (N = {quantRisk.risk.effectiveAssetsN})
            </span>
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {quantRisk.risk.concentrationLabel} · Equivale a {quantRisk.risk.effectiveAssetsN} ativos iguais
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center">
              Volatilidade Anualizada
              <InfoTooltip
                title="Volatilidade Anualizada"
                text="Mede o quanto o valor da sua carteira oscila ao longo de um ano (desvio padrão dos retornos × √12). Quanto maior a volatilidade, maiores os altos e baixos no curto prazo."
              />
            </span>
            <Gauge className="h-4 w-4 text-amber-500" />
          </div>
          <p className="font-mono-num text-xl font-extrabold text-amber-500 mt-2">
            {quantRisk.risk.annualizedVolatilityPct.toFixed(1)}% a.a.
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Oscilação anual estimada da cota
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center">
              Drawdown Máximo (MDD)
              <InfoTooltip
                title="Drawdown Máximo (MDD)"
                text="A maior queda percentual sofrida pela carteira desde um topo histórico até o fundo seguinte antes de se recuperar. Mostra o pior cenário de perda temporária já vivido."
              />
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-500" />
          </div>
          <p className="font-mono-num text-xl font-extrabold text-rose-500 mt-2">
            {quantRisk.risk.maxDrawdownPct.toFixed(2)}%
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Maior queda pico-ao-vale registrada
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center">
              Índice de Sharpe
              <InfoTooltip
                title="Índice de Sharpe"
                text="Mede quanto de retorno extra acima do CDI você ganha para cada unidade de risco assumida. Acima de 0,5 é bom; acima de 1,0 é excelente; negativo indica retorno abaixo do CDI."
              />
            </span>
            <Award className="h-4 w-4 text-emerald-500" />
          </div>
          <p
            className={`font-mono-num text-xl font-extrabold mt-2 ${
              quantRisk.risk.sharpeRatio >= 0.5
                ? 'text-emerald-500'
                : quantRisk.risk.sharpeRatio >= 0
                ? 'text-blue-500'
                : 'text-rose-500'
            }`}
          >
            {quantRisk.risk.sharpeRatio.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Retorno ajustado ao risco vs. CDI
          </p>
        </Card>
      </div>

      {/* TESTE DE ESTRESSE (CRISES HISTÓRICAS) */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-rose-500" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center">
              Teste de Estresse — Simulação de Crises Históricas
              <InfoTooltip
                title="Teste de Estresse"
                text="Aplica choques reais de grandes crises (COVID-19, Crise de 2008, Joesley Day e choque de juros) proporcionalmente a cada classe de ativo da sua carteira atual."
              />
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Impacto estimado na sua alocação atual caso uma crise semelhante ocorresse hoje
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {quantRisk.stress.map((sc) => (
            <div
              key={sc.id}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900 dark:text-white">{sc.name}</span>
                <span className="text-[10px] font-mono-num px-2 py-0.5 rounded bg-rose-500/15 text-rose-500 font-bold">
                  {sc.period}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{sc.description}</p>
              <div className="pt-2 border-t border-slate-200 dark:border-[#1E2536] flex items-baseline justify-between">
                <span className="font-mono-num font-extrabold text-rose-500 text-sm">
                  {sc.impactPct.toFixed(1)}%
                </span>
                <MoneyValue
                  value={`${sc.impactBrl >= 0 ? '+' : ''}${formatBRL(sc.impactBrl)}`}
                  privacyMode={privacyMode}
                  className="font-semibold text-rose-500"
                />
              </div>
              <p className="text-[10px] text-slate-400">
                Carteira iria para:{' '}
                <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                  {privacyMode ? 'R$ •••' : formatBRL(sc.projectedValueBrl)}
                </strong>
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* SIMULAÇÃO DE MONTE CARLO (800 CENÁRIOS GBM) */}
      <Card className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-500" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center">
                Simulação de Monte Carlo (800 Cenários Probabilísticos)
                <InfoTooltip
                  title="Simulação de Monte Carlo"
                  text="Roda 800 caminhos aleatórios de mercado usando retorno e volatilidade da carteira. P10 mostra o cenário pessimista (10% piores), P50 a mediana provável e P90 o cenário otimista."
                />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Movimento Browniano Geométrico (P10 Pessimista · P50 Mediana · P90 Otimista)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              <span className="text-[10px] text-slate-400">Aporte/mês:</span>
              <input
                type="number"
                min={0}
                step={100}
                value={mcMonthly}
                onChange={(e) => setMcMonthly(Math.max(0, Number(e.target.value)))}
                className="w-20 bg-transparent font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              <span className="text-[10px] text-slate-400">Anos:</span>
              <input
                type="number"
                min={2}
                max={35}
                value={mcYears}
                onChange={(e) => setMcYears(Math.max(2, Math.min(35, Number(e.target.value))))}
                className="w-12 bg-transparent font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              <span className="text-[10px] text-slate-400">Meta R$:</span>
              <input
                type="number"
                min={1000}
                step={10000}
                value={mcTarget}
                onChange={(e) => setMcTarget(Math.max(1000, Number(e.target.value)))}
                className="w-24 bg-transparent font-mono-num font-bold text-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[10px] text-slate-400">Probabilidade de Atingir Meta</p>
            <p className={`font-mono-num text-lg font-extrabold mt-0.5 ${monteCarlo.successProbabilityPct >= 70 ? 'text-emerald-500' : monteCarlo.successProbabilityPct >= 40 ? 'text-amber-500' : 'text-rose-500'}`}>
              {monteCarlo.successProbabilityPct.toFixed(1)}%
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[10px] text-slate-400">Cenário Pessimista (P10)</p>
            <MoneyValue value={formatBRL(monteCarlo.finalP10)} privacyMode={privacyMode} className="text-base font-bold text-amber-500 mt-0.5" />
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[10px] text-slate-400">Cenário Mediana (P50)</p>
            <MoneyValue value={formatBRL(monteCarlo.finalP50)} privacyMode={privacyMode} className="text-base font-bold text-violet-500 mt-0.5" />
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[10px] text-slate-400">Cenário Otimista (P90)</p>
            <MoneyValue value={formatBRL(monteCarlo.finalP90)} privacyMode={privacyMode} className="text-base font-bold text-emerald-500 mt-0.5" />
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monteCarlo.points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis dataKey="year" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={68}
                tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#131722',
                  border: '1px solid #1E2536',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(v: number, name: string) => [
                  privacyMode ? 'R$ ••••••' : formatBRL(v),
                  name === 'p90' ? 'Otimista (P90)' : name === 'p50' ? 'Mediana (P50)' : 'Pessimista (P10)',
                ]}
              />
              <ReferenceLine y={mcTarget} stroke="#10B981" strokeDasharray="5 4" />
              <Area type="monotone" dataKey="p90" stroke="#10B981" fill="#10B981" fillOpacity={0.12} strokeWidth={2} />
              <Area type="monotone" dataKey="p50" stroke="#8B5CF6" fill="#8B5CF6" fillOpacity={0.22} strokeWidth={2.5} />
              <Area type="monotone" dataKey="p10" stroke="#F59E0B" fill="#F59E0B" fillOpacity={0.08} strokeWidth={1.8} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
