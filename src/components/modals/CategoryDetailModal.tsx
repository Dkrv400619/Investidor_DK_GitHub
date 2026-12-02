import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Calendar,
  Layers,
  Repeat,
  RefreshCw,
  CheckCircle2,
  Clock,
  Tag,
  Receipt,
  ArrowLeftRight,
} from 'lucide-react';
import {
  getEffectiveOutflowCategory,
  type BankAccount,
  type CategoryBudget,
  type PersonalTransaction,
} from '../../types/personalFinance';
import { getAccountVisual, getCategoryVisual } from '../../utils/categoryVisuals';
import { formatBRL } from '../../utils/finance';
import { MoneyValue } from '../ui/MoneyValue';

interface CategoryDetailModalProps {
  category: string | null;
  initialMonth?: string; // 'YYYY-MM' or 'ALL'
  personalTxs: PersonalTransaction[];
  accounts: BankAccount[];
  budgets?: CategoryBudget[];
  privacyMode: boolean;
  onClose: () => void;
  onSelectTx?: (tx: PersonalTransaction) => void;
}

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export const CategoryDetailModal: React.FC<CategoryDetailModalProps> = ({
  category,
  initialMonth,
  personalTxs,
  accounts,
  budgets = [],
  privacyMode,
  onClose,
  onSelectTx,
}) => {
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [selectedMonth, setSelectedMonth] = useState<string>(initialMonth || currentYm);
  const [selectedSubcat, setSelectedSubcat] = useState<string | null>(null);

  useEffect(() => {
    if (!category) return;
    setSelectedMonth(initialMonth || currentYm);
    setSelectedSubcat(null);
  }, [category, initialMonth, currentYm]);

  const availableMonths = useMemo(() => {
    const s = new Set<string>([currentYm]);
    if (initialMonth && initialMonth !== 'ALL') s.add(initialMonth);
    for (const t of personalTxs) {
      if (t.date?.length >= 7) s.add(t.date.slice(0, 7));
    }
    return Array.from(s).sort().reverse();
  }, [personalTxs, currentYm, initialMonth]);

  const matchingTxs = useMemo(() => {
    if (!category) return [];
    const targetLower = category.trim().toLowerCase();
    return personalTxs
      .filter((t) => {
        if (t.type === 'APORTE_INVESTIMENTO' || t.type === 'RESGATE_INVESTIMENTO') return false;
        const effectiveCat = getEffectiveOutflowCategory(t, accounts).toLowerCase();
        const rawCat = (t.category ?? '').trim().toLowerCase();
        if (effectiveCat !== targetLower && rawCat !== targetLower) return false;
        if (selectedMonth !== 'ALL' && !t.date.startsWith(selectedMonth)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [category, personalTxs, selectedMonth, accounts]);

  const paidTotal = useMemo(
    () => matchingTxs.filter((t) => t.status === 'PAGO').reduce((s, t) => s + t.amount, 0),
    [matchingTxs]
  );

  const pendingTotal = useMemo(
    () => matchingTxs.filter((t) => t.status === 'PENDENTE').reduce((s, t) => s + t.amount, 0),
    [matchingTxs]
  );

  const grandTotal = paidTotal + pendingTotal;

  const subcategorySummary = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const t of matchingTxs) {
      const sub = t.subcategory?.trim() || 'Sem subcategoria';
      const cur = map.get(sub) ?? { name: sub, total: 0, count: 0 };
      cur.total += t.amount;
      cur.count += 1;
      map.set(sub, cur);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: grandTotal > 0 ? (item.total / grandTotal) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [matchingTxs, grandTotal]);

  const visibleTxs = useMemo(() => {
    if (!selectedSubcat) return matchingTxs;
    return matchingTxs.filter((t) => (t.subcategory?.trim() || 'Sem subcategoria') === selectedSubcat);
  }, [matchingTxs, selectedSubcat]);

  const matchedBudget = useMemo(() => {
    if (!category) return null;
    return budgets.find((b) => b.category.toLowerCase() === category.trim().toLowerCase()) ?? null;
  }, [budgets, category]);

  if (!category) return null;

  const catVis = getCategoryVisual(category);
  const CatIcon = catVis.Icon;
  const avgTicket = matchingTxs.length > 0 ? grandTotal / matchingTxs.length : 0;
  const budgetPct =
    matchedBudget && matchedBudget.monthlyLimit > 0
      ? (paidTotal / matchedBudget.monthlyLimit) * 100
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#1E2536]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: `${catVis.color}20`,
                borderColor: `${catVis.color}40`,
                color: catVis.color,
              }}
            >
              <CatIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {category}
              </h3>
              <p className="text-[11px] text-slate-400">
                Resumo de subcategorias e lançamentos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative flex items-center">
              <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setSelectedSubcat(null);
                }}
                className="pl-8 pr-2.5 py-1.5 rounded-xl text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="ALL">Todos os meses</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* KPI Summary */}
          <div className={`grid gap-3 ${matchedBudget && selectedMonth !== 'ALL' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[11px] text-slate-400">
                {selectedMonth === 'ALL' ? 'Total Acumulado' : `Total em ${selectedMonth}`}
              </p>
              <MoneyValue
                value={formatBRL(paidTotal)}
                privacyMode={privacyMode}
                className="text-base font-bold text-slate-900 dark:text-white mt-0.5 block"
              />
              {pendingTotal > 0 && (
                <p className="text-[10px] text-amber-500 font-mono-num mt-0.5">
                  + {formatBRL(pendingTotal)} previsto
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[11px] text-slate-400">Lançamentos & Média</p>
              <p className="text-base font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                {matchingTxs.length} <span className="text-xs font-normal text-slate-400">itens</span>
              </p>
              <p className="text-[10px] text-slate-400 font-mono-num mt-0.5">
                Ticket médio: {privacyMode ? '•••' : formatBRL(avgTicket)}
              </p>
            </div>

            {matchedBudget && selectedMonth !== 'ALL' && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536] col-span-2 sm:col-span-1">
                <p className="text-[11px] text-slate-400">Orçamento ({budgetPct.toFixed(0)}%)</p>
                <p className="text-sm font-bold font-mono-num text-slate-900 dark:text-white mt-0.5">
                  {formatBRL(matchedBudget.monthlyLimit)}
                </p>
                <p
                  className={`text-[10px] font-semibold font-mono-num mt-0.5 ${
                    matchedBudget.monthlyLimit - paidTotal >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {matchedBudget.monthlyLimit - paidTotal >= 0
                    ? `Restam ${formatBRL(matchedBudget.monthlyLimit - paidTotal)}`
                    : `Excedeu ${formatBRL(paidTotal - matchedBudget.monthlyLimit)}`}
                </p>
              </div>
            )}
          </div>

          {/* Subcategories Breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" /> Resumo por Subcategoria ({subcategorySummary.length})
              </h4>
              {selectedSubcat && (
                <button
                  type="button"
                  onClick={() => setSelectedSubcat(null)}
                  className="text-[11px] font-semibold text-violet-500 hover:underline"
                >
                  Mostrar todas
                </button>
              )}
            </div>

            {subcategorySummary.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/60 dark:border-[#1E2536]">
                Nenhum lançamento encontrado nesta categoria para o período selecionado.
              </p>
            ) : (
              <div className="space-y-2">
                {subcategorySummary.map((sub) => {
                  const isActive = selectedSubcat === sub.name;
                  return (
                    <button
                      key={sub.name}
                      type="button"
                      onClick={() => setSelectedSubcat(isActive ? null : sub.name)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                        isActive
                          ? 'bg-violet-500/10 border-violet-500/50'
                          : 'bg-slate-50/80 dark:bg-[#0B0E14]/80 border-slate-200/70 dark:border-[#1E2536] hover:border-violet-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                          {sub.name}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({sub.count} {sub.count === 1 ? 'lanç.' : 'lanç.'})
                          </span>
                        </span>
                        <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                          <MoneyValue value={formatBRL(sub.total)} privacyMode={privacyMode} />{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({sub.pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, sub.pct)}%`,
                            backgroundColor: catVis.color,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Transactions List */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" />
              Transações {selectedSubcat ? `· ${selectedSubcat}` : ''} ({visibleTxs.length})
            </h4>

            {visibleTxs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Nenhuma transação neste filtro.
              </p>
            ) : (
              <div className="rounded-xl border border-slate-200/80 dark:border-[#1E2536] divide-y divide-slate-200/60 dark:divide-[#1E2536]/70 overflow-hidden">
                {visibleTxs.map((tx) => {
                  const srcAcc = accounts.find((a) => a.id === tx.accountId);
                  const dstAcc = tx.targetAccountId
                    ? accounts.find((a) => a.id === tx.targetAccountId)
                    : undefined;
                  const srcVis = getAccountVisual(srcAcc);
                  const SrcIcon = srcVis.Icon;
                  const isPositive = tx.type === 'RECEITA' || tx.type === 'RESGATE_INVESTIMENTO';

                  return (
                    <div
                      key={tx.id}
                      onClick={() => {
                        if (onSelectTx) {
                          onSelectTx(tx);
                          onClose();
                        }
                      }}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white dark:bg-[#0E121B] ${
                        onSelectTx
                          ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-[#181E2E] transition-colors'
                          : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {tx.description}
                          </span>
                          {tx.type === 'TRANSFERENCIA' && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-500 font-semibold">
                              <ArrowLeftRight className="h-2.5 w-2.5" /> Transferência
                            </span>
                          )}
                          {tx.recurrence === 'FIXA_MENSAL' && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500 font-semibold">
                              <Repeat className="h-2.5 w-2.5" /> Fixa
                            </span>
                          )}
                          {tx.recurrence === 'RECORRENTE' && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-semibold">
                              <RefreshCw className="h-2.5 w-2.5" /> Recorrente
                            </span>
                          )}
                          {(tx.recurrence === 'PARCELADA' || tx.installmentInfo) && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-500 font-semibold font-mono-num">
                              <Layers className="h-2.5 w-2.5" /> {tx.installmentInfo || 'Parcelada'}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1 flex-wrap">
                          <span className="font-mono-num">{formatDateBr(tx.date)}</span>
                          {tx.subcategory && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#1E2536] text-slate-600 dark:text-slate-300 font-medium">
                              {tx.subcategory}
                            </span>
                          )}
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold"
                            style={{
                              backgroundColor: `${srcVis.color}18`,
                              color: srcVis.color,
                            }}
                          >
                            <SrcIcon className="h-2.5 w-2.5 shrink-0" />
                            {tx.type === 'TRANSFERENCIA'
                              ? `${srcAcc?.name ?? 'Conta'} → ${dstAcc?.name ?? 'Conta'}`
                              : srcAcc?.name ?? 'Conta'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {tx.status === 'PAGO' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-amber-500" />
                        )}
                        <MoneyValue
                          value={`${isPositive ? '+' : ''}${formatBRL(tx.amount)}`}
                          privacyMode={privacyMode}
                          className={`text-xs font-bold font-mono-num ${
                            isPositive
                              ? 'text-emerald-500'
                              : tx.type === 'TRANSFERENCIA'
                              ? 'text-blue-500'
                              : 'text-rose-500'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
