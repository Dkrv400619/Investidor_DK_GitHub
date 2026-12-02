import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Landmark,
  TrendingUp,
  TrendingDown,
  Wallet,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  ShieldCheck,
  Award,
  Gauge,
  Percent,
  CreditCard,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  computeAccountBalance,
  computeFinancialHealthScore,
  getEffectiveOutflowCategory,
  isBudgetOrCategoryOutflow,
  type BankAccount,
  type CategoryBudget,
  type DebtItem,
  type PersonalTransaction,
} from '../../types/personalFinance';
import { formatBRL } from '../../utils/finance';
import { getAccountVisual, getCategoryVisual } from '../../utils/categoryVisuals';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';
import { ChartErrorBoundary } from '../ui/ErrorBoundary';
import { CategoryDetailModal } from '../modals/CategoryDetailModal';
import { AccountDetailModal } from '../modals/AccountDetailModal';

interface PersonalDashboardViewProps {
  accounts: BankAccount[];
  personalTxs: PersonalTransaction[];
  budgets: CategoryBudget[];
  debts: DebtItem[];
  investmentsTotalBrl: number;
  privacyMode: boolean;
  onToggleTxStatus: (id: string) => void;
  onNavigate: (tab: 'pf-transacoes' | 'pf-orcamentos' | 'pf-dividas' | 'pf-contas') => void;
  onDrillDown: (filter: { category?: string; accountId?: string; month?: string }) => void;
}

const MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const PersonalDashboardView: React.FC<PersonalDashboardViewProps> = ({
  accounts,
  personalTxs,
  budgets,
  debts,
  investmentsTotalBrl,
  privacyMode,
  onToggleTxStatus,
  onNavigate,
  onDrillDown: _onDrillDown,
}) => {
  // Elegant Month & Year selector state (always starts on real current month/year)
  const now = new Date();
  const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [viewAll, setViewAll] = useState(false);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(now.getMonth());
  const [scoreExpanded, setScoreExpanded] = useState(false);
  const [detailCategory, setDetailCategory] = useState<string | null>(null);
  const [detailAccount, setDetailAccount] = useState<BankAccount | null>(null);

  const selectedYm = `${selectedYear}-${String(selectedMonthIdx + 1).padStart(2, '0')}`;

  const availableYears = useMemo(() => {
    const s = new Set<number>([2026, 2027]);
    for (const t of personalTxs) {
      const y = Number(t.date.slice(0, 4));
      if (y) s.add(y);
    }
    return Array.from(s).sort();
  }, [personalTxs]);

  const handlePrevMonth = () => {
    setViewAll(false);
    if (selectedMonthIdx === 0) {
      setSelectedMonthIdx(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonthIdx((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setViewAll(false);
    if (selectedMonthIdx === 11) {
      setSelectedMonthIdx(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonthIdx((m) => m + 1);
    }
  };

  const scopedTxs = useMemo(
    () =>
      viewAll
        ? personalTxs
        : personalTxs.filter((t) => t.date.startsWith(selectedYm)),
    [personalTxs, viewAll, selectedYm]
  );

  // Per-account balances
  const accountsWithBalance = useMemo(() => {
    const list = accounts.map((acc) => ({
      account: acc,
      balance: computeAccountBalance(acc, personalTxs),
    }));
    const total = list.reduce((s, a) => s + a.balance, 0);
    return { list, total };
  }, [accounts, personalTxs]);

  // Core KPIs + "Quanto Posso Gastar"
  const metrics = useMemo(() => {
    const totalCash = accountsWithBalance.total;
    const incomePaid = scopedTxs
      .filter((t) => t.type === 'RECEITA' && t.status === 'PAGO')
      .reduce((s, t) => s + t.amount, 0);
    const expensePaid = scopedTxs
      .filter((t) => t.type === 'DESPESA' && t.status === 'PAGO')
      .reduce((s, t) => s + t.amount, 0);
    const expensePending = scopedTxs
      .filter((t) => t.type === 'DESPESA' && t.status === 'PENDENTE')
      .reduce((s, t) => s + t.amount, 0);

    const periodNet = incomePaid - expensePaid;
    const totalDebtRemaining = debts.reduce(
      (s, d) => s + Math.max(0, d.originalAmount - d.paidAmount),
      0
    );

    const totalBudgetLimit = budgets.reduce((s, b) => s + b.monthlyLimit, 0);
    const budgetRemaining = totalBudgetLimit - expensePaid;

    // Quanto posso gastar = Saldo disponível em contas menos contas previstas do período (ou saldo restante do orçamento)
    const freeCashAfterBills = totalCash - expensePending;
    const safeToSpend = Math.max(0, Math.min(freeCashAfterBills, Math.max(0, budgetRemaining)));
    const daysRemainingInMonth = Math.max(1, 30 - new Date().getDate() + 1);
    const dailyAllowance = safeToSpend / daysRemainingInMonth;

    const globalNetWorth = totalCash + investmentsTotalBrl - totalDebtRemaining;

    // 1. Cartão de Crédito: Fatura a vencer / limite comprometido
    const totalCreditLimit = accounts.reduce((s, a) => s + (a.creditCard?.limit ?? 0), 0) || 3500;
    const creditPendingTotal = personalTxs
      .filter(
        (t) =>
          t.type === 'DESPESA' &&
          t.paymentMethod === 'Cartão de Crédito' &&
          t.status === 'PENDENTE'
      )
      .reduce((s, t) => s + t.amount, 0);
    const creditNextInvoice = scopedTxs
      .filter(
        (t) =>
          t.type === 'DESPESA' &&
          t.paymentMethod === 'Cartão de Crédito' &&
          t.status === 'PENDENTE'
      )
      .reduce((s, t) => s + t.amount, 0);
    const creditUsagePct = totalCreditLimit > 0 ? (creditPendingTotal / totalCreditLimit) * 100 : 0;
    const realFreeBalance = totalCash - creditNextInvoice - expensePending;

    // 2. Taxa de Poupança (Savings Rate) no mês atual vs. mês anterior
    const savingsRatePct =
      incomePaid > 0 ? ((incomePaid - expensePaid) / incomePaid) * 100 : 0;
    const prevDate = new Date(selectedYear, selectedMonthIdx - 1, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevTxs = personalTxs.filter((t) => t.date.startsWith(prevYm) && t.status === 'PAGO');
    const prevIncome = prevTxs.filter((t) => t.type === 'RECEITA').reduce((s, t) => s + t.amount, 0);
    const prevExpense = prevTxs.filter((t) => t.type === 'DESPESA').reduce((s, t) => s + t.amount, 0);
    const prevSavingsRate = prevIncome > 0 ? ((prevIncome - prevExpense) / prevIncome) * 100 : null;
    const lifestyleInflationWarning =
      prevSavingsRate !== null &&
      incomePaid > prevIncome &&
      savingsRatePct < prevSavingsRate - 2;

    // 3. Termômetro de Independência (Runway Pessoal = Investimentos / Média de despesas 6m)
    const expByMonth = new Map<string, number>();
    for (const t of personalTxs) {
      if (t.type === 'DESPESA' && t.status === 'PAGO') {
        const ym = t.date.slice(0, 7);
        expByMonth.set(ym, (expByMonth.get(ym) ?? 0) + t.amount);
      }
    }
    const recent6 = Array.from(expByMonth.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 6)
      .map(([, v]) => v);
    const avgMonthlyExpense6m =
      recent6.length > 0 ? recent6.reduce((a, b) => a + b, 0) / recent6.length : 1;
    const runwayMonths =
      avgMonthlyExpense6m > 0 ? (investmentsTotalBrl + Math.max(0, totalCash)) / avgMonthlyExpense6m : 0;

    // 4. Score de Saúde Financeira (0 a 1000)
    const budgetUsagePct = totalBudgetLimit > 0 ? (expensePaid / totalBudgetLimit) * 100 : 0;
    const debtToNetWorthPct =
      globalNetWorth > 0 ? (totalDebtRemaining / globalNetWorth) * 100 : totalDebtRemaining > 0 ? 100 : 0;
    const healthScore = computeFinancialHealthScore({
      runwayMonths,
      savingsRatePct: Math.max(0, savingsRatePct),
      creditUsagePct,
      creditLimit: totalCreditLimit,
      budgetUsagePct,
      debtToNetWorthPct,
    });

    return {
      totalCash,
      incomePaid,
      expensePaid,
      expensePending,
      periodNet,
      totalDebtRemaining,
      totalBudgetLimit,
      budgetRemaining,
      freeCashAfterBills,
      safeToSpend,
      dailyAllowance,
      daysRemainingInMonth,
      globalNetWorth,
      totalCreditLimit,
      creditPendingTotal,
      creditNextInvoice,
      creditUsagePct,
      realFreeBalance,
      savingsRatePct,
      prevSavingsRate,
      lifestyleInflationWarning,
      avgMonthlyExpense6m,
      runwayMonths,
      healthScore,
    };
  }, [
    accounts,
    accountsWithBalance.total,
    personalTxs,
    scopedTxs,
    debts,
    budgets,
    investmentsTotalBrl,
    selectedYear,
    selectedMonthIdx,
  ]);

  // Category Distribution Data (for the 3 charts!)
  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of scopedTxs) {
      if (isBudgetOrCategoryOutflow(t, accounts) && t.status === 'PAGO') {
        const cat = getEffectiveOutflowCategory(t, accounts);
        map.set(cat, (map.get(cat) ?? 0) + t.amount);
      }
    }
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0);
    return Array.from(map.entries())
      .map(([name, value]) => ({
        name,
        shortName: name.length > 12 ? `${name.slice(0, 11)}…` : name,
        value: Number(value.toFixed(2)),
        pct: total > 0 ? Number(((value / total) * 100).toFixed(1)) : 0,
        color: getCategoryVisual(name).color,
      }))
      .sort((a, b) => b.value - a.value);
  }, [scopedTxs, accounts]);

  // Cashflow Monthly Chart (Receitas, Despesas e Saldo Líquido)
  const cashflowMonthly = useMemo(() => {
    const map = new Map<string, { month: string; receitas: number; despesas: number; saldo: number }>();
    for (const t of personalTxs) {
      if (t.status !== 'PAGO') continue;
      if (t.type !== 'RECEITA' && t.type !== 'DESPESA') continue;
      const ym = t.date.slice(0, 7);
      const cur = map.get(ym) ?? { month: ym, receitas: 0, despesas: 0, saldo: 0 };
      if (t.type === 'RECEITA') cur.receitas += t.amount;
      if (t.type === 'DESPESA') cur.despesas += t.amount;
      cur.saldo = cur.receitas - cur.despesas;
      map.set(ym, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        month: item.month,
        receitas: Number(item.receitas.toFixed(2)),
        despesas: Number(item.despesas.toFixed(2)),
        saldo: Number(item.saldo.toFixed(2)),
      }));
  }, [personalTxs]);

  // Budget Progress for selected period
  const budgetProgress = useMemo(() => {
    const activeYm = viewAll ? currentYm : selectedYm;
    const monthExpenses = personalTxs.filter(
      (t) => isBudgetOrCategoryOutflow(t, accounts) && t.status === 'PAGO' && t.date.startsWith(activeYm)
    );
    const items = budgets.map((b) => {
      const spent = monthExpenses
        .filter((t) => getEffectiveOutflowCategory(t, accounts).toLowerCase() === b.category.toLowerCase())
        .reduce((s, t) => s + t.amount, 0);
      const pct = b.monthlyLimit > 0 ? (spent / b.monthlyLimit) * 100 : 0;
      return { ...b, spent, remaining: b.monthlyLimit - spent, pct };
    });
    const totalLimit = items.reduce((s, i) => s + i.monthlyLimit, 0);
    const totalSpent = items.reduce((s, i) => s + i.spent, 0);
    const globalPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;
    return { activeYm, items: items.sort((a, b) => b.pct - a.pct), totalLimit, totalSpent, globalPct };
  }, [budgets, personalTxs, viewAll, selectedYm, accounts]);

  // Upcoming pending bills in period
  const pendingBills = useMemo(
    () =>
      scopedTxs
        .filter((t) => t.status === 'PENDENTE' && t.type === 'DESPESA')
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5),
    [scopedTxs]
  );

  return (
    <div className="space-y-6">
      {/* 1. SELETOR ELEGANTE DE MÊS E ANO NO TOPO */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-violet-500/20 border border-violet-500/25 flex items-center justify-center text-violet-500">
            <Calendar className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Período de Análise
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {viewAll
                ? 'Histórico Completo (Todos os Meses)'
                : `${MONTHS_FULL[selectedMonthIdx]} de ${selectedYear}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] p-1">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#1E2536] transition-colors"
              title="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <select
              value={selectedMonthIdx}
              onChange={(e) => {
                setViewAll(false);
                setSelectedMonthIdx(Number(e.target.value));
              }}
              className="bg-transparent px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
            >
              {MONTHS_FULL.map((m, idx) => (
                <option key={m} value={idx} className="bg-white dark:bg-[#131722]">
                  {m}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => {
                setViewAll(false);
                setSelectedYear(Number(e.target.value));
              }}
              className="bg-transparent px-2 py-1 text-xs font-mono-num font-bold text-violet-600 dark:text-violet-400 focus:outline-none cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y} className="bg-white dark:bg-[#131722]">
                  {y}
                </option>
              ))}
            </select>

            <button
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#1E2536] transition-colors"
              title="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={() => setViewAll((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
              viewAll
                ? 'bg-violet-600 text-white border-violet-500 shadow-sm'
                : 'border-slate-200 dark:border-[#1E2536] bg-slate-50 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:border-violet-500/40'
            }`}
          >
            {viewAll ? 'Vendo Tudo ✓' : 'Ver Tudo'}
          </button>
        </div>
      </div>

      {/* 2. SALDO GERAL DE CONTAS + QUANTO POSSO GASTAR */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Saldo Geral de Contas (Hero) */}
        <Card className="xl:col-span-2 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-500 uppercase tracking-wider">
                <Landmark className="h-3.5 w-3.5" /> Saldo Geral de Contas
                <InfoTooltip
                  title="Saldo Geral de Contas"
                  text="Soma o saldo efetivado de todas as suas contas bancárias, poupança e caixa de corretora. O Patrimônio Global soma seus investimentos e subtrai suas dívidas."
                />
              </span>
              <div className="mt-2">
                <MoneyValue
                  value={formatBRL(metrics.totalCash)}
                  privacyMode={privacyMode}
                  className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white"
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Patrimônio Global (+ Investimentos − Dívidas):{' '}
                <MoneyValue
                  value={formatBRL(metrics.globalNetWorth)}
                  privacyMode={privacyMode}
                  className="font-bold text-violet-500"
                />
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:min-w-[320px]">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" /> Receitas
                </p>
                <MoneyValue
                  value={formatBRL(metrics.incomePaid, true)}
                  privacyMode={privacyMode}
                  className="text-sm font-bold text-emerald-500 mt-1"
                />
              </div>
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                <p className="text-[10px] text-rose-500 font-semibold flex items-center gap-1">
                  <TrendingDown className="h-3 w-3" /> Despesas
                </p>
                <MoneyValue
                  value={formatBRL(metrics.expensePaid, true)}
                  privacyMode={privacyMode}
                  className="text-sm font-bold text-rose-500 mt-1"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                <p className="text-[10px] text-slate-500 font-semibold">Saldo Mês</p>
                <MoneyValue
                  value={`${metrics.periodNet >= 0 ? '+' : ''}${formatBRL(metrics.periodNet, true)}`}
                  privacyMode={privacyMode}
                  className={`text-sm font-bold mt-1 ${
                    metrics.periodNet >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* 3. RESUMO DAS CONTAS (INLINE GRID) */}
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#1E2536]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Resumo das Contas ({accountsWithBalance.list.length})
              </span>
              <button
                onClick={() => onNavigate('pf-contas')}
                className="text-[11px] font-semibold text-violet-500 hover:underline inline-flex items-center gap-0.5"
              >
                Transferir / Gerenciar <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {accountsWithBalance.list.map(({ account, balance }) => (
                <div
                  key={account.id}
                  onClick={() => setDetailAccount(account)}
                  title={`Ver resumo e extrato de ${account.name}`}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] hover:border-violet-500/50 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    {(() => {
                      const accVis = getAccountVisual(account);
                      const AccIcon = accVis.Icon;
                      return (
                        <span
                          className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${accVis.color}22`,
                            color: accVis.color,
                          }}
                        >
                          <AccIcon className="h-3 w-3" />
                        </span>
                      );
                    })()}
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
                      {account.name}
                    </span>
                  </div>
                  <MoneyValue
                    value={formatBRL(balance)}
                    privacyMode={privacyMode}
                    className={`text-xs font-extrabold block ${
                      balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'
                    }`}
                  />
                  <span className="text-[9px] text-slate-400">
                    {account.type === 'CORRETORA'
                      ? 'Corretora'
                      : account.type === 'POUPANCA'
                      ? 'Poupança'
                      : 'Conta'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Card "Quanto Posso Gastar" */}
        <Card className="border-emerald-500/30 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                <Sparkles className="h-3.5 w-3.5" /> Quanto Posso Gastar
                <InfoTooltip
                  title="Quanto Posso Gastar"
                  text="Calcula o limite seguro de gasto restante no mês considerando o menor valor entre seu saldo livre após contas previstas e o saldo restante do seu orçamento mensal."
                />
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
            </div>

            <div className="mt-3">
              <MoneyValue
                value={formatBRL(metrics.safeToSpend)}
                privacyMode={privacyMode}
                className={`text-3xl font-extrabold ${
                  metrics.safeToSpend > 0 ? 'text-emerald-500' : 'text-rose-500'
                }`}
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Média segura:{' '}
                <MoneyValue
                  value={`${formatBRL(metrics.dailyAllowance)}/dia`}
                  privacyMode={privacyMode}
                  className="font-bold text-slate-800 dark:text-slate-200"
                />{' '}
                ({metrics.daysRemainingInMonth}d restantes)
              </p>
            </div>

            <div className="mt-4 space-y-2 text-xs pt-3 border-t border-slate-200 dark:border-[#1E2536]">
              <div className="flex justify-between">
                <span className="text-slate-500">Saldo em contas:</span>
                <MoneyValue value={formatBRL(metrics.totalCash)} privacyMode={privacyMode} className="font-semibold text-slate-900 dark:text-white" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Contas previstas ({viewAll ? 'todas' : selectedYm}):</span>
                <MoneyValue value={`-${formatBRL(metrics.expensePending)}`} privacyMode={privacyMode} className="font-semibold text-amber-500" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Saldo restante do orçamento:</span>
                <MoneyValue
                  value={formatBRL(metrics.budgetRemaining)}
                  privacyMode={privacyMode}
                  className={`font-semibold ${
                    metrics.budgetRemaining >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Wallet className="h-4 w-4 text-violet-500 shrink-0" />
            <span>
              Considera seu saldo real descontando parcelas previstas e seu teto de orçamento.
            </span>
          </div>
        </Card>
      </div>

      {/* 3B. MÉTRICAS DE INTELIGÊNCIA FINANCEIRA: SAVINGS RATE, RUNWAY, CARTÃO & SCORE 0-1000 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Taxa de Poupança (Savings Rate) */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
              Taxa de Poupança (Savings Rate)
              <InfoTooltip
                title="Taxa de Poupança"
                text="Fórmula: (Receitas − Despesas) ÷ Receitas. Mede qual percentual da sua renda líquida você conseguiu guardar no mês. A meta recomendada para enriquecer com consistência é ≥ 20%."
              />
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <Percent className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`font-mono-num text-2xl font-extrabold mt-2.5 ${
              metrics.savingsRatePct >= 20
                ? 'text-emerald-500'
                : metrics.savingsRatePct >= 10
                ? 'text-amber-500'
                : 'text-rose-500'
            }`}
          >
            {metrics.incomePaid > 0 ? `${metrics.savingsRatePct.toFixed(1)}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {metrics.lifestyleInflationWarning
              ? '⚠ Sua renda subiu, mas o padrão de gastos subiu junto!'
              : metrics.prevSavingsRate !== null
              ? `Mês anterior: ${metrics.prevSavingsRate.toFixed(1)}% · Meta ideal: ≥ 20%`
              : 'Meta recomendada: guardar ≥ 20% da renda'}
          </p>
        </Card>

        {/* Termômetro de Independência (Runway Pessoal) */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
              Termômetro de Autonomia (Runway)
              <InfoTooltip
                title="Runway Pessoal (Autonomia)"
                text="Divide seu patrimônio líquido (investimentos + caixa) pela média de despesas dos últimos 6 meses. Indica quantos meses você consegue manter seu padrão de vida sem nova renda."
              />
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <Gauge className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-2xl font-extrabold text-blue-500 mt-2.5">
            {metrics.runwayMonths.toFixed(1)} meses
          </p>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden mt-2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500"
              style={{ width: `${Math.min(100, (metrics.runwayMonths / 12) * 100)}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 mt-1">
            Custo médio 6m: <MoneyValue value={formatBRL(metrics.avgMonthlyExpense6m)} privacyMode={privacyMode} />/mês
          </p>
        </Card>

        {/* Saldo Livre Real & Limite Cartão */}
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
              Saldo Livre Real (pós-fatura)
              <InfoTooltip
                title="Saldo Livre Real"
                text="Seu saldo atual em contas descontando as faturas de cartão de crédito que vão vencer e as contas previstas do período. Evita a falsa sensação de dinheiro sobrando."
              />
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(metrics.realFreeBalance)}
            privacyMode={privacyMode}
            className={`text-2xl font-extrabold mt-2.5 ${
              metrics.realFreeBalance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'
            }`}
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Cartão comprometido:{' '}
            <strong className="font-mono-num text-violet-500">
              {metrics.creditUsagePct.toFixed(0)}%
            </strong>{' '}
            (<MoneyValue value={formatBRL(metrics.creditPendingTotal, true)} privacyMode={privacyMode} />)
          </p>
        </Card>

        {/* Score de Saúde Financeira (0 a 1000) */}
        <Card
          hover
          className="cursor-pointer"
        >
          <div
            onClick={() => setScoreExpanded((s) => !s)}
            className="flex flex-col justify-between h-full"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center">
                Score de Saúde Financeira
                <InfoTooltip
                  title="Score Financeiro (0 a 1000)"
                  text="Pontuação dinâmica baseada em 5 pilares: Reserva/Autonomia (300 pts), Taxa de Poupança (250 pts), Uso do Cartão (200 pts), Disciplina de Orçamento (150 pts) e Endividamento (100 pts)."
                />
              </span>
              <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
                <Award className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-2.5">
              <span
                className="font-mono-num text-2xl font-extrabold"
                style={{ color: metrics.healthScore.color }}
              >
                {metrics.healthScore.score}
              </span>
              <span className="text-xs text-slate-400 font-mono-num">/ 1000</span>
              <span
                className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${metrics.healthScore.color}20`,
                  color: metrics.healthScore.color,
                }}
              >
                {metrics.healthScore.level}
              </span>
            </div>
            <p className="text-[11px] text-violet-500 font-semibold mt-1.5 inline-flex items-center gap-1">
              {scoreExpanded ? 'Ocultar diagnóstico' : 'Ver diagnóstico e dicas'}
              {scoreExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </p>
          </div>
        </Card>
      </div>

      {/* Expandable Financial Health Score Diagnostic */}
      {scoreExpanded && (
        <Card className="border-violet-500/30 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-500" />
                Diagnóstico do Score ({metrics.healthScore.score}/1000 — {metrics.healthScore.level})
              </h3>
              <p className="text-xs text-slate-400">
                Ações objetivas para subir de nível na sua saúde financeira
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {metrics.healthScore.criteria.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{c.label}</span>
                  <span
                    className={`font-mono-num font-bold shrink-0 ${
                      c.status === 'ok'
                        ? 'text-emerald-500'
                        : c.status === 'warn'
                        ? 'text-amber-500'
                        : 'text-rose-500'
                    }`}
                  >
                    +{c.points}/{c.maxPoints}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      c.status === 'ok'
                        ? 'bg-emerald-500'
                        : c.status === 'warn'
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${(c.points / c.maxPoints) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {c.tip}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 4. DISTRIBUIÇÃO DE GASTOS POR CATEGORIA — 3 GRÁFICOS */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Distribuição de Gastos por Categoria
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              3 visões complementares: Proporção (Rosca), Ranking em R$ (Barras) e Perfil de Consumo (Radar) · Clique em uma categoria para ver as transações
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Gráfico 1: Rosca (Donut) */}
          <Card>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              1. Proporção por Categoria
            </h3>
            <p className="text-[11px] text-slate-400 mb-3">Participação % no total gasto</p>
            {categoryData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                Sem despesas efetivadas neste período.
              </div>
            ) : (
              <>
                <ChartErrorBoundary title="Erro no gráfico de Pizza">
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={46}
                        outerRadius={72}
                        paddingAngle={2}
                        dataKey="value"
                        stroke="none"
                        className="cursor-pointer"
                        onClick={(entry) => {
                          if (entry?.name) {
                            setDetailCategory(entry.name);
                          }
                        }}
                      >
                        {categoryData.map((e) => (
                          <Cell key={e.name} fill={e.color} className="cursor-pointer" />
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
                        formatter={(v: number) => [
                          privacyMode ? 'R$ ••••••' : formatBRL(v),
                          'Gasto',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                </ChartErrorBoundary>
                <div className="space-y-1 mt-2 max-h-32 overflow-y-auto pr-1">
                  {categoryData.slice(0, 5).map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setDetailCategory(c.name)}
                      className="w-full flex items-center justify-between text-xs px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2536]/60 cursor-pointer transition-colors"
                      title={`Ver resumo e transações de ${c.name}`}
                    >
                      <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300 truncate">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white shrink-0">
                        {c.pct}%
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* Gráfico 2: Barras Horizontais (Ranking em R$) */}
          <Card>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              2. Ranking de Gastos (R$)
            </h3>
            <p className="text-[11px] text-slate-400 mb-3">Top categorias por volume financeiro</p>
            {categoryData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400">
                Sem despesas efetivadas neste período.
              </div>
            ) : (
              <ChartErrorBoundary title="Erro no gráfico de Barras">
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryData.slice(0, 7)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => (privacyMode ? '••' : formatBRL(v, true))}
                    />
                    <YAxis
                      type="category"
                      dataKey="shortName"
                      tick={{ fill: '#94A3B8', fontSize: 10 }}
                      width={82}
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
                      formatter={(v: number) => [
                        privacyMode ? 'R$ ••••••' : formatBRL(v),
                        'Total',
                      ]}
                    />
                    <Bar
                      dataKey="value"
                      radius={[0, 6, 6, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const cat = (entry as { name?: string })?.name;
                        if (cat) {
                          setDetailCategory(cat);
                        }
                      }}
                    >
                      {categoryData.slice(0, 7).map((entry) => (
                        <Cell key={entry.name} fill={entry.color} className="cursor-pointer" />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              </ChartErrorBoundary>
            )}
          </Card>

          {/* Gráfico 3: Radar de Perfil de Consumo */}
          <Card>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
              3. Radar de Consumo
            </h3>
            <p className="text-[11px] text-slate-400 mb-3">Concentração das 6 principais categorias</p>
            {categoryData.length < 3 ? (
              <div className="h-56 flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Adicione despesas em pelo menos 3 categorias para visualizar o radar de consumo.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="72%" data={categoryData.slice(0, 6)}>
                    <PolarGrid stroke="rgba(148,163,184,0.2)" />
                    <PolarAngleAxis dataKey="shortName" tick={{ fill: '#94A3B8', fontSize: 10 }} />
                    <PolarRadiusAxis tick={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131722',
                        border: '1px solid #1E2536',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v: number) => [
                        privacyMode ? 'R$ ••••••' : formatBRL(v),
                        'Gasto',
                      ]}
                    />
                    <Radar
                      name="Gastos"
                      dataKey="value"
                      stroke="#8B5CF6"
                      fill="#8B5CF6"
                      fillOpacity={0.35}
                      strokeWidth={2}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* 5. FLUXO DE CAIXA + 6. PROGRESSO DOS ORÇAMENTOS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Fluxo de Caixa (Barras Receitas/Despesas + Linha de Saldo) */}
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Fluxo de Caixa Mensal
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Receitas (verde), Despesas (rosa) e Saldo Líquido (linha violeta)
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={cashflowMonthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
                  width={62}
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
                    n === 'receitas' ? 'Receitas' : n === 'despesas' ? 'Despesas' : 'Saldo Líquido',
                  ]}
                />
                <Bar dataKey="receitas" fill="#10B981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="despesas" fill="#F43F5E" radius={[5, 5, 0, 0]} />
                <Line type="monotone" dataKey="saldo" stroke="#8B5CF6" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Progresso dos Orçamentos + Próximas Contas */}
        <Card className="flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Progresso dos Orçamentos
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Competência {budgetProgress.activeYm} ({budgetProgress.globalPct.toFixed(0)}% usado)
                </p>
              </div>
              <button
                onClick={() => onNavigate('pf-orcamentos')}
                className="text-xs font-semibold text-violet-500 hover:underline inline-flex items-center"
              >
                Ajustar <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Global Budget Bar */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] mb-3.5">
              <div className="flex justify-between text-xs font-mono-num mb-1.5">
                <span className="font-bold text-slate-900 dark:text-white">
                  <MoneyValue value={formatBRL(budgetProgress.totalSpent)} privacyMode={privacyMode} />
                </span>
                <span className="text-slate-400">
                  Teto: {formatBRL(budgetProgress.totalLimit)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    budgetProgress.globalPct > 100
                      ? 'bg-rose-500'
                      : budgetProgress.globalPct >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, budgetProgress.globalPct)}%` }}
                />
              </div>
            </div>

            {/* Per-category bars */}
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {budgetProgress.items.map((b) => {
                const over = b.pct > 100;
                const warn = b.pct >= 80 && !over;
                return (
                  <div
                    key={b.id}
                    onClick={() => setDetailCategory(b.category)}
                    title={`Ver resumo e transações de ${b.category}`}
                    className="space-y-1 text-xs p-1.5 -mx-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-[#0E121B] cursor-pointer transition-colors"
                  >
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        {over ? (
                          <AlertTriangle className="h-3 w-3 text-rose-500" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        )}
                        {b.category}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-500">
                        <MoneyValue value={formatBRL(b.spent)} privacyMode={privacyMode} /> / {formatBRL(b.monthlyLimit)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, b.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {pendingBills.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-[#1E2536]">
              <p className="text-[11px] font-bold text-amber-500 mb-2 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Contas Previstas no Período ({pendingBills.length})
              </p>
              <div className="space-y-1.5">
                {pendingBills.slice(0, 3).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between text-[11px] p-2 rounded-lg bg-slate-50 dark:bg-[#0E121B]"
                  >
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      {tx.description} ({tx.date.slice(5)})
                    </span>
                    <button
                      onClick={() => onToggleTxStatus(tx.id)}
                      className="font-mono-num font-bold text-rose-500 hover:text-emerald-500 shrink-0 ml-2"
                      title="Clique para marcar como Pago"
                    >
                      {formatBRL(tx.amount)} ✓
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Modal Resumo da Categoria (Subcategorias + Transações do Mês) */}
      <CategoryDetailModal
        category={detailCategory}
        initialMonth={viewAll ? 'ALL' : selectedYm}
        personalTxs={personalTxs}
        accounts={accounts}
        budgets={budgets}
        privacyMode={privacyMode}
        onClose={() => setDetailCategory(null)}
      />

      {/* Modal Resumo da Conta (Entradas, Saídas, Categorias + Extrato) */}
      <AccountDetailModal
        account={detailAccount}
        initialMonth={viewAll ? 'ALL' : selectedYm}
        personalTxs={personalTxs}
        accounts={accounts}
        privacyMode={privacyMode}
        onClose={() => setDetailAccount(null)}
      />
    </div>
  );
};
