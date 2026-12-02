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
  CreditCard,
  Pencil,
} from 'lucide-react';
import {
  computeAccountBalance,
  type BankAccount,
  type PersonalTransaction,
} from '../../types/personalFinance';
import { getAccountVisual, getCategoryVisual } from '../../utils/categoryVisuals';
import { formatBRL } from '../../utils/finance';
import { MoneyValue } from '../ui/MoneyValue';

interface AccountDetailModalProps {
  account: BankAccount | null;
  initialMonth?: string; // 'YYYY-MM' or 'ALL'
  personalTxs: PersonalTransaction[];
  accounts: BankAccount[];
  privacyMode: boolean;
  onClose: () => void;
  onSelectTx?: (tx: PersonalTransaction) => void;
  onEditAccount?: (account: BankAccount, currentBalance: number) => void;
}

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function getAccountTypeLabel(type: BankAccount['type']): string {
  switch (type) {
    case 'CORRETORA':
      return 'Corretora / Investimentos';
    case 'POUPANCA':
      return 'Poupança';
    case 'CARTEIRA':
      return 'Carteira / Dinheiro';
    default:
      return 'Conta Corrente';
  }
}

/**
 * Determina se uma transação é entrada (+1) ou saída (-1) sob a perspectiva de `accountId`.
 */
function getDirectionForAccount(tx: PersonalTransaction, accountId: string): 1 | -1 {
  if (tx.type === 'RECEITA' || tx.type === 'RESGATE_INVESTIMENTO') {
    return 1;
  }
  if (tx.type === 'DESPESA' || tx.type === 'APORTE_INVESTIMENTO') {
    return -1;
  }
  // TRANSFERENCIA
  if (tx.targetAccountId === accountId && tx.accountId !== accountId) {
    return 1;
  }
  return -1;
}

export const AccountDetailModal: React.FC<AccountDetailModalProps> = ({
  account,
  initialMonth,
  personalTxs,
  accounts,
  privacyMode,
  onClose,
  onSelectTx,
  onEditAccount,
}) => {
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [selectedMonth, setSelectedMonth] = useState<string>(initialMonth || currentYm);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    setSelectedMonth(initialMonth || currentYm);
    setSelectedCategory(null);
  }, [account, initialMonth, currentYm]);

  const availableMonths = useMemo(() => {
    const s = new Set<string>([currentYm]);
    if (initialMonth && initialMonth !== 'ALL') s.add(initialMonth);
    for (const t of personalTxs) {
      if (t.date?.length >= 7) s.add(t.date.slice(0, 7));
    }
    return Array.from(s).sort().reverse();
  }, [personalTxs, currentYm, initialMonth]);

  const currentBalance = useMemo(
    () => (account ? computeAccountBalance(account, personalTxs) : 0),
    [account, personalTxs]
  );

  const matchingTxs = useMemo(() => {
    if (!account) return [];
    return personalTxs
      .filter((t) => {
        if (t.accountId !== account.id && t.targetAccountId !== account.id) return false;
        if (selectedMonth !== 'ALL' && !t.date.startsWith(selectedMonth)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [account, personalTxs, selectedMonth]);

  const periodStats = useMemo(() => {
    if (!account) return { inflows: 0, outflows: 0, net: 0, pendingOut: 0 };
    let inflows = 0;
    let outflows = 0;
    let pendingOut = 0;
    for (const t of matchingTxs) {
      const dir = getDirectionForAccount(t, account.id);
      if (t.status === 'PAGO') {
        if (dir === 1) inflows += t.amount;
        else outflows += t.amount;
      } else if (dir === -1) {
        pendingOut += t.amount;
      }
    }
    return {
      inflows,
      outflows,
      net: inflows - outflows,
      pendingOut,
    };
  }, [account, matchingTxs]);

  const categorySummary = useMemo(() => {
    if (!account) return [];
    const map = new Map<string, { name: string; total: number; count: number; outflows: number; inflows: number }>();
    for (const t of matchingTxs) {
      const cat = t.category?.trim() || 'Outros';
      const dir = getDirectionForAccount(t, account.id);
      const cur = map.get(cat) ?? { name: cat, total: 0, count: 0, outflows: 0, inflows: 0 };
      cur.total += t.amount;
      cur.count += 1;
      if (dir === -1) cur.outflows += t.amount;
      else cur.inflows += t.amount;
      map.set(cat, cur);
    }
    const totalVolume = Array.from(map.values()).reduce((s, i) => s + i.total, 0);
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: totalVolume > 0 ? (item.total / totalVolume) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [account, matchingTxs]);

  const visibleTxs = useMemo(() => {
    if (!selectedCategory) return matchingTxs;
    return matchingTxs.filter((t) => (t.category?.trim() || 'Outros') === selectedCategory);
  }, [matchingTxs, selectedCategory]);

  if (!account) return null;

  const accVis = getAccountVisual(account);
  const AccIcon = accVis.Icon;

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
                backgroundColor: `${accVis.color}20`,
                borderColor: `${accVis.color}40`,
                color: accVis.color,
              }}
            >
              <AccIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {account.name}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {getAccountTypeLabel(account.type)}
                {account.institution && account.institution !== account.name
                  ? ` · ${account.institution}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onEditAccount && (
              <button
                type="button"
                onClick={() => {
                  onEditAccount(account, currentBalance);
                  onClose();
                }}
                title="Editar conta / Ajustar saldo"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-violet-500/10 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20 transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Editar</span>
              </button>
            )}
            <div className="relative flex items-center">
              <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <select
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setSelectedCategory(null);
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[10px] text-slate-400">Saldo Atual</p>
              <MoneyValue
                value={formatBRL(currentBalance)}
                privacyMode={privacyMode}
                className={`text-sm font-extrabold mt-0.5 block ${
                  currentBalance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'
                }`}
              />
              <p className="text-[9px] text-slate-400 font-mono-num mt-0.5">
                Inicial: {privacyMode ? '•••' : formatBRL(account.initialBalance)}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[10px] text-slate-400">Entradas</p>
              <MoneyValue
                value={`+${formatBRL(periodStats.inflows)}`}
                privacyMode={privacyMode}
                className="text-sm font-bold text-emerald-500 mt-0.5 block"
              />
              <p className="text-[9px] text-slate-400 mt-0.5">
                {selectedMonth === 'ALL' ? 'Acumulado' : selectedMonth}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[10px] text-slate-400">Saídas</p>
              <MoneyValue
                value={`-${formatBRL(periodStats.outflows)}`}
                privacyMode={privacyMode}
                className="text-sm font-bold text-rose-500 mt-0.5 block"
              />
              {periodStats.pendingOut > 0 && (
                <p className="text-[9px] text-amber-500 font-mono-num mt-0.5">
                  +{formatBRL(periodStats.pendingOut)} prev.
                </p>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/80 dark:border-[#1E2536]">
              <p className="text-[10px] text-slate-400">Balanço do Período</p>
              <MoneyValue
                value={`${periodStats.net >= 0 ? '+' : ''}${formatBRL(periodStats.net)}`}
                privacyMode={privacyMode}
                className={`text-sm font-bold mt-0.5 block ${
                  periodStats.net >= 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              />
              <p className="text-[9px] text-slate-400 font-mono-num mt-0.5">
                {matchingTxs.length} movimentações
              </p>
            </div>
          </div>

          {account.creditCard && (
            <div className="px-3.5 py-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-violet-600 dark:text-violet-400">
                <CreditCard className="h-4 w-4" />
                Cartão de Crédito vinculado
              </span>
              <span className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                Limite: <strong>{formatBRL(account.creditCard.limit)}</strong> · Fecha dia{' '}
                <strong>{account.creditCard.closingDay}</strong> · Vence dia{' '}
                <strong>{account.creditCard.dueDay}</strong>
              </span>
            </div>
          )}

          {/* Categories Breakdown */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" /> Resumo por Categoria ({categorySummary.length})
              </h4>
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="text-[11px] font-semibold text-violet-500 hover:underline"
                >
                  Mostrar todas
                </button>
              )}
            </div>

            {categorySummary.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200/60 dark:border-[#1E2536]">
                Nenhuma movimentação encontrada nesta conta para o período selecionado.
              </p>
            ) : (
              <div className="space-y-2">
                {categorySummary.map((cat) => {
                  const isActive = selectedCategory === cat.name;
                  const catVis = getCategoryVisual(cat.name);
                  const CatIcon = catVis.Icon;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(isActive ? null : cat.name)}
                      className={`w-full text-left p-2.5 rounded-xl border transition-all ${
                        isActive
                          ? 'bg-violet-500/10 border-violet-500/50'
                          : 'bg-slate-50/80 dark:bg-[#0B0E14]/80 border-slate-200/70 dark:border-[#1E2536] hover:border-violet-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                          <span
                            className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${catVis.color}20`, color: catVis.color }}
                          >
                            <CatIcon className="h-3 w-3" />
                          </span>
                          {cat.name}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({cat.count} lanç.)
                          </span>
                        </span>
                        <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                          <MoneyValue value={formatBRL(cat.total)} privacyMode={privacyMode} />{' '}
                          <span className="text-[10px] font-normal text-slate-400">
                            ({cat.pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, cat.pct)}%`,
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

          {/* Statement / Transactions List */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Receipt className="h-3.5 w-3.5" />
              Extrato {selectedCategory ? `· ${selectedCategory}` : ''} ({visibleTxs.length})
            </h4>

            {visibleTxs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Nenhuma transação neste filtro.
              </p>
            ) : (
              <div className="rounded-xl border border-slate-200/80 dark:border-[#1E2536] divide-y divide-slate-200/60 dark:divide-[#1E2536]/70 overflow-hidden">
                {visibleTxs.map((tx) => {
                  const dir = getDirectionForAccount(tx, account.id);
                  const catVis = getCategoryVisual(tx.category);
                  const CatIcon = catVis.Icon;
                  const otherAccId =
                    tx.type === 'TRANSFERENCIA'
                      ? tx.accountId === account.id
                        ? tx.targetAccountId
                        : tx.accountId
                      : undefined;
                  const otherAccName = otherAccId
                    ? accounts.find((a) => a.id === otherAccId)?.name
                    : undefined;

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
                          {tx.type === 'TRANSFERENCIA' && otherAccName && (
                            <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-500 font-semibold">
                              <ArrowLeftRight className="h-2.5 w-2.5" />
                              {dir === 1 ? `De ${otherAccName}` : `Para ${otherAccName}`}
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
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold"
                            style={{
                              backgroundColor: `${catVis.color}18`,
                              color: catVis.color,
                            }}
                          >
                            <CatIcon className="h-2.5 w-2.5 shrink-0" />
                            {tx.category}
                            {tx.subcategory ? ` › ${tx.subcategory}` : ''}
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
                          value={`${dir === 1 ? '+' : '-'}${formatBRL(tx.amount)}`}
                          privacyMode={privacyMode}
                          className={`text-xs font-bold font-mono-num ${
                            dir === 1 ? 'text-emerald-500' : 'text-rose-500'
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
