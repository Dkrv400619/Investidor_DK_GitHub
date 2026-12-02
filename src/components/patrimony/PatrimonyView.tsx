import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Wallet, PiggyBank, TrendingUp, Globe2, ArrowUpRight } from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type AssetClass,
  type EvolutionPoint,
} from '../../types/investments';
import {
  formatBRL,
  formatPercent,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
  getAssetNetBrl,
} from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';

interface PatrimonyViewProps {
  assets: Asset[];
  evolution: EvolutionPoint[];
  privacyMode: boolean;
}

export const PatrimonyView: React.FC<PatrimonyViewProps> = ({
  assets,
  evolution,
  privacyMode,
}) => {
  const [chartStyle, setChartStyle] = useState<'stacked' | 'area'>('stacked');

  const stats = useMemo(() => {
    const gross = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
    const net = assets.reduce((s, a) => s + getAssetNetBrl(a), 0);
    const invested = assets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
    const gain = gross - invested;
    const gainPct = invested > 0 ? (gain / invested) * 100 : 0;

    const brlAssets = assets
      .filter((a) => a.currency === 'BRL' && a.assetClass !== 'CRIPTO')
      .reduce((s, a) => s + getAssetCurrentBrl(a), 0);
    const dollarizedAssets = gross - brlAssets; // Stocks US + Cripto
    const dollarPct = gross > 0 ? (dollarizedAssets / gross) * 100 : 0;

    return { gross, net, invested, gain, gainPct, brlAssets, dollarizedAssets, dollarPct };
  }, [assets]);

  const scaledEvolution = useMemo(() => {
    return evolution.map((pt, idx) => {
      const prevTotal = idx > 0 ? evolution[idx - 1].total : pt.total;
      const momDelta = idx > 0 ? pt.total - prevTotal : 0;
      const momPct = idx > 0 && prevTotal > 0 ? (momDelta / prevTotal) * 100 : 0;
      return { ...pt, momDelta, momPct };
    });
  }, [evolution]);

  const byClass = useMemo(() => {
    const classes: AssetClass[] = ['ACAO_BR', 'FII', 'RENDA_FIXA', 'STOCK_US', 'CRIPTO'];
    return classes
      .map((cls) => {
        const clsAssets = assets.filter((a) => a.assetClass === cls);
        const value = clsAssets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
        const invested = clsAssets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
        return {
          cls,
          name: ASSET_CLASS_META[cls].label,
          color: ASSET_CLASS_META[cls].color,
          count: clsAssets.length,
          value,
          invested,
          profit: value - invested,
          pct: stats.gross > 0 ? (value / stats.gross) * 100 : 0,
        };
      })
      .filter((c) => c.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [assets, stats.gross]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Patrimônio Total Bruto
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(stats.gross)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Líquido (pós-IR RF):{' '}
            <MoneyValue value={formatBRL(stats.net)} privacyMode={privacyMode} />
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Aplicado (Custo)
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <PiggyBank className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(stats.invested)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Capital desembolsado acumulado
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ganho Patrimonial
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={`${stats.gain >= 0 ? '+' : ''}${formatBRL(stats.gain)}`}
            privacyMode={privacyMode}
            className={`text-xl font-bold mt-3 ${
              stats.gain >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          />
          <p className="text-[11px] font-mono-num text-emerald-500 font-semibold mt-1 inline-flex items-center gap-0.5">
            <ArrowUpRight className="h-3 w-3" /> {formatPercent(stats.gainPct, true)} sobre o aplicado
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Exposição Dolarizada / Global
            </span>
            <div className="p-2 rounded-xl bg-cyan-500/12 text-cyan-500">
              <Globe2 className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-cyan-500 mt-3">
            {stats.dollarPct.toFixed(1).replace('.', ',')}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Stocks US + Cripto:{' '}
            <MoneyValue value={formatBRL(stats.dollarizedAssets, true)} privacyMode={privacyMode} />
          </p>
        </Card>
      </div>

      {/* Main Chart + Class Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Evolução Patrimonial (12 meses)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Valor Aplicado vs. Ganho de Capital acumulado mês a mês
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
              <button
                onClick={() => setChartStyle('stacked')}
                className={`px-3 py-1 rounded-lg text-xs font-medium ${
                  chartStyle === 'stacked' ? 'bg-violet-600 text-white' : 'text-slate-500'
                }`}
              >
                Barras
              </button>
              <button
                onClick={() => setChartStyle('area')}
                className={`px-3 py-1 rounded-lg text-xs font-medium ${
                  chartStyle === 'area' ? 'bg-violet-600 text-white' : 'text-slate-500'
                }`}
              >
                Área
              </button>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartStyle === 'stacked' ? (
                <BarChart data={scaledEvolution}>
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
                    formatter={(v: number, n: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(v),
                      n === 'applied' ? 'Valor Aplicado' : 'Ganho de Capital',
                    ]}
                  />
                  <Bar dataKey="applied" stackId="a" fill="#6366F1" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="capitalGain" stackId="a" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={scaledEvolution}>
                  <defs>
                    <linearGradient id="patApp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="patGain" x1="0" y1="0" x2="0" y2="1">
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
                    formatter={(v: number, n: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(v),
                      n === 'applied' ? 'Valor Aplicado' : 'Ganho de Capital',
                    ]}
                  />
                  <Area type="monotone" dataKey="applied" stackId="1" stroke="#6366F1" strokeWidth={2} fill="url(#patApp)" />
                  <Area type="monotone" dataKey="capitalGain" stackId="1" stroke="#10B981" strokeWidth={2} fill="url(#patGain)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Patrimônio por Classe */}
        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Composição por Classe
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Participação patrimonial atual
          </p>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byClass} cx="50%" cy="50%" innerRadius={48} outerRadius={72} paddingAngle={3} dataKey="value" stroke="none">
                  {byClass.map((c) => (
                    <Cell key={c.cls} fill={c.color} />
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
                  formatter={(v: number) => [privacyMode ? 'R$ ••••••' : formatBRL(v), 'Saldo']}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2">
            {byClass.map((c) => (
              <div key={c.cls} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-[#1E2536]/70 last:border-0">
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name} ({c.count})
                </span>
                <div className="text-right font-mono-num">
                  <MoneyValue value={formatBRL(c.value, true)} privacyMode={privacyMode} className="font-semibold text-slate-900 dark:text-white" />
                  <span className="ml-2 text-slate-400">{c.pct.toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Tabela Histórica Mês a Mês */}
      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
          Histórico Mensal de Patrimônio
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Mês</th>
                <th className="py-3 px-3 text-right">Valor Aplicado</th>
                <th className="py-3 px-3 text-right">Ganho de Capital</th>
                <th className="py-3 px-3 text-right">Patrimônio Total</th>
                <th className="py-3 px-3 text-right">Variação Mês</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
              {[...scaledEvolution].reverse().map((row) => (
                <tr key={row.month} className="hover:bg-slate-50 dark:hover:bg-[#181E2E]">
                  <td className="py-2.5 px-3 font-mono-num font-bold text-slate-900 dark:text-white">
                    {row.month}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <MoneyValue value={formatBRL(row.applied)} privacyMode={privacyMode} className="text-slate-600 dark:text-slate-300" />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <MoneyValue
                      value={`${row.capitalGain >= 0 ? '+' : ''}${formatBRL(row.capitalGain)}`}
                      privacyMode={privacyMode}
                      className={
                        row.capitalGain >= 0
                          ? 'text-emerald-500 font-semibold'
                          : 'text-rose-500 font-semibold'
                      }
                    />
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <MoneyValue value={formatBRL(row.total)} privacyMode={privacyMode} className="font-bold text-slate-900 dark:text-white" />
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num">
                    <span className={row.momDelta >= 0 ? 'text-emerald-500 font-semibold' : 'text-rose-500 font-semibold'}>
                      {formatPercent(row.momPct, true)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
