import React, { useEffect, useMemo, useState } from 'react';
import {
  Landmark,
  ArrowLeftRight,
  TrendingUp,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Send,
  Upload,
  CalendarDays,
  ListOrdered,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  CheckSquare,
  Square,
  Tag,
  QrCode,
  CreditCard,
  Hash,
  Pencil,
  Repeat,
  RefreshCw,
  Layers,
  Palette,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SUBCATEGORIES_BY_CATEGORY,
  computeAccountBalance,
  isInvestmentAccount,
  type AccountType,
  type BankAccount,
  type PersonalTransaction,
} from '../../types/personalFinance';
import {
  COLOR_PALETTE,
  getAccountVisual,
  getCategoryVisual,
  setCustomCategoryColor,
} from '../../utils/categoryVisuals';
import type { Asset, Portfolio } from '../../types/investments';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { useDialog } from '../ui/DialogProvider';
import { type AutocompleteOption } from '../ui/AutocompleteInput';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { PersonalTxModal } from '../modals/PersonalTxModal';
import { AddPersonalTxModal } from '../modals/AddPersonalTxModal';
import { NfceSplitModal } from '../modals/NfceSplitModal';
import { EditAccountModal } from '../modals/EditAccountModal';
import { CsvImportModal } from '../modals/CsvImportModal';
import { CategoryDetailModal } from '../modals/CategoryDetailModal';
import { AccountDetailModal } from '../modals/AccountDetailModal';

export interface TxFilterPreset {
  category?: string;
  accountId?: string;
  month?: string; // YYYY-MM or 'ALL'
  nonce: number;
}

interface PersonalFinanceViewProps {
  initialSubTab?: 'cashflow' | 'calendar' | 'transfers' | 'accounts';
  filterPreset?: TxFilterPreset | null;
  openAddNonce?: number;
  onConsumeOpenAdd?: () => void;
  accounts: BankAccount[];
  personalTxs: PersonalTransaction[];
  assets: Asset[];
  portfolios: Portfolio[];
  investmentsTotalBrl: number;
  privacyMode: boolean;
  onAddAccount: (acc: Omit<BankAccount, 'id'>) => void;
  onUpdateAccount: (acc: BankAccount) => void;
  onDeleteAccount: (id: string) => void;
  onAddPersonalTx: (tx: Omit<PersonalTransaction, 'id'>) => void;
  onAddMultiplePersonalTxs: (txs: Omit<PersonalTransaction, 'id'>[]) => void;
  onUpdatePersonalTx: (tx: PersonalTransaction) => void;
  onDeletePersonalTx: (id: string) => void;
  onBulkDeletePersonalTxs: (ids: string[]) => void;
  onBulkUpdatePersonalTxs: (
    ids: string[],
    patch: Partial<Pick<PersonalTransaction, 'category' | 'subcategory' | 'accountId' | 'status'>>
  ) => void;
  onTogglePersonalTxStatus: (id: string) => void;
  onImportFinancyCsv: (data: { accounts: BankAccount[]; transactions: PersonalTransaction[] }) => void;
  onTransferToInvestment: (params: {
    accountId: string;
    portfolioId: string;
    ticker: string;
    quantity: number;
    unitPrice: number;
    date: string;
    direction: 'APORTE' | 'RESGATE';
  }) => void;
}

const ACC_COLORS = COLOR_PALETTE;
const MONTHS_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function formatDayHeader(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAYS[dt.getDay()];
  return `${wd}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export const PersonalFinanceView: React.FC<PersonalFinanceViewProps> = ({
  initialSubTab = 'cashflow',
  filterPreset,
  openAddNonce,
  onConsumeOpenAdd,
  accounts,
  personalTxs,
  assets,
  portfolios,
  privacyMode,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onAddPersonalTx,
  onAddMultiplePersonalTxs,
  onUpdatePersonalTx,
  onDeletePersonalTx,
  onBulkDeletePersonalTxs,
  onBulkUpdatePersonalTxs,
  onTogglePersonalTxStatus,
  onImportFinancyCsv,
  onTransferToInvestment,
}) => {
  const { confirm } = useDialog();
  const [subTab, setSubTab] = useState<'cashflow' | 'calendar' | 'transfers' | 'accounts' | 'categories'>(initialSubTab);

  // Persisted Category -> Subcategories Catalog (pre-populated + editable)
  const [customCatalog, setCustomCatalog] = useLocalStorage<Record<string, string[]>>(
    'dk_custom_cat_catalog_v1',
    SUBCATEGORIES_BY_CATEGORY
  );
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_PALETTE[0].hex);
  const [editingColorCat, setEditingColorCat] = useState<string | null>(null);
  const [, setCatColorVersion] = useState(0);
  const [newSubCatParent, setNewSubCatParent] = useState('Alimentação');
  const [newSubCatName, setNewSubCatName] = useState('');

  // Dynamic current month/year defaults
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();
  const currentYm = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}`;
  const currentMonthLastDay = new Date(currentYear, currentMonthIdx + 1, 0).getDate();

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<
    'ALL' | 'RECEITA' | 'DESPESA' | 'TRANSFERENCIA' | 'INVESTIMENTO'
  >('ALL');
  const [periodMode, setPeriodMode] = useState<'MONTH' | 'LAST_30' | 'YEAR' | 'CUSTOM' | 'ALL'>('MONTH');
  const [monthFilter, setMonthFilter] = useState<string>(currentYm);
  const [yearFilter, setYearFilter] = useState<string>(String(currentYear));
  const [dateFrom, setDateFrom] = useState<string>(`${currentYm}-01`);
  const [dateTo, setDateTo] = useState<string>(
    `${currentYm}-${String(currentMonthLastDay).padStart(2, '0')}`
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAGO' | 'PENDENTE'>('ALL');
  const [accountFilter, setAccountFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [subcategoryFilter, setSubcategoryFilter] = useState<string>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');

  // Add, CSV & NFC-e/OFX Popup Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [nfceModalOpen, setNfceModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [detailCategory, setDetailCategory] = useState<string | null>(null);
  const [detailAccount, setDetailAccount] = useState<BankAccount | null>(null);

  // Edit Popup Modals
  const [editingTx, setEditingTx] = useState<PersonalTransaction | null>(null);
  const [editingAccount, setEditingAccount] = useState<{ account: BankAccount; balance: number } | null>(null);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkSubcategory, setBulkSubcategory] = useState('');
  const [bulkAccountId, setBulkAccountId] = useState('');

  // Calendar State (starts on real current month/year)
  const [calYear, setCalYear] = useState(currentYear);
  const [calMonth, setCalMonth] = useState(currentMonthIdx);
  const [selectedCalDay, setSelectedCalDay] = useState<string | null>(null);

  useEffect(() => {
    if (openAddNonce && openAddNonce > 0) {
      setAddModalOpen(true);
      onConsumeOpenAdd?.();
    }
  }, [openAddNonce, onConsumeOpenAdd]);

  // Account-to-Account Transfer form
  const [fromAccId, setFromAccId] = useState(accounts[0]?.id ?? '');
  const [toAccId, setToAccId] = useState(accounts[accounts.length - 1]?.id ?? '');
  const [transferAmount, setTransferAmount] = useState<number>(500);
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [transferNote, setTransferNote] = useState('Transferência entre contas');

  // Integrated Investment Transfer form
  const [invDirection, setInvDirection] = useState<'APORTE' | 'RESGATE'>('APORTE');
  const [invAccountId, setInvAccountId] = useState(
    accounts.find((a) => a.type === 'CORRETORA')?.id ?? accounts[0]?.id ?? ''
  );
  const [invPortfolioId, setInvPortfolioId] = useState(portfolios[0]?.id ?? 'acoes-br');
  const [invTicker, setInvTicker] = useState(assets[0]?.ticker ?? 'BBAS3');
  const [invQty, setInvQty] = useState<number>(10);
  const [invUnitPrice, setInvUnitPrice] = useState<number>(assets[0]?.currentPrice ?? 16.9);
  const [invDate, setInvDate] = useState(new Date().toISOString().slice(0, 10));

  // New Account form
  const [accName, setAccName] = useState('');
  const [accInst, setAccInst] = useState('');
  const [accType, setAccType] = useState<AccountType>('CONTA_CORRENTE');
  const [accInitial, setAccInitial] = useState<number>(0);
  const [accColor, setAccColor] = useState(ACC_COLORS[0].hex);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Apply drill-down filter preset from Dashboard charts/accounts
  useEffect(() => {
    if (!filterPreset) return;
    setSubTab('cashflow');
    setCategoryFilter(filterPreset.category ?? 'ALL');
    setAccountFilter(filterPreset.accountId ?? 'ALL');
    if (!filterPreset.month || filterPreset.month === 'ALL') {
      setPeriodMode('ALL');
      setMonthFilter('ALL');
    } else {
      setPeriodMode('MONTH');
      setMonthFilter(filterPreset.month);
    }
    setSubcategoryFilter('ALL');
    setTypeFilter(filterPreset.category ? 'DESPESA' : 'ALL');
    setSelectedIds([]);
  }, [filterPreset]);

  const accountBalances = useMemo(
    () =>
      accounts.map((acc) => ({
        account: acc,
        balance: computeAccountBalance(acc, personalTxs),
      })),
    [accounts, personalTxs]
  );

  const availableMonths = useMemo(() => {
    const s = new Set<string>();
    for (const t of personalTxs) s.add(t.date.slice(0, 7));
    return Array.from(s).sort().reverse();
  }, [personalTxs]);

  // Merged Category -> Subcategories catalog (defaults + user custom + existing transactions)
  const mergedCatalog = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    const addPair = (cat: string, sub?: string) => {
      const c = cat.trim();
      if (!c) return;
      if (!map[c]) map[c] = new Set<string>();
      if (sub && sub.trim()) map[c].add(sub.trim());
    };
    for (const [cat, subs] of Object.entries(SUBCATEGORIES_BY_CATEGORY)) {
      addPair(cat);
      for (const s of subs) addPair(cat, s);
    }
    for (const [cat, subs] of Object.entries(customCatalog)) {
      addPair(cat);
      for (const s of subs) addPair(cat, s);
    }
    for (const c of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]) addPair(c);
    for (const t of personalTxs) {
      if (t.category) addPair(t.category, t.subcategory);
    }
    const result: Record<string, string[]> = {};
    for (const [cat, set] of Object.entries(map)) {
      result[cat] = Array.from(set).sort();
    }
    return result;
  }, [customCatalog, personalTxs]);

  const allCategories = useMemo(
    () => Object.keys(mergedCatalog).sort(),
    [mergedCatalog]
  );

  const allSubcategories = useMemo(() => {
    const s = new Set<string>();
    for (const subs of Object.values(mergedCatalog)) {
      for (const sc of subs) s.add(sc);
    }
    return Array.from(s).sort();
  }, [mergedCatalog]);

  // Autocomplete for Description based on past transactions (ranked by frequency + auto-fill template)
  const { descriptionOptions, txTemplateByDesc } = useMemo(() => {
    const counts = new Map<string, number>();
    const latest = new Map<string, PersonalTransaction>();
    for (const t of personalTxs) {
      if (t.type !== 'DESPESA' && t.type !== 'RECEITA') continue;
      const key = t.description.trim();
      if (!key) continue;
      const lower = key.toLowerCase();
      counts.set(lower, (counts.get(lower) ?? 0) + 1);
      if (!latest.has(lower)) latest.set(lower, t);
    }
    const sorted = Array.from(latest.entries()).sort(
      (a, b) => (counts.get(b[0]) ?? 0) - (counts.get(a[0]) ?? 0)
    );
    const options: AutocompleteOption[] = sorted.map(([, tx]) => ({
      value: tx.description,
      meta: `${tx.category}${tx.subcategory ? ` › ${tx.subcategory}` : ''}`,
    }));
    return { descriptionOptions: options, txTemplateByDesc: latest };
  }, [personalTxs]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const t of personalTxs) {
      for (const tg of t.tags ?? []) s.add(tg);
    }
    return Array.from(s).sort();
  }, [personalTxs]);

  const availableYears = useMemo(() => {
    const s = new Set<string>(['2026', '2027']);
    for (const t of personalTxs) s.add(t.date.slice(0, 4));
    return Array.from(s).sort().reverse();
  }, [personalTxs]);

  const stepMonthFilter = (delta: number) => {
    const base = monthFilter === 'ALL' ? currentYm : monthFilter;
    const [y, m] = base.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1 + delta, 1);
    const nextYm = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    setPeriodMode('MONTH');
    setMonthFilter(nextYm);
  };

  const formatYmLabel = (ym: string) => {
    const [y, m] = ym.split('-').map(Number);
    if (!y || !m) return ym;
    return `${MONTHS_PT[m - 1]} ${y}`;
  };

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const today = new Date();
    const cutoff30 = new Date(today);
    cutoff30.setDate(today.getDate() - 30);
    const cutoff30Iso = cutoff30.toISOString().slice(0, 10);

    return personalTxs
      .filter((t) => {
        if (periodMode === 'MONTH' && monthFilter !== 'ALL') {
          if (!t.date.startsWith(monthFilter)) return false;
        } else if (periodMode === 'YEAR') {
          if (!t.date.startsWith(yearFilter)) return false;
        } else if (periodMode === 'LAST_30') {
          if (t.date < cutoff30Iso || t.date > today.toISOString().slice(0, 10)) return false;
        } else if (periodMode === 'CUSTOM') {
          if (dateFrom && t.date < dateFrom) return false;
          if (dateTo && t.date > dateTo) return false;
        }

        if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
        if (accountFilter !== 'ALL' && t.accountId !== accountFilter && t.targetAccountId !== accountFilter) return false;
        if (categoryFilter !== 'ALL' && t.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
        if (subcategoryFilter !== 'ALL' && (t.subcategory ?? '').toLowerCase() !== subcategoryFilter.toLowerCase()) return false;
        if (tagFilter !== 'ALL' && !(t.tags ?? []).includes(tagFilter)) return false;
        if (typeFilter === 'TRANSFERENCIA') {
          if (t.type !== 'TRANSFERENCIA') return false;
        } else if (typeFilter === 'INVESTIMENTO') {
          if (t.type !== 'APORTE_INVESTIMENTO' && t.type !== 'RESGATE_INVESTIMENTO') return false;
        } else if (typeFilter !== 'ALL' && t.type !== typeFilter) {
          return false;
        }
        if (q) {
          const hay = `${t.description} ${t.category} ${t.subcategory ?? ''} ${t.notes ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    personalTxs,
    periodMode,
    monthFilter,
    yearFilter,
    dateFrom,
    dateTo,
    statusFilter,
    accountFilter,
    categoryFilter,
    subcategoryFilter,
    tagFilter,
    typeFilter,
    search,
  ]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filteredTxs) {
      if (t.type === 'RECEITA') income += t.amount;
      if (t.type === 'DESPESA') expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredTxs]);

  // Group filtered transactions by day!
  const groupedByDay = useMemo(() => {
    const map = new Map<
      string,
      { date: string; items: PersonalTransaction[]; income: number; expense: number }
    >();
    for (const tx of filteredTxs) {
      let g = map.get(tx.date);
      if (!g) {
        g = { date: tx.date, items: [], income: 0, expense: 0 };
        map.set(tx.date, g);
      }
      g.items.push(tx);
      if (tx.type === 'RECEITA') g.income += tx.amount;
      if (tx.type === 'DESPESA') g.expense += tx.amount;
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredTxs]);

  // Calendar grid & metrics for calYear / calMonth
  const calendarData = useMemo(() => {
    const ym = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();

    const monthTxs = personalTxs.filter((t) => t.date.startsWith(ym));
    const byDay = new Map<string, { expense: number; income: number; items: PersonalTransaction[] }>();

    for (const t of monthTxs) {
      const cur = byDay.get(t.date) ?? { expense: 0, income: 0, items: [] };
      cur.items.push(t);
      if (t.type === 'DESPESA') cur.expense += t.amount;
      if (t.type === 'RECEITA') cur.income += t.amount;
      byDay.set(t.date, cur);
    }

    const cells: { day: number | null; iso?: string; expense: number; income: number; count: number }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, expense: 0, income: 0, count: 0 });
    }

    let totalExpense = 0;
    let totalIncome = 0;
    let zeroSpendDays = 0;
    let maxDay = { iso: '', amount: 0 };

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${ym}-${String(d).padStart(2, '0')}`;
      const info = byDay.get(iso);
      const exp = info?.expense ?? 0;
      const inc = info?.income ?? 0;
      totalExpense += exp;
      totalIncome += inc;
      if (exp === 0) zeroSpendDays++;
      if (exp > maxDay.amount) maxDay = { iso, amount: exp };
      cells.push({ day: d, iso, expense: exp, income: inc, count: info?.items.length ?? 0 });
    }

    const avgDailyExpense = daysInMonth > 0 ? totalExpense / daysInMonth : 0;
    const selectedDayItems = selectedCalDay ? byDay.get(selectedCalDay)?.items ?? [] : [];

    return {
      ym,
      cells,
      totalExpense,
      totalIncome,
      avgDailyExpense,
      zeroSpendDays,
      maxDay,
      selectedDayItems,
    };
  }, [calYear, calMonth, personalTxs, selectedCalDay]);

  const getAccountName = (id?: string) =>
    accounts.find((a) => a.id === id)?.name ?? 'Conta';

  const hasActiveFilters =
    periodMode !== 'ALL' ||
    statusFilter !== 'ALL' ||
    accountFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    subcategoryFilter !== 'ALL' ||
    tagFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    search.trim().length > 0;

  const clearAllFilters = () => {
    setPeriodMode('ALL');
    setMonthFilter('ALL');
    setStatusFilter('ALL');
    setAccountFilter('ALL');
    setCategoryFilter('ALL');
    setSubcategoryFilter('ALL');
    setTagFilter('ALL');
    setTypeFilter('ALL');
    setSearch('');
  };

  // Selection helpers
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allVisibleSelected =
    filteredTxs.length > 0 && filteredTxs.every((t) => selectedIds.includes(t.id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTxs.map((t) => t.id));
    }
  };

  const handleBulkApply = () => {
    if (selectedIds.length === 0) return;
    const patch: Partial<Pick<PersonalTransaction, 'category' | 'subcategory' | 'accountId'>> = {};
    if (bulkCategory) patch.category = bulkCategory;
    if (bulkSubcategory.trim()) patch.subcategory = bulkSubcategory.trim();
    if (bulkAccountId) patch.accountId = bulkAccountId;
    if (Object.keys(patch).length === 0) return;
    onBulkUpdatePersonalTxs(selectedIds, patch);
    setSelectedIds([]);
    setBulkCategory('');
    setBulkSubcategory('');
    setBulkAccountId('');
  };

  const handleAccountTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromAccId || !toAccId || fromAccId === toAccId || transferAmount <= 0) return;
    const destAcc = accounts.find((a) => a.id === toAccId);
    const isToInvest = isInvestmentAccount(destAcc);
    onAddPersonalTx({
      type: 'TRANSFERENCIA',
      description:
        transferNote.trim() ||
        `Transferência ${getAccountName(fromAccId)} → ${getAccountName(toAccId)}`,
      category: isToInvest ? 'Investimentos' : 'Transferência',
      amount: transferAmount,
      date: transferDate,
      accountId: fromAccId,
      targetAccountId: toAccId,
      status: 'PAGO',
    });
    setTransferAmount(0);
  };

  const handleIntegratedInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invAccountId || !invTicker.trim() || invQty <= 0 || invUnitPrice <= 0) return;
    onTransferToInvestment({
      accountId: invAccountId,
      portfolioId: invPortfolioId,
      ticker: invTicker.trim().toUpperCase(),
      quantity: invQty,
      unitPrice: invUnitPrice,
      date: invDate,
      direction: invDirection,
    });
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    onAddAccount({
      name: accName.trim(),
      institution: accInst.trim() || accName.trim(),
      type: accType,
      initialBalance: accInitial,
      color: accColor,
    });
    setAccName('');
    setAccInst('');
    setAccInitial(0);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation + Import CSV */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
          <button
            onClick={() => setSubTab('cashflow')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'cashflow'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" /> Lista por Dia
          </button>
          <button
            onClick={() => setSubTab('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'calendar'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" /> Calendário
          </button>
          <button
            onClick={() => setSubTab('transfers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'transfers'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> Transferências & Invest.
          </button>
          <button
            onClick={() => setSubTab('accounts')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'accounts'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Landmark className="h-3.5 w-3.5" /> Contas ({accounts.length})
          </button>
          <button
            onClick={() => setSubTab('categories')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
              subTab === 'categories'
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Tag className="h-3.5 w-3.5" /> Categorias ({allCategories.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" /> Nova Transação
          </button>

          <button
            type="button"
            onClick={() => setNfceModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-400 text-xs font-semibold transition-colors"
          >
            <QrCode className="h-3.5 w-3.5" /> QR Code / OFX
          </button>

          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold transition-colors"
          >
            <Upload className="h-3.5 w-3.5" /> Importar CSV
          </button>
        </div>
      </div>

      {/* ================= SUB-TAB 1: LISTA AGRUPADA POR DIA ================= */}
      {subTab === 'cashflow' && (
        <div className="space-y-4">
          {/* Enhanced Filters Bar: Period + Type + Search & Dropdowns */}
          <Card className="p-3.5 space-y-3">
            {/* Row 1: Period Selector */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200/70 dark:border-[#1E2536]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">Período:</span>
                {(
                  [
                    { id: 'MONTH', label: 'Mês' },
                    { id: 'LAST_30', label: 'Últimos 30d' },
                    { id: 'YEAR', label: 'Ano' },
                    { id: 'CUSTOM', label: 'Personalizado' },
                    { id: 'ALL', label: 'Todos' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPeriodMode(p.id);
                      if (p.id === 'MONTH' && monthFilter === 'ALL') {
                        setMonthFilter(currentYm);
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      periodMode === p.id
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:text-violet-500'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Contextual Period Control */}
              <div className="flex items-center gap-2 flex-wrap">
                {periodMode === 'MONTH' && (
                  <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] p-0.5">
                    <button
                      type="button"
                      onClick={() => stepMonthFilter(-1)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#1E2536]"
                      title="Mês anterior"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <select
                      value={monthFilter}
                      onChange={(e) => setMonthFilter(e.target.value)}
                      className="bg-transparent px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                    >
                      {Array.from(new Set([monthFilter, ...availableMonths]))
                        .filter((m) => m !== 'ALL')
                        .sort()
                        .reverse()
                        .map((ym) => (
                          <option key={ym} value={ym} className="bg-white dark:bg-[#131722]">
                            {formatYmLabel(ym)}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => stepMonthFilter(1)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-[#1E2536]"
                      title="Próximo mês"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {periodMode === 'YEAR' && (
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl font-mono-num text-xs font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        Ano {y}
                      </option>
                    ))}
                  </select>
                )}

                {periodMode === 'CUSTOM' && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="px-2 py-1 rounded-lg font-mono-num bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                    <span className="text-slate-400">até</span>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="px-2 py-1 rounded-lg font-mono-num bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Row 2: Type Segmented Pills + Search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">Tipo:</span>
                {(
                  [
                    { id: 'ALL', label: 'Todos', activeClass: 'bg-slate-800 dark:bg-white text-white dark:text-slate-900' },
                    { id: 'DESPESA', label: 'Despesas', activeClass: 'bg-rose-600 text-white' },
                    { id: 'RECEITA', label: 'Receitas', activeClass: 'bg-emerald-600 text-white' },
                    { id: 'TRANSFERENCIA', label: 'Transferências', activeClass: 'bg-blue-600 text-white' },
                    { id: 'INVESTIMENTO', label: 'Investimentos', activeClass: 'bg-violet-600 text-white' },
                  ] as const
                ).map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    onClick={() => setTypeFilter(tp.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      typeFilter === tp.id
                        ? `${tp.activeClass} shadow-xs`
                        : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:text-violet-500'
                    }`}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar descrição, obs, categoria..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Row 3: Account, Category, Subcategory, Status */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="ALL">Todas as contas</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="ALL">Todas categorias</option>
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={subcategoryFilter}
                onChange={(e) => setSubcategoryFilter(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="ALL">Todas subcategorias</option>
                {allSubcategories.map((sc) => (
                  <option key={sc} value={sc}>
                    {sc}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PAGO' | 'PENDENTE')}
                className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="ALL">Todos status</option>
                <option value="PAGO">Efetivadas</option>
                <option value="PENDENTE">Previstas</option>
              </select>
            </div>

            {/* Row 3b: Transverse Tags (#tag) Filter Pills */}
            {allTags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                <span className="text-[11px] font-semibold text-slate-400 inline-flex items-center gap-1 mr-1">
                  <Hash className="h-3 w-3" /> Tags:
                </span>
                <button
                  type="button"
                  onClick={() => setTagFilter('ALL')}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    tagFilter === 'ALL'
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-100 dark:bg-[#0B0E14] text-slate-500 hover:text-violet-500'
                  }`}
                >
                  Todas
                </button>
                {allTags.map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    onClick={() => setTagFilter(tagFilter === tg ? 'ALL' : tg)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                      tagFilter === tg
                        ? 'bg-violet-600 text-white'
                        : 'bg-violet-500/10 text-violet-500 hover:bg-violet-500/20'
                    }`}
                  >
                    {tg}
                  </button>
                ))}
                {tagFilter !== 'ALL' && (
                  <span className="ml-auto text-[11px] font-mono-num font-bold text-violet-500">
                    Custo total de {tagFilter}: {formatBRL(filteredSummary.expense)}
                  </span>
                )}
              </div>
            )}

            {/* Row 4: Selection + Live Filtered Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-[#1E2536] text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={toggleSelectAllVisible}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 hover:text-violet-500 font-medium"
                >
                  {allVisibleSelected ? (
                    <CheckSquare className="h-3.5 w-3.5 text-violet-500" />
                  ) : (
                    <Square className="h-3.5 w-3.5" />
                  )}
                  Selecionar visíveis ({filteredTxs.length})
                </button>

                {hasActiveFilters && (
                  <button
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-500 font-semibold"
                  >
                    <X className="h-3 w-3" /> Limpar filtros
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 font-mono-num text-[11px] flex-wrap">
                <span className="text-emerald-500 font-semibold">
                  +<MoneyValue value={formatBRL(filteredSummary.income)} privacyMode={privacyMode} />
                </span>
                <span className="text-rose-500 font-semibold">
                  -<MoneyValue value={formatBRL(filteredSummary.expense)} privacyMode={privacyMode} />
                </span>
                <span className="text-slate-500">
                  Saldo:{' '}
                  <strong className={filteredSummary.net >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    <MoneyValue value={formatBRL(filteredSummary.net)} privacyMode={privacyMode} />
                  </strong>
                </span>
              </div>
            </div>
          </Card>

          {/* Bulk Actions Bar (appears when 1+ selected) */}
          {selectedIds.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-violet-600/12 border border-violet-500/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-violet-600 dark:text-violet-300">
                <CheckSquare className="h-4 w-4" />
                <span>{selectedIds.length} selecionada(s)</span>
                <button
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] underline font-normal ml-1"
                >
                  Desmarcar
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkCategory}
                  onChange={(e) => setBulkCategory(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="">Alterar Categoria...</option>
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <input
                  value={bulkSubcategory}
                  onChange={(e) => setBulkSubcategory(e.target.value)}
                  placeholder="Subcategoria..."
                  className="w-32 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />

                <select
                  value={bulkAccountId}
                  onChange={(e) => setBulkAccountId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="">Alterar Conta...</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>

                <button
                  onClick={handleBulkApply}
                  disabled={!bulkCategory && !bulkSubcategory.trim() && !bulkAccountId}
                  className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold disabled:opacity-40"
                >
                  Aplicar
                </button>

                <button
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Excluir transações',
                      message: `Excluir ${selectedIds.length} transação(ões) selecionada(s)?`,
                      confirmLabel: 'Excluir todas',
                      tone: 'danger',
                    });
                    if (ok) {
                      onBulkDeletePersonalTxs(selectedIds);
                      setSelectedIds([]);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              </div>
            </div>
          )}

          {/* Day-Grouped Transactions List */}
          <div className="space-y-4">
            {groupedByDay.map((dayGroup) => {
              const dayNet = dayGroup.income - dayGroup.expense;
              return (
                <Card key={dayGroup.date} className="p-0 overflow-hidden">
                  {/* Day Header */}
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0E121B] border-b border-slate-200 dark:border-[#1E2536] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {formatDayHeader(dayGroup.date)}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-[#1E2536] text-slate-500 dark:text-slate-400">
                        {dayGroup.items.length} lançamento(s)
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono-num text-[11px]">
                      {dayGroup.income > 0 && (
                        <span className="text-emerald-500 font-semibold">
                          +<MoneyValue value={formatBRL(dayGroup.income)} privacyMode={privacyMode} />
                        </span>
                      )}
                      {dayGroup.expense > 0 && (
                        <span className="text-rose-500 font-semibold">
                          -<MoneyValue value={formatBRL(dayGroup.expense)} privacyMode={privacyMode} />
                        </span>
                      )}
                      <span className="hidden sm:inline text-slate-400">
                        Saldo: <strong className={dayNet >= 0 ? 'text-emerald-500' : 'text-rose-500'}>{formatBRL(dayNet)}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Day Rows */}
                  <div className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
                    {dayGroup.items.map((tx) => {
                      const isSelected = selectedIds.includes(tx.id);
                      const isPositive = tx.type === 'RECEITA' || tx.type === 'RESGATE_INVESTIMENTO';
                      const catVis = getCategoryVisual(tx.category);
                      const CatIcon = catVis.Icon;
                      const srcAcc = accounts.find((a) => a.id === tx.accountId);
                      const dstAcc = tx.targetAccountId
                        ? accounts.find((a) => a.id === tx.targetAccountId)
                        : undefined;
                      const srcVis = getAccountVisual(srcAcc);
                      const SrcIcon = srcVis.Icon;
                      return (
                        <div
                          key={tx.id}
                          onClick={() => setEditingTx(tx)}
                          className={`px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-violet-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-[#181E2E]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelect(tx.id);
                              }}
                              className="text-slate-400 hover:text-violet-500 shrink-0"
                            >
                              {isSelected ? (
                                <CheckSquare className="h-4 w-4 text-violet-500" />
                              ) : (
                                <Square className="h-4 w-4" />
                              )}
                            </button>

                            {/* Category Colored Icon Badge */}
                            <div
                              className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 border"
                              style={{
                                backgroundColor: `${catVis.color}1F`,
                                borderColor: `${catVis.color}38`,
                                color: catVis.color,
                              }}
                              title={tx.category}
                            >
                              <CatIcon className="h-4 w-4" />
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {tx.description}
                                </span>
                                {tx.type === 'APORTE_INVESTIMENTO' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-500 font-semibold">
                                    Compra de Ativo · Caixa Corretora
                                  </span>
                                )}
                                {tx.type === 'RESGATE_INVESTIMENTO' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-500 font-semibold">
                                    Venda de Ativo · Caixa Corretora
                                  </span>
                                )}
                                {tx.paymentMethod === 'Cartão de Crédito' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 font-semibold">
                                    Crédito
                                  </span>
                                )}
                                {tx.recurrence === 'FIXA_MENSAL' && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-500 font-semibold">
                                    <Repeat className="h-2.5 w-2.5" /> Fixa Mensal
                                  </span>
                                )}
                                {tx.recurrence === 'RECORRENTE' && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 font-semibold">
                                    <RefreshCw className="h-2.5 w-2.5" /> Recorrente
                                    {tx.recurrenceFrequency && tx.recurrenceFrequency !== 'MENSAL'
                                      ? ` (${tx.recurrenceFrequency.toLowerCase()})`
                                      : ''}
                                  </span>
                                )}
                                {(tx.recurrence === 'PARCELADA' || tx.installmentInfo) && (
                                  <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-500 font-semibold font-mono-num">
                                    <Layers className="h-2.5 w-2.5" />
                                    {tx.installmentInfo ? `Parcela ${tx.installmentInfo}` : 'Parcelada'}
                                  </span>
                                )}
                                {(tx.tags ?? []).map((tg) => (
                                  <button
                                    key={tg}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTagFilter(tg);
                                    }}
                                    className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 font-semibold"
                                  >
                                    {tg}
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1 flex-wrap">
                                {/* Colored Category + Subcategory Pill (click opens Category Detail Modal) */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailCategory(tx.category);
                                  }}
                                  title={`Ver resumo de ${tx.category}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[10px] hover:opacity-80 transition-opacity"
                                  style={{
                                    backgroundColor: `${catVis.color}18`,
                                    color: catVis.color,
                                  }}
                                >
                                  <CatIcon className="h-2.5 w-2.5 shrink-0" />
                                  {tx.category}
                                  {tx.subcategory ? ` › ${tx.subcategory}` : ''}
                                </button>

                                {/* Colored Account Pill (click opens Account Detail Modal) */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (srcAcc) setDetailAccount(srcAcc);
                                  }}
                                  title={`Ver resumo e extrato de ${srcAcc?.name ?? 'Conta'}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[10px] hover:opacity-80 transition-opacity"
                                  style={{
                                    backgroundColor: `${srcVis.color}18`,
                                    color: srcVis.color,
                                  }}
                                >
                                  <SrcIcon className="h-2.5 w-2.5 shrink-0" />
                                  {tx.type === 'TRANSFERENCIA'
                                    ? `${srcAcc?.name ?? getAccountName(tx.accountId)} → ${dstAcc?.name ?? getAccountName(tx.targetAccountId)}`
                                    : srcAcc?.name ?? getAccountName(tx.accountId)}
                                </button>

                                {tx.notes && (
                                  <span className="italic text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                                    · {tx.notes}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePersonalTxStatus(tx.id);
                              }}
                              title="Alternar Efetivada / Prevista"
                            >
                              {tx.status === 'PAGO' ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                              ) : (
                                <Clock className="h-4 w-4 text-amber-500" />
                              )}
                            </button>

                            <MoneyValue
                              value={`${
                                tx.type === 'TRANSFERENCIA' ||
                                tx.type === 'APORTE_INVESTIMENTO' ||
                                tx.type === 'RESGATE_INVESTIMENTO'
                                  ? ''
                                  : isPositive
                                  ? '+'
                                  : '-'
                              }${formatBRL(tx.amount)}`}
                              privacyMode={privacyMode}
                              className={`text-xs font-bold min-w-[78px] text-right ${
                                tx.type === 'TRANSFERENCIA'
                                  ? 'text-blue-500'
                                  : tx.type === 'APORTE_INVESTIMENTO'
                                  ? 'text-violet-500'
                                  : tx.type === 'RESGATE_INVESTIMENTO'
                                  ? 'text-teal-500'
                                  : isPositive
                                  ? 'text-emerald-500'
                                  : 'text-rose-500'
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}

            {groupedByDay.length === 0 && (
              <Card className="py-12 text-center text-xs text-slate-400">
                Nenhuma transação encontrada para os filtros selecionados.
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: CALENDÁRIO DE GASTOS DIÁRIOS ================= */}
      {subTab === 'calendar' && (
        <div className="space-y-5">
          {/* Calendar Header + Metrics */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-1">
              <button
                onClick={() => {
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else setCalMonth((m) => m - 1);
                  setSelectedCalDay(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2536]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-3 text-xs font-bold text-slate-900 dark:text-white min-w-[130px] text-center">
                {MONTHS_PT[calMonth]} {calYear}
              </span>
              <button
                onClick={() => {
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else setCalMonth((m) => m + 1);
                  setSelectedCalDay(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1E2536]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <Card className="p-3.5">
              <p className="text-[11px] text-slate-400">Gasto Total no Mês</p>
              <MoneyValue value={formatBRL(calendarData.totalExpense)} privacyMode={privacyMode} className="text-lg font-bold text-rose-500 mt-1" />
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-slate-400">Média Diária de Gastos</p>
              <MoneyValue value={formatBRL(calendarData.avgDailyExpense)} privacyMode={privacyMode} className="text-lg font-bold text-slate-900 dark:text-white mt-1" />
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-slate-400">Dia de Maior Gasto</p>
              <p className="font-mono-num text-sm font-bold text-amber-500 mt-1">
                {calendarData.maxDay.iso
                  ? `${calendarData.maxDay.iso.slice(8)}/${calendarData.maxDay.iso.slice(5, 7)} · ${formatBRL(calendarData.maxDay.amount)}`
                  : '—'}
              </p>
            </Card>
            <Card className="p-3.5">
              <p className="text-[11px] text-slate-400">Dias Sem Gastar ("Dias Zero")</p>
              <p className="font-mono-num text-lg font-bold text-emerald-500 mt-1">
                {calendarData.zeroSpendDays} dias
              </p>
            </Card>
          </div>

          {/* Calendar Grid */}
          <Card className="p-4">
            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-400 mb-2">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarData.cells.map((cell, idx) => {
                if (cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-transparent" />;
                }
                const isSelected = selectedCalDay === cell.iso;
                const highSpend =
                  calendarData.avgDailyExpense > 0 &&
                  cell.expense > calendarData.avgDailyExpense * 1.6;
                return (
                  <button
                    key={cell.iso}
                    onClick={() => setSelectedCalDay(cell.iso ?? null)}
                    className={`h-16 sm:h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'border-violet-500 bg-violet-500/15 ring-1 ring-violet-500'
                        : highSpend
                        ? 'border-rose-500/35 bg-rose-500/8 hover:border-rose-500'
                        : 'border-slate-200 dark:border-[#1E2536] bg-slate-50/70 dark:bg-[#0E121B] hover:border-violet-500/40'
                    }`}
                  >
                    <span className="text-[11px] font-mono-num font-bold text-slate-700 dark:text-slate-300">
                      {cell.day}
                    </span>
                    <div className="space-y-0.5 overflow-hidden">
                      {cell.income > 0 && (
                        <p className="text-[9px] sm:text-[10px] font-mono-num font-bold text-emerald-500 truncate">
                          +{privacyMode ? '••' : formatBRL(cell.income, true)}
                        </p>
                      )}
                      {cell.expense > 0 && (
                        <p className="text-[9px] sm:text-[10px] font-mono-num font-bold text-rose-500 truncate">
                          -{privacyMode ? '••' : formatBRL(cell.expense, true)}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Selected Day Transactions */}
          {selectedCalDay && (
            <Card>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Transações de {formatDayHeader(selectedCalDay)} ({calendarData.selectedDayItems.length})
              </h3>
              {calendarData.selectedDayItems.length === 0 ? (
                <p className="text-xs text-emerald-500">Nenhuma transação registrada neste dia!</p>
              ) : (
                <div className="space-y-2">
                  {calendarData.selectedDayItems.map((tx) => (
                    <div
                      key={tx.id}
                      onClick={() => setEditingTx(tx)}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] hover:bg-violet-500/10 cursor-pointer flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{tx.description}</p>
                        <p className="text-[10px] text-slate-400">
                          {tx.category}
                          {tx.subcategory ? ` › ${tx.subcategory}` : ''} · {getAccountName(tx.accountId)}
                        </p>
                      </div>
                      <MoneyValue
                        value={formatBRL(tx.amount)}
                        privacyMode={privacyMode}
                        className={`font-bold ${tx.type === 'RECEITA' ? 'text-emerald-500' : 'text-rose-500'}`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 3: TRANSFERÊNCIAS & INTEGRAÇÃO ================= */}
      {subTab === 'transfers' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card>
            <div className="flex items-center gap-2 mb-1">
              <ArrowLeftRight className="h-4 w-4 text-blue-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Transferência entre Contas
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Transfira saldo entre bancos ou para sua corretora sem distorcer receitas/despesas.
            </p>
            <form onSubmit={handleAccountTransfer} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Origem</label>
                  <select
                    value={fromAccId}
                    onChange={(e) => setFromAccId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    {accountBalances.map(({ account, balance }) => (
                      <option key={account.id} value={account.id}>
                        {account.name} ({formatBRL(balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Destino</label>
                  <select
                    value={toAccId}
                    onChange={(e) => setToAccId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    {accountBalances.map(({ account, balance }) => (
                      <option key={account.id} value={account.id}>
                        {account.name} ({formatBRL(balance)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <input
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={fromAccId === toAccId || transferAmount <= 0}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                <Send className="h-3.5 w-3.5" /> Efetuar Transferência
              </button>
            </form>
          </Card>

          <Card className="border-violet-500/30">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="h-4 w-4 text-violet-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Integração Direta: Conta ↔ Investimentos
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Debita/credita sua conta bancária e lança automaticamente na carteira de investimentos.
            </p>
            <form onSubmit={handleIntegratedInvestment} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                <button
                  type="button"
                  onClick={() => setInvDirection('APORTE')}
                  className={`py-2 rounded-lg font-semibold ${
                    invDirection === 'APORTE' ? 'bg-violet-600 text-white' : 'text-slate-500'
                  }`}
                >
                  Aportar (Conta → Ativo)
                </button>
                <button
                  type="button"
                  onClick={() => setInvDirection('RESGATE')}
                  className={`py-2 rounded-lg font-semibold ${
                    invDirection === 'RESGATE' ? 'bg-emerald-600 text-white' : 'text-slate-500'
                  }`}
                >
                  Resgatar (Ativo → Conta)
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={invAccountId}
                  onChange={(e) => setInvAccountId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  {accountBalances.map(({ account, balance }) => (
                    <option key={account.id} value={account.id}>
                      {account.name} ({formatBRL(balance)})
                    </option>
                  ))}
                </select>
                <select
                  value={invPortfolioId}
                  onChange={(e) => setInvPortfolioId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  {portfolios.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  list="inv-assets-list"
                  value={invTicker}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setInvTicker(val);
                    const found = assets.find((a) => a.ticker.toUpperCase() === val);
                    if (found) {
                      setInvUnitPrice(found.currentPrice);
                      setInvPortfolioId(found.portfolioId);
                    }
                  }}
                  className="px-2.5 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <datalist id="inv-assets-list">
                  {assets.map((a) => (
                    <option key={a.id} value={a.ticker}>
                      {a.name}
                    </option>
                  ))}
                </datalist>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={invQty}
                  onChange={(e) => setInvQty(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={invUnitPrice}
                  onChange={(e) => setInvUnitPrice(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <input
                  type="date"
                  value={invDate}
                  onChange={(e) => setInvDate(e.target.value)}
                  className="px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold"
              >
                {invDirection === 'APORTE'
                  ? `Debitar Conta & Comprar (${formatBRL((invQty || 0) * (invUnitPrice || 0))})`
                  : `Vender Ativo & Creditar (${formatBRL((invQty || 0) * (invUnitPrice || 0))})`}
              </button>
            </form>
          </Card>
        </div>
      )}

      {/* ================= SUB-TAB 4: MINHAS CONTAS (CLICK TO FILTER TXS) ================= */}
      {subTab === 'accounts' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-violet-500" /> Nova Conta / Corretora
            </h2>
            <form onSubmit={handleCreateAccount} className="space-y-3 text-xs">
              <input
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="Nome da Conta *"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={accInst}
                  onChange={(e) => setAccInst(e.target.value)}
                  placeholder="Instituição"
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as AccountType)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="CONTA_CORRENTE">Conta Corrente</option>
                  <option value="CORRETORA">Corretora</option>
                  <option value="POUPANCA">Poupança</option>
                  <option value="CARTEIRA">Carteira</option>
                </select>
              </div>
              <input
                type="number"
                step="0.01"
                value={accInitial}
                onChange={(e) => setAccInitial(Number(e.target.value))}
                placeholder="Saldo Inicial"
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Cor do Banco / Conta</span>
                  <span className="font-mono-num">{accColor.toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {ACC_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c.hex}
                      title={c.name}
                      onClick={() => setAccColor(c.hex)}
                      className={`h-6 w-6 rounded-full transition-transform ${
                        accColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'ring-2 ring-violet-500 ring-offset-2 ring-offset-[#131722] scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label
                    title="Escolher qualquer cor personalizada"
                    className="h-6 px-2 rounded-full border border-dashed border-slate-400/70 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer hover:border-violet-500"
                  >
                    <input
                      type="color"
                      value={accColor}
                      onChange={(e) => setAccColor(e.target.value)}
                      className="h-4 w-4 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    + Cor
                  </label>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
              >
                Adicionar Conta
              </button>
            </form>
          </Card>

          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {accountBalances.map(({ account, balance }) => (
              <Card
                key={account.id}
                hover
                onClick={() => setDetailAccount(account)}
                className="flex flex-col justify-between cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    {(() => {
                      const accVis = getAccountVisual(account);
                      const AccIcon = accVis.Icon;
                      return (
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center border"
                          style={{
                            backgroundColor: `${accVis.color}20`,
                            borderColor: `${accVis.color}40`,
                            color: accVis.color,
                          }}
                        >
                          <AccIcon className="h-5 w-5" />
                        </div>
                      );
                    })()}
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {account.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Clique para ver extrato desta conta
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingAccount({ account, balance });
                      }}
                      title="Editar conta / Ajustar saldo sem afetar gráficos"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {accounts.length > 1 && (
                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation();
                          const ok = await confirm({
                            title: 'Excluir conta',
                            message: `Deseja realmente excluir a conta "${account.name}"?`,
                            confirmLabel: 'Excluir',
                            tone: 'danger',
                          });
                          if (ok) {
                            onDeleteAccount(account.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-200 dark:border-[#1E2536] flex items-baseline justify-between">
                  <span className="text-[11px] text-slate-400">Saldo Atual</span>
                  <MoneyValue
                    value={formatBRL(balance)}
                    privacyMode={privacyMode}
                    className={`text-lg font-extrabold ${
                      balance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'
                    }`}
                  />
                </div>

                {account.creditCard && (() => {
                  const committed = personalTxs
                    .filter(
                      (t) =>
                        t.accountId === account.id &&
                        t.paymentMethod === 'Cartão de Crédito' &&
                        t.type === 'DESPESA' &&
                        t.status === 'PENDENTE'
                    )
                    .reduce((s, t) => s + t.amount, 0);
                  const limit = account.creditCard.limit || 1;
                  const pct = Math.min(100, (committed / limit) * 100);
                  const available = Math.max(0, limit - committed);
                  return (
                    <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-[#1E2536] space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="inline-flex items-center gap-1 font-semibold text-violet-500">
                          <CreditCard className="h-3 w-3" /> Cartão (Fecha {account.creditCard.closingDay} · Vence {account.creditCard.dueDay})
                        </span>
                        <span className="font-mono-num font-bold">{pct.toFixed(0)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct > 50 ? 'bg-rose-500' : pct > 30 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between font-mono-num text-[10px] text-slate-400">
                        <span>Comprometido: {formatBRL(committed)}</span>
                        <span>Livre: {formatBRL(available)}</span>
                      </div>
                    </div>
                  );
                })()}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 5: CATÁLOGO DE CATEGORIAS & SUBCATEGORIAS ================= */}
      {subTab === 'categories' && (
        <div className="space-y-5">
          {/* Add Category / Subcategory Forms */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="h-4 w-4 text-violet-500" /> Nova Categoria
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newCatName.trim();
                  if (!name) return;
                  setCustomCatalog((prev) => ({
                    ...prev,
                    [name]: prev[name] ?? [],
                  }));
                  setCustomCategoryColor(name, newCatColor);
                  setCatColorVersion((v) => v + 1);
                  setNewSubCatParent(name);
                  setNewCatName('');
                }}
                className="space-y-2.5 text-xs"
              >
                <div className="flex gap-2">
                  <input
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Ex: Viagens, Faculdade, Reforma..."
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                  >
                    Cadastrar
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setNewCatColor(c.hex)}
                      className={`h-5 w-5 rounded-full transition-transform ${
                        newCatColor.toLowerCase() === c.hex.toLowerCase()
                          ? 'ring-2 ring-offset-1 ring-violet-500 scale-110'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <label
                    title="Cor personalizada"
                    className="h-5 px-1.5 rounded-full border border-dashed border-slate-400/70 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer hover:border-violet-500"
                  >
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={(e) => setNewCatColor(e.target.value)}
                      className="h-3.5 w-3.5 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    + Cor
                  </label>
                </div>
              </form>
            </Card>

            <Card className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Tag className="h-4 w-4 text-emerald-500" /> Nova Subcategoria
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const sub = newSubCatName.trim();
                  if (!sub || !newSubCatParent) return;
                  setCustomCatalog((prev) => {
                    const existing = prev[newSubCatParent] ?? mergedCatalog[newSubCatParent] ?? [];
                    if (existing.some((x) => x.toLowerCase() === sub.toLowerCase())) return prev;
                    return {
                      ...prev,
                      [newSubCatParent]: [...existing, sub],
                    };
                  });
                  setNewSubCatName('');
                }}
                className="flex flex-wrap sm:flex-nowrap gap-2 text-xs"
              >
                <select
                  value={newSubCatParent}
                  onChange={(e) => setNewSubCatParent(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={newSubCatName}
                  onChange={(e) => setNewSubCatName(e.target.value)}
                  placeholder="Ex: Açaí, Estacionamento, Netflix..."
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Adicionar
                </button>
              </form>
            </Card>
          </div>

          {/* Complete Catalog Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {allCategories.map((cat) => {
              const subs = mergedCatalog[cat] ?? [];
              const catVis = getCategoryVisual(cat);
              const CatIcon = catVis.Icon;
              const txCount = personalTxs.filter(
                (t) => t.category.toLowerCase() === cat.toLowerCase()
              ).length;
              return (
                <Card key={cat} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailCategory(cat)}
                      className="text-sm font-bold text-slate-900 dark:text-white hover:opacity-80 transition-opacity flex items-center gap-2.5 text-left"
                      title={`Ver resumo de subcategorias e transações de ${cat}`}
                    >
                      <div
                        className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border"
                        style={{
                          backgroundColor: `${catVis.color}20`,
                          borderColor: `${catVis.color}40`,
                          color: catVis.color,
                        }}
                      >
                        <CatIcon className="h-4 w-4" />
                      </div>
                      <span>{cat}</span>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingColorCat((prev) => (prev === cat ? null : cat))
                        }
                        title={`Alterar cor de ${cat}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10 transition-colors"
                      >
                        <Palette className="h-3.5 w-3.5" />
                      </button>
                      <span
                        className="text-[10px] font-mono-num font-bold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${catVis.color}18`,
                          color: catVis.color,
                        }}
                      >
                        {txCount} lanç.
                      </span>
                    </div>
                  </div>

                  {editingColorCat === cat && (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] space-y-2">
                      <p className="text-[10px] font-semibold text-slate-400">
                        Escolher cor para {cat}:
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {COLOR_PALETTE.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => {
                              setCustomCategoryColor(cat, c.hex);
                              setCatColorVersion((v) => v + 1);
                            }}
                            className={`h-5 w-5 rounded-full transition-transform ${
                              catVis.color.toLowerCase() === c.hex.toLowerCase()
                                ? 'ring-2 ring-offset-1 ring-violet-500 scale-110'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <label
                          title="Cor personalizada"
                          className="h-5 px-1.5 rounded-full border border-dashed border-slate-400/70 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer hover:border-violet-500"
                        >
                          <input
                            type="color"
                            value={catVis.color}
                            onChange={(e) => {
                              setCustomCategoryColor(cat, e.target.value);
                              setCatColorVersion((v) => v + 1);
                            }}
                            className="h-3.5 w-3.5 rounded border-0 bg-transparent cursor-pointer p-0"
                          />
                          + Cor
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {subs.length === 0 ? (
                      <span className="text-[11px] text-slate-400">Sem subcategorias</span>
                    ) : (
                      subs.map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            setCategoryFilter(cat);
                            setSubcategoryFilter(sub);
                            setPeriodMode('ALL');
                            setSubTab('cashflow');
                          }}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-[#0E121B] border border-slate-200/80 dark:border-[#1E2536] text-slate-700 dark:text-slate-300 hover:border-violet-500/50 hover:text-violet-500 transition-colors"
                          title={`Filtrar transações: ${cat} › ${sub}`}
                        >
                          {sub}
                        </button>
                      ))
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Popup Modal para Adicionar Nova Transação (BRL . e ,) */}
      <AddPersonalTxModal
        open={addModalOpen}
        accounts={accounts}
        allCategories={allCategories}
        subcategoriesByCategory={mergedCatalog}
        descriptionOptions={descriptionOptions}
        txTemplateByDesc={txTemplateByDesc}
        onClose={() => setAddModalOpen(false)}
        onAddSingle={onAddPersonalTx}
        onAddMultiple={onAddMultiplePersonalTxs}
      />

      {/* Popup Modal para Editar / Excluir Transação */}
      <PersonalTxModal
        tx={editingTx}
        accounts={accounts}
        allCategories={allCategories}
        subcategoriesByCategory={mergedCatalog}
        onClose={() => setEditingTx(null)}
        onSave={onUpdatePersonalTx}
        onDelete={onDeletePersonalTx}
      />

      {/* Modal NFC-e QR Code Split & Importador OFX */}
      <NfceSplitModal
        open={nfceModalOpen}
        accounts={accounts}
        onClose={() => setNfceModalOpen(false)}
        onImportTransactions={onAddMultiplePersonalTxs}
      />

      {/* Modal Editar Conta & Ajuste Neutro de Saldo */}
      <EditAccountModal
        account={editingAccount?.account ?? null}
        currentBalance={editingAccount?.balance ?? 0}
        onClose={() => setEditingAccount(null)}
        onSave={onUpdateAccount}
      />

      {/* Modal Importação Interativa de CSV (Mapeamento de Colunas + Preview) */}
      <CsvImportModal
        open={csvModalOpen}
        accounts={accounts}
        onClose={() => setCsvModalOpen(false)}
        onConfirmImport={(txs, mode) => {
          if (mode === 'replace') {
            const base = Date.now();
            onImportFinancyCsv({
              accounts,
              transactions: txs.map((t, i) => ({
                ...t,
                id: `csv-${base}-${i}`,
              })),
            });
          } else {
            onAddMultiplePersonalTxs(txs);
          }
        }}
      />
      {/* Modal Resumo da Categoria (Subcategorias + Transações do Mês) */}
      <CategoryDetailModal
        category={detailCategory}
        initialMonth={periodMode === 'MONTH' && monthFilter !== 'ALL' ? monthFilter : currentYm}
        personalTxs={personalTxs}
        accounts={accounts}
        privacyMode={privacyMode}
        onClose={() => setDetailCategory(null)}
        onSelectTx={(tx) => setEditingTx(tx)}
      />

      {/* Modal Resumo da Conta (Entradas, Saídas, Categorias + Extrato) */}
      <AccountDetailModal
        account={detailAccount}
        initialMonth={periodMode === 'MONTH' && monthFilter !== 'ALL' ? monthFilter : currentYm}
        personalTxs={personalTxs}
        accounts={accounts}
        privacyMode={privacyMode}
        onClose={() => setDetailAccount(null)}
        onSelectTx={(tx) => setEditingTx(tx)}
        onEditAccount={(acc, bal) => setEditingAccount({ account: acc, balance: bal })}
      />
    </div>
  );
};
