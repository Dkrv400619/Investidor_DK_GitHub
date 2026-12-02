import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Download,
  Printer,
  BarChart3,
  Award,
  AlertCircle,
  Repeat,
  TrendingUp,
  Users,
  Sparkles,
  AlertTriangle,
  Activity,
  ArrowLeftRight,
  Landmark,
  CreditCard,
  CalendarDays,
  PiggyBank,
  Flame,
  Shield,
  MessageSquareText,
  Lightbulb,
  Trophy,
  Info,
  ChevronRight,
} from 'lucide-react';
import {
  getEffectiveOutflowCategory,
  isBudgetOrCategoryOutflow,
  type BankAccount,
  type CategoryBudget,
  type PersonalTransaction,
} from '../../types/personalFinance';
import {
  computeProjectedCashflow,
  computeZScoreInsights,
  detectRecurringSubscriptions,
} from '../../utils/advancedAnalytics';
import {
  generateNaturalInsights,
  type InsightTone,
} from '../../utils/naturalInsights';
import { getAccountVisual } from '../../utils/categoryVisuals';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';
import { ChartErrorBoundary } from '../ui/ErrorBoundary';
import { CategoryDetailModal } from '../modals/CategoryDetailModal';

interface PersonalReportsViewProps {
  accounts: BankAccount[];
  personalTxs: PersonalTransaction[];
  budgets?: CategoryBudget[];
  privacyMode: boolean;
}

const ESSENTIAL_CATS = ['moradia', 'alimentação', 'transporte', 'saúde', 'supermercado', 'família', 'educação'];
const INVEST_DEBT_CATS = ['investimentos', 'reserva de emergência', 'dívidas e obrigações'];
const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function isInvestmentFlow(tx: PersonalTransaction, accounts?: BankAccount[]): boolean {
  if (tx.type === 'APORTE_INVESTIMENTO' || tx.type === 'RESGATE_INVESTIMENTO') return false;
  const cat = getEffectiveOutflowCategory(tx, accounts).toLowerCase();
  return cat.includes('investimento') || cat.includes('reserva de emerg');
}

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  const names = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = Number(m) - 1;
  return `${names[idx] ?? m}/${y.slice(2)}`;
}

export const PersonalReportsView: React.FC<PersonalReportsViewProps> = ({
  accounts,
  personalTxs,
  budgets = [],
  privacyMode,
}) => {
  const [subTab, setSubTab] = useState<'insights' | 'evolucao' | 'diagnostico' | 'projecao' | 'assinaturas' | 'casal'>('insights');
  const [horizonDays, setHorizonDays] = useState<30 | 90 | 365>(90);
  const [insightToneFilter, setInsightToneFilter] = useState<'all' | InsightTone>('all');
  const [insightMonth, setInsightMonth] = useState<string>('');
  const [detailCategory, setDetailCategory] = useState<string | null>(null);

  // Toggles for Evolution Lines
  const [visibleSeries, setVisibleSeries] = useState({
    receitas: true,
    despesas: true,
    investimentos: true,
    transferencias: true,
    saldoLiquido: false,
  });

  // Toggles for Per-Account Evolution Lines
  const [hiddenAccountIds, setHiddenAccountIds] = useState<string[]>([]);
  const [showTotalAccountsLine, setShowTotalAccountsLine] = useState(true);

  // Divisão Casal / Família state
  const [personAName, setPersonAName] = useState('Você');
  const [personBName, setPersonBName] = useState('Parceiro(a)');
  const [incomeA, setIncomeA] = useState<number>(6000);
  const [incomeB, setIncomeB] = useState<number>(4000);
  const [splitMode, setSplitMode] = useState<'PROPORCIONAL' | '50_50'>('PROPORCIONAL');
  const [sharedExpense, setSharedExpense] = useState<number>(3000);
  const [paidByA, setPaidByA] = useState<number>(2100);
  const [paidByB, setPaidByB] = useState<number>(900);

  // ================= EVOLUÇÃO MENSAL + CONTAS + ANÁLISES ESSENCIAIS =================
  const evolutionData = useMemo(() => {
    const paidTxs = personalTxs.filter((t) => t.status === 'PAGO' && t.date?.length >= 7);
    const monthsSet = new Set<string>();
    for (const t of paidTxs) monthsSet.add(t.date.slice(0, 7));
    if (monthsSet.size === 0) {
      const now = new Date();
      monthsSet.add(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
    }
    const sortedMonths = Array.from(monthsSet).sort();

    // 1. Monthly Evolution (Receitas, Despesas, Investimentos, Transferências, Saldo Líquido)
    const monthlySeries = sortedMonths.map((ym) => {
      const monthTxs = paidTxs.filter((t) => t.date.startsWith(ym));
      let receitas = 0;
      let despesas = 0;
      let investimentos = 0;
      let transferencias = 0;

      for (const t of monthTxs) {
        if (t.type === 'RECEITA') receitas += t.amount;
        if (t.type === 'DESPESA') despesas += t.amount;
        if (t.type === 'TRANSFERENCIA') transferencias += t.amount;
        if (isInvestmentFlow(t, accounts)) investimentos += t.amount;
      }

      return {
        ym,
        label: formatMonthShort(ym),
        receitas: Number(receitas.toFixed(2)),
        despesas: Number(despesas.toFixed(2)),
        investimentos: Number(investimentos.toFixed(2)),
        transferencias: Number(transferencias.toFixed(2)),
        saldoLiquido: Number((receitas - despesas).toFixed(2)),
      };
    });

    // 2. Per-Account Cumulative End-of-Month Balance Evolution
    const runningBal = new Map<string, number>();
    for (const acc of accounts) {
      runningBal.set(acc.id, acc.initialBalance);
    }

    const accountEvolution = sortedMonths.map((ym) => {
      const monthTxs = paidTxs.filter((t) => t.date.startsWith(ym));
      for (const tx of monthTxs) {
        if (tx.type === 'RECEITA' || tx.type === 'RESGATE_INVESTIMENTO') {
          if (runningBal.has(tx.accountId)) {
            runningBal.set(tx.accountId, (runningBal.get(tx.accountId) ?? 0) + tx.amount);
          }
        } else if (tx.type === 'DESPESA' || tx.type === 'APORTE_INVESTIMENTO') {
          if (runningBal.has(tx.accountId)) {
            runningBal.set(tx.accountId, (runningBal.get(tx.accountId) ?? 0) - tx.amount);
          }
        } else if (tx.type === 'TRANSFERENCIA') {
          if (runningBal.has(tx.accountId)) {
            runningBal.set(tx.accountId, (runningBal.get(tx.accountId) ?? 0) - tx.amount);
          }
          if (tx.targetAccountId && runningBal.has(tx.targetAccountId)) {
            runningBal.set(
              tx.targetAccountId,
              (runningBal.get(tx.targetAccountId) ?? 0) + tx.amount
            );
          }
        }
      }

      const row: Record<string, string | number> = {
        ym,
        label: formatMonthShort(ym),
      };
      let totalAll = 0;
      for (const acc of accounts) {
        const val = Number((runningBal.get(acc.id) ?? 0).toFixed(2));
        row[acc.id] = val;
        totalAll += val;
      }
      row.__total = Number(totalAll.toFixed(2));
      return row;
    });

    // 3. Transfers Flow Between Accounts (Origin -> Destination)
    const transferMap = new Map<
      string,
      { fromId: string; toId: string; count: number; total: number }
    >();
    let totalTransferVolume = 0;
    for (const t of paidTxs) {
      if (t.type !== 'TRANSFERENCIA' || !t.targetAccountId) continue;
      const key = `${t.accountId}__${t.targetAccountId}`;
      const cur = transferMap.get(key) ?? {
        fromId: t.accountId,
        toId: t.targetAccountId,
        count: 0,
        total: 0,
      };
      cur.count += 1;
      cur.total += t.amount;
      totalTransferVolume += t.amount;
      transferMap.set(key, cur);
    }
    const transferRoutes = Array.from(transferMap.values())
      .map((r) => ({
        ...r,
        pct: totalTransferVolume > 0 ? (r.total / totalTransferVolume) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    // 4. Essential Metrics: Savings Rate, Invest Rate, Fixed vs Variable, Burn Rate, Weekday & Payment Method
    const totalReceitas = monthlySeries.reduce((s, m) => s + m.receitas, 0);
    const totalDespesas = monthlySeries.reduce((s, m) => s + m.despesas, 0);
    const totalInvestimentos = monthlySeries.reduce((s, m) => s + m.investimentos, 0);
    const monthsCount = Math.max(1, monthlySeries.length);

    const savingsRatePct =
      totalReceitas > 0 ? ((totalReceitas - totalDespesas) / totalReceitas) * 100 : 0;
    const investRatePct =
      totalReceitas > 0 ? (totalInvestimentos / totalReceitas) * 100 : 0;
    const avgDailyBurn = totalDespesas / (monthsCount * 30);

    let fixedTotal = 0;
    let variableTotal = 0;
    const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
    const paymentMap = new Map<string, number>();

    for (const t of paidTxs) {
      if (t.type === 'DESPESA') {
        const isFixed =
          t.recurrence === 'FIXA_MENSAL' ||
          t.recurrence === 'RECORRENTE' ||
          t.recurrence === 'PARCELADA' ||
          Boolean(t.installmentInfo) ||
          ['moradia', 'assinaturas', 'dívidas e obrigações'].includes(t.category.toLowerCase());
        if (isFixed) fixedTotal += t.amount;
        else variableTotal += t.amount;

        const [y, m, d] = t.date.split('-').map(Number);
        if (y && m && d) {
          const wd = new Date(y, m - 1, d).getDay();
          weekdayTotals[wd] += t.amount;
        }

        const pm = t.paymentMethod?.trim() || 'Não informado';
        paymentMap.set(pm, (paymentMap.get(pm) ?? 0) + t.amount);
      }
    }

    const fixedSharePct =
      fixedTotal + variableTotal > 0 ? (fixedTotal / (fixedTotal + variableTotal)) * 100 : 0;

    const maxWeekdayVal = Math.max(...weekdayTotals, 1);
    const weekdayData = WEEKDAY_LABELS.map((day, idx) => ({
      day,
      total: Number(weekdayTotals[idx].toFixed(2)),
      isPeak: weekdayTotals[idx] > 0 && weekdayTotals[idx] === maxWeekdayVal,
    }));

    const totalPay = Array.from(paymentMap.values()).reduce((s, v) => s + v, 0) || 1;
    const paymentData = Array.from(paymentMap.entries())
      .map(([method, total]) => ({
        method,
        total: Number(total.toFixed(2)),
        pct: (total / totalPay) * 100,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      monthlySeries,
      accountEvolution,
      transferRoutes,
      totalTransferVolume,
      savingsRatePct,
      investRatePct,
      avgDailyBurn,
      fixedTotal,
      variableTotal,
      fixedSharePct,
      weekdayData,
      paymentData,
      monthsCount,
    };
  }, [accounts, personalTxs]);

  const analytics = useMemo(() => {
    const paidExpenses = personalTxs.filter((t) => isBudgetOrCategoryOutflow(t, accounts) && t.status === 'PAGO');
    const paidIncomes = personalTxs.filter((t) => t.type === 'RECEITA' && t.status === 'PAGO');
    const totalIncome = paidIncomes.reduce((s, t) => s + t.amount, 0);
    const totalExpense = paidExpenses.reduce((s, t) => s + t.amount, 0);

    let essentials = 0;
    let lifestyle = 0;
    let investDebt = 0;

    for (const tx of paidExpenses) {
      const cat = tx.category.toLowerCase();
      if (INVEST_DEBT_CATS.some((c) => cat.includes(c)) || tx.type === 'APORTE_INVESTIMENTO') {
        investDebt += tx.amount;
      } else if (ESSENTIAL_CATS.some((c) => cat.includes(c))) {
        essentials += tx.amount;
      } else {
        lifestyle += tx.amount;
      }
    }

    const base = totalExpense || 1;
    const rule503020 = [
      { label: 'Essenciais (Meta 50%)', value: essentials, pct: (essentials / base) * 100, target: 50, color: '#3B82F6' },
      { label: 'Estilo de Vida (Meta 30%)', value: lifestyle, pct: (lifestyle / base) * 100, target: 30, color: '#F59E0B' },
      { label: 'Investimentos & Dívidas (Meta 20%)', value: investDebt, pct: (investDebt / base) * 100, target: 20, color: '#10B981' },
    ];

    const topExpenses = [...paidExpenses]
      .filter((t) => t.type === 'DESPESA')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);

    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const months = Array.from(new Set(paidExpenses.map((t) => t.date.slice(0, 7)))).sort().reverse();
    const curMonth = months[0] ?? currentYm;
    const prevMonth = months[1] ?? '2026-10';
    const cats = Array.from(new Set(paidExpenses.map((t) => t.category)));

    const momCompare = cats
      .map((cat) => {
        const cur = paidExpenses
          .filter((t) => t.category === cat && t.date.startsWith(curMonth))
          .reduce((s, t) => s + t.amount, 0);
        const prev = paidExpenses
          .filter((t) => t.category === cat && t.date.startsWith(prevMonth))
          .reduce((s, t) => s + t.amount, 0);
        return { cat, cur, prev, diff: cur - prev };
      })
      .filter((x) => x.cur > 0 || x.prev > 0)
      .sort((a, b) => b.cur - a.cur);

    const zScoreInsights = computeZScoreInsights(personalTxs, curMonth);
    const subscriptions = detectRecurringSubscriptions(personalTxs);

    return {
      totalIncome,
      totalExpense,
      rule503020,
      topExpenses,
      momCompare,
      curMonth,
      prevMonth,
      zScoreInsights,
      subscriptions,
    };
  }, [personalTxs]);

  const projection = useMemo(
    () => computeProjectedCashflow(accounts, personalTxs, horizonDays),
    [accounts, personalTxs, horizonDays]
  );

  const availableInsightMonths = useMemo(() => {
    const s = new Set<string>();
    for (const t of personalTxs) {
      if (t.status === 'PAGO' && t.date?.length >= 7) s.add(t.date.slice(0, 7));
    }
    return Array.from(s).sort().reverse();
  }, [personalTxs]);

  const activeInsightMonth = insightMonth || availableInsightMonths[0] || new Date().toISOString().slice(0, 7);

  const naturalInsights = useMemo(
    () =>
      generateNaturalInsights({
        accounts,
        personalTxs,
        budgets,
        referenceMonth: activeInsightMonth,
      }),
    [accounts, personalTxs, budgets, activeInsightMonth]
  );

  const filteredInsights = useMemo(() => {
    if (insightToneFilter === 'all') return naturalInsights;
    return naturalInsights.filter((i) => i.tone === insightToneFilter);
  }, [naturalInsights, insightToneFilter]);

  const coupleCalc = useMemo(() => {
    const totalInc = Math.max(1, incomeA + incomeB);
    const shareA = splitMode === '50_50' ? 0.5 : incomeA / totalInc;
    const shareB = 1 - shareA;
    const totalShared = Math.max(sharedExpense, paidByA + paidByB);
    const idealA = totalShared * shareA;
    const idealB = totalShared * shareB;
    const balanceA = paidByA - idealA;
    return {
      shareAPct: shareA * 100,
      shareBPct: shareB * 100,
      idealA,
      idealB,
      balanceA,
      totalShared,
    };
  }, [incomeA, incomeB, splitMode, sharedExpense, paidByA, paidByB]);

  const handleExportCsv = () => {
    const getAcc = (id: string) => accounts.find((a) => a.id === id)?.name ?? id;
    const header = 'Data;Descricao;Categoria;Subcategoria;Conta;Tipo;Status;Valor';
    const rows = personalTxs.map(
      (t) =>
        `${t.date};"${t.description.replace(/"/g, '""')}";"${t.category}";"${t.subcategory ?? ''}";"${getAcc(t.accountId)}";${t.type};${t.status};${t.amount.toFixed(2)}`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investidor-dk-relatorio-financeiro.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleAccountLine = (id: string) => {
    setHiddenAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs + Export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
          <button
            onClick={() => setSubTab('insights')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'insights' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" /> Insights ({naturalInsights.length})
          </button>
          <button
            onClick={() => setSubTab('evolucao')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'evolucao' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5" /> Evolução & Contas
          </button>
          <button
            onClick={() => setSubTab('diagnostico')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'diagnostico' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" /> Diagnóstico & Z-Score
          </button>
          <button
            onClick={() => setSubTab('projecao')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'projecao' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" /> Fluxo Projetado
          </button>
          <button
            onClick={() => setSubTab('assinaturas')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'assinaturas' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" /> Assinaturas ({analytics.subscriptions.length})
          </button>
          <button
            onClick={() => setSubTab('casal')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'casal' ? 'bg-violet-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" /> Casal / Família
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] hover:border-violet-500 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <Download className="h-4 w-4 text-emerald-500" /> Exportar CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
          >
            <Printer className="h-4 w-4" /> Imprimir / PDF
          </button>
        </div>
      </div>

      {/* ================= TAB: INSIGHTS EM LINGUAGEM NATURAL ================= */}
      {subTab === 'insights' && (
        <div className="space-y-5">
          {/* Header & Filters */}
          <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-br from-violet-600/10 via-white to-indigo-500/5 dark:from-violet-600/15 dark:via-[#131722] dark:to-indigo-500/10 border-violet-500/25">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-500" />
                Feed de Insights Inteligentes (Linguagem Natural)
                <InfoTooltip
                  title="Como funcionam os Insights Automáticos"
                  text="Analisa automaticamente suas despesas, receitas, contas, orçamentos, recorrências e transferências do mês para gerar frases diretas com alertas, dicas de economia e conquistas — usando apenas seus dados reais."
                />
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Diagnósticos personalizados em português claro com ações rápidas para economizar mais
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {availableInsightMonths.length > 0 && (
                <select
                  value={activeInsightMonth}
                  onChange={(e) => setInsightMonth(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  {availableInsightMonths.map((m) => (
                    <option key={m} value={m}>
                      Mês: {m}
                    </option>
                  ))}
                </select>
              )}

              <div className="inline-flex rounded-xl bg-white dark:bg-[#0B0E14] p-0.5 border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold">
                {(
                  [
                    { id: 'all', label: `Todos (${naturalInsights.length})` },
                    { id: 'alerta', label: 'Alertas' },
                    { id: 'dica', label: 'Dicas' },
                    { id: 'elogio', label: 'Conquistas' },
                    { id: 'info', label: 'Hábitos' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInsightToneFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      insightToneFilter === f.id
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {/* Insights Cards Grid */}
          {filteredInsights.length === 0 ? (
            <Card className="p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nenhum insight encontrado para este filtro em {activeInsightMonth}.
              </p>
              <p className="text-xs text-slate-400">
                Tente alternar o filtro para "Todos" ou selecionar outro mês com lançamentos efetivados.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredInsights.map((ins) => {
                const toneConfig =
                  ins.tone === 'alerta'
                    ? {
                        border: 'border-rose-500/30',
                        bg: 'bg-rose-500/10',
                        text: 'text-rose-500',
                        badge: 'bg-rose-500/15 text-rose-500',
                        Icon: AlertTriangle,
                      }
                    : ins.tone === 'dica'
                    ? {
                        border: 'border-amber-500/30',
                        bg: 'bg-amber-500/10',
                        text: 'text-amber-500',
                        badge: 'bg-amber-500/15 text-amber-500',
                        Icon: Lightbulb,
                      }
                    : ins.tone === 'elogio'
                    ? {
                        border: 'border-emerald-500/30',
                        bg: 'bg-emerald-500/10',
                        text: 'text-emerald-500',
                        badge: 'bg-emerald-500/15 text-emerald-500',
                        Icon: Trophy,
                      }
                    : {
                        border: 'border-blue-500/30',
                        bg: 'bg-blue-500/10',
                        text: 'text-blue-500',
                        badge: 'bg-blue-500/15 text-blue-500',
                        Icon: Info,
                      };
                const ToneIcon = toneConfig.Icon;

                return (
                  <Card
                    key={ins.id}
                    hover
                    className={`flex flex-col justify-between gap-3.5 ${toneConfig.border}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${toneConfig.bg} ${toneConfig.text}`}
                          >
                            <ToneIcon className="h-4.5 w-4.5" />
                          </div>
                          <div className="min-w-0">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${toneConfig.badge}`}>
                              {ins.groupLabel}
                            </span>
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1 inline-flex items-center gap-1">
                              {ins.title}
                              <InfoTooltip title={ins.title} text={ins.explanation} />
                            </h3>
                          </div>
                        </div>

                        {ins.metricHighlight && (
                          <span className={`font-mono-num text-xs font-extrabold px-2 py-1 rounded-lg shrink-0 ${toneConfig.badge}`}>
                            {privacyMode && ins.metricHighlight.includes('R$')
                              ? 'R$ •••'
                              : ins.metricHighlight}
                          </span>
                        )}
                      </div>

                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        {privacyMode
                          ? ins.message.replace(/R\$\s?[\d.,]+/g, 'R$ ••••')
                          : ins.message}
                      </p>
                    </div>

                    {ins.actionLabel && (
                      <div className="pt-2.5 border-t border-slate-200/70 dark:border-[#1E2536] flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            if (ins.actionCategory) {
                              setDetailCategory(ins.actionCategory);
                            } else if (ins.actionSubTab) {
                              setSubTab(ins.actionSubTab);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                        >
                          {ins.actionLabel} <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 0: EVOLUÇÃO & CONTAS ================= */}
      {subTab === 'evolucao' && (
        <div className="space-y-6">
          {/* 4 KPIs Essenciais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                  Taxa de Poupança
                  <InfoTooltip
                    title="Taxa de Poupança (Savings Rate)"
                    text="Percentual das suas receitas que sobra após todas as despesas pagas: (Receitas − Despesas) ÷ Receitas. Acima de 20% é considerado excelente para acelerar a independência financeira."
                  />
                </span>
                <PiggyBank className="h-4 w-4 text-emerald-500" />
              </div>
              <p
                className={`font-mono-num text-2xl font-extrabold mt-2 ${
                  evolutionData.savingsRatePct >= 20
                    ? 'text-emerald-500'
                    : evolutionData.savingsRatePct >= 0
                    ? 'text-amber-500'
                    : 'text-rose-500'
                }`}
              >
                {evolutionData.savingsRatePct.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Média de {evolutionData.monthsCount} {evolutionData.monthsCount === 1 ? 'mês' : 'meses'}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                  Taxa de Investimento
                  <InfoTooltip
                    title="Taxa de Aporte em Investimentos"
                    text="Quanto da sua renda foi efetivamente direcionado para Investimentos ou Reserva de Emergência (incluindo aportes integrados e transferências categorizadas como Investimentos)."
                  />
                </span>
                <TrendingUp className="h-4 w-4 text-violet-500" />
              </div>
              <p className="font-mono-num text-2xl font-extrabold text-violet-500 mt-2">
                {evolutionData.investRatePct.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Meta recomendada: ≥ 15% da renda
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                  Rigidez (Fixos vs Variáveis)
                  <InfoTooltip
                    title="Comprometimento com Gastos Fixos"
                    text="Percentual das despesas que são fixas mensais, recorrentes, parceladas ou de moradia/assinaturas. Quanto menor esse índice (ideal < 50%), maior sua flexibilidade financeira em imprevistos."
                  />
                </span>
                <Shield className="h-4 w-4 text-sky-500" />
              </div>
              <p
                className={`font-mono-num text-2xl font-extrabold mt-2 ${
                  evolutionData.fixedSharePct <= 50
                    ? 'text-emerald-500'
                    : evolutionData.fixedSharePct <= 70
                    ? 'text-amber-500'
                    : 'text-rose-500'
                }`}
              >
                {evolutionData.fixedSharePct.toFixed(0)}% fixo
              </p>
              <p className="text-[11px] text-slate-400 mt-1 font-mono-num">
                {(100 - evolutionData.fixedSharePct).toFixed(0)}% variável
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                  Queima Diária (Burn Rate)
                  <InfoTooltip
                    title="Burn Rate Diário"
                    text="Média de quanto você gasta por dia (Total de Despesas ÷ número de dias do período). Ajuda a dimensionar sua reserva de emergência e controlar gastos diários."
                  />
                </span>
                <Flame className="h-4 w-4 text-rose-500" />
              </div>
              <MoneyValue
                value={`${formatBRL(evolutionData.avgDailyBurn)}/dia`}
                privacyMode={privacyMode}
                className="text-2xl font-extrabold text-rose-500 mt-2 block"
              />
              <p className="text-[11px] text-slate-400 mt-1 font-mono-num">
                ~{formatBRL(evolutionData.avgDailyBurn * 30)}/mês em despesas
              </p>
            </Card>
          </div>

          {/* Gráfico 1: Evolução Mensal de Receitas, Despesas, Investimentos e Transferências */}
          <Card className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Activity className="h-4 w-4 text-violet-500" />
                  Evolução Mensal: Receitas, Despesas, Investimentos & Transferências
                  <InfoTooltip
                    title="Evolução Financeira Mensal"
                    text="Compara mês a mês suas Receitas (verde), Despesas (rosa), Aportes em Investimentos/Reserva (roxo) e Transferências entre contas (azul). Clique nos botões ao lado para ligar ou desligar cada linha."
                  />
                </h3>
                <p className="text-xs text-slate-400">
                  Acompanhe a tendência mensal do seu fluxo financeiro completo
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: 'receitas', label: 'Receitas', color: '#10B981' },
                    { key: 'despesas', label: 'Despesas', color: '#F43F5E' },
                    { key: 'investimentos', label: 'Investimentos', color: '#8B5CF6' },
                    { key: 'transferencias', label: 'Transferências', color: '#3B82F6' },
                    { key: 'saldoLiquido', label: 'Saldo Líquido', color: '#F59E0B' },
                  ] as const
                ).map((s) => {
                  const active = visibleSeries[s.key];
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() =>
                        setVisibleSeries((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                        active
                          ? 'bg-slate-100 dark:bg-[#0E121B] text-slate-900 dark:text-white'
                          : 'opacity-45 bg-transparent text-slate-400 border-slate-200 dark:border-[#1E2536]'
                      }`}
                      style={active ? { borderColor: s.color } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <ChartErrorBoundary title="Erro no gráfico de Evolução Mensal">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={evolutionData.monthlySeries}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                    formatter={(v: number, name: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(v),
                      name,
                    ]}
                  />
                  <ReferenceLine y={0} stroke="rgba(148,163,184,0.3)" strokeDasharray="3 3" />
                  {visibleSeries.receitas && (
                    <Line
                      type="monotone"
                      dataKey="receitas"
                      name="Receitas"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#10B981' }}
                      activeDot={{ r: 6 }}
                    />
                  )}
                  {visibleSeries.despesas && (
                    <Line
                      type="monotone"
                      dataKey="despesas"
                      name="Despesas"
                      stroke="#F43F5E"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#F43F5E' }}
                      activeDot={{ r: 6 }}
                    />
                  )}
                  {visibleSeries.investimentos && (
                    <Line
                      type="monotone"
                      dataKey="investimentos"
                      name="Investimentos"
                      stroke="#8B5CF6"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#8B5CF6' }}
                      activeDot={{ r: 6 }}
                    />
                  )}
                  {visibleSeries.transferencias && (
                    <Line
                      type="monotone"
                      dataKey="transferencias"
                      name="Transferências"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      strokeDasharray="5 3"
                      dot={{ r: 3.5, fill: '#3B82F6' }}
                    />
                  )}
                  {visibleSeries.saldoLiquido && (
                    <Line
                      type="monotone"
                      dataKey="saldoLiquido"
                      name="Saldo Líquido"
                      stroke="#F59E0B"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3.5, fill: '#F59E0B' }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
            </ChartErrorBoundary>
          </Card>

          {/* Gráfico 2: Evolução de Saldo de Cada Conta (Linhas) */}
          <Card className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-emerald-500" />
                  Evolução do Saldo por Conta (Linhas)
                  <InfoTooltip
                    title="Evolução Histórica por Conta"
                    text="Mostra o saldo acumulado ao final de cada mês em cada conta bancária ou corretora, considerando saldo inicial, receitas, despesas e transferências entre contas. Clique nas contas ao lado para isolar ou comparar."
                  />
                </h3>
                <p className="text-xs text-slate-400">
                  Crescimento mensal do saldo individual de cada conta e do total consolidado
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowTotalAccountsLine((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                    showTotalAccountsLine
                      ? 'bg-slate-100 dark:bg-[#0E121B] text-slate-900 dark:text-white border-slate-400'
                      : 'opacity-45 text-slate-400 border-slate-200 dark:border-[#1E2536]'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  Total Contas
                </button>
                {accounts.map((acc) => {
                  const vis = getAccountVisual(acc);
                  const active = !hiddenAccountIds.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => toggleAccountLine(acc.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                        active
                          ? 'bg-slate-100 dark:bg-[#0E121B] text-slate-900 dark:text-white'
                          : 'opacity-40 text-slate-400 border-slate-200 dark:border-[#1E2536]'
                      }`}
                      style={active ? { borderColor: vis.color } : undefined}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: vis.color }}
                      />
                      {acc.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <ChartErrorBoundary title="Erro no gráfico de Evolução por Conta">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={evolutionData.accountEvolution}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                    formatter={(v: number, name: string) => [
                      privacyMode ? 'R$ ••••••' : formatBRL(v),
                      name,
                    ]}
                  />
                  <ReferenceLine y={0} stroke="rgba(244,63,94,0.4)" strokeDasharray="3 3" />
                  {showTotalAccountsLine && (
                    <Line
                      type="monotone"
                      dataKey="__total"
                      name="Total em Contas"
                      stroke="#94A3B8"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      dot={{ r: 3, fill: '#94A3B8' }}
                    />
                  )}
                  {accounts.map((acc) => {
                    if (hiddenAccountIds.includes(acc.id)) return null;
                    const vis = getAccountVisual(acc);
                    return (
                      <Line
                        key={acc.id}
                        type="monotone"
                        dataKey={acc.id}
                        name={acc.name}
                        stroke={vis.color}
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: vis.color }}
                        activeDot={{ r: 6 }}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
            </ChartErrorBoundary>
          </Card>

          {/* Análises Essenciais: Fluxo de Transferências + Dia da Semana + Formas de Pagamento */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Fluxo de Transferências entre Contas */}
            <Card className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="h-4 w-4 text-blue-500" />
                  Transferências entre Contas (Rotas)
                  <InfoTooltip
                    title="Mapa de Transferências entre Contas"
                    text="Agrupa todas as transferências por par Origem → Destino para você enxergar para onde seu dinheiro está migrando (ex: Conta Corrente → Conta de Investimentos)."
                  />
                </h3>
                <span className="text-xs font-mono-num font-bold text-blue-500">
                  <MoneyValue value={formatBRL(evolutionData.totalTransferVolume)} privacyMode={privacyMode} />
                </span>
              </div>

              {evolutionData.transferRoutes.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  Nenhuma transferência entre contas efetivada no período.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {evolutionData.transferRoutes.map((route) => {
                    const fromAcc = accounts.find((a) => a.id === route.fromId);
                    const toAcc = accounts.find((a) => a.id === route.toId);
                    const fromVis = getAccountVisual(fromAcc);
                    const toVis = getAccountVisual(toAcc);
                    return (
                      <div
                        key={`${route.fromId}-${route.toId}`}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className="px-2 py-0.5 rounded-md font-bold text-[11px]"
                              style={{ backgroundColor: `${fromVis.color}20`, color: fromVis.color }}
                            >
                              {fromAcc?.name ?? 'Conta'}
                            </span>
                            <span className="text-slate-400 font-bold">→</span>
                            <span
                              className="px-2 py-0.5 rounded-md font-bold text-[11px]"
                              style={{ backgroundColor: `${toVis.color}20`, color: toVis.color }}
                            >
                              {toAcc?.name ?? 'Conta'}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              ({route.count}x)
                            </span>
                          </div>
                          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                            <MoneyValue value={formatBRL(route.total)} privacyMode={privacyMode} />
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${Math.min(100, route.pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Gastos por Dia da Semana + Formas de Pagamento */}
            <div className="space-y-6">
              <Card className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-amber-500" />
                  Gastos por Dia da Semana
                  <InfoTooltip
                    title="Padrão Semanal de Consumo"
                    text="Identifica em quais dias da semana você concentra mais despesas (barra em destaque). Muito útil para perceber se seus gastos disparam nos finais de semana."
                  />
                </h3>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={evolutionData.weekdayData} margin={{ top: 6, right: 8, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                      <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fill: '#94A3B8', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => (privacyMode ? '••' : formatBRL(v, true))}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#131722',
                          border: '1px solid #1E2536',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#F8FAFC',
                        }}
                        formatter={(v: number) => [privacyMode ? 'R$ ••••••' : formatBRL(v), 'Total']}
                      />
                      <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                        {evolutionData.weekdayData.map((entry) => (
                          <Cell
                            key={entry.day}
                            fill={entry.isPeak ? '#F43F5E' : '#8B5CF6'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-violet-500" />
                  Despesas por Forma de Pagamento
                  <InfoTooltip
                    title="Concentração por Meio de Pagamento"
                    text="Mostra a fatia de gastos no Cartão de Crédito, Pix, Débito e Dinheiro. Ajuda a controlar a dependência do cartão de crédito."
                  />
                </h3>
                <div className="space-y-2">
                  {evolutionData.paymentData.map((pm) => (
                    <div key={pm.method} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {pm.method}
                        </span>
                        <span className="font-mono-num text-slate-500">
                          <MoneyValue
                            value={formatBRL(pm.total)}
                            privacyMode={privacyMode}
                            className="font-bold text-slate-900 dark:text-white"
                          />{' '}
                          ({pm.pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-violet-500"
                          style={{ width: `${Math.min(100, pm.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: DIAGNÓSTICO 50/30/20 + INSIGHTS Z-SCORE + COMPARATIVO */}
      {subTab === 'diagnostico' && (
        <div className="space-y-6">
          {/* Z-Score Anomaly Insights */}
          {analytics.zScoreInsights.length > 0 && (
            <Card className="border-amber-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Insights Automáticos de Anomalias (Z-Score em {analytics.curMonth})
                  <InfoTooltip
                    title="Detecção por Z-Score"
                    text="Compara o gasto do mês atual com a média e o desvio padrão dos meses anteriores. Quando Z > 1,2, significa que aquela categoria fugiu do seu padrão normal."
                  />
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {analytics.zScoreInsights.map((ins) => (
                  <div
                    key={ins.category}
                    className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs flex items-start gap-2.5"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {ins.category} <span className="font-mono-num text-amber-500">(Z = {ins.zScore})</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{ins.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Regra 50 / 30 / 20 */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-4 w-4 text-violet-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                Diagnóstico Regra 50 / 30 / 20 (Sobre Saídas e Alocações Efetivadas)
                <InfoTooltip
                  title="Regra 50 / 30 / 20"
                  text="Referência clássica de equilíbrio financeiro: 50% para gastos essenciais (moradia, alimentação, saúde), 30% para estilo de vida/lazer e 20% para investimentos ou quitação de dívidas."
                />
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {analytics.rule503020.map((r) => (
                <div
                  key={r.label}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-2"
                >
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{r.label}</p>
                  <div className="flex items-baseline justify-between">
                    <MoneyValue value={formatBRL(r.value)} privacyMode={privacyMode} className="text-lg font-bold text-slate-900 dark:text-white" />
                    <span className="font-mono-num text-sm font-extrabold" style={{ color: r.color }}>
                      {r.pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.pct)}%`, backgroundColor: r.color }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Card>
              <div className="flex items-center gap-2 mb-3">
                <BarChart3 className="h-4 w-4 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Comparativo por Categoria ({analytics.curMonth} vs {analytics.prevMonth})
                  <InfoTooltip
                    title="Comparativo Mês contra Mês (MoM)"
                    text="Compara o total gasto/alocado em cada categoria no mês mais recente frente ao mês anterior. Valores negativos em verde indicam economia."
                  />
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] text-slate-400">
                      <th className="py-2">Categoria</th>
                      <th className="py-2 text-right">{analytics.prevMonth}</th>
                      <th className="py-2 text-right">{analytics.curMonth}</th>
                      <th className="py-2 text-right">Diferença</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
                    {analytics.momCompare.slice(0, 8).map((row) => (
                      <tr key={row.cat}>
                        <td className="py-2.5 font-semibold text-slate-800 dark:text-slate-200">{row.cat}</td>
                        <td className="py-2.5 text-right text-slate-500">
                          <MoneyValue value={formatBRL(row.prev)} privacyMode={privacyMode} />
                        </td>
                        <td className="py-2.5 text-right font-semibold text-slate-900 dark:text-white">
                          <MoneyValue value={formatBRL(row.cur)} privacyMode={privacyMode} />
                        </td>
                        <td className="py-2.5 text-right">
                          <MoneyValue
                            value={`${row.diff > 0 ? '+' : ''}${formatBRL(row.diff)}`}
                            privacyMode={privacyMode}
                            className={row.diff <= 0 ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="h-4 w-4 text-rose-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Top 8 Maiores Despesas Individuais
                  <InfoTooltip
                    title="Maiores Despesas Pontuais"
                    text="Lista os 8 maiores lançamentos individuais de despesa efetivada. Útil para revisar compras de alto impacto no orçamento."
                  />
                </h3>
              </div>
              <div className="space-y-2">
                {analytics.topExpenses.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{tx.description}</p>
                      <p className="text-[10px] text-slate-400">
                        {tx.date} · {tx.category}
                      </p>
                    </div>
                    <MoneyValue value={formatBRL(tx.amount)} privacyMode={privacyMode} className="font-bold text-rose-500 shrink-0 ml-3" />
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: FLUXO DE CAIXA PROJETADO (D+30, D+90, D+365) */}
      {subTab === 'projecao' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-slate-400 inline-flex items-center">
                Saldo Atual em Contas
                <InfoTooltip
                  title="Saldo Consolidado Atual"
                  text="Soma dos saldos efetivados de todas as suas contas bancárias e corretoras hoje."
                />
              </p>
              <MoneyValue value={formatBRL(projection.startingBalance)} privacyMode={privacyMode} className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 block" />
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 inline-flex items-center">
                Saldo Projetado (D+{horizonDays})
                <InfoTooltip
                  title="Saldo Projetado no Horizonte"
                  text="Estimativa do saldo consolidado ao final de 30, 90 ou 365 dias com base em contas agendadas e sua média histórica."
                />
              </p>
              <MoneyValue
                value={formatBRL(projection.endingBalance)}
                privacyMode={privacyMode}
                className={`text-xl font-bold mt-1.5 block ${projection.endingBalance >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}
              />
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 inline-flex items-center">
                Menor Saldo no Período
                <InfoTooltip
                  title="Vale de Liquidez (Menor Saldo)"
                  text="Menor valor que seu caixa atingirá durante o horizonte escolhido — ajuda a antecipar apertos antes que aconteçam."
                />
              </p>
              <MoneyValue
                value={formatBRL(projection.minBalance)}
                privacyMode={privacyMode}
                className={`text-xl font-bold mt-1.5 block ${projection.minBalance >= 0 ? 'text-blue-500' : 'text-rose-500'}`}
              />
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-400 inline-flex items-center">
                Risco de Saldo Negativo
                <InfoTooltip
                  title="Dias em Risco de Cheque Especial"
                  text="Quantidade de dias dentro do período projetado em que o saldo ficaria abaixo de zero."
                />
              </p>
              <p className={`font-mono-num text-xl font-bold mt-1.5 ${projection.negativeRiskDays > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                {projection.negativeRiskDays > 0 ? `${projection.negativeRiskDays} dias` : 'Zero risco ✓'}
              </p>
            </Card>
          </div>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center">
                  Projeção Diária de Saldo (Contas Previstas + Faturas + Média Móvel)
                  <InfoTooltip
                    title="Fluxo de Caixa Projetado"
                    text="Estima seu saldo futuro dia a dia (D+30, D+90 ou D+365) somando seu saldo atual, contas agendadas e a média histórica de receitas e gastos variáveis para antecipar risco de saldo negativo."
                  />
                </h3>
                <p className="text-xs text-slate-400">
                  Média estimada: +{formatBRL(projection.avgMonthlyIncome)}/mês vs -{formatBRL(projection.avgMonthlyExpense)}/mês
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
                {([30, 90, 365] as const).map((h) => (
                  <button
                    key={h}
                    onClick={() => setHorizonDays(h)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      horizonDays === h ? 'bg-violet-600 text-white' : 'text-slate-500'
                    }`}
                  >
                    D+{h}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={projection.points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="projBalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                    formatter={(v: number) => [privacyMode ? 'R$ ••••••' : formatBRL(v), 'Saldo Projetado']}
                  />
                  <ReferenceLine y={0} stroke="#F43F5E" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="projectedBalance"
                    stroke="#8B5CF6"
                    strokeWidth={2.5}
                    fill="url(#projBalGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: DETECTOR AUTOMÁTICO DE ASSINATURAS & GASTOS ESQUECIDOS */}
      {subTab === 'assinaturas' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Repeat className="h-4 w-4 text-violet-500" /> Assinaturas & Cobranças Recorrentes Detectadas
                <InfoTooltip
                  title="Detector de Assinaturas"
                  text="Identifica automaticamente cobranças que se repetem em intervalos regulares (mensais ou anuais) e alerta quando algum serviço aumenta mais de 15% ou cobra em duplicidade."
                />
              </h3>
              <p className="text-xs text-slate-400">
                Clusterização temporal automática (intervalo de 25–35 dias ou anual) com alerta de aumento acima de 15%
              </p>
            </div>
            <div className="text-right font-mono-num">
              <p className="text-[11px] text-slate-400">Custo Anualizado Total</p>
              <MoneyValue
                value={formatBRL(analytics.subscriptions.reduce((s, x) => s + x.annualizedCost, 0))}
                privacyMode={privacyMode}
                className="text-lg font-extrabold text-rose-500"
              />
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {analytics.subscriptions.length === 0 ? (
              <Card className="col-span-full py-10 text-center text-xs text-slate-400">
                Nenhuma assinatura recorrente detectada no histórico ainda.
              </Card>
            ) : (
              analytics.subscriptions.map((sub) => (
                <Card key={sub.merchant} hover className="space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 dark:text-white text-sm">{sub.merchant}</h4>
                      <p className="text-[11px] text-slate-400">
                        {sub.category} · {sub.frequency} (a cada ~{sub.avgIntervalDays}d · {sub.occurrences}x)
                      </p>
                    </div>
                    <MoneyValue value={formatBRL(sub.lastAmount)} privacyMode={privacyMode} className="font-bold text-rose-500 text-sm" />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
                    <span>Custo anual estimado:</span>
                    <strong className="font-mono-num text-slate-900 dark:text-white">
                      {formatBRL(sub.annualizedCost)}/ano
                    </strong>
                  </div>
                  {sub.flaggedAlert && (
                    <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-500 font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {sub.flaggedAlert}
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DIVISÃO DE DESPESAS COMPARTILHADAS (CASAL / FAMÍLIA) */}
      {subTab === 'casal' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card className="space-y-4 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Users className="h-4 w-4 text-violet-500" /> Calculadora de Divisão Compartilhada
                <InfoTooltip
                  title="Divisão Proporcional vs 50/50"
                  text="Na divisão proporcional à renda, cada pessoa contribui com a mesma porcentagem do próprio salário para as contas da casa, garantindo justiça financeira."
                />
              </h3>
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0B0E14] p-0.5 border border-slate-200 dark:border-[#1E2536]">
                <button
                  onClick={() => setSplitMode('PROPORCIONAL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    splitMode === 'PROPORCIONAL' ? 'bg-violet-600 text-white' : 'text-slate-500'
                  }`}
                >
                  Proporcional à Renda
                </button>
                <button
                  onClick={() => setSplitMode('50_50')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    splitMode === '50_50' ? 'bg-violet-600 text-white' : 'text-slate-500'
                  }`}
                >
                  50% / 50%
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Pessoa 1</label>
                <input
                  value={personAName}
                  onChange={(e) => setPersonAName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Renda Mensal (R$)</label>
                <input
                  type="number"
                  min={0}
                  value={incomeA}
                  onChange={(e) => setIncomeA(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Pessoa 2</label>
                <input
                  value={personBName}
                  onChange={(e) => setPersonBName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Renda Mensal (R$)</label>
                <input
                  type="number"
                  min={0}
                  value={incomeB}
                  onChange={(e) => setIncomeB(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Total Desp. Casa</label>
                <input
                  type="number"
                  min={0}
                  value={sharedExpense}
                  onChange={(e) => setSharedExpense(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">{personAName} pagou</label>
                <input
                  type="number"
                  min={0}
                  value={paidByA}
                  onChange={(e) => setPaidByA(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">{personBName} pagou</label>
                <input
                  type="number"
                  min={0}
                  value={paidByB}
                  onChange={(e) => setPaidByB(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </Card>

          <Card className="flex flex-col justify-between space-y-4">
            <div className="space-y-3 text-xs">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Acerto Líquido do Mês
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">
                    Parte de {personAName} ({coupleCalc.shareAPct.toFixed(1)}%)
                  </p>
                  <p className="font-mono-num text-lg font-extrabold text-violet-500 mt-1">
                    {formatBRL(coupleCalc.idealA)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Pagou: {formatBRL(paidByA)}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">
                    Parte de {personBName} ({coupleCalc.shareBPct.toFixed(1)}%)
                  </p>
                  <p className="font-mono-num text-lg font-extrabold text-blue-500 mt-1">
                    {formatBRL(coupleCalc.idealB)}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Pagou: {formatBRL(paidByB)}</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center">
              {Math.abs(coupleCalc.balanceA) < 1 ? (
                <p className="text-sm font-bold text-emerald-500">Contas 100% acertadas! Nenhum Pix necessário ✓</p>
              ) : coupleCalc.balanceA > 0 ? (
                <p className="text-sm font-bold text-emerald-500">
                  {personBName} deve transferir <span className="font-mono-num">{formatBRL(coupleCalc.balanceA)}</span> para {personAName}
                </p>
              ) : (
                <p className="text-sm font-bold text-emerald-500">
                  {personAName} deve transferir <span className="font-mono-num">{formatBRL(Math.abs(coupleCalc.balanceA))}</span> para {personBName}
                </p>
              )}
            </div>
          </Card>
        </div>
      )}
      {/* Modal Resumo da Categoria acionado pelos botões dos Insights */}
      <CategoryDetailModal
        category={detailCategory}
        initialMonth={activeInsightMonth}
        personalTxs={personalTxs}
        accounts={accounts}
        budgets={budgets}
        privacyMode={privacyMode}
        onClose={() => setDetailCategory(null)}
      />
    </div>
  );
};
