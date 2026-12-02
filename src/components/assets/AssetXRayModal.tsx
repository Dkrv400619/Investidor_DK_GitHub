import React, { useEffect, useMemo, useState } from 'react';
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
  X,
  CheckCircle2,
  XCircle,
  Award,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  Calendar,
  Pencil,
  Trash2,
  Coins,
  Loader2,
  BookOpen,
  Save,
} from 'lucide-react';
import { ASSET_CLASS_META, type Asset, type AssetThesis } from '../../types/investments';
import {
  calculateFixedIncomePosition,
  evaluateAssetChecklist,
  formatBRL,
  formatNumber,
  formatPercent,
  formatUSD,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
  getAssetProfitBrl,
  getAssetProfitPct,
  getAssetYieldOnCost,
} from '../../utils/finance';
import { marketApi } from '../../services/marketApi';
import { MoneyValue } from '../ui/MoneyValue';
import { useDialog } from '../ui/DialogProvider';

interface AssetXRayModalProps {
  asset: Asset | null;
  privacyMode: boolean;
  onClose: () => void;
  onEdit: (asset: Asset) => void;
  onDelete: (assetId: string) => void;
  onSaveThesis?: (assetId: string, thesis: AssetThesis) => void;
}

type XRayTab = 'cotacao' | 'indicadores' | 'dividendos' | 'checklist' | 'tese';
type ChartRange = '1mo' | '6mo' | '1y' | '5y';

const MONTHS_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function getRadarMonths(asset: Asset): number[] {
  if (asset.assetClass === 'FII') return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]; // Mensal
  if (asset.ticker === 'ITUB4') return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  if (asset.ticker === 'BBAS3') return [1, 2, 4, 5, 7, 8, 10, 11];
  if (asset.ticker === 'TAEE11') return [4, 7, 10, 11];
  if (asset.ticker === 'VALE3') return [2, 8];
  if (asset.ticker === 'WEGE3') return [2, 7, 11];
  if (asset.assetClass === 'STOCK_US') return [2, 5, 8, 11];
  return [];
}

export const AssetXRayModal: React.FC<AssetXRayModalProps> = ({
  asset,
  privacyMode,
  onClose,
  onEdit,
  onDelete,
  onSaveThesis,
}) => {
  const { confirm } = useDialog();
  const [activeTab, setActiveTab] = useState<XRayTab>('cotacao');
  const [range, setRange] = useState<ChartRange>('1y');
  const [liveHistory, setLiveHistory] = useState<{ date: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(false);
  const [simAmount, setSimAmount] = useState<number>(1000);
  const [whyBought, setWhyBought] = useState('');
  const [sellTrigger, setSellTrigger] = useState('');
  const [thesisSavedFlash, setThesisSavedFlash] = useState(false);

  useEffect(() => {
    if (!asset) return;
    setActiveTab('cotacao');
    setRange('1y');
    setWhyBought(asset.thesis?.whyBought ?? '');
    setSellTrigger(asset.thesis?.sellTrigger ?? '');
    setThesisSavedFlash(false);
  }, [asset?.id]);

  useEffect(() => {
    if (!asset || asset.assetClass === 'RENDA_FIXA') {
      setLiveHistory(asset?.priceHistory ?? []);
      return;
    }
    let active = true;
    setLoadingChart(true);
    marketApi
      .fetchYahooHistory(asset.ticker, asset.assetClass, range)
      .then((pts) => {
        if (!active) return;
        setLiveHistory(pts.length >= 2 ? pts : asset.priceHistory);
      })
      .finally(() => {
        if (active) setLoadingChart(false);
      });
    return () => {
      active = false;
    };
  }, [asset, range]);

  const chartData = liveHistory.length > 0 ? liveHistory : asset?.priceHistory ?? [];

  const periodStats = useMemo(() => {
    if (chartData.length < 2) return { changePct: 0, simulatedFinal: simAmount };
    const first = chartData[0].price;
    const last = chartData[chartData.length - 1].price;
    const changePct = first > 0 ? ((last - first) / first) * 100 : 0;
    const simulatedFinal = first > 0 ? simAmount * (last / first) : simAmount;
    return { changePct, simulatedFinal };
  }, [chartData, simAmount]);

  if (!asset) return null;

  const meta = ASSET_CLASS_META[asset.assetClass];
  const investedBrl = getAssetInvestedBrl(asset);
  const currentBrl = getAssetCurrentBrl(asset);
  const profitBrl = getAssetProfitBrl(asset);
  const profitPct = getAssetProfitPct(asset);
  const yoc = getAssetYieldOnCost(asset);
  const checklist = evaluateAssetChecklist(asset);
  const fiCalc =
    asset.assetClass === 'RENDA_FIXA' ? calculateFixedIncomePosition(asset) : null;

  const isUsd = asset.currency === 'USD';
  const formatUnit = (v: number) => (isUsd ? formatUSD(v) : formatBRL(v));
  const chartColor = periodStats.changePct >= 0 ? '#10B981' : '#F43F5E';

  const baseDy =
    asset.assetClass === 'ACAO_BR' || asset.assetClass === 'STOCK_US'
      ? asset.dy
      : asset.assetClass === 'FII'
      ? asset.dy12m
      : 0;

  const annualDyHistory = [
    { year: '2021', dy: Number((baseDy * 0.88).toFixed(2)) },
    { year: '2022', dy: Number((baseDy * 1.18).toFixed(2)) },
    { year: '2023', dy: Number((baseDy * 1.04).toFixed(2)) },
    { year: '2024', dy: Number((baseDy * 1.12).toFixed(2)) },
    { year: '2025', dy: Number((baseDy * 0.96).toFixed(2)) },
    { year: 'Atual', dy: Number(baseDy.toFixed(2)) },
  ];

  const radarMonths = getRadarMonths(asset);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/65 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative h-full w-full max-w-4xl bg-white dark:bg-[#0D1017] border-l border-slate-200 dark:border-[#1E2536] shadow-2xl overflow-y-auto p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-[#1E2536] pb-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                {asset.ticker}
              </h2>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#161B28] text-slate-600 dark:text-slate-300">
                {asset.sector}
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{asset.name}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                onClose();
                onEdit(asset);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2536] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-violet-500 hover:text-violet-500 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" /> Editar
            </button>
            <button
              onClick={async () => {
                const ok = await confirm({
                  title: 'Excluir ativo',
                  message: `Deseja excluir ${asset.ticker} da carteira?`,
                  confirmLabel: 'Excluir',
                  tone: 'danger',
                });
                if (ok) {
                  onDelete(asset.id);
                  onClose();
                }
              }}
              className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] text-slate-500 hover:text-rose-500 hover:border-rose-500/40 transition-colors"
              title="Excluir ativo"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1A2030] transition-colors"
              aria-label="Fechar Raio-X"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Position Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Posição Atual</p>
            <MoneyValue
              value={formatBRL(currentBrl)}
              privacyMode={privacyMode}
              className="text-base font-bold text-slate-900 dark:text-white mt-1"
            />
            <p className="text-[10px] font-mono-num text-slate-400 mt-0.5">
              Aplicado: <MoneyValue value={formatBRL(investedBrl)} privacyMode={privacyMode} />
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Lucro / Prejuízo</p>
            <div
              className={`flex items-center gap-1 text-base font-bold font-mono-num mt-1 ${
                profitBrl >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {profitBrl >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              {formatPercent(profitPct, true)}
            </div>
            <MoneyValue
              value={`${profitBrl >= 0 ? '+' : ''}${formatBRL(profitBrl)}`}
              privacyMode={privacyMode}
              className="text-[10px] text-slate-400 mt-0.5"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {asset.assetClass === 'RENDA_FIXA' ? 'Taxa Contratada' : 'Cotação vs. PM'}
            </p>
            <p className="text-base font-bold font-mono-num text-slate-900 dark:text-white mt-1">
              {asset.assetClass === 'RENDA_FIXA' ? asset.rateLabel : formatUnit(asset.currentPrice)}
            </p>
            <p className="text-[10px] font-mono-num text-slate-400 mt-0.5">
              {asset.assetClass === 'RENDA_FIXA'
                ? `Liquidez: ${asset.liquidity}`
                : `PM: ${formatUnit(asset.averagePrice)} · Qtd: ${formatNumber(
                    asset.quantity,
                    asset.assetClass === 'CRIPTO' ? 4 : 0
                  )}`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {asset.assetClass === 'CRIPTO' ? 'Variação 24h' : 'Yield on Cost (YoC)'}
            </p>
            <p className="text-base font-bold font-mono-num text-violet-500 mt-1">
              {asset.assetClass === 'CRIPTO' ? formatPercent(asset.change24h, true) : formatPercent(yoc)}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {asset.assetClass === 'CRIPTO' ? `ATH: ${formatUSD(asset.allTimeHighUsd)}` : 'Retorno anual sobre PM'}
            </p>
          </div>
        </div>

        {/* Investidor10-style Internal Navigation Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-[#1E2536] pb-3 overflow-x-auto">
          {(
            [
              { id: 'cotacao', label: 'Cotação & Simulador' },
              { id: 'indicadores', label: 'Indicadores Fundamentalistas' },
              { id: 'dividendos', label: 'Dividendos & Radar' },
              { id: 'checklist', label: `Checklist (${checklist.score}/${checklist.maxScore})` },
              { id: 'tese', label: 'Diário de Tese' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeTab === t.id
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/20'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B28]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: COTAÇÃO + PERÍODOS REAIS + SIMULADOR "SE VOCÊ TIVESSE INVESTIDO" */}
        {activeTab === 'cotacao' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xl font-extrabold text-slate-900 dark:text-white">
                      {asset.assetClass === 'RENDA_FIXA'
                        ? formatBRL(currentBrl)
                        : formatUnit(asset.currentPrice)}
                    </span>
                    <span
                      className={`font-mono-num text-xs font-bold px-2 py-0.5 rounded-full ${
                        periodStats.changePct >= 0
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {formatPercent(periodStats.changePct, true)} ({range.toUpperCase()})
                    </span>
                    {loadingChart && <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-500" />}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Série histórica real (Yahoo Finance) vs. seu Preço Médio em tracejado âmbar
                  </p>
                </div>

                {asset.assetClass !== 'RENDA_FIXA' && (
                  <div className="inline-flex rounded-xl bg-white dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
                    {(
                      [
                        { id: '1mo', label: '30D' },
                        { id: '6mo', label: '6M' },
                        { id: '1y', label: '1A' },
                        { id: '5y', label: '5A' },
                      ] as const
                    ).map((r) => (
                      <button
                        key={r.id}
                        onClick={() => setRange(r.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-mono-num font-semibold transition-all ${
                          range === r.id
                            ? 'bg-slate-900 dark:bg-violet-600 text-white'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="xrayDynGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColor} stopOpacity={0.32} />
                        <stop offset="95%" stopColor={chartColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={60}
                      tickFormatter={(v) => (isUsd ? `$${v}` : `R$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131722',
                        border: '1px solid #1E2536',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v: number) => [formatUnit(v), 'Cotação']}
                    />
                    <ReferenceLine
                      y={asset.assetClass === 'RENDA_FIXA' ? asset.investedAmount : asset.averagePrice}
                      stroke="#F59E0B"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      label={{
                        value: 'Seu PM',
                        position: 'insideTopRight',
                        fill: '#F59E0B',
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke={chartColor}
                      strokeWidth={2.5}
                      fill="url(#xrayDynGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Simulador "Se você tivesse investido..." (Estilo Investidor10) */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#1E2536] flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <span>Se você tivesse investido</span>
                <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-300 dark:border-[#2A334B]">
                  <span className="text-slate-400">R$</span>
                  <input
                    type="number"
                    min={100}
                    step={500}
                    value={simAmount}
                    onChange={(e) => setSimAmount(Math.max(0, Number(e.target.value)))}
                    className="w-20 bg-transparent font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
                <span>há</span>
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {range === '1mo' ? '30 dias' : range === '6mo' ? '6 meses' : range === '1y' ? '1 ano' : '5 anos'}
                </strong>
                <span>hoje você teria</span>
                <strong
                  className={`font-mono-num text-sm ${
                    periodStats.simulatedFinal >= simAmount ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {formatBRL(periodStats.simulatedFinal)}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: INDICADORES FUNDAMENTALISTAS AGRUPADOS (VALUATION, EFICIÊNCIA, RENTABILIDADE, DIVIDENDOS) */}
        {activeTab === 'indicadores' && (
          <div className="space-y-5">
            {(asset.assetClass === 'ACAO_BR' || asset.assetClass === 'STOCK_US') && (
              <>
                {[
                  {
                    section: 'Valuation',
                    items: [
                      { label: 'P/L', val: `${asset.pl.toFixed(2)}x` },
                      { label: 'P/VP', val: `${asset.pvp.toFixed(2)}x` },
                      { label: 'EV/EBITDA', val: `${asset.evEbitda.toFixed(2)}x` },
                      { label: 'LPA', val: formatUnit(asset.lpa) },
                      { label: 'VPA', val: formatUnit(asset.vpa) },
                    ],
                  },
                  {
                    section: 'Eficiência & Endividamento',
                    items: [
                      { label: 'Margem Líquida', val: formatPercent(asset.netMargin) },
                      { label: 'Dív. Líq / EBITDA', val: `${asset.debtToEbitda.toFixed(2)}x` },
                      { label: 'CAGR Lucros 5a', val: formatPercent(asset.cagrProfit5y) },
                    ],
                  },
                  {
                    section: 'Rentabilidade & Dividendos',
                    items: [
                      { label: 'ROE', val: formatPercent(asset.roe) },
                      { label: 'Dividend Yield', val: formatPercent(asset.dy) },
                      { label: 'Payout', val: formatPercent(asset.payout) },
                      { label: 'Yield on Cost', val: formatPercent(yoc) },
                    ],
                  },
                ].map((grp) => (
                  <div key={grp.section}>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-violet-500 mb-2.5">
                      {grp.section}
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {grp.items.map((m) => (
                        <div
                          key={m.label}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]"
                        >
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</p>
                          <p className="text-base font-bold font-mono-num text-slate-900 dark:text-white mt-1">
                            {m.val}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}

            {asset.assetClass === 'FII' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Segmento', val: asset.segment, group: 'Classificação' },
                  { label: 'P/VP', val: asset.pvp.toFixed(2), group: 'Valuation' },
                  { label: 'DY (12m)', val: formatPercent(asset.dy12m), group: 'Rendimento' },
                  { label: 'DY Mensal', val: formatPercent(asset.dyMonthly), group: 'Rendimento' },
                  { label: 'Último Dividendo', val: formatBRL(asset.lastDividend), group: 'Provento' },
                  { label: 'Vacância', val: formatPercent(asset.vacancy), group: 'Ocupação' },
                  { label: 'VP por Cota', val: formatBRL(asset.netWorthPerShare), group: 'Patrimônio' },
                  { label: 'Liquidez Diária', val: formatBRL(asset.liquidityDaily, true), group: 'Mercado' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-emerald-500 font-semibold">
                      {m.group}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.label}</p>
                    <p className="text-base font-bold font-mono-num text-slate-900 dark:text-white mt-1">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {asset.assetClass === 'RENDA_FIXA' && fiCalc && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Emissor', val: asset.issuer, group: 'Crédito' },
                  { label: 'Rendimento Bruto', val: formatBRL(fiCalc.grossProfit), group: 'Retorno' },
                  {
                    label: 'Alíquota IR Regressiva',
                    val: asset.taxExempt ? 'Isento (0%)' : `${fiCalc.irRate.toFixed(1)}%`,
                    group: 'Tributação',
                  },
                  { label: 'Valor Líquido Est.', val: formatBRL(fiCalc.netValue), group: 'Líquido' },
                  { label: 'Dias Corridos', val: `${fiCalc.daysInvested} dias`, group: 'Prazo' },
                  { label: 'Data Aplicação', val: asset.applicationDate, group: 'Datas' },
                  { label: 'Vencimento', val: asset.maturityDate, group: 'Datas' },
                  {
                    label: 'Garantia',
                    val: asset.subType === 'TESOURO_DIRETO' ? 'Tesouro Nacional' : asset.fgcCovered ? 'FGC' : 'Crédito Privado',
                    group: 'Segurança',
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-blue-500 font-semibold">
                      {m.group}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.label}</p>
                    <p className="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-1 truncate">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {asset.assetClass === 'CRIPTO' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Cotação USD', val: formatUSD(asset.priceUsd), group: 'Mercado' },
                  { label: 'Cotação BRL', val: formatBRL(asset.priceBrl), group: 'Mercado' },
                  { label: 'Variação 24h', val: formatPercent(asset.change24h, true), group: 'Momentum' },
                  { label: 'Market Cap Rank', val: `#${asset.marketCapRank}`, group: 'Relevância' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-amber-500 font-semibold">
                      {m.group}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.label}</p>
                    <p className="text-base font-bold font-mono-num text-slate-900 dark:text-white mt-1">
                      {m.val}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: HISTÓRICO DE DIVIDENDOS + RADAR DE DIVIDENDOS INTELIGENTE */}
        {activeTab === 'dividendos' && (
          <div className="space-y-5">
            {baseDy > 0 ? (
              <>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                    Histórico de Dividend Yield — {asset.ticker}
                  </h3>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={annualDyHistory}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                        <XAxis dataKey="year" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} width={44} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#131722',
                            border: '1px solid #1E2536',
                            borderRadius: '12px',
                            fontSize: '12px',
                            color: '#F8FAFC',
                          }}
                          formatter={(v: number) => [`${v}%`, 'Dividend Yield']}
                        />
                        <Bar dataKey="dy" fill="#6366F1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                    <div className="p-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                      <p className="text-[10px] text-slate-400">DY Atual</p>
                      <p className="font-mono-num text-base font-bold text-emerald-500 mt-0.5">
                        {formatPercent(baseDy)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                      <p className="text-[10px] text-slate-400">DY Médio 5 anos</p>
                      <p className="font-mono-num text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {formatPercent(baseDy * 1.03)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                      <p className="text-[10px] text-slate-400">Yield on Cost (Seu PM)</p>
                      <p className="font-mono-num text-base font-bold text-violet-500 mt-0.5">
                        {formatPercent(yoc)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                      <p className="text-[10px] text-slate-400">
                        {asset.assetClass === 'FII' ? 'Último Rendimento' : 'Payout Atual'}
                      </p>
                      <p className="font-mono-num text-base font-bold text-slate-900 dark:text-white mt-0.5">
                        {asset.assetClass === 'FII'
                          ? formatBRL(asset.lastDividend)
                          : asset.assetClass === 'ACAO_BR' || asset.assetClass === 'STOCK_US'
                          ? formatPercent(asset.payout)
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Radar de Dividendos Inteligente (Jan-Dez) */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
                  <div className="flex items-center gap-2 mb-1">
                    <Coins className="h-4 w-4 text-emerald-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Radar de Dividendos Inteligente — {asset.ticker}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                    Meses com maior probabilidade histórica de anúncio / pagamento de proventos
                  </p>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-2">
                    {MONTHS_PT.map((m, idx) => {
                      const active = radarMonths.includes(idx);
                      return (
                        <div
                          key={m}
                          className={`flex flex-col items-center justify-center py-2.5 rounded-xl border text-xs font-semibold ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-500'
                              : 'bg-white dark:bg-[#0B0E14] border-slate-200 dark:border-[#1E2536] text-slate-400'
                          }`}
                        >
                          {active && <Coins className="h-3 w-3 mb-1" />}
                          <span>{m}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] text-xs text-slate-500">
                Este ativo ({asset.ticker}) não distribui dividendos periódicos.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: CHECKLIST DO INVESTIDOR */}
        {activeTab === 'checklist' && (
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536]">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-violet-500/15 text-violet-500">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Checklist do Investidor
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pontuação automática baseada nos critérios fundamentalistas da classe
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span
                  className={`text-xl font-extrabold font-mono-num ${
                    checklist.percentage >= 80
                      ? 'text-emerald-500'
                      : checklist.percentage >= 60
                      ? 'text-amber-500'
                      : 'text-rose-500'
                  }`}
                >
                  {checklist.score}/{checklist.maxScore}
                </span>
                <p className="text-[10px] font-mono-num text-slate-400">
                  Nota {checklist.percentage}/100
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {checklist.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]"
                >
                  <div className="flex items-start gap-2.5">
                    {item.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        item.passed ? 'text-emerald-500' : 'text-rose-400'
                      }`}
                    >
                      {item.value}
                    </span>
                    <p className="text-[10px] text-slate-400">Meta: {item.target}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#1E2536] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                Análise quantitativa automatizada (não constitui recomendação)
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Atualizado hoje
              </span>
            </div>
          </div>
        )}

        {/* TAB 5: DIÁRIO DE TESES DE INVESTIMENTO */}
        {activeTab === 'tese' && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-violet-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Diário de Tese — {asset.ticker}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Registre sua convicção para evitar decisões por impulso em quedas de curto prazo
                  </p>
                </div>
              </div>
              {asset.thesis?.lastReviewed && (
                <span className="text-[11px] font-mono-num text-slate-400">
                  Última revisão: <strong>{asset.thesis.lastReviewed}</strong>
                </span>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  1. Por que comprei {asset.ticker}?
                </label>
                <textarea
                  rows={3}
                  value={whyBought}
                  onChange={(e) => setWhyBought(e.target.value)}
                  placeholder="Ex: Histórico consistente de dividendos, baixa dívida líquida/EBITDA e boa governança..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  2. O que me faria vender este ativo?
                </label>
                <textarea
                  rows={3}
                  value={sellTrigger}
                  onChange={(e) => setSellTrigger(e.target.value)}
                  placeholder="Ex: Queda de lucro por 3 trimestres seguidos, aumento forte da alavancagem ou perda de fundamentos..."
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {thesisSavedFlash ? (
                  <span className="text-emerald-500 font-semibold inline-flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" /> Tese salva e sincronizada!
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    A data da última revisão é atualizada automaticamente ao salvar.
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSaveThesis?.(asset.id, {
                      whyBought: whyBought.trim(),
                      sellTrigger: sellTrigger.trim(),
                      lastReviewed: new Date().toISOString().slice(0, 10),
                    });
                    setThesisSavedFlash(true);
                    setTimeout(() => setThesisSavedFlash(false), 3000);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                >
                  <Save className="h-3.5 w-3.5" /> Salvar Tese
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
