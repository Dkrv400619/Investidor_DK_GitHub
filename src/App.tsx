import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, Undo2, WifiOff, X } from 'lucide-react';
import {
  CONSOLIDATED_TARGET_ALLOCATION,
  INITIAL_ASSETS,
  INITIAL_DIVIDENDS,
  INITIAL_PORTFOLIOS,
  INITIAL_TRANSACTIONS,
} from './data/mockData';
import type {
  AppProfile,
  Asset,
  AssetClass,
  DividendEvent,
  FinancialGoal,
  NavigationTab,
  Portfolio,
  Transaction,
} from './types/investments';
import {
  CURRENT_CDI_ANNUAL,
  CURRENT_IPCA_ANNUAL,
  USD_TO_BRL,
  calculateWeightedAveragePrice,
  getAssetCurrentBrl,
  setLiveMarketRates,
} from './utils/finance';
import {
  buildRealEvolution,
  buildRealMonthlyDividends,
} from './utils/portfolioAnalytics';
import { marketApi, type LiveSyncResult } from './services/marketApi';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ViewSkeleton } from './components/ui/ViewSkeleton';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { PwaInstallBanner } from './components/pwa/PwaInstallBanner';
import { AssetXRayModal } from './components/assets/AssetXRayModal';
import type { TxFilterPreset } from './components/personal/PersonalFinanceView';

// Code-split heavy route views via React.lazy
const DashboardView = lazy(() =>
  import('./components/dashboard/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const AssetsTableView = lazy(() =>
  import('./components/assets/AssetsTableView').then((m) => ({ default: m.AssetsTableView }))
);
const DividendsView = lazy(() =>
  import('./components/dividends/DividendsView').then((m) => ({ default: m.DividendsView }))
);
const PatrimonyView = lazy(() =>
  import('./components/patrimony/PatrimonyView').then((m) => ({ default: m.PatrimonyView }))
);
const ReturnView = lazy(() =>
  import('./components/return/ReturnView').then((m) => ({ default: m.ReturnView }))
);
const AnalysisView = lazy(() =>
  import('./components/analysis/AnalysisView').then((m) => ({ default: m.AnalysisView }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const DarfsView = lazy(() =>
  import('./components/darfs/DarfsView').then((m) => ({ default: m.DarfsView }))
);
const IrpfView = lazy(() =>
  import('./components/irpf/IrpfView').then((m) => ({ default: m.IrpfView }))
);
const GoalsView = lazy(() =>
  import('./components/goals/GoalsView').then((m) => ({ default: m.GoalsView }))
);
const TransactionsView = lazy(() =>
  import('./components/transactions/TransactionsView').then((m) => ({
    default: m.TransactionsView,
  }))
);
const PersonalFinanceView = lazy(() =>
  import('./components/personal/PersonalFinanceView').then((m) => ({
    default: m.PersonalFinanceView,
  }))
);
const PersonalDashboardView = lazy(() =>
  import('./components/personal/PersonalDashboardView').then((m) => ({
    default: m.PersonalDashboardView,
  }))
);
const BudgetsView = lazy(() =>
  import('./components/personal/BudgetsView').then((m) => ({ default: m.BudgetsView }))
);
const DebtsView = lazy(() =>
  import('./components/personal/DebtsView').then((m) => ({ default: m.DebtsView }))
);
const PersonalGoalsView = lazy(() =>
  import('./components/personal/PersonalGoalsView').then((m) => ({
    default: m.PersonalGoalsView,
  }))
);
const PersonalReportsView = lazy(() =>
  import('./components/personal/PersonalReportsView').then((m) => ({
    default: m.PersonalReportsView,
  }))
);
import {
  INITIAL_BUDGETS,
  INITIAL_DEBTS,
  INITIAL_PERSONAL_GOALS,
  type BankAccount,
  type CategoryBudget,
  type DebtItem,
  type PersonalGoal,
  type PersonalTransaction,
} from './types/personalFinance';
import {
  FINANCY_ACCOUNTS,
  FINANCY_TRANSACTIONS,
} from './data/financySeed';
import { NewPortfolioModal } from './components/modals/NewPortfolioModal';
import { AssetFormModal } from './components/modals/AssetFormModal';
import { DividendFormModal } from './components/modals/DividendFormModal';
import { IntegrationsModal } from './components/modals/IntegrationsModal';
import { CloudAuthModal } from './components/modals/CloudAuthModal';
import {
  cloudAuth,
  cloudVault,
  type CloudVaultData,
} from './services/cloudSync';

const INITIAL_GOALS: FinancialGoal[] = [
  {
    id: 'goal-1',
    title: 'Reserva de Emergência R$ 5.000',
    category: 'RESERVA',
    targetAmount: 5_000,
    deadline: '2027-06-30',
    color: '#3B82F6',
  },
  {
    id: 'goal-2',
    title: 'Primeiro R$ 10.000 Investidos',
    category: 'PATRIMONIO',
    targetAmount: 10_000,
    deadline: '2027-12-31',
    color: '#8B5CF6',
  },
  {
    id: 'goal-3',
    title: 'Renda Passiva de R$ 100/mês',
    category: 'RENDA_PASSIVA',
    targetAmount: 100,
    deadline: '2028-12-31',
    color: '#10B981',
  },
];

export default function App() {
  const [theme, setTheme] = useLocalStorage<'dark' | 'light'>('dk_theme', 'dark');
  const isOnline = useOnlineStatus();
  const [privacyMode, setPrivacyMode] = useState(false);
  const [activeProfile, setActiveProfile] = useLocalStorage<AppProfile>(
    'dk_active_profile',
    'financas'
  );
  const [activeTab, setActiveTab] = useState<NavigationTab>('pf-resumo');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Persisted State (v2 = Carteira real importada do Financy)
  const [portfolios, setPortfolios] = useLocalStorage<Portfolio[]>(
    'dk_portfolios_v2',
    INITIAL_PORTFOLIOS
  );
  const [assets, setAssets] = useLocalStorage<Asset[]>('dk_assets_v2', INITIAL_ASSETS);
  const [dividends, setDividends] = useLocalStorage<DividendEvent[]>(
    'dk_dividends_v3',
    INITIAL_DIVIDENDS
  );
  const [transactions, setTransactions] = useLocalStorage<Transaction[]>(
    'dk_transactions_v2',
    INITIAL_TRANSACTIONS
  );
  const [goals, setGoals] = useLocalStorage<FinancialGoal[]>('dk_goals_v2', INITIAL_GOALS);
  const [consolidatedTargets, setConsolidatedTargets] = useLocalStorage<
    Record<AssetClass, number>
  >('dk_consolidated_targets_v2', CONSOLIDATED_TARGET_ALLOCATION);
  const [paidDarfMonths, setPaidDarfMonths] = useLocalStorage<string[]>(
    'dk_paid_darfs_v2',
    []
  );
  const [bankAccounts, setBankAccounts] = useLocalStorage<BankAccount[]>(
    'dk_bank_accounts_v2',
    FINANCY_ACCOUNTS
  );
  const [personalTxs, setPersonalTxs] = useLocalStorage<PersonalTransaction[]>(
    'dk_personal_txs_v3',
    FINANCY_TRANSACTIONS
  );
  const [budgets, setBudgets] = useLocalStorage<CategoryBudget[]>(
    'dk_budgets_v1',
    INITIAL_BUDGETS
  );
  const [debts, setDebts] = useLocalStorage<DebtItem[]>('dk_debts_v1', INITIAL_DEBTS);
  const [personalGoals, setPersonalGoals] = useLocalStorage<PersonalGoal[]>(
    'dk_personal_goals_v1',
    INITIAL_PERSONAL_GOALS
  );

  const lastTabByProfileRef = useRef<Record<AppProfile, NavigationTab>>({
    financas: 'pf-resumo',
    investimentos: 'resumo',
  });
  const [pfInitialSubTab, setPfInitialSubTab] = useState<'cashflow' | 'transfers'>('cashflow');

  const handleSelectTab = (tab: NavigationTab) => {
    if (tab !== 'configuracoes') {
      const isPersonalTab = tab.startsWith('pf-');
      lastTabByProfileRef.current[isPersonalTab ? 'financas' : 'investimentos'] = tab;
      if (tab === 'pf-contas') setPfInitialSubTab('transfers');
      else if (tab === 'pf-transacoes') setPfInitialSubTab('cashflow');
    }
    setActiveTab(tab);
  };

  const handleSelectProfile = (profile: AppProfile) => {
    if (profile === activeProfile) return;
    lastTabByProfileRef.current[activeProfile] = activeTab;
    setActiveProfile(profile);
    setActiveTab(lastTabByProfileRef.current[profile]);
  };
  const [brapiToken, setBrapiToken] = useLocalStorage<string>('dk_brapi_token', '');
  const [liveRates, setLiveRates] = useLocalStorage('dk_live_rates', {
    cdi: CURRENT_CDI_ANNUAL,
    ipca: CURRENT_IPCA_ANNUAL,
    usd: USD_TO_BRL,
  });

  // UI & Modal State
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<string>('all');
  const [txFilterPreset, setTxFilterPreset] = useState<TxFilterPreset | null>(null);
  const [openAddPersonalTxNonce, setOpenAddPersonalTxNonce] = useState(0);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Portfolio | null>(null);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [dividendModalOpen, setDividendModalOpen] = useState(false);
  const [editingDividend, setEditingDividend] = useState<DividendEvent | null>(null);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [firebaseVersion, setFirebaseVersion] = useState(0);
  const isApplyingRemoteRef = useRef(false);
  const initialRemoteLoadedRef = useRef(false);
  const pendingLocalSaveRef = useRef(false);
  const ignoreRemoteUntilRef = useRef<number>(0);
  const lastSyncedHashRef = useRef<string>('');
  const [lastSync, setLastSync] = useState<LiveSyncResult | null>(null);
  const [toast, setToast] = useState<{ msg: string; allowUndo?: boolean } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string, allowUndo = false) => {
    setToast({ msg, allowUndo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), allowUndo ? 6000 : 4000);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    setLiveMarketRates(liveRates);
  }, [liveRates]);

  // Always keep a ref to the freshest local vault payload (avoids stale closures in listeners/timers)
  const latestVaultRef = useRef({
    portfolios,
    assets,
    dividends,
    transactions,
    goals,
    consolidatedTargets,
    paidDarfMonths,
    bankAccounts,
    personalTxs,
    budgets,
    debts,
    personalGoals,
  });
  latestVaultRef.current = {
    portfolios,
    assets,
    dividends,
    transactions,
    goals,
    consolidatedTargets,
    paidDarfMonths,
    bankAccounts,
    personalTxs,
    budgets,
    debts,
    personalGoals,
  };

  // ================= UNDO / REVERTER AÇÕES (AMBOS OS PERFIS) =================
  type VaultSnapshot = typeof latestVaultRef.current;
  interface UndoEntry {
    id: string;
    label: string;
    state: VaultSnapshot;
  }
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);

  const pushUndoSnapshot = (label: string) => {
    try {
      const cloned = JSON.parse(JSON.stringify(latestVaultRef.current)) as VaultSnapshot;
      setUndoStack((prev) => [{ id: `undo-${Date.now()}-${Math.random()}`, label, state: cloned }, ...prev].slice(0, 15));
    } catch {
      // ignore serialization failure
    }
  };

  const handleUndo = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      const s = latest.state;
      setPortfolios(s.portfolios);
      setAssets(s.assets);
      setDividends(s.dividends);
      setTransactions(s.transactions);
      setGoals(s.goals);
      setConsolidatedTargets(s.consolidatedTargets);
      setPaidDarfMonths(s.paidDarfMonths);
      setBankAccounts(s.bankAccounts);
      setPersonalTxs(s.personalTxs);
      setBudgets(s.budgets);
      setDebts(s.debts);
      setPersonalGoals(s.personalGoals);
      showToast(`Ação revertida: "${latest.label}"`, false);
      return rest;
    });
  };

  // Atalho global Ctrl+Z / Cmd+Z para desfazer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        const isEditable =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          (e.target as HTMLElement | null)?.isContentEditable;
        if (!isEditable && undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoStack.length]);

  const pushCurrentStateToCloud = async (force = false) => {
    if (!cloudUser) return;
    const payload = latestVaultRef.current;
    const hash = JSON.stringify(payload);
    if (!force && hash === lastSyncedHashRef.current) {
      pendingLocalSaveRef.current = false;
      return;
    }
    pendingLocalSaveRef.current = true;
    ignoreRemoteUntilRef.current = Date.now() + 5000;
    setCloudSyncStatus('syncing');
    try {
      await cloudVault.saveVault(cloudUser.uid, payload);
      lastSyncedHashRef.current = hash;
      ignoreRemoteUntilRef.current = Date.now() + 2500;
      setLastCloudSyncAt(new Date().toLocaleTimeString('pt-BR'));
      setCloudSyncStatus('synced');
    } catch (err) {
      console.error('[CloudSync] Erro ao salvar no Firestore:', err);
      setCloudSyncStatus('error');
    } finally {
      pendingLocalSaveRef.current = false;
    }
  };

  // ================= FIREBASE AUTH + REAL-TIME CLOUD SYNC =================
  useEffect(() => {
    const unsub = cloudAuth.subscribeAuth((u) => {
      setCloudUser(u);
      initialRemoteLoadedRef.current = false;
      pendingLocalSaveRef.current = false;
      ignoreRemoteUntilRef.current = 0;
      lastSyncedHashRef.current = '';
      if (!u) setCloudSyncStatus('idle');
    });
    return () => unsub();
  }, [firebaseVersion]);

  useEffect(() => {
    if (!cloudUser) return;
    const unsub = cloudVault.subscribeVault(
      cloudUser.uid,
      (remote: CloudVaultData) => {
        // Never overwrite while the user has an unsaved local edit or just saved!
        if (pendingLocalSaveRef.current || Date.now() < ignoreRemoteUntilRef.current) return;

        // Save an automatic local recovery snapshot before the first remote sync overwrites local state
        if (!initialRemoteLoadedRef.current) {
          try {
            const localSnapshot = latestVaultRef.current;
            const localHash = JSON.stringify(localSnapshot);
            const remoteComparable = JSON.stringify({
              portfolios: Array.isArray(remote.portfolios) ? remote.portfolios : localSnapshot.portfolios,
              assets: Array.isArray(remote.assets) ? remote.assets : localSnapshot.assets,
              dividends: Array.isArray(remote.dividends) ? remote.dividends : localSnapshot.dividends,
              transactions: Array.isArray(remote.transactions) ? remote.transactions : localSnapshot.transactions,
              goals: Array.isArray(remote.goals) ? remote.goals : localSnapshot.goals,
              consolidatedTargets: remote.consolidatedTargets ?? localSnapshot.consolidatedTargets,
              paidDarfMonths: Array.isArray(remote.paidDarfMonths) ? remote.paidDarfMonths : localSnapshot.paidDarfMonths,
              bankAccounts: Array.isArray(remote.bankAccounts) ? remote.bankAccounts : localSnapshot.bankAccounts,
              personalTxs: Array.isArray(remote.personalTxs) ? remote.personalTxs : localSnapshot.personalTxs,
              budgets: Array.isArray(remote.budgets) ? remote.budgets : localSnapshot.budgets,
              debts: Array.isArray(remote.debts) ? remote.debts : localSnapshot.debts,
              personalGoals: Array.isArray(remote.personalGoals) ? remote.personalGoals : localSnapshot.personalGoals,
            });
            if (localHash !== remoteComparable) {
              window.localStorage.setItem(
                'dk_pre_sync_backup_v1',
                JSON.stringify({
                  savedAt: new Date().toISOString(),
                  ...localSnapshot,
                })
              );
            }
          } catch {
            // ignore storage quota errors
          }
        }

        isApplyingRemoteRef.current = true;
        initialRemoteLoadedRef.current = true;

        const nextVault = {
          portfolios: Array.isArray(remote.portfolios) ? remote.portfolios : latestVaultRef.current.portfolios,
          assets: Array.isArray(remote.assets) ? remote.assets : latestVaultRef.current.assets,
          dividends: Array.isArray(remote.dividends) ? remote.dividends : latestVaultRef.current.dividends,
          transactions: Array.isArray(remote.transactions) ? remote.transactions : latestVaultRef.current.transactions,
          goals: Array.isArray(remote.goals) ? remote.goals : latestVaultRef.current.goals,
          consolidatedTargets: remote.consolidatedTargets ?? latestVaultRef.current.consolidatedTargets,
          paidDarfMonths: Array.isArray(remote.paidDarfMonths) ? remote.paidDarfMonths : latestVaultRef.current.paidDarfMonths,
          bankAccounts: Array.isArray(remote.bankAccounts) ? remote.bankAccounts : latestVaultRef.current.bankAccounts,
          personalTxs: Array.isArray(remote.personalTxs) ? remote.personalTxs : latestVaultRef.current.personalTxs,
          budgets: Array.isArray(remote.budgets) ? remote.budgets : latestVaultRef.current.budgets,
          debts: Array.isArray(remote.debts) ? remote.debts : latestVaultRef.current.debts,
          personalGoals: Array.isArray(remote.personalGoals) ? remote.personalGoals : latestVaultRef.current.personalGoals,
        };

        lastSyncedHashRef.current = JSON.stringify(nextVault);

        setPortfolios(nextVault.portfolios);
        setAssets(nextVault.assets);
        setDividends(nextVault.dividends);
        setTransactions(nextVault.transactions);
        setGoals(nextVault.goals);
        setConsolidatedTargets(nextVault.consolidatedTargets);
        setPaidDarfMonths(nextVault.paidDarfMonths);
        setBankAccounts(nextVault.bankAccounts);
        setPersonalTxs(nextVault.personalTxs);
        setBudgets(nextVault.budgets);
        setDebts(nextVault.debts);
        setPersonalGoals(nextVault.personalGoals);

        setLastCloudSyncAt(new Date().toLocaleTimeString('pt-BR'));
        setCloudSyncStatus('synced');

        setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 300);
      },
      () => {
        setCloudSyncStatus('error');
      },
      () => {
        // First time this user connects: immediately seed Firestore with local state
        initialRemoteLoadedRef.current = true;
        void pushCurrentStateToCloud(true);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudUser?.uid, firebaseVersion]);

  // Auto-save debounced to Firestore ONLY when user actually changed local state after initial load
  useEffect(() => {
    if (!cloudUser || isApplyingRemoteRef.current || !initialRemoteLoadedRef.current) return;
    const hash = JSON.stringify(latestVaultRef.current);
    if (hash === lastSyncedHashRef.current) return;

    // Lock out incoming stale remote snapshots until our local edit is saved
    pendingLocalSaveRef.current = true;
    ignoreRemoteUntilRef.current = Date.now() + 5000;
    const timer = setTimeout(() => {
      void pushCurrentStateToCloud();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cloudUser?.uid,
    portfolios,
    assets,
    dividends,
    transactions,
    goals,
    consolidatedTargets,
    paidDarfMonths,
    bankAccounts,
    personalTxs,
    budgets,
    debts,
    personalGoals,
  ]);

  // Also flush pending sync automatically when switching tabs/minimizing on mobile
  useEffect(() => {
    if (!cloudUser) return;
    const handleVisibility = () => {
      if (
        document.visibilityState === 'hidden' &&
        !isApplyingRemoteRef.current &&
        pendingLocalSaveRef.current
      ) {
        void pushCurrentStateToCloud();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudUser?.uid]);

  // Sincronização automática ao abrir a plataforma para trazer cotações reais de mercado
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await marketApi.syncAllMarketData(assets, brapiToken || undefined);
        if (!active) return;
        if (result.b3Count + result.stocksUsCount + result.cryptoCount > 0) {
          setAssets(result.updatedAssets);
        }
        if (result.usdToBrl || result.cdiAnnual || result.ipcaAnnual) {
          const nextRates = {
            cdi: result.cdiAnnual ?? liveRates.cdi,
            ipca: result.ipcaAnnual ?? liveRates.ipca,
            usd: result.usdToBrl ?? liveRates.usd,
          };
          setLiveMarketRates(nextRates);
          setLiveRates(nextRates);
        }
        setLastSync(result);
      } catch {
        // Keep cached prices silently
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedPortfolio = useMemo(
    () => portfolios.find((p) => p.id === selectedPortfolioId) ?? null,
    [portfolios, selectedPortfolioId]
  );

  const visibleAssets = useMemo(
    () =>
      selectedPortfolioId === 'all'
        ? assets
        : assets.filter((a) => a.portfolioId === selectedPortfolioId),
    [assets, selectedPortfolioId]
  );

  const visibleDividends = useMemo(
    () =>
      selectedPortfolioId === 'all'
        ? dividends
        : dividends.filter((d) => d.portfolioId === selectedPortfolioId),
    [dividends, selectedPortfolioId]
  );

  const visibleTransactions = useMemo(
    () =>
      selectedPortfolioId === 'all'
        ? transactions
        : transactions.filter((t) => t.portfolioId === selectedPortfolioId),
    [transactions, selectedPortfolioId]
  );

  const targetAllocation = selectedPortfolio
    ? selectedPortfolio.targetAllocation
    : consolidatedTargets;

  const totalPatrimonyBrl = useMemo(
    () => visibleAssets.reduce((sum, a) => sum + getAssetCurrentBrl(a), 0),
    [visibleAssets]
  );

  const realEvolution = useMemo(
    () => buildRealEvolution(visibleAssets, visibleTransactions),
    [visibleAssets, visibleTransactions]
  );

  const monthlyPassiveIncome = useMemo(() => {
    const series = buildRealMonthlyDividends(visibleDividends);
    if (series.length === 0) return 0;
    return series.reduce((s, m) => s + m.total, 0) / series.length;
  }, [visibleDividends]);

  // ================= LIVE API SYNC =================
  const handleSyncMarketData = async () => {
    setIsRefreshing(true);
    try {
      const result = await marketApi.syncAllMarketData(assets, brapiToken || undefined);
      setAssets(result.updatedAssets);
      const nextRates = {
        cdi: result.cdiAnnual ?? liveRates.cdi,
        ipca: result.ipcaAnnual ?? liveRates.ipca,
        usd: result.usdToBrl ?? liveRates.usd,
      };
      setLiveMarketRates(nextRates);
      setLiveRates(nextRates);
      setLastSync(result);
      showToast(
        `Cotações reais atualizadas (${result.timestamp}): ${result.b3Count} B3 · ${result.stocksUsCount} US · ${result.cryptoCount} Cripto${
          result.usdToBrl ? ` · USD R$ ${result.usdToBrl.toFixed(2)}` : ''
        }`
      );
    } catch {
      showToast('Erro ao consultar APIs externas. Verifique sua conexão.');
    } finally {
      setIsRefreshing(false);
    }
  };

  // ================= PORTFOLIO CRUD =================
  const handleSavePortfolio = (portfolio: Portfolio) => {
    setPortfolios((prev) => {
      const exists = prev.some((p) => p.id === portfolio.id);
      return exists
        ? prev.map((p) => (p.id === portfolio.id ? portfolio : p))
        : [...prev, portfolio];
    });
    setSelectedPortfolioId(portfolio.id);
    showToast(`Carteira "${portfolio.name}" salva com sucesso!`);
  };

  const handleDeletePortfolio = (portfolioId: string) => {
    const remaining = portfolios.filter((p) => p.id !== portfolioId);
    if (remaining.length === 0) return;
    const fallbackId = remaining[0].id;
    setPortfolios(remaining);
    setAssets((prev) =>
      prev.map((a) => (a.portfolioId === portfolioId ? { ...a, portfolioId: fallbackId } : a))
    );
    if (selectedPortfolioId === portfolioId) setSelectedPortfolioId('all');
    showToast('Carteira excluída e ativos movidos para outra carteira.');
  };

  const handleSaveTargetAllocation = (next: Record<AssetClass, number>) => {
    if (selectedPortfolio) {
      setPortfolios((prev) =>
        prev.map((p) =>
          p.id === selectedPortfolio.id ? { ...p, targetAllocation: next } : p
        )
      );
    } else {
      setConsolidatedTargets(next);
    }
    showToast('Metas de alocação salvas!');
  };

  // ================= ASSET CRUD =================
  const handleSaveAsset = (asset: Asset) => {
    setAssets((prev) => {
      const exists = prev.some((a) => a.id === asset.id);
      return exists ? prev.map((a) => (a.id === asset.id ? asset : a)) : [asset, ...prev];
    });
    showToast(`Ativo ${asset.ticker} salvo na carteira!`);
  };

  const handleDeleteAsset = (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    setAssets((prev) => prev.filter((a) => a.id !== assetId));
    if (selectedAsset?.id === assetId) setSelectedAsset(null);
    if (target) showToast(`Ativo ${target.ticker} removido da carteira.`);
  };

  const handleSaveAssetThesis = (
    assetId: string,
    thesis: { whyBought: string; sellTrigger: string; lastReviewed: string }
  ) => {
    setAssets((prev) => prev.map((a) => (a.id === assetId ? { ...a, thesis } : a)));
    setSelectedAsset((prev) => (prev && prev.id === assetId ? { ...prev, thesis } : prev));
    showToast('Diário de tese salvo e sincronizado!');
  };

  // ================= DIVIDEND CRUD =================
  const handleSaveDividend = (ev: DividendEvent) => {
    setDividends((prev) => {
      const exists = prev.some((d) => d.id === ev.id);
      return exists ? prev.map((d) => (d.id === ev.id ? ev : d)) : [ev, ...prev];
    });
    showToast(`Provento de ${ev.ticker} salvo!`);
  };

  const handleDeleteDividend = (id: string) => {
    setDividends((prev) => prev.filter((d) => d.id !== id));
    showToast('Provento excluído.');
  };

  const handleToggleDividendStatus = (id: string) => {
    setDividends((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, status: d.status === 'PAGO' ? 'A_RECEBER' : 'PAGO' }
          : d
      )
    );
  };

  // ================= GOALS & DARF STATUS =================
  const handleAddGoal = (goalData: Omit<FinancialGoal, 'id'>) => {
    setGoals((prev) => [{ ...goalData, id: `goal-${Date.now()}` }, ...prev]);
    showToast(`Meta "${goalData.title}" criada!`);
  };

  const handleDeleteGoal = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    showToast('Meta removida.');
  };

  const handleToggleDarfPaid = (month: string) => {
    setPaidDarfMonths((prev) =>
      prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
    );
  };

  // ================= TRANSACTIONS CRUD =================
  const applyTransactionsToAssets = (
    newTxs: Transaction[],
    marketQuote?: {
      price?: number;
      name?: string;
      sector?: string;
      priceUsd?: number;
      change24h?: number;
    }
  ) => {
    setAssets((prev) => {
      const updated = [...prev];
      for (const tx of newTxs) {
        const idx = updated.findIndex(
          (a) => a.ticker.toUpperCase() === tx.ticker.toUpperCase()
        );
        if (idx >= 0) {
          const target = updated[idx];
          if (target.assetClass === 'RENDA_FIXA') {
            updated[idx] = {
              ...target,
              investedAmount:
                tx.type === 'VENDA'
                  ? Math.max(0, target.investedAmount - tx.quantity * tx.unitPrice)
                  : target.investedAmount + tx.quantity * tx.unitPrice,
            };
          } else {
            const { newQuantity, newAveragePrice } = calculateWeightedAveragePrice(
              target.quantity,
              target.averagePrice,
              tx.type,
              tx.quantity,
              tx.unitPrice,
              tx.fees
            );
            const livePrice =
              marketQuote?.price && marketQuote.price > 0
                ? marketQuote.price
                : target.currentPrice;
            updated[idx] = {
              ...target,
              quantity: Number(newQuantity.toFixed(6)),
              averagePrice: Number(newAveragePrice.toFixed(4)),
              currentPrice: livePrice,
              ...(target.assetClass === 'CRIPTO'
                ? {
                    priceBrl: livePrice,
                    priceUsd: marketQuote?.priceUsd ?? target.priceUsd,
                    change24h: marketQuote?.change24h ?? target.change24h,
                  }
                : {}),
            };
          }
        } else if (tx.type !== 'VENDA') {
          const livePrice =
            marketQuote?.price && marketQuote.price > 0 ? marketQuote.price : tx.unitPrice;
          const resolvedName = marketQuote?.name || tx.assetName || tx.ticker.toUpperCase();
          const resolvedSector = marketQuote?.sector;
          const baseHistory = [
            { date: 'Aporte', price: tx.unitPrice },
            { date: 'Atual', price: livePrice },
          ];
          if (tx.assetClass === 'RENDA_FIXA') {
            const meta = tx.fixedIncomeMeta;
            const subType = meta?.subType ?? 'CDB';
            const indexer = meta?.indexer ?? 'CDI';
            const contractedRate = meta?.contractedRate ?? 100;
            const taxExempt = meta?.taxExempt ?? (subType === 'LCI' || subType === 'LCA');
            const rateLabel =
              indexer === 'CDI'
                ? `${contractedRate}% CDI${taxExempt ? ' (Isento)' : ''}`
                : indexer === 'IPCA'
                ? `IPCA + ${contractedRate.toFixed(2).replace('.', ',')}%`
                : `${contractedRate.toFixed(2).replace('.', ',')}% a.a.`;
            const invested = Number((tx.quantity * tx.unitPrice).toFixed(2));
            updated.unshift({
              id: `asset-${Date.now()}-${tx.ticker}`,
              portfolioId: tx.portfolioId,
              ticker: tx.ticker.toUpperCase(),
              name: tx.assetName || `${subType} ${rateLabel}`,
              assetClass: 'RENDA_FIXA',
              subType,
              issuer: meta?.issuer ?? (subType === 'TESOURO_DIRETO' ? 'Tesouro Nacional' : 'Emissor'),
              indexer,
              rateLabel,
              contractedRate,
              investedAmount: invested,
              quantity: 1,
              averagePrice: invested,
              currentPrice: invested,
              currency: 'BRL',
              sector: subType === 'TESOURO_DIRETO' ? 'Título Público' : 'Renda Fixa',
              applicationDate: tx.date,
              maturityDate: meta?.maturityDate ?? '2028-12-31',
              liquidity: meta?.liquidity ?? 'Diária',
              taxExempt,
              fgcCovered: subType === 'CDB' || subType === 'LCI' || subType === 'LCA',
              priceHistory: [
                { date: tx.date.slice(0, 7), price: invested },
                { date: 'Atual', price: invested },
              ],
            });
          } else if (tx.assetClass === 'FII') {
            updated.unshift({
              id: `asset-${Date.now()}-${tx.ticker}`,
              portfolioId: tx.portfolioId,
              ticker: tx.ticker.toUpperCase(),
              name: resolvedName,
              assetClass: 'FII',
              quantity: tx.quantity,
              averagePrice: tx.unitPrice,
              currentPrice: livePrice,
              currency: 'BRL',
              sector: resolvedSector || 'Fundos Imobiliários',
              segment: 'Tijolo',
              pvp: 1.0,
              dyMonthly: 0.85,
              dy12m: 10.2,
              lastDividend: Number((livePrice * 0.0085).toFixed(2)),
              vacancy: 3.0,
              netWorthPerShare: livePrice,
              propertiesCount: 10,
              liquidityDaily: 3_000_000,
              priceHistory: baseHistory,
            });
          } else if (tx.assetClass === 'CRIPTO') {
            updated.unshift({
              id: `asset-${Date.now()}-${tx.ticker}`,
              portfolioId: tx.portfolioId,
              ticker: tx.ticker.toUpperCase(),
              name: resolvedName,
              assetClass: 'CRIPTO',
              quantity: tx.quantity,
              averagePrice: tx.unitPrice,
              currentPrice: livePrice,
              priceBrl: livePrice,
              priceUsd:
                marketQuote?.priceUsd ?? Number((livePrice / liveRates.usd).toFixed(2)),
              change24h: marketQuote?.change24h ?? 0,
              marketCapRank: 10,
              allTimeHighUsd: Number(((livePrice / liveRates.usd) * 1.2).toFixed(2)),
              network: 'Mainnet',
              currency: 'BRL',
              sector: resolvedSector || 'Criptoativo',
              priceHistory: baseHistory,
            });
          } else {
            updated.unshift({
              id: `asset-${Date.now()}-${tx.ticker}`,
              portfolioId: tx.portfolioId,
              ticker: tx.ticker.toUpperCase(),
              name: resolvedName,
              assetClass: tx.assetClass === 'STOCK_US' ? 'STOCK_US' : 'ACAO_BR',
              quantity: tx.quantity,
              averagePrice: tx.unitPrice,
              currentPrice: livePrice,
              currency: tx.assetClass === 'STOCK_US' ? 'USD' : 'BRL',
              sector: resolvedSector || 'Geral',
              pl: 10,
              pvp: 1.5,
              dy: 5.0,
              roe: 16,
              netMargin: 14,
              debtToEbitda: 1.2,
              cagrProfit5y: 10,
              payout: 45,
              profitableLast5Years: true,
              evEbitda: 7.5,
              lpa: Number((livePrice / 10).toFixed(2)),
              vpa: Number((livePrice / 1.5).toFixed(2)),
              lastDividend: Number((livePrice * 0.012).toFixed(2)),
              priceHistory: baseHistory,
            });
          }
        }
      }
      return updated;
    });
  };

  const refreshSingleAssetQuote = async (ticker: string, assetClass: AssetClass) => {
    if (assetClass === 'RENDA_FIXA') return;
    const quote = await marketApi.lookupTickerQuote(ticker, assetClass, brapiToken || undefined);
    if (!quote || quote.price <= 0) return;
    setAssets((prev) =>
      prev.map((a) => {
        if (a.ticker.toUpperCase() !== ticker.toUpperCase()) return a;
        const updatedHistory =
          a.priceHistory.length > 0
            ? [
                ...a.priceHistory.slice(0, -1),
                { ...a.priceHistory[a.priceHistory.length - 1], price: quote.price },
              ]
            : a.priceHistory;
        if (a.assetClass === 'CRIPTO') {
          return {
            ...a,
            name: quote.name || a.name,
            sector: quote.sector || a.sector,
            currentPrice: quote.price,
            priceBrl: quote.price,
            priceUsd: quote.priceUsd ?? a.priceUsd,
            change24h: quote.change24h ?? a.change24h,
            priceHistory: updatedHistory,
          };
        }
        return {
          ...a,
          name: quote.name || a.name,
          sector: quote.sector || a.sector,
          currentPrice: quote.price,
          priceHistory: updatedHistory,
        };
      })
    );
  };

  const handleAddTransaction = (
    txData: Omit<Transaction, 'id'>,
    marketQuote?: {
      price?: number;
      name?: string;
      sector?: string;
      priceUsd?: number;
      change24h?: number;
    },
    fundingAccountId?: string
  ) => {
    const newTx: Transaction = { ...txData, id: `tx-${Date.now()}` };
    pushUndoSnapshot(`${txData.type} ${txData.ticker}`);
    setTransactions((prev) => [newTx, ...prev]);
    applyTransactionsToAssets([newTx], marketQuote);
    // Garante cotação real atualizada da bolsa (Yahoo Finance / CoinGecko) para exibir variação e ganho/perda imediatamente
    void refreshSingleAssetQuote(newTx.ticker, newTx.assetClass);

    // Se uma conta de investimentos foi vinculada, debita (COMPRA) ou credita (VENDA) automaticamente no Caixa!
    if (fundingAccountId && (txData.type === 'COMPRA' || txData.type === 'VENDA')) {
      const rawTotal = txData.quantity * txData.unitPrice + txData.fees;
      const totalBrl = Number(
        (txData.assetClass === 'STOCK_US' ? rawTotal * liveRates.usd : rawTotal).toFixed(2)
      );
      if (totalBrl > 0) {
        const accName =
          bankAccounts.find((a) => a.id === fundingAccountId)?.name ?? 'INVESTIMENTO';
        setPersonalTxs((prev) => [
          {
            id: `ptx-inv-${newTx.id}`,
            type:
              txData.type === 'COMPRA'
                ? 'APORTE_INVESTIMENTO'
                : 'RESGATE_INVESTIMENTO',
            description:
              txData.type === 'COMPRA'
                ? `Compra de ${txData.ticker} (${txData.quantity}x)`
                : `Venda de ${txData.ticker} (${txData.quantity}x)`,
            category: 'Investimentos',
            subcategory:
              txData.assetClass === 'FII'
                ? 'FIIs'
                : txData.assetClass === 'RENDA_FIXA'
                ? 'Renda Fixa / CDB'
                : txData.assetClass === 'CRIPTO'
                ? 'Criptomoedas'
                : 'Ações',
            amount: totalBrl,
            date: txData.date,
            accountId: fundingAccountId,
            linkedTicker: txData.ticker,
            paymentMethod: 'Conta / Débito',
            notes: `Integrado automaticamente via Lançamentos (${accName})`,
            status: 'PAGO',
          },
          ...prev,
        ]);
        showToast(
          `${txData.type} em ${txData.ticker} registrada e ${
            txData.type === 'COMPRA' ? 'debitada de' : 'creditada em'
          } ${accName}!`
        );
        return;
      }
    }

    showToast(`Lançamento ${newTx.type} em ${newTx.ticker} registrado!`);
  };

  const handleUpdateTransaction = (updatedTx: Transaction) => {
    pushUndoSnapshot(`Editar lançamento ${updatedTx.ticker}`);
    setTransactions((prev) => {
      const nextTxs = prev.map((t) => (t.id === updatedTx.id ? updatedTx : t));
      // Recalculate affected ticker position from its chronological transactions
      const tickerKey = updatedTx.ticker.toUpperCase();
      const tickerTxs = nextTxs
        .filter((t) => t.ticker.toUpperCase() === tickerKey)
        .sort((a, b) => a.date.localeCompare(b.date));

      if (tickerTxs.length > 0) {
        let qty = 0;
        let avg = 0;
        for (const t of tickerTxs) {
          const res = calculateWeightedAveragePrice(
            qty,
            avg,
            t.type,
            t.quantity,
            t.unitPrice,
            t.fees
          );
          qty = res.newQuantity;
          avg = res.newAveragePrice;
        }
        setAssets((prevAssets) =>
          prevAssets.map((a) => {
            if (a.ticker.toUpperCase() !== tickerKey) return a;
            if (a.assetClass === 'RENDA_FIXA') {
              const totalInvested = tickerTxs.reduce(
                (sum, t) =>
                  t.type === 'VENDA'
                    ? Math.max(0, sum - t.quantity * t.unitPrice)
                    : sum + t.quantity * t.unitPrice,
                0
              );
              return { ...a, investedAmount: Number(totalInvested.toFixed(2)), averagePrice: Number(totalInvested.toFixed(2)) };
            }
            return {
              ...a,
              quantity: Number(qty.toFixed(6)),
              averagePrice: Number(avg.toFixed(2)),
            };
          })
        );
      }
      return nextTxs;
    });
    // Atualiza o débito/crédito vinculado na conta de investimento, se existir
    const linkedId = `ptx-inv-${updatedTx.id}`;
    const rawUpdatedTotal = updatedTx.quantity * updatedTx.unitPrice + updatedTx.fees;
    const updatedTotalBrl = Number(
      (updatedTx.assetClass === 'STOCK_US' ? rawUpdatedTotal * liveRates.usd : rawUpdatedTotal).toFixed(2)
    );
    setPersonalTxs((prev) =>
      prev.map((p) =>
        p.id === linkedId
          ? {
              ...p,
              type: updatedTx.type === 'VENDA' ? 'RESGATE_INVESTIMENTO' : 'APORTE_INVESTIMENTO',
              description:
                updatedTx.type === 'VENDA'
                  ? `Venda de ${updatedTx.ticker} (${updatedTx.quantity}x)`
                  : `Compra de ${updatedTx.ticker} (${updatedTx.quantity}x)`,
              amount: updatedTotalBrl,
              date: updatedTx.date,
              linkedTicker: updatedTx.ticker,
            }
          : p
      )
    );
    showToast(`Lançamento de ${updatedTx.ticker} atualizado!`);
  };

  const handleDeleteTransaction = (txId: string) => {
    const removed = transactions.find((t) => t.id === txId);
    if (removed) pushUndoSnapshot(`Excluir ${removed.type} ${removed.ticker}`);
    setTransactions((prev) => {
      const nextTxs = prev.filter((t) => t.id !== txId);
      if (removed) {
        const tickerKey = removed.ticker.toUpperCase();
        const remainingForTicker = nextTxs
          .filter((t) => t.ticker.toUpperCase() === tickerKey)
          .sort((a, b) => a.date.localeCompare(b.date));

        if (remainingForTicker.length === 0) {
          setAssets((prevAssets) =>
            prevAssets.filter((a) => a.ticker.toUpperCase() !== tickerKey)
          );
        } else {
          let qty = 0;
          let avg = 0;
          for (const t of remainingForTicker) {
            const res = calculateWeightedAveragePrice(
              qty,
              avg,
              t.type,
              t.quantity,
              t.unitPrice,
              t.fees
            );
            qty = res.newQuantity;
            avg = res.newAveragePrice;
          }
          setAssets((prevAssets) =>
            prevAssets.map((a) => {
              if (a.ticker.toUpperCase() !== tickerKey) return a;
              if (a.assetClass === 'RENDA_FIXA') {
                const totalInvested = remainingForTicker.reduce(
                  (sum, t) =>
                    t.type === 'VENDA'
                      ? Math.max(0, sum - t.quantity * t.unitPrice)
                      : sum + t.quantity * t.unitPrice,
                  0
                );
                return {
                  ...a,
                  investedAmount: Number(totalInvested.toFixed(2)),
                  averagePrice: Number(totalInvested.toFixed(2)),
                };
              }
              return {
                ...a,
                quantity: Number(qty.toFixed(6)),
                averagePrice: Number(avg.toFixed(4)),
              };
            })
          );
        }
      }
      return nextTxs;
    });

    // Estorna automaticamente o débito/crédito vinculado na conta de investimento
    if (removed && (removed.type === 'COMPRA' || removed.type === 'VENDA')) {
      const expectedPersonalType =
        removed.type === 'COMPRA' ? 'APORTE_INVESTIMENTO' : 'RESGATE_INVESTIMENTO';
      const rawRemovedTotal = removed.quantity * removed.unitPrice + removed.fees;
      const removedTotalBrl = Number(
        (removed.assetClass === 'STOCK_US' ? rawRemovedTotal * liveRates.usd : rawRemovedTotal).toFixed(2)
      );
      const exactLinkedId = `ptx-inv-${removed.id}`;

      setPersonalTxs((prev) => {
        if (prev.some((p) => p.id === exactLinkedId)) {
          return prev.filter((p) => p.id !== exactLinkedId);
        }
        // Fallback para lançamentos antigos criados antes do vínculo por ID
        let removedOne = false;
        return prev.filter((p) => {
          if (removedOne) return true;
          const matchesLegacy =
            p.type === expectedPersonalType &&
            p.linkedTicker?.toUpperCase() === removed.ticker.toUpperCase() &&
            p.date === removed.date &&
            Math.abs(p.amount - removedTotalBrl) < 0.05;
          if (matchesLegacy) {
            removedOne = true;
            return false;
          }
          return true;
        });
      });
    }

    showToast('Lançamento excluído, posição recalculada e saldo da conta estornado.', true);
  };

  const handleImportTransactions = (imported: Transaction[]) => {
    pushUndoSnapshot(`Importar ${imported.length} ordens B3`);
    setTransactions((prev) => [...imported, ...prev]);
    applyTransactionsToAssets(imported);
    showToast(`${imported.length} negociações B3 importadas!`, true);
  };

  // ================= PERSONAL FINANCE & INTEGRATED TRANSFERS =================
  const handleAddBankAccount = (acc: Omit<BankAccount, 'id'>) => {
    pushUndoSnapshot(`Criar conta ${acc.name}`);
    setBankAccounts((prev) => [...prev, { ...acc, id: `acc-${Date.now()}` }]);
    showToast(`Conta "${acc.name}" adicionada!`, true);
  };

  const handleUpdateBankAccount = (updated: BankAccount) => {
    pushUndoSnapshot(`Editar conta ${updated.name}`);
    setBankAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    showToast(`Conta "${updated.name}" atualizada!`, true);
  };

  const handleDeleteBankAccount = (id: string) => {
    const acc = bankAccounts.find((a) => a.id === id);
    pushUndoSnapshot(`Excluir conta ${acc?.name ?? ''}`.trim());
    setBankAccounts((prev) => prev.filter((a) => a.id !== id));
    showToast('Conta removida.', true);
  };

  const handleAddPersonalTx = (tx: Omit<PersonalTransaction, 'id'>) => {
    pushUndoSnapshot(`Adicionar ${tx.description}`);
    setPersonalTxs((prev) => [{ ...tx, id: `ptx-${Date.now()}` }, ...prev]);
    showToast(
      tx.type === 'TRANSFERENCIA'
        ? 'Transferência entre contas realizada!'
        : `${tx.type === 'RECEITA' ? 'Receita' : 'Despesa'} registrada!`,
      true
    );
  };

  const handleAddMultiplePersonalTxs = (txs: Omit<PersonalTransaction, 'id'>[]) => {
    if (txs.length === 0) return;
    pushUndoSnapshot(`Adicionar ${txs.length} lançamento(s)`);
    const base = Date.now();
    const withIds: PersonalTransaction[] = txs.map((tx, idx) => ({
      ...tx,
      id: `ptx-${base}-${idx}`,
    }));
    setPersonalTxs((prev) => [...withIds, ...prev]);
    showToast(`${withIds.length} lançamento(s) registrado(s) com sucesso!`, true);
  };

  const handleUpdatePersonalTx = (updated: PersonalTransaction) => {
    pushUndoSnapshot(`Editar ${updated.description}`);
    setPersonalTxs((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast('Movimentação atualizada!', true);
  };

  const handleDeletePersonalTx = (id: string) => {
    const target = personalTxs.find((t) => t.id === id);
    pushUndoSnapshot(`Excluir ${target?.description ?? 'movimentação'}`);
    setPersonalTxs((prev) => prev.filter((t) => t.id !== id));
    showToast('Movimentação excluída.', true);
  };

  const handleBulkDeletePersonalTxs = (ids: string[]) => {
    pushUndoSnapshot(`Excluir ${ids.length} movimentações`);
    const idSet = new Set(ids);
    setPersonalTxs((prev) => prev.filter((t) => !idSet.has(t.id)));
    showToast(`${ids.length} movimentações excluídas.`, true);
  };

  const handleBulkUpdatePersonalTxs = (
    ids: string[],
    patch: Partial<Pick<PersonalTransaction, 'category' | 'subcategory' | 'accountId' | 'status'>>
  ) => {
    pushUndoSnapshot(`Editar ${ids.length} movimentações em lote`);
    const idSet = new Set(ids);
    setPersonalTxs((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, ...patch } : t))
    );
    showToast(`${ids.length} movimentações atualizadas em lote!`, true);
  };

  const handleDashboardDrillDown = (filter: {
    category?: string;
    accountId?: string;
    month?: string;
  }) => {
    setTxFilterPreset({ ...filter, nonce: Date.now() });
    setActiveTab('pf-transacoes');
  };

  const handleTogglePersonalTxStatus = (id: string) => {
    setPersonalTxs((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, status: t.status === 'PAGO' ? 'PENDENTE' : 'PAGO' } : t
      )
    );
  };

  const handleTransferToInvestment = (params: {
    accountId: string;
    portfolioId: string;
    ticker: string;
    quantity: number;
    unitPrice: number;
    date: string;
    direction: 'APORTE' | 'RESGATE';
  }) => {
    const total = Number((params.quantity * params.unitPrice).toFixed(2));
    const existing = assets.find(
      (a) => a.ticker.toUpperCase() === params.ticker.toUpperCase()
    );
    const inferredClass: AssetClass =
      existing?.assetClass ??
      (['BTC', 'ETH', 'SOL'].includes(params.ticker)
        ? 'CRIPTO'
        : /^[A-Z]{4}11$/.test(params.ticker) && !['KLBN11', 'TAEE11'].includes(params.ticker)
        ? 'FII'
        : 'ACAO_BR');

    // 1. Registra o débito (Aporte) ou crédito (Resgate) na Conta Bancária / Corretora
    setPersonalTxs((prev) => [
      {
        id: `ptx-${Date.now()}`,
        type:
          params.direction === 'APORTE'
            ? 'APORTE_INVESTIMENTO'
            : 'RESGATE_INVESTIMENTO',
        description:
          params.direction === 'APORTE'
            ? `Aporte integrado em ${params.ticker} (${params.quantity}x)`
            : `Resgate integrado de ${params.ticker} (${params.quantity}x)`,
        category: 'Investimentos',
        amount: total,
        date: params.date,
        accountId: params.accountId,
        linkedTicker: params.ticker,
        status: 'PAGO',
      },
      ...prev,
    ]);

    // 2. Registra automaticamente a Compra ou Venda na carteira de Investimentos
    handleAddTransaction(
      {
        portfolioId: params.portfolioId,
        ticker: params.ticker,
        assetName: existing?.name ?? params.ticker,
        assetClass: inferredClass,
        type: params.direction === 'APORTE' ? 'COMPRA' : 'VENDA',
        date: params.date,
        quantity: params.quantity,
        unitPrice: params.unitPrice,
        fees: 0,
        notes:
          params.direction === 'APORTE'
            ? 'Transferência integrada da conta pessoal'
            : 'Resgate transferido para conta pessoal',
      },
      existing
        ? {
            price: existing.currentPrice,
            name: existing.name,
            sector: existing.sector,
          }
        : undefined
    );
  };

  // ================= BACKUP / RESET =================
  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      portfolios,
      assets,
      dividends,
      transactions,
      goals,
      bankAccounts,
      personalTxs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investidor-dk-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado!');
  };

  const handleImportBackup = (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed.portfolios)) setPortfolios(parsed.portfolios);
      if (Array.isArray(parsed.assets)) setAssets(parsed.assets);
      if (Array.isArray(parsed.dividends)) setDividends(parsed.dividends);
      if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
      if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
      if (Array.isArray(parsed.bankAccounts)) setBankAccounts(parsed.bankAccounts);
      if (Array.isArray(parsed.personalTxs)) setPersonalTxs(parsed.personalTxs);
      showToast('Backup restaurado com sucesso!');
      setIntegrationsOpen(false);
    } catch {
      showToast('Arquivo JSON inválido.');
    }
  };

  const handleResetDefaults = () => {
    setPortfolios(INITIAL_PORTFOLIOS);
    setAssets(INITIAL_ASSETS);
    setDividends(INITIAL_DIVIDENDS);
    setTransactions(INITIAL_TRANSACTIONS);
    setGoals(INITIAL_GOALS);
    setPaidDarfMonths([]);
    setSelectedPortfolioId('all');
    showToast('Dados iniciais restaurados.');
  };

  return (
    <div className="min-h-screen bg-[#F4F6FB] dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeProfile={activeProfile}
        onSelectProfile={handleSelectProfile}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        portfolios={portfolios}
        selectedPortfolioId={selectedPortfolioId}
        onSelectPortfolio={setSelectedPortfolioId}
        onOpenNewPortfolio={() => {
          setEditingPortfolio(null);
          setPortfolioModalOpen(true);
        }}
        onEditPortfolio={(p) => {
          setEditingPortfolio(p);
          setPortfolioModalOpen(true);
        }}
        onOpenIntegrations={() => setIntegrationsOpen(true)}
        liveRates={liveRates}
        upcomingDividendsCount={
          visibleDividends.filter((d) => d.status === 'A_RECEBER').length
        }
        pendingBillsCount={
          personalTxs.filter((t) => t.status === 'PENDENTE' && t.type === 'DESPESA').length
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Header
          activeTab={activeTab}
          selectedPortfolio={activeProfile === 'investimentos' ? selectedPortfolio : null}
          privacyMode={privacyMode}
          onTogglePrivacy={() => setPrivacyMode((p) => !p)}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          isRefreshing={isRefreshing}
          onRefreshQuotes={handleSyncMarketData}
          onQuickAddTransaction={() => {
            if (activeProfile === 'investimentos') {
              setActiveTab('lancamentos');
            } else {
              setActiveTab('pf-transacoes');
              setOpenAddPersonalTxNonce((n) => n + 1);
            }
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          cloudUserEmail={cloudUser?.email ?? null}
          cloudSyncStatus={cloudSyncStatus}
          onOpenCloudAuth={() => setCloudModalOpen(true)}
          canUndo={undoStack.length > 0}
          undoCount={undoStack.length}
          lastUndoLabel={undoStack[0]?.label}
          onUndo={handleUndo}
        />

        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 lg:top-auto lg:left-auto lg:translate-x-0 lg:bottom-5 lg:right-5 z-[90] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900/95 dark:bg-[#1A2030]/95 backdrop-blur-md border border-emerald-500/40 text-white text-xs font-medium shadow-2xl max-w-[92vw] sm:max-w-md">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="leading-snug">{toast.msg}</span>
            {toast.allowUndo && undoStack.length > 0 && (
              <button
                type="button"
                onClick={handleUndo}
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 font-bold text-[11px] shrink-0 transition-colors"
              >
                <Undo2 className="h-3 w-3" /> Desfazer
              </button>
            )}
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 p-0.5 rounded-md text-slate-400 hover:text-white shrink-0"
              aria-label="Fechar alerta"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 pb-24 lg:p-8 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {!isOnline && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs font-medium flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                <strong>Modo Offline:</strong> você pode continuar lançando e consultando seus dados normalmente. A sincronização com a nuvem retomará assim que a internet voltar.
              </span>
            </div>
          )}
          <ErrorBoundary resetKey={activeTab} fallbackTitle="Erro ao carregar esta aba">
          <Suspense fallback={<ViewSkeleton />}>
          {activeTab === 'resumo' && (
            <DashboardView
              assets={visibleAssets}
              dividends={visibleDividends}
              evolution={realEvolution}
              targetAllocation={targetAllocation}
              privacyMode={privacyMode}
              isRefreshing={isRefreshing}
              onSelectAsset={setSelectedAsset}
              onViewAllAssets={() => setActiveTab('posicoes')}
            />
          )}

          {activeTab === 'posicoes' && (
            <AssetsTableView
              assets={visibleAssets}
              targetAllocation={targetAllocation}
              privacyMode={privacyMode}
              onSelectAsset={setSelectedAsset}
              onCreateAsset={() => {
                setEditingAsset(null);
                setAssetModalOpen(true);
              }}
              onEditAsset={(a) => {
                setEditingAsset(a);
                setAssetModalOpen(true);
              }}
              onDeleteAsset={handleDeleteAsset}
            />
          )}

          {activeTab === 'proventos' && (
            <DividendsView
              assets={visibleAssets}
              dividends={visibleDividends}
              privacyMode={privacyMode}
              onSelectAsset={setSelectedAsset}
              onCreateDividend={() => {
                setEditingDividend(null);
                setDividendModalOpen(true);
              }}
              onEditDividend={(ev) => {
                setEditingDividend(ev);
                setDividendModalOpen(true);
              }}
              onDeleteDividend={handleDeleteDividend}
              onToggleDividendStatus={handleToggleDividendStatus}
            />
          )}

          {activeTab === 'patrimonio' && (
            <PatrimonyView
              assets={visibleAssets}
              evolution={realEvolution}
              privacyMode={privacyMode}
            />
          )}

          {activeTab === 'rentabilidade' && (
            <ReturnView assets={visibleAssets} evolution={realEvolution} />
          )}

          {activeTab === 'analise' && (
            <AnalysisView
              assets={visibleAssets}
              transactions={visibleTransactions}
              dividends={visibleDividends}
              privacyMode={privacyMode}
              onSelectAsset={setSelectedAsset}
            />
          )}

          {activeTab === 'lancamentos' && (
            <TransactionsView
              portfolios={portfolios}
              assets={assets}
              transactions={visibleTransactions}
              bankAccounts={bankAccounts}
              personalTxs={personalTxs}
              usdToBrl={liveRates.usd}
              privacyMode={privacyMode}
              brapiToken={brapiToken}
              onAddTransaction={handleAddTransaction}
              onUpdateTransaction={handleUpdateTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onImportTransactions={handleImportTransactions}
              onOpenIntegrations={() => setIntegrationsOpen(true)}
            />
          )}

          {activeTab === 'darfs' && (
            <DarfsView
              assets={visibleAssets}
              transactions={visibleTransactions}
              dividends={visibleDividends}
              usdToBrl={liveRates.usd}
              privacyMode={privacyMode}
              paidDarfMonths={paidDarfMonths}
              onToggleDarfPaid={handleToggleDarfPaid}
            />
          )}

          {activeTab === 'irpf' && (
            <IrpfView
              assets={visibleAssets}
              transactions={visibleTransactions}
              dividends={visibleDividends}
              usdToBrl={liveRates.usd}
              privacyMode={privacyMode}
            />
          )}

          {activeTab === 'metas' && (
            <GoalsView
              assets={visibleAssets}
              currentPatrimony={totalPatrimonyBrl}
              monthlyPassiveIncome={monthlyPassiveIncome}
              targetAllocation={targetAllocation}
              goals={goals}
              privacyMode={privacyMode}
              onSaveTargetAllocation={handleSaveTargetAllocation}
              onAddGoal={handleAddGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          )}

          <div className={activeTab === 'pf-resumo' ? '' : 'hidden'}>
            <PersonalDashboardView
              accounts={bankAccounts}
              personalTxs={personalTxs}
              budgets={budgets}
              debts={debts}
              investmentsTotalBrl={totalPatrimonyBrl}
              privacyMode={privacyMode}
              onToggleTxStatus={handleTogglePersonalTxStatus}
              onNavigate={(tab) => handleSelectTab(tab)}
              onDrillDown={handleDashboardDrillDown}
            />
          </div>

          <div
            className={
              activeTab === 'pf-transacoes' || activeTab === 'pf-contas' ? '' : 'hidden'
            }
          >
            <PersonalFinanceView
              initialSubTab={pfInitialSubTab}
              filterPreset={txFilterPreset}
              openAddNonce={openAddPersonalTxNonce}
              onConsumeOpenAdd={() => setOpenAddPersonalTxNonce(0)}
              accounts={bankAccounts}
              personalTxs={personalTxs}
              assets={assets}
              portfolios={portfolios}
              investmentsTotalBrl={totalPatrimonyBrl}
              privacyMode={privacyMode}
              onAddAccount={handleAddBankAccount}
              onUpdateAccount={handleUpdateBankAccount}
              onDeleteAccount={handleDeleteBankAccount}
              onAddPersonalTx={handleAddPersonalTx}
              onAddMultiplePersonalTxs={handleAddMultiplePersonalTxs}
              onUpdatePersonalTx={handleUpdatePersonalTx}
              onDeletePersonalTx={handleDeletePersonalTx}
              onBulkDeletePersonalTxs={handleBulkDeletePersonalTxs}
              onBulkUpdatePersonalTxs={handleBulkUpdatePersonalTxs}
              onTogglePersonalTxStatus={handleTogglePersonalTxStatus}
              onImportFinancyCsv={({ accounts: impAccs, transactions: impTxs }) => {
                setBankAccounts(impAccs);
                setPersonalTxs(impTxs);
                showToast(`${impTxs.length} movimentações do Financy importadas!`);
              }}
              onTransferToInvestment={handleTransferToInvestment}
            />
          </div>

          {activeTab === 'pf-orcamentos' && (
            <BudgetsView
              budgets={budgets}
              personalTxs={personalTxs}
              accounts={bankAccounts}
              privacyMode={privacyMode}
              onSaveBudget={(b, existingId) => {
                setBudgets((prev) => {
                  if (existingId) {
                    return prev.map((item) =>
                      item.id === existingId ? { ...b, id: existingId } : item
                    );
                  }
                  const sameCat = prev.find(
                    (item) => item.category.toLowerCase() === b.category.toLowerCase()
                  );
                  if (sameCat) {
                    return prev.map((item) =>
                      item.id === sameCat.id ? { ...b, id: sameCat.id } : item
                    );
                  }
                  return [...prev, { ...b, id: `bud-${Date.now()}` }];
                });
                showToast(
                  existingId
                    ? `Orçamento de "${b.category}" atualizado!`
                    : `Orçamento de "${b.category}" salvo!`
                );
              }}
              onSaveAllBudgets={(nextBudgets) => {
                setBudgets(nextBudgets);
                showToast(`Divisão de orçamento aplicada (${nextBudgets.length} categorias)!`);
              }}
              onDeleteBudget={(id) => {
                setBudgets((prev) => prev.filter((b) => b.id !== id));
                showToast('Orçamento removido.');
              }}
            />
          )}

          {activeTab === 'pf-dividas' && (
            <DebtsView
              debts={debts}
              privacyMode={privacyMode}
              onAddDebt={(d) => {
                setDebts((prev) => [...prev, { ...d, id: `debt-${Date.now()}` }]);
                showToast(`Dívida "${d.name}" cadastrada!`);
              }}
              onPayInstallment={(id) => {
                const target = debts.find((d) => d.id === id);
                if (!target) return;
                setDebts((prev) =>
                  prev.map((d) =>
                    d.id === id
                      ? {
                          ...d,
                          paidAmount: Math.min(
                            d.originalAmount,
                            Number((d.paidAmount + d.monthlyInstallment).toFixed(2))
                          ),
                          paidInstallments: Math.min(
                            d.totalInstallments,
                            d.paidInstallments + 1
                          ),
                        }
                      : d
                  )
                );
                showToast(`Parcela de ${target.name} registrada!`);
              }}
              onDeleteDebt={(id) => {
                setDebts((prev) => prev.filter((d) => d.id !== id));
                showToast('Dívida removida.');
              }}
            />
          )}

          {activeTab === 'pf-objetivos' && (
            <PersonalGoalsView
              goals={personalGoals}
              privacyMode={privacyMode}
              onAddGoal={(g) => {
                setPersonalGoals((prev) => [...prev, { ...g, id: `pgoal-${Date.now()}` }]);
                showToast(`Objetivo "${g.title}" criado!`);
              }}
              onDepositGoal={(id, amount) => {
                setPersonalGoals((prev) =>
                  prev.map((g) =>
                    g.id === id
                      ? { ...g, currentAmount: Number((g.currentAmount + amount).toFixed(2)) }
                      : g
                  )
                );
                showToast('Depósito adicionado ao objetivo!');
              }}
              onDeleteGoal={(id) => {
                setPersonalGoals((prev) => prev.filter((g) => g.id !== id));
                showToast('Objetivo removido.');
              }}
            />
          )}

          {activeTab === 'pf-relatorios' && (
            <PersonalReportsView
              accounts={bankAccounts}
              personalTxs={personalTxs}
              budgets={budgets}
              privacyMode={privacyMode}
            />
          )}

          {activeTab === 'configuracoes' && (
            <SettingsView
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              privacyMode={privacyMode}
              onTogglePrivacy={() => setPrivacyMode((p) => !p)}
              liveRates={liveRates}
              onUpdateLiveRates={setLiveRates}
              onRefreshQuotes={handleSyncMarketData}
              isRefreshing={isRefreshing}
              cloudUser={cloudUser}
              cloudSyncStatus={cloudSyncStatus}
              lastCloudSyncAt={lastCloudSyncAt}
              onOpenCloudAuth={() => setCloudModalOpen(true)}
              onForceCloudSync={() => pushCurrentStateToCloud(true)}
              onOpenIntegrations={() => setIntegrationsOpen(true)}
              onExportFullBackup={() => {
                const payload = {
                  exportedAt: new Date().toISOString(),
                  app: 'Investidor DK',
                  ...latestVaultRef.current,
                };
                const blob = new Blob([JSON.stringify(payload, null, 2)], {
                  type: 'application/json',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `investidor-dk-backup-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                showToast('Backup completo JSON exportado!');
              }}
              onClearFinanceOnly={() => {
                pushUndoSnapshot('Limpar Finanças Pessoais');
                setPersonalTxs([]);
                setBudgets([]);
                setDebts([]);
                setPersonalGoals([]);
                setBankAccounts([
                  {
                    id: 'acc-principal',
                    name: 'Conta Principal',
                    institution: 'Banco',
                    type: 'CONTA_CORRENTE',
                    initialBalance: 0,
                    color: '#8B5CF6',
                  },
                  {
                    id: 'acc-investimento',
                    name: 'INVESTIMENTO',
                    institution: 'Corretora',
                    type: 'CORRETORA',
                    initialBalance: 0,
                    color: '#10B981',
                  },
                ]);
                showToast('Dados de Finanças Pessoais limpos!', true);
              }}
              onClearInvestmentsOnly={() => {
                pushUndoSnapshot('Limpar Investimentos');
                setAssets([]);
                setTransactions([]);
                setDividends([]);
                setPaidDarfMonths([]);
                setGoals([]);
                showToast('Dados de Investimentos limpos!', true);
              }}
              onClearAllData={() => {
                pushUndoSnapshot('Limpar TUDO');
                setPersonalTxs([]);
                setBudgets([]);
                setDebts([]);
                setPersonalGoals([]);
                setBankAccounts([
                  {
                    id: 'acc-principal',
                    name: 'Conta Principal',
                    institution: 'Banco',
                    type: 'CONTA_CORRENTE',
                    initialBalance: 0,
                    color: '#8B5CF6',
                  },
                  {
                    id: 'acc-investimento',
                    name: 'INVESTIMENTO',
                    institution: 'Corretora',
                    type: 'CORRETORA',
                    initialBalance: 0,
                    color: '#10B981',
                  },
                ]);
                setAssets([]);
                setTransactions([]);
                setDividends([]);
                setPaidDarfMonths([]);
                setGoals([]);
                showToast('Todos os dados foram zerados! Pronto para começar do zero.', true);
              }}
              onRestoreDemoData={() => {
                pushUndoSnapshot('Restaurar dados de demonstração');
                setPortfolios(INITIAL_PORTFOLIOS);
                setAssets(INITIAL_ASSETS);
                setDividends(INITIAL_DIVIDENDS);
                setTransactions(INITIAL_TRANSACTIONS);
                setGoals(INITIAL_GOALS);
                setConsolidatedTargets(CONSOLIDATED_TARGET_ALLOCATION);
                setPaidDarfMonths([]);
                setBankAccounts(FINANCY_ACCOUNTS);
                setPersonalTxs(FINANCY_TRANSACTIONS);
                setBudgets(INITIAL_BUDGETS);
                setDebts(INITIAL_DEBTS);
                setPersonalGoals(INITIAL_PERSONAL_GOALS);
                showToast('Dados de demonstração restaurados!', true);
              }}
              hasPreSyncBackup={Boolean(window.localStorage.getItem('dk_pre_sync_backup_v1'))}
              onRestorePreSyncBackup={() => {
                try {
                  const raw = window.localStorage.getItem('dk_pre_sync_backup_v1');
                  if (!raw) return;
                  const saved = JSON.parse(raw) as Partial<VaultSnapshot>;
                  pushUndoSnapshot('Restaurar Backup Pré-Sync');
                  if (Array.isArray(saved.portfolios)) setPortfolios(saved.portfolios);
                  if (Array.isArray(saved.assets)) setAssets(saved.assets);
                  if (Array.isArray(saved.dividends)) setDividends(saved.dividends);
                  if (Array.isArray(saved.transactions)) setTransactions(saved.transactions);
                  if (Array.isArray(saved.goals)) setGoals(saved.goals);
                  if (saved.consolidatedTargets) setConsolidatedTargets(saved.consolidatedTargets);
                  if (Array.isArray(saved.paidDarfMonths)) setPaidDarfMonths(saved.paidDarfMonths);
                  if (Array.isArray(saved.bankAccounts)) setBankAccounts(saved.bankAccounts);
                  if (Array.isArray(saved.personalTxs)) setPersonalTxs(saved.personalTxs);
                  if (Array.isArray(saved.budgets)) setBudgets(saved.budgets);
                  if (Array.isArray(saved.debts)) setDebts(saved.debts);
                  if (Array.isArray(saved.personalGoals)) setPersonalGoals(saved.personalGoals);
                  showToast('Dados locais pré-sync restaurados e enviados para a nuvem!', true);
                } catch {
                  showToast('Não foi possível ler o backup local pré-sync.');
                }
              }}
              dbStats={{
                personalTxs: personalTxs.length,
                bankAccounts: bankAccounts.length,
                budgets: budgets.length,
                debts: debts.length,
                personalGoals: personalGoals.length,
                portfolios: portfolios.length,
                assets: assets.length,
                transactions: transactions.length,
                dividends: dividends.length,
                goals: goals.length,
              }}
              onToast={showToast}
            />
          )}
          </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeProfile={activeProfile}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSelectProfile={handleSelectProfile}
      />

      <PwaInstallBanner />

      {/* Modals */}
      <AssetXRayModal
        asset={selectedAsset}
        privacyMode={privacyMode}
        onClose={() => setSelectedAsset(null)}
        onEdit={(a) => {
          setEditingAsset(a);
          setAssetModalOpen(true);
        }}
        onDelete={handleDeleteAsset}
        onSaveThesis={handleSaveAssetThesis}
      />

      <AssetFormModal
        open={assetModalOpen}
        editingAsset={editingAsset}
        portfolios={portfolios}
        defaultPortfolioId={selectedPortfolioId}
        usdToBrl={liveRates.usd}
        brapiToken={brapiToken}
        onClose={() => setAssetModalOpen(false)}
        onSave={handleSaveAsset}
        onDelete={handleDeleteAsset}
      />

      <NewPortfolioModal
        open={portfolioModalOpen}
        editingPortfolio={editingPortfolio}
        canDelete={portfolios.length > 1}
        onClose={() => setPortfolioModalOpen(false)}
        onSave={handleSavePortfolio}
        onDelete={handleDeletePortfolio}
      />

      <DividendFormModal
        open={dividendModalOpen}
        editingDividend={editingDividend}
        assets={assets}
        onClose={() => setDividendModalOpen(false)}
        onSave={handleSaveDividend}
        onDelete={handleDeleteDividend}
      />

      <IntegrationsModal
        open={integrationsOpen}
        brapiToken={brapiToken}
        onChangeBrapiToken={(t) => {
          setBrapiToken(t);
          showToast('Token brapi.dev salvo!');
        }}
        isSyncing={isRefreshing}
        lastSync={lastSync}
        onSyncNow={handleSyncMarketData}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onResetDefaults={handleResetDefaults}
        onClose={() => setIntegrationsOpen(false)}
      />

      <CloudAuthModal
        open={cloudModalOpen}
        user={cloudUser}
        syncStatus={cloudSyncStatus}
        lastCloudSyncAt={lastCloudSyncAt}
        onClose={() => setCloudModalOpen(false)}
        onFirebaseReady={() => setFirebaseVersion((v) => v + 1)}
        onForcePushToCloud={() => pushCurrentStateToCloud(true)}
      />
    </div>
  );
}
