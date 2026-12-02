import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Percent,
  Wallet,
  Sparkles,
  RotateCcw,
  Save,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type BankAccount,
  type CategoryBudget,
  type PersonalTransaction,
} from '../../types/personalFinance';
import { computeBudgetRunRate } from '../../utils/advancedAnalytics';
import { getCategoryVisual } from '../../utils/categoryVisuals';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';
import { CurrencyInput } from '../ui/CurrencyInput';
import { CategoryDetailModal } from '../modals/CategoryDetailModal';

interface BudgetsViewProps {
  budgets: CategoryBudget[];
  personalTxs: PersonalTransaction[];
  accounts: BankAccount[];
  privacyMode: boolean;
  onSaveBudget: (b: Omit<CategoryBudget, 'id'>, existingId?: string) => void;
  onSaveAllBudgets: (nextBudgets: CategoryBudget[]) => void;
  onDeleteBudget: (id: string) => void;
}

const PRESET_50_30_20: Record<string, number> = {
  Moradia: 25,
  Alimentação: 15,
  Transporte: 6,
  Saúde: 4,
  Assinaturas: 5,
  Lazer: 10,
  Compras: 8,
  'Cuidados pessoais': 4,
  Educação: 3,
  Investimentos: 15,
  'Reserva de Emergência': 5,
};

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  personalTxs,
  accounts,
  privacyMode,
  onSaveBudget,
  onSaveAllBudgets,
  onDeleteBudget,
}) => {
  const [detailCategory, setDetailCategory] = useState<string | null>(null);
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const months = useMemo(() => {
    const s = new Set<string>([currentYm]);
    for (const t of personalTxs) s.add(t.date.slice(0, 7));
    return Array.from(s).sort().reverse();
  }, [personalTxs, currentYm]);

  // All expense categories (standard + any custom ones in txs or existing budgets)
  const allCategories = useMemo(() => {
    const set = new Set<string>(EXPENSE_CATEGORIES);
    for (const b of budgets) {
      if (b.category.trim()) set.add(b.category.trim());
    }
    for (const t of personalTxs) {
      if (t.type === 'DESPESA' && t.category.trim()) {
        set.add(t.category.trim());
      }
    }
    return Array.from(set);
  }, [budgets, personalTxs]);

  // Detect latest salary (prioritize category "Salário" or description containing "salário"/"salario", fallback to latest RECEITA)
  const salaryCandidates = useMemo(() => {
    const incomes = personalTxs
      .filter((t) => t.type === 'RECEITA' && t.amount > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
    const salaries = incomes.filter((t) => {
      const cat = t.category.toLowerCase();
      const desc = t.description.toLowerCase();
      return cat.includes('salár') || cat.includes('salar') || desc.includes('salár') || desc.includes('salar');
    });
    return {
      latestSalary: salaries[0] ?? incomes[0] ?? null,
      recentIncomes: incomes.slice(0, 8),
      isExactSalary: salaries.length > 0,
    };
  }, [personalTxs]);

  const detectedSalaryAmount = salaryCandidates.latestSalary?.amount ?? 0;

  const [selectedMonth, setSelectedMonth] = useState(currentYm);
  const [salaryBase, setSalaryBase] = useState<number>(detectedSalaryAmount || 3000);
  const [salaryTouched, setSalaryTouched] = useState(false);

  useEffect(() => {
    if (!salaryTouched && detectedSalaryAmount > 0) {
      setSalaryBase(detectedSalaryAmount);
    }
  }, [detectedSalaryAmount, salaryTouched]);

  // Planner (Salary % Split across all categories)
  const [showPlanner, setShowPlanner] = useState(false);
  const [draftPercents, setDraftPercents] = useState<Record<string, number>>({});

  const initPlannerFromCurrent = () => {
    const map: Record<string, number> = {};
    for (const cat of allCategories) {
      const existing = budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
      if (existing) {
        const pct =
          existing.percentage !== undefined
            ? existing.percentage
            : salaryBase > 0
            ? Number(((existing.monthlyLimit / salaryBase) * 100).toFixed(1))
            : 0;
        map[cat] = pct;
      } else {
        map[cat] = 0;
      }
    }
    setDraftPercents(map);
  };

  const handleTogglePlanner = () => {
    if (!showPlanner) {
      initPlannerFromCurrent();
    }
    setShowPlanner((v) => !v);
  };

  const totalDraftPct = useMemo(
    () =>
      Number(
        Object.values(draftPercents)
          .reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0)
          .toFixed(1)
      ),
    [draftPercents]
  );

  const handleApplyPlanner = () => {
    if (salaryBase <= 0) return;
    const baseTime = Date.now();
    const nextBudgets: CategoryBudget[] = [];
    allCategories.forEach((cat, idx) => {
      const pct = Number((draftPercents[cat] ?? 0).toFixed(2));
      if (pct <= 0) return;
      const existing = budgets.find((b) => b.category.toLowerCase() === cat.toLowerCase());
      const limit = Number(((salaryBase * pct) / 100).toFixed(2));
      const vis = getCategoryVisual(cat);
      nextBudgets.push({
        id: existing?.id ?? `bud-${baseTime}-${idx}`,
        category: cat,
        monthlyLimit: limit,
        percentage: pct,
        color: existing?.color || vis.color,
      });
    });
    onSaveAllBudgets(nextBudgets);
    setShowPlanner(false);
  };

  // Single-category Add / Edit form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categorySelect, setCategorySelect] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [pctInput, setPctInput] = useState<number>(10);
  const [monthlyLimit, setMonthlyLimit] = useState<number>(
    Number((((detectedSalaryAmount || 3000) * 10) / 100).toFixed(2))
  );

  const effectiveCategory =
    categorySelect === '__CUSTOM__' ? customCategory.trim() : categorySelect;

  const handlePctChange = (nextPct: number) => {
    const clean = Math.max(0, Math.min(100, Number.isFinite(nextPct) ? nextPct : 0));
    setPctInput(clean);
    if (salaryBase > 0) {
      setMonthlyLimit(Number(((salaryBase * clean) / 100).toFixed(2)));
    }
  };

  const handleLimitChange = (nextLimit: number) => {
    const clean = Math.max(0, nextLimit);
    setMonthlyLimit(clean);
    if (salaryBase > 0) {
      setPctInput(Number(((clean / salaryBase) * 100).toFixed(1)));
    }
  };

  const startEditBudget = (b: CategoryBudget) => {
    setEditingId(b.id);
    if (allCategories.includes(b.category)) {
      setCategorySelect(b.category);
      setCustomCategory('');
    } else {
      setCategorySelect('__CUSTOM__');
      setCustomCategory(b.category);
    }
    setMonthlyLimit(b.monthlyLimit);
    const pct =
      b.percentage !== undefined
        ? b.percentage
        : salaryBase > 0
        ? Number(((b.monthlyLimit / salaryBase) * 100).toFixed(1))
        : 0;
    setPctInput(pct);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setCategorySelect(allCategories[0] ?? EXPENSE_CATEGORIES[0]);
    setCustomCategory('');
    handlePctChange(10);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCategory || monthlyLimit <= 0) return;
    const vis = getCategoryVisual(effectiveCategory);
    const computedPct =
      salaryBase > 0 ? Number(((monthlyLimit / salaryBase) * 100).toFixed(1)) : pctInput;
    onSaveBudget(
      {
        category: effectiveCategory,
        monthlyLimit: Number(monthlyLimit.toFixed(2)),
        percentage: computedPct,
        color: vis.color,
      },
      editingId ?? undefined
    );
    cancelEdit();
  };

  // Recalculate all existing budgets from their saved % using current salaryBase
  const handleRecalculateAllFromSalary = () => {
    if (salaryBase <= 0 || budgets.length === 0) return;
    const updated = budgets.map((b) => {
      const pct =
        b.percentage !== undefined
          ? b.percentage
          : Number(((b.monthlyLimit / salaryBase) * 100).toFixed(1));
      return {
        ...b,
        percentage: pct,
        monthlyLimit: Number(((salaryBase * pct) / 100).toFixed(2)),
      };
    });
    onSaveAllBudgets(updated);
  };

  const computed = useMemo(() => {
    const runRateItems = computeBudgetRunRate(budgets, personalTxs, selectedMonth, accounts);
    const items = runRateItems.map((rr) => {
      const salaryPct =
        rr.budget.percentage !== undefined
          ? rr.budget.percentage
          : salaryBase > 0
          ? Number(((rr.budget.monthlyLimit / salaryBase) * 100).toFixed(1))
          : 0;
      return {
        ...rr.budget,
        salaryPct,
        spent: rr.spent,
        remaining: rr.budget.monthlyLimit - rr.spent,
        pct: rr.consumedPct,
        projectedEndOfMonth: rr.projectedEndOfMonth,
        projectedPct: rr.projectedPct,
        alertLevel: rr.alertLevel,
        alertMessage: rr.alertMessage,
      };
    });
    const totalLimit = items.reduce((s, i) => s + i.monthlyLimit, 0);
    const totalSpent = items.reduce((s, i) => s + i.spent, 0);
    const totalAllocatedPct = salaryBase > 0 ? (totalLimit / salaryBase) * 100 : 0;
    return { items, totalLimit, totalSpent, totalAllocatedPct };
  }, [budgets, personalTxs, selectedMonth, salaryBase, accounts]);

  return (
    <div className="space-y-6">
      {/* Banner Base: Último Salário + Divisão por % */}
      <Card className="p-4 bg-gradient-to-br from-violet-600/10 via-white to-emerald-500/5 dark:from-violet-600/15 dark:via-[#131722] dark:to-emerald-500/10 border-violet-500/25">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="h-8 w-8 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                <Wallet className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  Divisão Inteligente por Último Salário
                  <InfoTooltip
                    title="Orçamento Baseado no Último Salário"
                    text="Detecta automaticamente sua última receita de Salário e divide o valor entre as categorias de acordo com a porcentagem (%) que você definir."
                  />
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {salaryCandidates.latestSalary ? (
                    <>
                      {salaryCandidates.isExactSalary
                        ? 'Último salário detectado: '
                        : 'Última receita detectada: '}
                      <strong className="text-emerald-600 dark:text-emerald-400 font-mono-num">
                        {formatBRL(salaryCandidates.latestSalary.amount)}
                      </strong>{' '}
                      ({salaryCandidates.latestSalary.description} ·{' '}
                      {formatDateBr(salaryCandidates.latestSalary.date)})
                    </>
                  ) : (
                    'Nenhuma receita de salário encontrada — informe uma base abaixo.'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-40">
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                Salário Base (R$)
              </label>
              <CurrencyInput
                value={salaryBase}
                onChange={(val) => {
                  setSalaryTouched(true);
                  setSalaryBase(val);
                  if (val > 0 && pctInput > 0) {
                    setMonthlyLimit(Number(((val * pctInput) / 100).toFixed(2)));
                  }
                }}
                className="py-1.5 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-emerald-600 dark:text-emerald-400 font-bold"
              />
            </div>

            {salaryCandidates.recentIncomes.length > 1 && (
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                  Usar outra receita
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    const tx = salaryCandidates.recentIncomes.find((t) => t.id === e.target.value);
                    if (tx) {
                      setSalaryTouched(true);
                      setSalaryBase(tx.amount);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-xl text-xs bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-700 dark:text-slate-200"
                >
                  <option value="">Selecionar receita...</option>
                  {salaryCandidates.recentIncomes.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {formatDateBr(inc.date)} · {inc.description} ({formatBRL(inc.amount)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 self-end">
              {detectedSalaryAmount > 0 && salaryBase !== detectedSalaryAmount && (
                <button
                  type="button"
                  onClick={() => {
                    setSalaryTouched(false);
                    setSalaryBase(detectedSalaryAmount);
                  }}
                  title="Voltar para o último salário detectado"
                  className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#0B0E14] text-slate-500 hover:text-emerald-500"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleTogglePlanner}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  showPlanner
                    ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                    : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-xs'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {showPlanner ? 'Fechar Planejador %' : 'Dividir Salário por %'}
              </button>
            </div>
          </div>
        </div>

        {/* Allocation Summary Bar */}
        <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-[#1E2536] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-slate-500 dark:text-slate-400">
              Alocado no orçamento:{' '}
              <strong
                className={`font-mono-num ${
                  computed.totalAllocatedPct > 100
                    ? 'text-rose-500'
                    : computed.totalAllocatedPct >= 95
                    ? 'text-emerald-500'
                    : 'text-violet-500'
                }`}
              >
                {computed.totalAllocatedPct.toFixed(1)}%
              </strong>{' '}
              (<MoneyValue value={formatBRL(computed.totalLimit)} privacyMode={privacyMode} className="font-semibold" />)
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {salaryBase - computed.totalLimit >= 0 ? 'Livre do salário: ' : 'Acima do salário: '}
              <strong
                className={`font-mono-num ${
                  salaryBase - computed.totalLimit >= 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              >
                {formatBRL(Math.abs(salaryBase - computed.totalLimit))} (
                {Math.abs(100 - computed.totalAllocatedPct).toFixed(1)}%)
              </strong>
            </span>
          </div>

          {budgets.length > 0 && salaryBase > 0 && (
            <button
              type="button"
              onClick={handleRecalculateAllFromSalary}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline"
            >
              <Percent className="h-3 w-3" /> Recalcular limites pelo salário atual
            </button>
          )}
        </div>
      </Card>

      {/* Interactive Salary % Split Planner across ALL categories */}
      {showPlanner && (
        <Card className="p-4 sm:p-5 space-y-4 border-violet-500/35">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#1E2536] pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Percent className="h-4 w-4 text-violet-500" />
                Planejador de Porcentagem por Categoria
              </h3>
              <p className="text-[11px] text-slate-400">
                Defina a % do salário ({formatBRL(salaryBase)}) para cada categoria. Categorias com 0% ficam fora do orçamento.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, number> = {};
                  for (const cat of allCategories) {
                    next[cat] = PRESET_50_30_20[cat] ?? 0;
                  }
                  setDraftPercents(next);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 text-[11px] font-semibold"
              >
                <Sparkles className="h-3 w-3" /> Sugestão 50/30/20
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, number> = {};
                  for (const cat of allCategories) next[cat] = 0;
                  setDraftPercents(next);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2536] text-slate-500 hover:text-rose-500 text-[11px] font-semibold"
              >
                Zerar %
              </button>
            </div>
          </div>

          {/* Live Progress Bar for Planner */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-num">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Total Alocado:{' '}
                <strong
                  className={
                    totalDraftPct > 100
                      ? 'text-rose-500'
                      : totalDraftPct === 100
                      ? 'text-emerald-500'
                      : 'text-violet-500'
                  }
                >
                  {totalDraftPct.toFixed(1)}%
                </strong>{' '}
                ({formatBRL((salaryBase * totalDraftPct) / 100)})
              </span>
              <span className="text-[11px] text-slate-400">
                {totalDraftPct <= 100
                  ? `Faltam ${(100 - totalDraftPct).toFixed(1)}% (${formatBRL(
                      (salaryBase * (100 - totalDraftPct)) / 100
                    )})`
                  : `Passou ${(totalDraftPct - 100).toFixed(1)}% do salário`}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  totalDraftPct > 100
                    ? 'bg-rose-500'
                    : totalDraftPct === 100
                    ? 'bg-emerald-500'
                    : 'bg-violet-500'
                }`}
                style={{ width: `${Math.min(100, totalDraftPct)}%` }}
              />
            </div>
          </div>

          {/* All Categories Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
            {allCategories.map((cat) => {
              const vis = getCategoryVisual(cat);
              const Icon = vis.Icon;
              const pct = draftPercents[cat] ?? 0;
              const valBrl = Number(((salaryBase * pct) / 100).toFixed(2));
              return (
                <div
                  key={cat}
                  className={`p-2.5 rounded-xl border transition-colors ${
                    pct > 0
                      ? 'bg-slate-50 dark:bg-[#0E121B] border-violet-500/35'
                      : 'bg-white dark:bg-[#0B0E14]/60 border-slate-200/80 dark:border-[#1E2536]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="h-7 w-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${vis.color}20`, color: vis.color }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {cat}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-num font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {formatBRL(valBrl)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={0.5}
                      value={Math.min(60, pct)}
                      onChange={(e) =>
                        setDraftPercents((prev) => ({ ...prev, [cat]: Number(e.target.value) }))
                      }
                      className="flex-1 accent-violet-600"
                    />
                    <div className="relative w-18 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={pct}
                        onChange={(e) => {
                          const n = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          setDraftPercents((prev) => ({ ...prev, [cat]: n }));
                        }}
                        className="w-full pl-2 pr-5 py-1 rounded-lg text-right font-mono-num text-xs font-bold bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
                        %
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
            <button
              type="button"
              onClick={() => setShowPlanner(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApplyPlanner}
              disabled={salaryBase <= 0 || totalDraftPct <= 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" /> Aplicar Divisão ao Orçamento
            </button>
          </div>
        </Card>
      )}

      {/* KPIs + Month Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-3 flex-1 max-w-2xl">
          <Card className="p-3.5">
            <p className="text-[11px] text-slate-400">Orçamento Planejado</p>
            <MoneyValue
              value={formatBRL(computed.totalLimit)}
              privacyMode={privacyMode}
              className="text-base font-bold text-slate-900 dark:text-white mt-1"
            />
          </Card>
          <Card className="p-3.5">
            <p className="text-[11px] text-slate-400">Gasto no Mês ({selectedMonth})</p>
            <MoneyValue
              value={formatBRL(computed.totalSpent)}
              privacyMode={privacyMode}
              className="text-base font-bold text-rose-500 mt-1"
            />
          </Card>
          <Card className="p-3.5">
            <p className="text-[11px] text-slate-400">Saldo Disponível</p>
            <MoneyValue
              value={formatBRL(computed.totalLimit - computed.totalSpent)}
              privacyMode={privacyMode}
              className={`text-base font-bold mt-1 ${
                computed.totalLimit - computed.totalSpent >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            />
          </Card>
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="px-3 py-2 rounded-xl text-xs font-mono-num bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
        >
          {months.map((m) => (
            <option key={m} value={m}>
              Mês: {m}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Form Novo / Editar Orçamento (com lista de categorias + % do salário) */}
        <Card className={editingId ? 'ring-2 ring-violet-500/50' : ''}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {editingId ? (
                <>
                  <Pencil className="h-4 w-4 text-violet-500" /> Editar Orçamento
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 text-violet-500" /> Limite por Categoria
                </>
              )}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-500"
              >
                <X className="h-3.5 w-3.5" /> Cancelar
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Categoria *</label>
              <select
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                {allCategories.map((cat) => {
                  const hasBudget = budgets.some(
                    (b) => b.category.toLowerCase() === cat.toLowerCase() && b.id !== editingId
                  );
                  return (
                    <option key={cat} value={cat}>
                      {cat} {hasBudget ? '✓ (já configurada)' : ''}
                    </option>
                  );
                })}
                <option value="__CUSTOM__">+ Outra categoria personalizada...</option>
              </select>
            </div>

            {categorySelect === '__CUSTOM__' && (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Nome da Categoria *</label>
                <input
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Ex: Viagens, Faculdade..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">% do Salário</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    value={pctInput}
                    onChange={(e) => handlePctChange(Number(e.target.value))}
                    className="w-full pl-3 pr-7 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-600 dark:text-violet-400"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                    %
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Limite Mensal (R$)</label>
                <CurrencyInput
                  value={monthlyLimit}
                  onChange={handleLimitChange}
                  className="py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Quick % Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {[5, 10, 15, 20, 25, 30].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePctChange(p)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-mono-num font-bold transition-colors ${
                    Math.abs(pctInput - p) < 0.1
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-500 hover:text-violet-500 border border-slate-200 dark:border-[#1E2536]'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={!effectiveCategory || monthlyLimit <= 0}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
            >
              {editingId ? (
                <>
                  <Save className="h-3.5 w-3.5" /> Salvar Alterações
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" /> Salvar Orçamento
                </>
              )}
            </button>
          </form>
        </Card>

        {/* Budget Cards */}
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {computed.items.length === 0 ? (
            <Card className="md:col-span-2 p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nenhum orçamento configurado ainda
              </p>
              <p className="text-xs text-slate-400">
                Clique em <strong>Dividir Salário por %</strong> acima ou escolha uma categoria ao lado.
              </p>
            </Card>
          ) : (
            computed.items.map((b) => {
              const over = b.pct > 100;
              const warn = b.pct >= 80 && !over;
              const catVis = getCategoryVisual(b.category);
              const CatIcon = catVis.Icon;
              const isBeingEdited = editingId === b.id;

              return (
                <Card
                  key={b.id}
                  hover
                  onClick={() => setDetailCategory(b.category)}
                  className={`space-y-3 cursor-pointer ${isBeingEdited ? 'ring-2 ring-violet-500' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${catVis.color}1F`,
                          borderColor: `${catVis.color}38`,
                          color: catVis.color,
                        }}
                      >
                        <CatIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {b.category}
                          </h3>
                          {b.salaryPct > 0 && (
                            <span
                              className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded-md"
                              style={{
                                backgroundColor: `${catVis.color}18`,
                                color: catVis.color,
                              }}
                            >
                              {b.salaryPct.toFixed(1)}%
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] flex items-center gap-1">
                          {over ? (
                            <span className="text-rose-500 font-semibold inline-flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Estourado ({b.pct.toFixed(0)}%)
                            </span>
                          ) : warn ? (
                            <span className="text-amber-500 font-semibold">
                              Atenção ({b.pct.toFixed(0)}%)
                            </span>
                          ) : (
                            <span className="text-emerald-500 font-semibold inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Saudável ({b.pct.toFixed(0)}%)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditBudget(b);
                        }}
                        title="Editar orçamento"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBudget(b.id);
                        }}
                        title="Excluir orçamento"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono-num mb-1.5">
                      <MoneyValue
                        value={formatBRL(b.spent)}
                        privacyMode={privacyMode}
                        className="font-bold text-slate-900 dark:text-white"
                      />
                      <span className="text-slate-400">Limite: {formatBRL(b.monthlyLimit)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5 flex-wrap gap-1">
                      <span>
                        {b.remaining >= 0 ? 'Restam ' : 'Excedeu '}
                        <MoneyValue
                          value={formatBRL(Math.abs(b.remaining))}
                          privacyMode={privacyMode}
                          className={
                            b.remaining >= 0
                              ? 'text-emerald-500 font-semibold'
                              : 'text-rose-500 font-semibold'
                          }
                        />
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <TrendingUp className="h-3 w-3 text-violet-400" />
                        Projeção:
                        <InfoTooltip
                          title="Projeção Linear (Run Rate)"
                          text="Calcula quanto você vai gastar até o último dia do mês se mantiver o ritmo diário atual (Gasto atual ÷ dia do mês × dias totais do mês)."
                        />{' '}
                        <strong
                          className={
                            b.projectedEndOfMonth > b.monthlyLimit
                              ? 'text-rose-500'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {formatBRL(b.projectedEndOfMonth)}
                        </strong>
                      </span>
                    </div>
                    {b.alertMessage && (
                      <p
                        className={`text-[10px] font-semibold mt-1.5 px-2 py-1 rounded-lg ${
                          b.alertLevel === 'over'
                            ? 'bg-rose-500/10 text-rose-500'
                            : 'bg-amber-500/10 text-amber-500'
                        }`}
                      >
                        ⚠ {b.alertMessage}
                      </p>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Resumo da Categoria (Subcategorias + Transações do Mês) */}
      <CategoryDetailModal
        category={detailCategory}
        initialMonth={selectedMonth}
        personalTxs={personalTxs}
        accounts={accounts}
        budgets={budgets}
        privacyMode={privacyMode}
        onClose={() => setDetailCategory(null)}
      />
    </div>
  );
};
