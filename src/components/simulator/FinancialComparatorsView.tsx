import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Scale, Landmark, Home, Trophy } from 'lucide-react';
import {
  compareFinancingVsConsortiumVsCash,
  compareFixedIncomeProducts,
  getRegressiveIrRate,
} from '../../utils/advancedAnalytics';
import { CURRENT_CDI_ANNUAL, CURRENT_IPCA_ANNUAL, formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';

interface FinancialComparatorsViewProps {
  privacyMode: boolean;
}

const BAR_COLORS = ['#10B981', '#8B5CF6', '#3B82F6', '#06B6D4', '#F59E0B', '#94A3B8'];

export const FinancialComparatorsView: React.FC<FinancialComparatorsViewProps> = ({
  privacyMode,
}) => {
  const [tab, setTab] = useState<'rf' | 'compra'>('rf');

  // Comparador 1: Renda Fixa
  const [rfAmount, setRfAmount] = useState<number>(10000);
  const [rfDays, setRfDays] = useState<number>(730);
  const [cdiAnnual, setCdiAnnual] = useState<number>(CURRENT_CDI_ANNUAL);
  const [ipcaAnnual, setIpcaAnnual] = useState<number>(CURRENT_IPCA_ANNUAL);
  const [cdbPctCdi, setCdbPctCdi] = useState<number>(110);
  const [lciPctCdi, setLciPctCdi] = useState<number>(92);
  const [tesouroPrePct, setTesouroPrePct] = useState<number>(12.8);
  const [tesouroIpcaSpread, setTesouroIpcaSpread] = useState<number>(6.8);

  const rfResults = useMemo(
    () =>
      compareFixedIncomeProducts({
        amount: rfAmount,
        days: rfDays,
        cdiAnnualPct: cdiAnnual,
        ipcaAnnualPct: ipcaAnnual,
        cdbPctCdi,
        lciPctCdi,
        tesouroPrePct,
        tesouroIpcaSpreadPct: tesouroIpcaSpread,
      }),
    [rfAmount, rfDays, cdiAnnual, ipcaAnnual, cdbPctCdi, lciPctCdi, tesouroPrePct, tesouroIpcaSpread]
  );

  // Comparador 2: Financiamento vs. Consórcio vs. À Vista
  const [assetPrice, setAssetPrice] = useState<number>(300000);
  const [downPayment, setDownPayment] = useState<number>(60000);
  const [months, setMonths] = useState<number>(180);
  const [finRateAnnual, setFinRateAnnual] = useState<number>(10.5);
  const [consAdminFee, setConsAdminFee] = useState<number>(18);
  const [consContempMonth, setConsContempMonth] = useState<number>(48);
  const [monthlyRent, setMonthlyRent] = useState<number>(1500);
  const [invNetAnnual, setInvNetAnnual] = useState<number>(10.0);

  const buyResults = useMemo(
    () =>
      compareFinancingVsConsortiumVsCash({
        assetPrice,
        downPayment,
        months,
        financingRateAnnualPct: finRateAnnual,
        consortiumAdminFeePct: consAdminFee,
        consortiumContemplationMonth: consContempMonth,
        monthlyRent,
        investmentNetAnnualPct: invNetAnnual,
      }),
    [
      assetPrice,
      downPayment,
      months,
      finRateAnnual,
      consAdminFee,
      consContempMonth,
      monthlyRent,
      invNetAnnual,
    ]
  );

  const buyChartData = [
    { name: 'À Vista (+Custo Oport.)', value: buyResults.cashTotalCost, color: '#10B981' },
    { name: 'Financiamento SAC', value: buyResults.financingSacTotal, color: '#3B82F6' },
    { name: 'Financiamento Price', value: buyResults.financingPriceTotal, color: '#8B5CF6' },
    { name: 'Consórcio (+Aluguel)', value: buyResults.consortiumTotal, color: '#F59E0B' },
  ];

  const irPct = (getRegressiveIrRate(rfDays) * 100).toFixed(1);

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
        <button
          onClick={() => setTab('rf')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            tab === 'rf' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Landmark className="h-3.5 w-3.5" /> CDB vs. LCI/LCA vs. Tesouro Direto
        </button>
        <button
          onClick={() => setTab('compra')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            tab === 'compra' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Home className="h-3.5 w-3.5" /> Financiamento vs. Consórcio vs. À Vista
        </button>
      </div>

      {/* COMPARADOR 1: RENDA FIXA */}
      {tab === 'rf' && (
        <div className="space-y-6">
          <Card className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-violet-500" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Comparador de Renda Fixa (Taxa Líquida Equivalente)
                  <InfoTooltip
                    title="Taxa Líquida Equivalente"
                    text="Compara investimentos tributados (CDB e Tesouro) contra isentos de IR (LCI/LCA e Poupança) no mesmo prazo, já descontando a tabela regressiva de IR (22,5% a 15%) e a taxa de custódia B3."
                  />
                </h2>
              </div>
              <span className="font-mono-num text-[11px] px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-500 font-bold">
                Alíquota IR p/ {rfDays}d: {irPct}% · Taxa B3: 0,20% a.a.
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[10px] text-slate-400 mb-1">Valor Aplicado (R$)</label>
                <input
                  type="number"
                  min={100}
                  step={500}
                  value={rfAmount}
                  onChange={(e) => setRfAmount(Math.max(100, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Prazo (Dias)</label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  step={30}
                  value={rfDays}
                  onChange={(e) => setRfDays(Math.max(30, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">CDI (% a.a.)</label>
                <input
                  type="number"
                  step={0.1}
                  value={cdiAnnual}
                  onChange={(e) => setCdiAnnual(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">IPCA (% a.a.)</label>
                <input
                  type="number"
                  step={0.1}
                  value={ipcaAnnual}
                  onChange={(e) => setIpcaAnnual(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">CDB (% CDI)</label>
                <input
                  type="number"
                  step={1}
                  value={cdbPctCdi}
                  onChange={(e) => setCdbPctCdi(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500 font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">LCI/LCA (% CDI)</label>
                <input
                  type="number"
                  step={1}
                  value={lciPctCdi}
                  onChange={(e) => setLciPctCdi(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-emerald-500 font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">IPCA+ Spread</label>
                <input
                  type="number"
                  step={0.1}
                  value={tesouroIpcaSpread}
                  onChange={(e) => setTesouroIpcaSpread(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-blue-500 font-bold"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span>Tesouro Prefixado (% a.a.):</span>
              <input
                type="number"
                step={0.1}
                value={tesouroPrePct}
                onChange={(e) => setTesouroPrePct(Number(e.target.value))}
                className="w-20 px-2 py-1 rounded-lg font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
              {rfResults[0] && (
                <span className="ml-auto font-semibold text-emerald-500 inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5" /> Melhor líquido: {rfResults[0].name} ({formatBRL(rfResults[0].netAmount)})
                </span>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Valor Líquido Resgatado ao Final de {rfDays} dias
              </h3>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rfResults} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                    <XAxis
                      type="number"
                      domain={['dataMin - 200', 'auto']}
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (privacyMode ? '••' : formatBRL(v, true))}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={130}
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131722',
                        border: '1px solid #1E2536',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v: number) => [privacyMode ? 'R$ •••' : formatBRL(v), 'Líquido']}
                    />
                    <Bar dataKey="netAmount" radius={[0, 6, 6, 0]}>
                      {rfResults.map((entry, idx) => (
                        <Cell key={entry.name} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="overflow-x-auto">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Ranking Detalhado (Líquido de IR e Custódia B3)
              </h3>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[10px] uppercase text-slate-400">
                    <th className="py-2">Produto</th>
                    <th className="py-2 text-right">Lucro Líq.</th>
                    <th className="py-2 text-right">IR + B3</th>
                    <th className="py-2 text-right">Taxa Líq.</th>
                    <th className="py-2 text-right">Equiv. CDB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/60 font-mono-num">
                  {rfResults.map((item, idx) => (
                    <tr key={item.name} className={idx === 0 ? 'bg-emerald-500/8' : ''}>
                      <td className="py-2.5 font-sans font-semibold text-slate-900 dark:text-white">
                        {idx === 0 && '🏆 '}
                        {item.name}
                      </td>
                      <td className="py-2.5 text-right font-bold text-emerald-500">
                        +<MoneyValue value={formatBRL(item.netProfit)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 text-right text-rose-400">
                        -{formatBRL(item.irPaid + item.custodyFee)}
                      </td>
                      <td className="py-2.5 text-right text-slate-700 dark:text-slate-200">
                        {item.netAnnualRatePct.toFixed(2)}%
                      </td>
                      <td className="py-2.5 text-right font-bold text-violet-500">
                        {item.equivalentCdiPct.toFixed(0)}% CDI
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      )}

      {/* COMPARADOR 2: FINANCIAMENTO vs CONSÓRCIO vs À VISTA */}
      {tab === 'compra' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="space-y-3 text-xs">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Home className="h-4 w-4 text-violet-500" /> Parâmetros da Compra
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Valor do Bem (R$)</label>
                <input
                  type="number"
                  step={5000}
                  value={assetPrice}
                  onChange={(e) => setAssetPrice(Math.max(1000, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Entrada (R$)</label>
                <input
                  type="number"
                  step={5000}
                  value={downPayment}
                  onChange={(e) => setDownPayment(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Prazo (Meses)</label>
                <input
                  type="number"
                  min={12}
                  max={420}
                  value={months}
                  onChange={(e) => setMonths(Math.max(12, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Juros Financ. (% a.a.)</label>
                <input
                  type="number"
                  step={0.1}
                  value={finRateAnnual}
                  onChange={(e) => setFinRateAnnual(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-rose-500 font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Taxa Adm Consórcio (%)</label>
                <input
                  type="number"
                  step={0.5}
                  value={consAdminFee}
                  onChange={(e) => setConsAdminFee(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-amber-500 font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Contemplação (Mês)</label>
                <input
                  type="number"
                  min={1}
                  max={months}
                  value={consContempMonth}
                  onChange={(e) => setConsContempMonth(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Aluguel Mensal (R$)</label>
                <input
                  type="number"
                  step={100}
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Rentab. Invest. (% a.a.)</label>
                <input
                  type="number"
                  step={0.5}
                  value={invNetAnnual}
                  onChange={(e) => setInvNetAnnual(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-emerald-500 font-bold"
                />
              </div>
            </div>
          </Card>

          <Card className="xl:col-span-2 flex flex-col justify-between space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Custo Total Efetivo (incluindo Custo de Oportunidade & Aluguel)
                  <InfoTooltip
                    title="Custo de Oportunidade"
                    text="Ao pagar à vista ou dar entrada, você deixa de receber os rendimentos que esse dinheiro geraria investido. Este comparador soma os juros/taxas + aluguel + rendimento perdido para revelar a opção mais barata de verdade."
                  />
                </h3>
                <p className="text-xs text-slate-400">
                  Menor custo total vence: compara dinheiro gasto + rendimento perdido ao imobilizar capital
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5" /> Melhor: {buyResults.bestOption}
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={buyChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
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
                    formatter={(v: number) => [privacyMode ? 'R$ •••' : formatBRL(v), 'Custo Total']}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {buyChartData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
