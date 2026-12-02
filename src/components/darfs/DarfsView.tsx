import React, { useMemo } from 'react';
import {
  Receipt,
  Scale,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type { Asset, DividendEvent, Transaction } from '../../types/investments';
import { computeAccountingSummary } from '../../utils/accounting';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';

interface DarfsViewProps {
  assets: Asset[];
  transactions: Transaction[];
  dividends: DividendEvent[];
  usdToBrl: number;
  privacyMode: boolean;
  paidDarfMonths: string[];
  onToggleDarfPaid: (month: string) => void;
}

export const DarfsView: React.FC<DarfsViewProps> = ({
  assets,
  transactions,
  dividends,
  usdToBrl,
  privacyMode,
  paidDarfMonths,
  onToggleDarfPaid,
}) => {
  const summary = useMemo(
    () => computeAccountingSummary(assets, transactions, dividends, usdToBrl),
    [assets, transactions, dividends, usdToBrl]
  );

  const pendingDarfTotal = useMemo(
    () =>
      summary.monthlyReports
        .filter((r) => !r.belowMinimum && !paidDarfMonths.includes(r.month))
        .reduce((s, r) => s + r.totalDarf, 0),
    [summary.monthlyReports, paidDarfMonths]
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              DARFs Pendentes
            </span>
            <div className="p-2 rounded-xl bg-rose-500/12 text-rose-500">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(pendingDarfTotal)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-rose-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Código 6015 · Renda Variável
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Prejuízo a Compensar
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <Scale className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(
              summary.accumulatedLossAcoes +
                summary.accumulatedLossFii +
                summary.accumulatedLossCripto
            )}
            privacyMode={privacyMode}
            className="text-xl font-bold text-amber-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono-num">
            Ações {formatBRL(summary.accumulatedLossAcoes, true)} · FIIs{' '}
            {formatBRL(summary.accumulatedLossFii, true)}
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Competências Apuradas
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-3">
            {summary.monthlyReports.length} meses
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Com operações de venda registradas
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Regra de Isenção
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-sm font-bold text-emerald-500 mt-3">
            Ações ≤ R$ 20k · Cripto ≤ R$ 35k
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            FIIs: 20% sem faixa de isenção
          </p>
        </Card>
      </div>

      {/* Lista de DARFs Mensais */}
      <Card>
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Apuração Mensal de DARFs (Ganho de Capital)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Calculado automaticamente a partir das suas vendas na aba Lançamentos. Clique no selo de
            status para marcar a DARF como paga.
          </p>
        </div>

        {summary.monthlyReports.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-dashed border-slate-300 dark:border-[#2A334B]">
            <Receipt className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Nenhuma venda registrada ainda
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Registre uma venda na aba Lançamentos para apurar automaticamente o imposto devido e
              gerar a competência da DARF.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {summary.monthlyReports.map((rep) => {
              const isPaid = paidDarfMonths.includes(rep.month);
              return (
                <div
                  key={rep.month}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2536] pb-3">
                    <div>
                      <span className="font-mono-num text-sm font-extrabold text-slate-900 dark:text-white">
                        Competência {rep.month}
                      </span>
                      <span className="ml-3 text-xs text-slate-500">
                        Cód. <strong>{rep.darfCode}</strong> · Vencimento:{' '}
                        <strong>{rep.dueDateLabel}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {rep.totalDarf === 0 ? (
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-500">
                          Isento / Sem DARF
                        </span>
                      ) : rep.belowMinimum ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-500">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Acumular ({formatBRL(rep.totalDarf)} &lt; R$ 10)
                        </span>
                      ) : (
                        <button
                          onClick={() => onToggleDarfPaid(rep.month)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold font-mono-num transition-all ${
                            isPaid
                              ? 'bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25'
                              : 'bg-rose-500/15 text-rose-500 hover:bg-rose-500/25'
                          }`}
                          title="Clique para alternar Pago / Pendente"
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              DARF Paga:{' '}
                              <MoneyValue value={formatBRL(rep.totalDarf)} privacyMode={privacyMode} />
                            </>
                          ) : (
                            <>
                              <Clock className="h-3.5 w-3.5" />
                              DARF a Pagar:{' '}
                              <MoneyValue value={formatBRL(rep.totalDarf)} privacyMode={privacyMode} />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                    {[
                      { title: 'Ações B3 (15%)', bucket: rep.acoesBr },
                      { title: 'FIIs (20%)', bucket: rep.fiis },
                      { title: 'Cripto (15%)', bucket: rep.cripto },
                      { title: 'Stocks US (15%)', bucket: rep.stocksUs },
                    ].map(({ title, bucket }) => (
                      <div
                        key={title}
                        className="p-3 rounded-xl bg-white dark:bg-[#131722] border border-slate-200/80 dark:border-[#1E2536]"
                      >
                        <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                          {title}
                        </p>
                        <div className="space-y-1 text-[11px]">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Vendas:</span>
                            <MoneyValue
                              value={formatBRL(bucket.salesTotal)}
                              privacyMode={privacyMode}
                              className="text-slate-700 dark:text-slate-300"
                            />
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Resultado:</span>
                            <MoneyValue
                              value={formatBRL(bucket.realizedProfit)}
                              privacyMode={privacyMode}
                              className={
                                bucket.realizedProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'
                              }
                            />
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">IR Devido:</span>
                            <MoneyValue
                              value={formatBRL(bucket.taxDue)}
                              privacyMode={privacyMode}
                              className="font-bold text-slate-900 dark:text-white"
                            />
                          </div>
                          {bucket.exempt && bucket.exemptReason && (
                            <p className="text-[10px] text-emerald-500 font-medium pt-1">
                              ✓ {bucket.exemptReason}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
