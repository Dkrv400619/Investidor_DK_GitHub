import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Trash2, CheckCircle2, Sparkles, Calculator } from 'lucide-react';
import type { DebtItem } from '../../types/personalFinance';
import { computeAmortizationSchedule } from '../../utils/advancedAnalytics';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';

interface DebtsViewProps {
  debts: DebtItem[];
  privacyMode: boolean;
  onAddDebt: (debt: Omit<DebtItem, 'id'>) => void;
  onPayInstallment: (id: string) => void;
  onDeleteDebt: (id: string) => void;
}

export const DebtsView: React.FC<DebtsViewProps> = ({
  debts,
  privacyMode,
  onAddDebt,
  onPayInstallment,
  onDeleteDebt,
}) => {
  const [strategy, setStrategy] = useState<'avalanche' | 'snowball'>('avalanche');

  const [name, setName] = useState('');
  const [creditor, setCreditor] = useState('');
  const [type, setType] = useState<DebtItem['type']>('EMPRESTIMO');
  const [originalAmount, setOriginalAmount] = useState<number>(1000);
  const [monthlyInstallment, setMonthlyInstallment] = useState<number>(100);
  const [interestRateMonthly, setInterestRateMonthly] = useState<number>(1.8);
  const [totalInstallments, setTotalInstallments] = useState<number>(12);
  const [dueDay, setDueDay] = useState<number>(10);

  // Simulador SAC vs. Price + CET
  const [simPrincipal, setSimPrincipal] = useState<number>(30000);
  const [simRateM, setSimRateM] = useState<number>(1.2);
  const [simMonths, setSimMonths] = useState<number>(36);

  const amortComparison = useMemo(() => {
    const price = computeAmortizationSchedule(simPrincipal, simRateM, simMonths, 'PRICE');
    const sac = computeAmortizationSchedule(simPrincipal, simRateM, simMonths, 'SAC');
    return { price, sac, sacSavings: Number((price.totalInterest - sac.totalInterest).toFixed(2)) };
  }, [simPrincipal, simRateM, simMonths]);

  const summary = useMemo(() => {
    const totalOriginal = debts.reduce((s, d) => s + d.originalAmount, 0);
    const totalPaid = debts.reduce((s, d) => s + d.paidAmount, 0);
    const totalRemaining = Math.max(0, totalOriginal - totalPaid);
    const monthlyCommitment = debts
      .filter((d) => d.paidAmount < d.originalAmount)
      .reduce((s, d) => s + d.monthlyInstallment, 0);
    const progressPct = totalOriginal > 0 ? (totalPaid / totalOriginal) * 100 : 100;
    return { totalOriginal, totalPaid, totalRemaining, monthlyCommitment, progressPct };
  }, [debts]);

  const orderedDebts = useMemo(() => {
    return [...debts].sort((a, b) => {
      if (strategy === 'avalanche') {
        return b.interestRateMonthly - a.interestRateMonthly;
      }
      return (a.originalAmount - a.paidAmount) - (b.originalAmount - b.paidAmount);
    });
  }, [debts, strategy]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || originalAmount <= 0) return;
    onAddDebt({
      name: name.trim(),
      creditor: creditor.trim() || 'Instituição',
      type,
      originalAmount,
      paidAmount: 0,
      monthlyInstallment,
      interestRateMonthly,
      dueDay,
      totalInstallments,
      paidInstallments: 0,
    });
    setName('');
    setCreditor('');
  };

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <p className="text-xs text-slate-500 dark:text-slate-400">Saldo Devedor Total</p>
          <MoneyValue value={formatBRL(summary.totalRemaining)} privacyMode={privacyMode} className="text-xl font-bold text-rose-500 mt-2" />
          <p className="text-[11px] text-slate-400 mt-1">Original: {formatBRL(summary.totalOriginal)}</p>
        </Card>
        <Card hover>
          <p className="text-xs text-slate-500 dark:text-slate-400">Comprometimento Mensal</p>
          <MoneyValue value={formatBRL(summary.monthlyCommitment)} privacyMode={privacyMode} className="text-xl font-bold text-amber-500 mt-2" />
          <p className="text-[11px] text-slate-400 mt-1">Soma das parcelas ativas</p>
        </Card>
        <Card hover>
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Já Quitado</p>
          <MoneyValue value={formatBRL(summary.totalPaid)} privacyMode={privacyMode} className="text-xl font-bold text-emerald-500 mt-2" />
          <p className="text-[11px] font-mono-num text-emerald-500 font-semibold mt-1">
            {summary.progressPct.toFixed(1)}% quitado
          </p>
        </Card>
        <Card hover>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-violet-500" /> Estratégia de Quitação
            <InfoTooltip
              title="Avalanche vs. Bola de Neve"
              text="Avalanche quita primeiro a dívida com maior taxa de juros (economiza mais dinheiro). Bola de Neve quita primeiro a menor dívida para gerar vitórias rápidas e motivação."
            />
          </p>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] mt-2">
            <button
              onClick={() => setStrategy('avalanche')}
              className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                strategy === 'avalanche' ? 'bg-violet-600 text-white' : 'text-slate-500'
              }`}
            >
              Avalanche
            </button>
            <button
              onClick={() => setStrategy('snowball')}
              className={`py-1.5 rounded-lg text-[11px] font-semibold ${
                strategy === 'snowball' ? 'bg-violet-600 text-white' : 'text-slate-500'
              }`}
            >
              Bola de Neve
            </button>
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            {strategy === 'avalanche'
              ? 'Prioriza maior taxa de juros (paga menos juros)'
              : 'Prioriza menor saldo (vitórias rápidas)'}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form Nova Dívida */}
        <Card>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Plus className="h-4 w-4 text-violet-500" /> Cadastrar Dívida / Empréstimo
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Descrição *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Financiamento Moto, Empréstimo..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Credor / Banco</label>
                <input
                  value={creditor}
                  onChange={(e) => setCreditor(e.target.value)}
                  placeholder="Ex: Banco Inter"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as DebtItem['type'])}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="EMPRESTIMO">Empréstimo</option>
                  <option value="FINANCIAMENTO">Financiamento</option>
                  <option value="CARTAO">Parcelamento Cartão</option>
                  <option value="ACORDO">Acordo / Renegociação</option>
                  <option value="OUTRO">Outro</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Valor Total (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={originalAmount}
                  onChange={(e) => setOriginalAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Parcela Mensal (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={monthlyInstallment}
                  onChange={(e) => setMonthlyInstallment(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Juros (% a.m.)</label>
                <input
                  type="number"
                  step="0.1"
                  value={interestRateMonthly}
                  onChange={(e) => setInterestRateMonthly(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Parcelas</label>
                <input
                  type="number"
                  min={1}
                  value={totalInstallments}
                  onChange={(e) => setTotalInstallments(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Dia Venc.</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
            >
              Cadastrar Dívida
            </button>
          </form>
        </Card>

        {/* Lista de Dívidas Priorizadas */}
        <div className="xl:col-span-2 space-y-4">
          {orderedDebts.map((d, idx) => {
            const remaining = Math.max(0, d.originalAmount - d.paidAmount);
            const pct = d.originalAmount > 0 ? Math.min(100, (d.paidAmount / d.originalAmount) * 100) : 100;
            const paidOff = remaining <= 0.01;
            return (
              <Card key={d.id} hover className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="h-9 w-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                      <CreditCard className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {!paidOff && idx === 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400">
                            #1 Prioridade ({strategy === 'avalanche' ? 'Maior Juro' : 'Menor Saldo'})
                          </span>
                        )}
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {d.name}
                        </h3>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {d.creditor} · Vence dia {d.dueDay} · Juros{' '}
                        <strong className="text-amber-500 font-mono-num">
                          {d.interestRateMonthly.toFixed(1)}% a.m.
                        </strong>{' '}
                        · Parcela {d.paidInstallments}/{d.totalInstallments} (
                        {formatBRL(d.monthlyInstallment)})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!paidOff ? (
                      <button
                        onClick={() => onPayInstallment(d.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                      >
                        + Pagar Parcela
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Quitada!
                      </span>
                    )}
                    <button
                      onClick={() => onDeleteDebt(d.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono-num mb-1.5">
                    <span className="text-slate-500">
                      Pago: <strong className="text-emerald-500">{formatBRL(d.paidAmount)}</strong>
                    </span>
                    <span className="text-slate-500">
                      Restante: <strong className="text-rose-500">{formatBRL(remaining)}</strong>
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* SIMULADOR DE AMORTIZAÇÃO: TABELA PRICE vs. SAC + CET */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-violet-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                Calculadora de Amortização: Tabela Price vs. SAC + CET
                <InfoTooltip
                  title="Price vs. SAC e CET"
                  text="Na Price as parcelas são fixas do início ao fim. No SAC você amortiza o mesmo valor todo mês, então a parcela começa maior e vai caindo — pagando menos juros no total. CET é o Custo Efetivo Total anual."
                />
              </h3>
              <p className="text-[11px] text-slate-400">
                Compare juros totais, evolução das parcelas e Custo Efetivo Total antes de financiar
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-num font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500">
            Economia no SAC: {formatBRL(Math.max(0, amortComparison.sacSavings))}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Valor Financiado (R$)</label>
            <input
              type="number"
              min={500}
              step={500}
              value={simPrincipal}
              onChange={(e) => setSimPrincipal(Math.max(100, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Taxa de Juros (% a.m.)</label>
            <input
              type="number"
              min={0}
              max={15}
              step={0.1}
              value={simRateM}
              onChange={(e) => setSimRateM(Math.max(0, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-amber-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Prazo (Meses)</label>
            <input
              type="number"
              min={2}
              max={360}
              value={simMonths}
              onChange={(e) => setSimMonths(Math.max(2, Number(e.target.value)))}
              className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-violet-500">Tabela PRICE (Parcela Fixa)</span>
              <span className="font-mono-num text-[11px] text-slate-400">
                CET: {amortComparison.price.cetAnnualPct.toFixed(2)}% a.a.
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Parcela mensal fixa:</span>
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {formatBRL(amortComparison.price.firstInstallment)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total de juros pagos:</span>
              <strong className="font-mono-num text-rose-500">
                {formatBRL(amortComparison.price.totalInterest)}
              </strong>
            </div>
            <div className="flex justify-between border-t border-slate-200 dark:border-[#1E2536] pt-1.5">
              <span className="text-slate-500">Total pago ao final:</span>
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {formatBRL(amortComparison.price.totalPaid)}
              </strong>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-emerald-500/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-500">Tabela SAC (Parcelas Decrescentes)</span>
              <span className="font-mono-num text-[11px] text-slate-400">
                CET: {amortComparison.sac.cetAnnualPct.toFixed(2)}% a.a.
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">1ª Parcela → Última Parcela:</span>
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {formatBRL(amortComparison.sac.firstInstallment)} → {formatBRL(amortComparison.sac.lastInstallment)}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total de juros pagos:</span>
              <strong className="font-mono-num text-emerald-500">
                {formatBRL(amortComparison.sac.totalInterest)}
              </strong>
            </div>
            <div className="flex justify-between border-t border-slate-200 dark:border-[#1E2536] pt-1.5">
              <span className="text-slate-500">Total pago ao final:</span>
              <strong className="font-mono-num text-slate-900 dark:text-white">
                {formatBRL(amortComparison.sac.totalPaid)}
              </strong>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
