import React, { useMemo, useState } from 'react';
import {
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
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Percent,
  TrendingUp,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type DividendEvent,
} from '../../types/investments';
import {
  formatBRL,
  formatPercent,
  getAssetInvestedBrl,
  getAssetYieldOnCost,
} from '../../utils/finance';
import { buildRealMonthlyDividends } from '../../utils/portfolioAnalytics';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { useDialog } from '../ui/DialogProvider';

interface DividendsViewProps {
  assets: Asset[];
  dividends: DividendEvent[];
  privacyMode: boolean;
  onSelectAsset: (asset: Asset) => void;
  onCreateDividend: () => void;
  onEditDividend: (ev: DividendEvent) => void;
  onDeleteDividend: (id: string) => void;
  onToggleDividendStatus: (id: string) => void;
}

export const DividendsView: React.FC<DividendsViewProps> = ({
  assets,
  dividends,
  privacyMode,
  onSelectAsset,
  onCreateDividend,
  onEditDividend,
  onDeleteDividend,
  onToggleDividendStatus,
}) => {
  const { confirm } = useDialog();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'A_RECEBER' | 'PAGO'>('ALL');

  const monthlySeries = useMemo(
    () => buildRealMonthlyDividends(dividends),
    [dividends]
  );

  const summary = useMemo(() => {
    const totalPaid = dividends
      .filter((d) => d.status === 'PAGO')
      .reduce((s, d) => s + d.totalAmount, 0);
    const monthlyAvg =
      monthlySeries.length > 0 ? totalPaid / monthlySeries.length : 0;
    const upcoming = dividends
      .filter((d) => d.status === 'A_RECEBER')
      .reduce((s, d) => s + d.totalAmount, 0);

    const totalInvestedDividendAssets = assets
      .filter(
        (a) =>
          a.assetClass === 'ACAO_BR' ||
          a.assetClass === 'FII' ||
          a.assetClass === 'STOCK_US'
      )
      .reduce((s, a) => s + getAssetInvestedBrl(a), 0);

    const portfolioYoC =
      totalInvestedDividendAssets > 0
        ? (totalPaid / totalInvestedDividendAssets) * 100
        : 0;

    return { total12m: totalPaid, monthlyAvg, upcoming, portfolioYoC };
  }, [assets, dividends, monthlySeries]);

  const filteredEvents = useMemo(() => {
    return dividends
      .filter((d) => (statusFilter === 'ALL' ? true : d.status === statusFilter))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [dividends, statusFilter]);

  const yocRanking = useMemo(() => {
    return assets
      .filter((a) => a.assetClass === 'ACAO_BR' || a.assetClass === 'FII')
      .map((a) => ({
        asset: a,
        yoc: getAssetYieldOnCost(a),
      }))
      .sort((a, b) => b.yoc - a.yoc)
      .slice(0, 6);
  }, [assets]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Proventos (Últimos 12m)
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(summary.total12m)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Isentos de IR (Dividendos & FIIs)
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Média Mensal Passiva
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(summary.monthlyAvg)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {monthlySeries.length > 0
              ? `Média de ${monthlySeries.length} mês(es) com pagamento`
              : 'Nenhum provento pago registrado'}
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Provisionados (A Receber)
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <CalendarClock className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(summary.upcoming)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {dividends.filter((d) => d.status === 'A_RECEBER').length} pagamentos agendados
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Yield on Cost (YoC) Carteira
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-violet-500 mt-3">
            {formatPercent(summary.portfolioYoC)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Renda anual sobre custo médio
          </p>
        </Card>
      </div>

      {/* Chart + YoC Ranking */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Evolução Mensal de Proventos (12m)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Linha tracejada representa sua média mensal (
                {privacyMode ? 'R$ •••' : formatBRL(summary.monthlyAvg)})
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            {monthlySeries.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-dashed border-slate-300 dark:border-[#2A334B] p-6">
                <Coins className="h-8 w-8 text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Nenhum provento pago registrado ainda
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  Cadastre seus dividendos, JCP ou rendimentos recebidos para gerar o gráfico real
                  mês a mês e calcular sua média passiva.
                </p>
                <button
                  onClick={onCreateDividend}
                  className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Registrar Provento
                </button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (privacyMode ? '•••' : `R$${v}`)}
                    width={56}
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
                      name === 'acoes' ? 'Ações B3' : name === 'fiis' ? 'FIIs' : 'Stocks US',
                    ]}
                  />
                  <ReferenceLine
                    y={summary.monthlyAvg}
                    stroke="#F59E0B"
                    strokeDasharray="4 4"
                    strokeWidth={1.8}
                  />
                  <Bar dataKey="fiis" stackId="a" fill="#10B981" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="acoes" stackId="a" fill="#8B5CF6" />
                  <Bar dataKey="stocks" stackId="a" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-3 flex items-center justify-center gap-6 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> FIIs
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-violet-500" /> Ações B3
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-cyan-500" /> Stocks US
            </span>
          </div>
        </Card>

        {/* Top YoC Assets */}
        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Maiores Yield on Cost (YoC)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Retorno em dividendos sobre seu preço médio
          </p>

          <div className="space-y-3">
            {yocRanking.map(({ asset, yoc }) => (
              <button
                key={asset.id}
                onClick={() => onSelectAsset(asset)}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/70 dark:border-[#1E2536] hover:border-violet-500/40 transition-all text-left"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div>
                    <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      {asset.ticker}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-400">{asset.sector}</span>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-emerald-500">
                    {formatPercent(yoc)}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500"
                    style={{ width: `${Math.min(100, (yoc / 14) * 100)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Agenda de Proventos */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Calendário & Agenda de Proventos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acompanhamento de dividendos provisionados e pagos
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
              {(
                [
                  { id: 'ALL', label: 'Todos' },
                  { id: 'A_RECEBER', label: 'A Receber' },
                  { id: 'PAGO', label: 'Pagos' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#1E2536] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              onClick={onCreateDividend}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> Novo Provento
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Ativo</th>
                <th className="py-3 px-3">Tipo</th>
                <th className="py-3 px-3">Data Com</th>
                <th className="py-3 px-3">Data Pagamento</th>
                <th className="py-3 px-3 text-right">Valor / Cota</th>
                <th className="py-3 px-3 text-right">Qtd</th>
                <th className="py-3 px-3 text-right">Total Líquido</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
              {filteredEvents.map((ev) => {
                const meta = ASSET_CLASS_META[ev.assetClass];
                return (
                  <tr
                    key={ev.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#181E2E] transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                          {ev.ticker}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{ev.type}</td>
                    <td className="py-3 px-3 font-mono-num text-slate-500">{ev.exDate}</td>
                    <td className="py-3 px-3 font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {ev.paymentDate}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-right text-slate-600 dark:text-slate-300">
                      {formatBRL(ev.amountPerShare)}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-right text-slate-500">
                      {ev.quantity}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={formatBRL(ev.totalAmount)}
                        privacyMode={privacyMode}
                        className="font-bold text-emerald-600 dark:text-emerald-400"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => onToggleDividendStatus(ev.id)}
                        title="Clique para alternar entre Pago e A Receber"
                        className="cursor-pointer"
                      >
                        {ev.status === 'A_RECEBER' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500 hover:bg-amber-500/25">
                            <Clock className="h-3 w-3" /> A Receber
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25">
                            <CheckCircle2 className="h-3 w-3" /> Pago
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEditDividend(ev)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10"
                          title="Editar provento"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Excluir provento',
                              message: `Deseja excluir o provento de ${ev.ticker}?`,
                              confirmLabel: 'Excluir',
                              tone: 'danger',
                            });
                            if (ok) {
                              onDeleteDividend(ev.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                          title="Excluir provento"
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
      </Card>
    </div>
  );
};
