import React, { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Award, TrendingUp, Activity, Flame } from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type AssetClass,
  type EvolutionPoint,
} from '../../types/investments';
import {
  formatPercent,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
} from '../../utils/finance';
import { Card } from '../ui/Card';

interface ReturnViewProps {
  assets: Asset[];
  evolution: EvolutionPoint[];
}

export const ReturnView: React.FC<ReturnViewProps> = ({ assets, evolution }) => {
  const [benchmarks, setBenchmarks] = useState({
    cdi: true,
    ibov: true,
    ifix: true,
    ipca: true,
  });

  const latest = evolution[evolution.length - 1];
  const portfolioRet = latest?.portfolioReturnPct ?? 0;
  const cdiRet = latest?.cdiPct ?? 0;
  const ipcaRet = latest?.ipcaPct ?? 0;
  const pctOfCdi = cdiRet > 0 ? Math.round((portfolioRet / cdiRet) * 100) : 0;
  const realReturn =
    ((1 + portfolioRet / 100) / (1 + ipcaRet / 100) - 1) * 100;

  const monthlyPerf = useMemo(() => {
    return evolution.map((pt, idx) => {
      const prevRet = idx > 0 ? evolution[idx - 1].portfolioReturnPct : 0;
      const monthDelta = Number((pt.portfolioReturnPct - prevRet).toFixed(2));
      return { month: pt.month, delta: monthDelta, acc: pt.portfolioReturnPct, cdi: pt.cdiPct };
    });
  }, [evolution]);

  const positiveMonths = monthlyPerf.filter((m) => m.delta >= 0).length;
  const negativeMonths = monthlyPerf.length - positiveMonths;
  const consistencyPct =
    monthlyPerf.length > 0 ? ((positiveMonths / monthlyPerf.length) * 100).toFixed(1) : '0.0';

  const returnByClass = useMemo(() => {
    const classes: AssetClass[] = ['ACAO_BR', 'FII', 'RENDA_FIXA', 'STOCK_US', 'CRIPTO'];
    return classes
      .map((cls) => {
        const clsAssets = assets.filter((a) => a.assetClass === cls);
        const invested = clsAssets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
        const current = clsAssets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
        const ret = invested > 0 ? ((current - invested) / invested) * 100 : 0;
        return {
          cls,
          name: ASSET_CLASS_META[cls].shortLabel,
          color: ASSET_CLASS_META[cls].color,
          returnPct: Number(ret.toFixed(2)),
          hasData: invested > 0,
        };
      })
      .filter((c) => c.hasData);
  }, [assets]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rentabilidade Nominal (12m)
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`font-mono-num text-xl font-bold mt-3 ${
              portfolioRet >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {formatPercent(portfolioRet, true)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold mt-1">
            {pctOfCdi}% do CDI no período
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rentabilidade Real (Acima IPCA)
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`font-mono-num text-xl font-bold mt-3 ${
              realReturn >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {formatPercent(realReturn, true)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Descontando IPCA de {ipcaRet.toFixed(2).replace('.', ',')}%
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Meses Analisados
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-3">
            {monthlyPerf.length} mês(es)
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Baseado no histórico real de lançamentos
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Consistência Mensal
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-3">
            {positiveMonths}{' '}
            <span className="text-xs font-normal text-emerald-500">positivos</span> /{' '}
            {negativeMonths}{' '}
            <span className="text-xs font-normal text-rose-500">negativos</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {consistencyPct}% dos meses no campo positivo
          </p>
        </Card>
      </div>

      {/* Main Benchmark Comparison + Return By Class */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Carteira vs. Principais Índices (12m)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rentabilidade acumulada comparada a CDI, IBOV, IFIX e IPCA
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { k: 'cdi', label: 'CDI', color: '#3B82F6' },
                  { k: 'ibov', label: 'IBOV', color: '#10B981' },
                  { k: 'ifix', label: 'IFIX', color: '#06B6D4' },
                  { k: 'ipca', label: 'IPCA', color: '#F59E0B' },
                ] as const
              ).map((b) => (
                <button
                  key={b.k}
                  onClick={() => setBenchmarks((p) => ({ ...p, [b.k]: !p[b.k] }))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    benchmarks[b.k]
                      ? 'border-slate-300 dark:border-[#2A334B] bg-slate-100 dark:bg-[#1A2030] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-400 opacity-50'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: b.color }} />
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={evolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} width={46} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#131722',
                    border: '1px solid #1E2536',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(v: number, name: string) => [`+${v.toFixed(2).replace('.', ',')}%`, name]}
                />
                <Line type="monotone" dataKey="portfolioReturnPct" name="Carteira DK" stroke="#8B5CF6" strokeWidth={3} dot={false} />
                {benchmarks.cdi && <Line type="monotone" dataKey="cdiPct" name="CDI" stroke="#3B82F6" strokeWidth={2} strokeDasharray="4 4" dot={false} />}
                {benchmarks.ibov && <Line type="monotone" dataKey="ibovPct" name="IBOV" stroke="#10B981" strokeWidth={2} dot={false} />}
                {benchmarks.ifix && <Line type="monotone" dataKey="ifixPct" name="IFIX" stroke="#06B6D4" strokeWidth={2} dot={false} />}
                {benchmarks.ipca && <Line type="monotone" dataKey="ipcaPct" name="IPCA" stroke="#F59E0B" strokeWidth={1.8} strokeDasharray="2 3" dot={false} />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Retorno por Classe
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Ganho percentual sobre o preço médio atual
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={returnByClass} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 11 }} tickFormatter={(v) => `${v}%`} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94A3B8', fontSize: 11 }} width={76} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#131722',
                    border: '1px solid #1E2536',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                  formatter={(v: number) => [formatPercent(v, true), 'Retorno']}
                />
                <Bar dataKey="returnPct" radius={[0, 6, 6, 0]}>
                  {returnByClass.map((entry) => (
                    <Cell key={entry.cls} fill={entry.returnPct >= 0 ? entry.color : '#F43F5E'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Tabela Real de Rentabilidade Mensal */}
      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
          Rentabilidade Mensal Real da Carteira
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Variação mensal e acumulada calculada diretamente a partir dos seus aportes e cotações
          reais
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono-num">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] text-slate-500">
                <th className="py-2.5 px-3">Mês</th>
                <th className="py-2.5 px-3 text-right">Variação no Mês</th>
                <th className="py-2.5 px-3 text-right">Rentab. Acumulada</th>
                <th className="py-2.5 px-3 text-right">CDI Acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
              {[...monthlyPerf].reverse().map((row) => (
                <tr key={row.month} className="hover:bg-slate-50 dark:hover:bg-[#181E2E]">
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                    {row.month}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                        row.delta >= 0
                          ? 'bg-emerald-500/12 text-emerald-500'
                          : 'bg-rose-500/12 text-rose-500'
                      }`}
                    >
                      {formatPercent(row.delta, true)}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-bold ${
                      row.acc >= 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {formatPercent(row.acc, true)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-blue-500">
                    +{row.cdi.toFixed(2).replace('.', ',')}%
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
