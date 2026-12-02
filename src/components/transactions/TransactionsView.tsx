import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PlusCircle,
  Upload,
  FileSpreadsheet,
  Server,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  Trash2,
  Settings2,
  Search,
  Loader2,
  Pencil,
  X,
  Globe,
  Save,
  Landmark,
  AlertTriangle,
} from 'lucide-react';
import {
  ASSET_CLASS_META,
  type Asset,
  type AssetClass,
  type FixedIncomeAsset,
  type Portfolio,
  type Transaction,
} from '../../types/investments';
import {
  computeAccountBalance,
  type BankAccount,
  type PersonalTransaction,
} from '../../types/personalFinance';
import {
  CURRENT_CDI_ANNUAL,
  CURRENT_IPCA_ANNUAL,
  calculateFixedIncomePosition,
  calculateWeightedAveragePrice,
  formatBRL,
  formatNumber,
} from '../../utils/finance';
import { marketApi, parseB3Csv, SAMPLE_B3_CSV } from '../../services/marketApi';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { useDialog } from '../ui/DialogProvider';
import { InfoTooltip } from '../ui/InfoTooltip';

const DEFAULT_BROKERS = [
  'Banco Inter',
  'Nubank / NuInvest',
  'XP Investimentos',
  'BTG Pactual',
  'Rico',
  'Clear',
  'Toro',
  'Íon Itaú',
  'C6 Invest',
  'Avenue',
  'Nomad',
  'Binance',
  'Mercado Bitcoin',
  'BB Investimentos',
  'Ágora',
  'Genial',
];

interface MarketQuoteSnapshot {
  ticker: string;
  price?: number;
  name?: string;
  sector?: string;
  priceUsd?: number;
  change24h?: number;
}

interface TransactionsViewProps {
  portfolios: Portfolio[];
  assets: Asset[];
  transactions: Transaction[];
  bankAccounts?: BankAccount[];
  personalTxs?: PersonalTransaction[];
  usdToBrl?: number;
  privacyMode: boolean;
  brapiToken?: string;
  onAddTransaction: (
    tx: Omit<Transaction, 'id'>,
    marketQuote?: MarketQuoteSnapshot,
    fundingAccountId?: string
  ) => void;
  onUpdateTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onImportTransactions: (txs: Transaction[]) => void;
  onOpenIntegrations: () => void;
}

function guessClassFromTicker(raw: string): AssetClass | null {
  const clean = raw.trim().toUpperCase();
  if (['BTC', 'ETH', 'SOL', 'USDT', 'USDC', 'BNB', 'ADA', 'XRP', 'LINK', 'DOGE', 'AVAX', 'DOT', 'LTC'].includes(clean)) {
    return 'CRIPTO';
  }
  if (/^[A-Z]{4}11$/.test(clean) && !['TAEE11', 'KLBN11', 'SANB11', 'SAPR11', 'ALUP11', 'BPAC11'].includes(clean)) {
    return 'FII';
  }
  if (/^[A-Z]{4}[3456]$/.test(clean) || /^[A-Z]{4}11$/.test(clean)) {
    return 'ACAO_BR';
  }
  if (clean.includes('CDB') || clean.includes('LCI') || clean.includes('LCA') || clean.includes('TESOURO')) {
    return 'RENDA_FIXA';
  }
  return null;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  portfolios,
  assets,
  transactions,
  bankAccounts = [],
  personalTxs = [],
  usdToBrl = 5.78,
  privacyMode,
  brapiToken,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onImportTransactions,
  onOpenIntegrations,
}) => {
  const { confirm } = useDialog();
  const formRef = useRef<HTMLDivElement>(null);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  // Conta de Investimentos integrada (padrão: conta CORRETORA / INVESTIMENTO)
  const defaultInvestAccount = useMemo(
    () =>
      bankAccounts.find(
        (a) => a.type === 'CORRETORA' || a.name.toUpperCase().includes('INVEST')
      ) ?? bankAccounts[0],
    [bankAccounts]
  );
  const [useCashAccount, setUseCashAccount] = useState<boolean>(true);
  const [fundingAccountId, setFundingAccountId] = useState<string>(
    defaultInvestAccount?.id ?? ''
  );

  useEffect(() => {
    if (!fundingAccountId && defaultInvestAccount?.id) {
      setFundingAccountId(defaultInvestAccount.id);
    }
  }, [fundingAccountId, defaultInvestAccount?.id]);

  const accountBalances = useMemo(
    () =>
      bankAccounts.map((acc) => ({
        account: acc,
        balance: computeAccountBalance(acc, personalTxs),
      })),
    [bankAccounts, personalTxs]
  );

  const selectedFundingInfo = useMemo(
    () => accountBalances.find((x) => x.account.id === fundingAccountId) ?? accountBalances[0] ?? null,
    [accountBalances, fundingAccountId]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id ?? 'acoes-br');
  const [ticker, setTicker] = useState(assets[0]?.ticker ?? 'BBAS3');
  const [apiAssetName, setApiAssetName] = useState<string | null>(null);
  const [lastApiQuote, setLastApiQuote] = useState<MarketQuoteSnapshot | null>(null);
  const [assetClass, setAssetClass] = useState<AssetClass>(assets[0]?.assetClass ?? 'ACAO_BR');
  const [type, setType] = useState<'COMPRA' | 'VENDA' | 'BONIFICACAO' | 'DESDOBRAMENTO' | 'GRUPAMENTO'>('COMPRA');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [quantity, setQuantity] = useState<number>(10);
  const [unitPrice, setUnitPrice] = useState<number>(assets[0]?.currentPrice ?? 16.9);
  const [fees, setFees] = useState<number>(0);
  const [broker, setBroker] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [brokerFilter, setBrokerFilter] = useState<string>('ALL');

  const brokerSuggestions = useMemo(() => {
    const s = new Set<string>(DEFAULT_BROKERS);
    for (const acc of bankAccounts) {
      if (acc.type === 'CORRETORA' || acc.name.toUpperCase().includes('INVEST')) {
        if (acc.institution?.trim()) s.add(acc.institution.trim());
        if (acc.name?.trim()) s.add(acc.name.trim());
      }
    }
    for (const tx of transactions) {
      if (tx.broker?.trim()) s.add(tx.broker.trim());
    }
    return Array.from(s);
  }, [bankAccounts, transactions]);

  const brokerSummary = useMemo(() => {
    const map = new Map<
      string,
      { broker: string; bought: number; sold: number; net: number; count: number }
    >();
    for (const tx of transactions) {
      const key = tx.broker?.trim() || 'Sem corretora';
      const cur = map.get(key) ?? { broker: key, bought: 0, sold: 0, net: 0, count: 0 };
      const val = tx.quantity * tx.unitPrice + tx.fees;
      cur.count += 1;
      if (tx.type === 'COMPRA') {
        cur.bought += val;
        cur.net += val;
      } else if (tx.type === 'VENDA') {
        cur.sold += val;
        cur.net -= val;
      }
      map.set(key, cur);
    }
    const list = Array.from(map.values()).sort((a, b) => b.net - a.net || b.bought - a.bought);
    const totalPositiveNet = list.reduce((s, item) => s + Math.max(0, item.net), 0);
    return {
      items: list.map((item) => ({
        ...item,
        pct: totalPositiveNet > 0 ? (Math.max(0, item.net) / totalPositiveNet) * 100 : 0,
      })),
      totalNet: list.reduce((s, i) => s + i.net, 0),
    };
  }, [transactions]);

  const visibleTransactions = useMemo(() => {
    if (brokerFilter === 'ALL') return transactions;
    return transactions.filter(
      (tx) => (tx.broker?.trim() || 'Sem corretora') === brokerFilter
    );
  }, [transactions, brokerFilter]);

  // Campos dedicados de Renda Fixa (CDB, LCI/LCA, Tesouro Direto)
  const [fiSubType, setFiSubType] = useState<FixedIncomeAsset['subType']>('CDB');
  const [fiIssuer, setFiIssuer] = useState('Banco Inter');
  const [fiIndexer, setFiIndexer] = useState<FixedIncomeAsset['indexer']>('CDI');
  const [fiRate, setFiRate] = useState<number>(110);
  const [fiMaturity, setFiMaturity] = useState('2028-11-30');
  const [fiLiquidity, setFiLiquidity] = useState<FixedIncomeAsset['liquidity']>('Diária');
  const [fiAmount, setFiAmount] = useState<number>(1000);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isFetchingQuote, setIsFetchingQuote] = useState(false);
  const [quoteHint, setQuoteHint] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const existingAsset = useMemo(
    () => assets.find((a) => a.ticker.toUpperCase() === ticker.trim().toUpperCase()),
    [assets, ticker]
  );

  // Autocomplete filtered assets from portfolio
  const filteredSuggestions = useMemo(() => {
    const q = ticker.trim().toLowerCase();
    if (!q) return assets.slice(0, 8);
    return assets
      .filter(
        (a) =>
          a.ticker.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [assets, ticker]);

  const effectiveClass: AssetClass = existingAsset?.assetClass ?? assetClass;
  const isFixedIncome = effectiveClass === 'RENDA_FIXA';

  const handleSelectExistingAsset = (asset: Asset) => {
    setTicker(asset.ticker);
    setAssetClass(asset.assetClass);
    setPortfolioId(asset.portfolioId);
    setUnitPrice(asset.currentPrice);
    setApiAssetName(asset.name);
    if (asset.assetClass === 'RENDA_FIXA') {
      setFiSubType(asset.subType);
      setFiIssuer(asset.issuer);
      setFiIndexer(asset.indexer);
      setFiRate(asset.contractedRate);
      setFiMaturity(asset.maturityDate);
      setFiLiquidity(asset.liquidity);
      setFiAmount(1000);
    }
    setLastApiQuote({
      ticker: asset.ticker,
      price: asset.currentPrice,
      name: asset.name,
      sector: asset.sector,
    });
    setQuoteHint(`Ativo da carteira selecionado — Cotação atual: ${formatBRL(asset.currentPrice)}`);
    setDropdownOpen(false);
  };

  const applyFixedIncomePreset = (preset: 'CDB' | 'TESOURO_SELIC' | 'TESOURO_IPCA' | 'LCI') => {
    setAssetClass('RENDA_FIXA');
    setType('COMPRA');
    const reservaWallet = portfolios.find((p) => p.id === 'reserva');
    if (reservaWallet) setPortfolioId(reservaWallet.id);

    if (preset === 'CDB') {
      setTicker('CDB 110% CDI');
      setApiAssetName('CDB 110% CDI Liquidez Diária');
      setFiSubType('CDB');
      setFiIssuer('Banco Inter');
      setFiIndexer('CDI');
      setFiRate(110);
      setFiLiquidity('Diária');
      setFiMaturity('2028-11-30');
    } else if (preset === 'TESOURO_SELIC') {
      setTicker('SELIC 2029');
      setApiAssetName('Tesouro Selic 2029');
      setFiSubType('TESOURO_DIRETO');
      setFiIssuer('Tesouro Nacional');
      setFiIndexer('CDI');
      setFiRate(100);
      setFiLiquidity('Diária');
      setFiMaturity('2029-03-01');
    } else if (preset === 'TESOURO_IPCA') {
      setTicker('IPCA+ 2035');
      setApiAssetName('Tesouro IPCA+ 2035');
      setFiSubType('TESOURO_DIRETO');
      setFiIssuer('Tesouro Nacional');
      setFiIndexer('IPCA');
      setFiRate(6.45);
      setFiLiquidity('Diária');
      setFiMaturity('2035-05-15');
    } else {
      setTicker('LCI 94% CDI');
      setApiAssetName('LCI 94% CDI Isenta IR');
      setFiSubType('LCI');
      setFiIssuer('Banco do Brasil');
      setFiIndexer('CDI');
      setFiRate(94);
      setFiLiquidity('No Vencimento');
      setFiMaturity('2028-05-30');
    }
    setQuoteHint(null);
  };

  const handleFetchLivePrice = async (overrideTicker?: string, overrideClass?: AssetClass) => {
    const clean = (overrideTicker ?? ticker).trim().toUpperCase();
    if (!clean || clean.length < 2) return;

    const matched = assets.find((a) => a.ticker.toUpperCase() === clean);
    const inferred = overrideClass ?? matched?.assetClass ?? guessClassFromTicker(clean) ?? assetClass;

    if (!matched && inferred !== assetClass) {
      setAssetClass(inferred);
    }

    if (inferred === 'RENDA_FIXA') {
      if (matched) {
        setUnitPrice(matched.currentPrice);
        setQuoteHint(`Ativo de Renda Fixa na carteira: ${matched.name}`);
      }
      return;
    }

    setIsFetchingQuote(true);
    setQuoteHint(null);
    const quote = await marketApi.lookupTickerQuote(clean, inferred, brapiToken);
    setIsFetchingQuote(false);

    if (quote) {
      setUnitPrice(quote.price);
      if (quote.name) setApiAssetName(quote.name);
      setLastApiQuote({
        ticker: clean,
        price: quote.price,
        name: quote.name,
        sector: quote.sector,
        priceUsd: quote.priceUsd,
        change24h: quote.change24h,
      });
      setQuoteHint(
        `Cotação ao vivo (${quote.source})${quote.name ? ` · ${quote.name}` : ''}${
          quote.sector ? ` (${quote.sector})` : ''
        }: ${formatBRL(quote.price)}`
      );
    } else if (matched) {
      setUnitPrice(matched.currentPrice);
      setApiAssetName(matched.name);
      setQuoteHint(`Usando última cotação da carteira: ${formatBRL(matched.currentPrice)}`);
    } else {
      setQuoteHint('Ativo não encontrado na API. Verifique o ticker ou informe o preço manualmente.');
    }
  };

  const operationSubtotal = isFixedIncome
    ? fiAmount || 0
    : (quantity || 0) * (type === 'BONIFICACAO' ? 0 : unitPrice || 0);
  const operationTotal = operationSubtotal + (fees || 0);

  const fiPreview = useMemo(() => {
    if (!isFixedIncome || (fiAmount || 0) <= 0) return null;
    const taxExempt = fiSubType === 'LCI' || fiSubType === 'LCA';
    const tempAsset: FixedIncomeAsset = {
      id: 'preview',
      portfolioId,
      ticker: ticker || 'RF',
      name: apiAssetName || ticker || 'Renda Fixa',
      assetClass: 'RENDA_FIXA',
      subType: fiSubType,
      issuer: fiIssuer,
      indexer: fiIndexer,
      rateLabel: '',
      contractedRate: fiRate,
      investedAmount: fiAmount,
      quantity: 1,
      averagePrice: fiAmount,
      currentPrice: fiAmount,
      currency: 'BRL',
      sector: 'Renda Fixa',
      applicationDate: date,
      maturityDate: fiMaturity,
      liquidity: fiLiquidity,
      taxExempt,
      fgcCovered: fiSubType !== 'TESOURO_DIRETO' && fiSubType !== 'DEBENTURE',
      priceHistory: [],
    };
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayCalc = calculateFixedIncomePosition(
      tempAsset,
      todayIso,
      CURRENT_CDI_ANNUAL,
      CURRENT_IPCA_ANNUAL
    );
    // Projeção 12 meses a partir da data de aplicação
    const nextYear = new Date(date);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const oneYearCalc = calculateFixedIncomePosition(
      tempAsset,
      nextYear.toISOString().slice(0, 10),
      CURRENT_CDI_ANNUAL,
      CURRENT_IPCA_ANNUAL
    );
    return { todayCalc, oneYearCalc, taxExempt };
  }, [
    isFixedIncome,
    fiAmount,
    fiSubType,
    fiIssuer,
    fiIndexer,
    fiRate,
    date,
    fiMaturity,
    fiLiquidity,
    portfolioId,
    ticker,
    apiAssetName,
  ]);

  const pmPreview = useMemo(() => {
    const curQty = existingAsset?.quantity ?? 0;
    const curAvg = existingAsset?.averagePrice ?? 0;
    return calculateWeightedAveragePrice(
      curQty,
      curAvg,
      type,
      quantity || 0,
      unitPrice || 0,
      fees || 0
    );
  }, [existingAsset, type, quantity, unitPrice, fees]);

  const handleStartEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setPortfolioId(tx.portfolioId);
    setTicker(tx.ticker);
    setApiAssetName(tx.assetName);
    setAssetClass(tx.assetClass);
    setType(tx.type);
    setDate(tx.date);
    setQuantity(tx.quantity);
    setUnitPrice(tx.unitPrice);
    setFees(tx.fees);
    setBroker(tx.broker ?? '');
    setNotes(tx.notes ?? '');
    if (tx.assetClass === 'RENDA_FIXA') {
      setFiAmount(tx.quantity * tx.unitPrice);
      if (tx.fixedIncomeMeta) {
        setFiSubType(tx.fixedIncomeMeta.subType);
        setFiIssuer(tx.fixedIncomeMeta.issuer);
        setFiIndexer(tx.fixedIncomeMeta.indexer);
        setFiRate(tx.fixedIncomeMeta.contractedRate);
        setFiMaturity(tx.fixedIncomeMeta.maturityDate);
        setFiLiquidity(tx.fixedIncomeMeta.liquidity);
      }
    }
    setQuoteHint(null);
    setDropdownOpen(false);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setNotes('');
    setFees(0);
    setQuoteHint(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker.trim()) return;
    if (isFixedIncome && (fiAmount || 0) <= 0) return;
    if (!isFixedIncome && quantity <= 0) return;

    const cleanTicker = ticker.trim().toUpperCase();
    const rateLabel =
      fiIndexer === 'CDI'
        ? `${fiRate}% CDI`
        : fiIndexer === 'IPCA'
        ? `IPCA + ${fiRate.toFixed(2).replace('.', ',')}%`
        : `${fiRate.toFixed(2).replace('.', ',')}% a.a.`;

    const defaultFiName =
      fiSubType === 'TESOURO_DIRETO'
        ? `Tesouro ${rateLabel}`
        : `${fiSubType} ${fiIssuer} ${rateLabel}`;

    const payload: Omit<Transaction, 'id'> = {
      portfolioId,
      ticker: cleanTicker,
      assetName:
        existingAsset?.name ??
        apiAssetName ??
        (isFixedIncome ? defaultFiName : cleanTicker),
      assetClass: effectiveClass,
      type,
      date,
      quantity: isFixedIncome ? 1 : quantity,
      unitPrice: isFixedIncome ? fiAmount : type === 'BONIFICACAO' ? 0 : unitPrice,
      fees,
      broker: broker.trim() || undefined,
      notes: notes.trim() || undefined,
      ...(isFixedIncome
        ? {
            fixedIncomeMeta: {
              subType: fiSubType,
              issuer: fiIssuer.trim() || 'Emissor',
              indexer: fiIndexer,
              contractedRate: fiRate,
              maturityDate: fiMaturity,
              liquidity: fiLiquidity,
              taxExempt: fiSubType === 'LCI' || fiSubType === 'LCA',
            },
          }
        : {}),
    };

    if (editingId) {
      onUpdateTransaction({ id: editingId, ...payload });
      setFeedback(`Lançamento de ${cleanTicker} atualizado com sucesso!`);
      setEditingId(null);
    } else {
      const matchingQuote =
        lastApiQuote && lastApiQuote.ticker.toUpperCase() === cleanTicker
          ? lastApiQuote
          : existingAsset
          ? {
              ticker: existingAsset.ticker,
              price: existingAsset.currentPrice,
              name: existingAsset.name,
              sector: existingAsset.sector,
            }
          : undefined;
      const activeFundingId =
        useCashAccount &&
        (type === 'COMPRA' || type === 'VENDA') &&
        selectedFundingInfo?.account.id
          ? selectedFundingInfo.account.id
          : undefined;
      onAddTransaction(payload, matchingQuote, activeFundingId);
      setFeedback(
        activeFundingId
          ? `Lançamento de ${type} em ${cleanTicker} salvo e ${
              type === 'COMPRA' ? 'debitado de' : 'creditado em'
            } ${selectedFundingInfo?.account.name}!`
          : `Lançamento de ${type} em ${cleanTicker} salvo! Posição, Preço Médio e variação atualizados com a cotação real.`
      );
    }

    setNotes('');
    setFees(0);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseB3Csv(text, portfolioId);
      if (parsed.length > 0) {
        onImportTransactions(parsed);
        setFeedback(`${parsed.length} lançamentos importados do arquivo B3 com sucesso!`);
        setTimeout(() => setFeedback(null), 4500);
      }
    };
    reader.readAsText(file);
  };

  const handleSampleImport = () => {
    const parsed = parseB3Csv(SAMPLE_B3_CSV, portfolioId);
    onImportTransactions(parsed);
    setFeedback(`${parsed.length} negociações de exemplo da B3 importadas e consolidadas!`);
    setTimeout(() => setFeedback(null), 4500);
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6" ref={formRef}>
        {/* Manual Entry / Edit Form */}
        <Card
          className={`xl:col-span-2 ${
            editingId ? 'ring-2 ring-violet-500/60 border-violet-500/50' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2">
              {editingId ? (
                <Pencil className="h-4 w-4 text-violet-500" />
              ) : (
                <PlusCircle className="h-4 w-4 text-violet-500" />
              )}
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingId
                  ? `Editando Lançamento — ${ticker}`
                  : 'Novo Lançamento Manual (Preço Médio Automático)'}
              </h2>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-[#1E2536]"
              >
                <X className="h-3.5 w-3.5" /> Cancelar Edição
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Atalhos rápidos de Renda Fixa */}
            {!editingId && (
              <div className="flex flex-wrap items-center gap-1.5 pb-1">
                <span className="text-[11px] text-slate-400 mr-1">Atalhos Renda Fixa:</span>
                <button
                  type="button"
                  onClick={() => applyFixedIncomePreset('CDB')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-500/12 text-blue-500 hover:bg-blue-500/20 border border-blue-500/25 transition-colors"
                >
                  + CDB (% CDI)
                </button>
                <button
                  type="button"
                  onClick={() => applyFixedIncomePreset('TESOURO_SELIC')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-500/12 text-indigo-400 hover:bg-indigo-500/20 border border-indigo-500/25 transition-colors"
                >
                  + Tesouro Selic
                </button>
                <button
                  type="button"
                  onClick={() => applyFixedIncomePreset('TESOURO_IPCA')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-violet-500/12 text-violet-400 hover:bg-violet-500/20 border border-violet-500/25 transition-colors"
                >
                  + Tesouro IPCA+
                </button>
                <button
                  type="button"
                  onClick={() => applyFixedIncomePreset('LCI')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/12 text-emerald-500 hover:bg-emerald-500/20 border border-emerald-500/25 transition-colors"
                >
                  + LCI / LCA (Isento IR)
                </button>
              </div>
            )}

            {/* Integração com a Conta de Investimentos (Caixa Corretora) */}
            {!editingId && bankAccounts.length > 0 && (type === 'COMPRA' || type === 'VENDA') && (() => {
              const rawOpTotal = isFixedIncome ? fiAmount || 0 : (quantity || 0) * (unitPrice || 0) + (fees || 0);
              const opTotalBrl = effectiveClass === 'STOCK_US' ? rawOpTotal * usdToBrl : rawOpTotal;
              const currentBal = selectedFundingInfo?.balance ?? 0;
              const afterBal = type === 'COMPRA' ? currentBal - opTotalBrl : currentBal + opTotalBrl;
              const insufficient = type === 'COMPRA' && useCashAccount && opTotalBrl > currentBal;

              return (
                <div className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/25 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCashAccount}
                        onChange={(e) => setUseCashAccount(e.target.checked)}
                        className="accent-emerald-600 rounded"
                      />
                      <Landmark className="h-3.5 w-3.5" />
                      {type === 'COMPRA'
                        ? 'Debitar compra automaticamente da conta:'
                        : 'Creditar venda automaticamente na conta:'}
                    </label>

                    <select
                      disabled={!useCashAccount}
                      value={selectedFundingInfo?.account.id ?? ''}
                      onChange={(e) => setFundingAccountId(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] font-semibold text-slate-900 dark:text-white disabled:opacity-50"
                    >
                      {accountBalances.map(({ account, balance }) => (
                        <option key={account.id} value={account.id}>
                          {account.name} ({privacyMode ? 'R$ •••' : formatBRL(balance)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {useCashAccount && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num pt-1 border-t border-emerald-500/20">
                      <span className="text-slate-500">
                        Saldo atual:{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {privacyMode ? 'R$ •••' : formatBRL(currentBal)}
                        </strong>
                      </span>
                      <span className="text-slate-500">
                        Operação:{' '}
                        <strong className={type === 'COMPRA' ? 'text-rose-500' : 'text-emerald-500'}>
                          {type === 'COMPRA' ? '-' : '+'}
                          {privacyMode ? 'R$ •••' : formatBRL(opTotalBrl)}
                        </strong>
                      </span>
                      <span className="text-slate-500">
                        Saldo após:{' '}
                        <strong className={afterBal >= 0 ? 'text-emerald-500' : 'text-amber-500'}>
                          {privacyMode ? 'R$ •••' : formatBRL(afterBal)}
                        </strong>
                      </span>
                    </div>
                  )}

                  {insufficient && (
                    <p className="text-[11px] text-amber-500 flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Saldo em {selectedFundingInfo?.account.name} menor que o valor da compra (você ainda pode lançar ou transferir saldo antes em Controle Financeiro → Contas).
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Carteira
                </label>
                <select
                  value={portfolioId}
                  onChange={(e) => setPortfolioId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                >
                  {portfolios.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Operação / Evento Corporativo
                </label>
                <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
                  {(
                    [
                      { id: 'COMPRA', label: 'Compra' },
                      { id: 'VENDA', label: 'Venda' },
                      { id: 'BONIFICACAO', label: 'Bonif.' },
                      { id: 'DESDOBRAMENTO', label: 'Split' },
                      { id: 'GRUPAMENTO', label: 'Grup.' },
                    ] as const
                  ).map((op) => (
                    <button
                      type="button"
                      key={op.id}
                      onClick={() => setType(op.id)}
                      className={`py-1.5 rounded-lg text-[10px] font-semibold transition-all ${
                        type === op.id
                          ? op.id === 'VENDA'
                            ? 'bg-rose-600 text-white'
                            : op.id === 'DESDOBRAMENTO' || op.id === 'GRUPAMENTO'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-violet-600 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
                {(type === 'DESDOBRAMENTO' || type === 'GRUPAMENTO') && (
                  <p className="text-[10px] text-emerald-500 mt-1">
                    {type === 'DESDOBRAMENTO'
                      ? 'Split 1:N — informe em Quantidade o fator (ex: 2 para 1:2). Multiplica qtd e divide o PM automaticamente.'
                      : 'Grupamento N:1 — informe em Quantidade o fator (ex: 10 para 10:1). Divide qtd e multiplica o PM.'}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Classe
                </label>
                <select
                  value={existingAsset?.assetClass ?? assetClass}
                  onChange={(e) => setAssetClass(e.target.value as AssetClass)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                >
                  <option value="ACAO_BR">Ações (B3)</option>
                  <option value="FII">Fundos Imobiliários</option>
                  <option value="RENDA_FIXA">Renda Fixa</option>
                  <option value="STOCK_US">Exterior (Stocks)</option>
                  <option value="CRIPTO">Criptomoedas</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {/* Autocomplete Ticker / Ativo */}
              <div className="relative" ref={autocompleteRef}>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Ativo / Ticker
                </label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={ticker}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setTicker(val);
                      setApiAssetName(null);
                      setDropdownOpen(true);
                      const guessed = guessClassFromTicker(val);
                      if (guessed) setAssetClass(guessed);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setDropdownOpen(false);
                        handleFetchLivePrice();
                      } else if (e.key === 'Escape') {
                        setDropdownOpen(false);
                      }
                    }}
                    placeholder="Buscar ativo..."
                    autoComplete="off"
                    className="w-full px-2.5 py-2 rounded-xl text-xs font-mono-num font-semibold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      handleFetchLivePrice();
                    }}
                    disabled={isFetchingQuote || !ticker.trim()}
                    title="Buscar cotação ao vivo via API"
                    className="px-2 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-50 shrink-0"
                  >
                    {isFetchingQuote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Autocomplete Dropdown */}
                {dropdownOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-72 z-40 rounded-xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#2A334B] shadow-2xl overflow-hidden">
                    {filteredSuggestions.length > 0 && (
                      <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-[#1E2536]">
                        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-50 dark:bg-[#0E121B]">
                          Ativos na sua carteira
                        </div>
                        {filteredSuggestions.map((asset) => {
                          const meta = ASSET_CLASS_META[asset.assetClass];
                          return (
                            <button
                              type="button"
                              key={asset.id}
                              onClick={() => handleSelectExistingAsset(asset)}
                              className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-violet-500/10 text-left transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                                    {asset.ticker}
                                  </span>
                                  <span className={`text-[9px] px-1.5 py-0.2 rounded border ${meta.badgeClass}`}>
                                    {meta.shortLabel}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-400 truncate">{asset.name}</p>
                              </div>
                              <span className="font-mono-num text-[11px] font-semibold text-emerald-500 shrink-0">
                                {formatBRL(asset.currentPrice)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Fallback: Search via API when not found in portfolio */}
                    {ticker.trim().length >= 2 && !existingAsset && (
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          handleFetchLivePrice(ticker.trim().toUpperCase());
                        }}
                        className="w-full px-3 py-2.5 flex items-center gap-2 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 text-xs font-semibold border-t border-slate-200 dark:border-[#1E2536] transition-colors"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          Buscar <strong className="font-mono-num">{ticker.trim().toUpperCase()}</strong> via API ao vivo
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              {isFixedIncome ? (
                <div className="col-span-2 sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    {type === 'VENDA' ? 'Valor Resgatado (R$)' : 'Valor Aplicado (R$)'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={fiAmount}
                    onChange={(e) => setFiAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      Preço Unitário
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      disabled={type === 'BONIFICACAO'}
                      value={type === 'BONIFICACAO' ? 0 : unitPrice}
                      onChange={(e) => setUnitPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 disabled:opacity-50"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Taxas (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={fees}
                  onChange={(e) => setFees(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            {/* Painel Específico de Renda Fixa (CDB, CDI, Tesouro Direto, LCI/LCA) */}
            {isFixedIncome && (
              <div className="p-3.5 rounded-xl bg-blue-500/8 border border-blue-500/25 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-500">
                    Parâmetros de Renda Fixa (CDB / CDI / Tesouro Direto)
                  </span>
                  <span className="text-[10px] font-mono-num text-slate-400">
                    CDI {CURRENT_CDI_ANNUAL.toFixed(2)}% · IPCA {CURRENT_IPCA_ANNUAL.toFixed(2)}%
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Modalidade</label>
                    <select
                      value={fiSubType}
                      onChange={(e) => {
                        const v = e.target.value as FixedIncomeAsset['subType'];
                        setFiSubType(v);
                        if (v === 'TESOURO_DIRETO') setFiIssuer('Tesouro Nacional');
                      }}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    >
                      <option value="CDB">CDB</option>
                      <option value="TESOURO_DIRETO">Tesouro Direto</option>
                      <option value="LCI">LCI (Isento)</option>
                      <option value="LCA">LCA (Isento)</option>
                      <option value="DEBENTURE">Debênture</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Indexador</label>
                    <select
                      value={fiIndexer}
                      onChange={(e) => setFiIndexer(e.target.value as FixedIncomeAsset['indexer'])}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    >
                      <option value="CDI">% do CDI</option>
                      <option value="IPCA">IPCA +</option>
                      <option value="PREFIXADO">Prefixado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">
                      Taxa ({fiIndexer === 'CDI' ? '% CDI' : '% a.a.'})
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      value={fiRate}
                      onChange={(e) => setFiRate(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Emissor</label>
                    <input
                      type="text"
                      value={fiIssuer}
                      onChange={(e) => setFiIssuer(e.target.value)}
                      placeholder="Ex: Itaú, Tesouro"
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Vencimento</label>
                    <input
                      type="date"
                      value={fiMaturity}
                      onChange={(e) => setFiMaturity(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Liquidez</label>
                    <select
                      value={fiLiquidity}
                      onChange={(e) => setFiLiquidity(e.target.value as FixedIncomeAsset['liquidity'])}
                      className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                    >
                      <option value="Diária">Diária</option>
                      <option value="No Vencimento">No Vencimento</option>
                    </select>
                  </div>
                </div>

                {fiPreview && (
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-blue-500/20 text-[11px] font-mono-num">
                    <span className="text-slate-600 dark:text-slate-300">
                      Taxa efetiva:{' '}
                      <strong className="text-blue-500">
                        {fiPreview.todayCalc.annualEffectiveRate.toFixed(2).replace('.', ',')}% a.a.
                      </strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Saldo Líq. Hoje:{' '}
                      <strong className="text-emerald-500">
                        {formatBRL(fiPreview.todayCalc.netValue)}
                      </strong>{' '}
                      ({fiPreview.taxExempt ? 'Isento IR' : `IR ${fiPreview.todayCalc.irRate.toFixed(1)}%`})
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Projeção 12m (Líq.):{' '}
                      <strong className="text-violet-500">
                        {formatBRL(fiPreview.oneYearCalc.netValue)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Campo Corretora + Observação */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Corretora
                </label>
                <input
                  type="text"
                  list="broker-suggestions"
                  value={broker}
                  onChange={(e) => setBroker(e.target.value)}
                  placeholder="Ex: Banco Inter, XP, BTG, Nubank, Binance..."
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
                />
                <datalist id="broker-suggestions">
                  {brokerSuggestions.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Observação (opcional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Aporte mensal, reinvestimento de dividendos..."
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            {/* Real-time Operation Total + Weighted Average Price Preview */}
            {quoteHint && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                ✓ {quoteHint}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
              <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <p className="font-mono-num">
                  Total da Operação ({formatNumber(quantity || 0, 4)} ×{' '}
                  {formatBRL(type === 'BONIFICACAO' ? 0 : unitPrice || 0)}
                  {fees > 0 ? ` + ${formatBRL(fees)}` : ''}):{' '}
                  <strong className="text-sm text-emerald-600 dark:text-emerald-400">
                    {formatBRL(operationTotal)}
                  </strong>
                </p>
                {!editingId && (
                  <p className="font-mono-num text-[11px]">
                    Posição pós-lançamento em{' '}
                    <strong className="text-slate-900 dark:text-white">{ticker || 'ATIVO'}</strong>: Qtd{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatNumber(pmPreview.newQuantity, 4)}
                    </strong>{' '}
                    · Novo PM:{' '}
                    <strong className="text-violet-500">
                      {formatBRL(pmPreview.newAveragePrice)}
                    </strong>
                    {(() => {
                      const mktPrice =
                        lastApiQuote &&
                        lastApiQuote.ticker.toUpperCase() === ticker.trim().toUpperCase() &&
                        lastApiQuote.price
                          ? lastApiQuote.price
                          : existingAsset?.currentPrice;
                      if (!mktPrice || pmPreview.newAveragePrice <= 0) return null;
                      const diffBrl =
                        (mktPrice - pmPreview.newAveragePrice) * pmPreview.newQuantity;
                      const diffPct =
                        ((mktPrice - pmPreview.newAveragePrice) / pmPreview.newAveragePrice) *
                        100;
                      return (
                        <span
                          className={`ml-2 font-bold ${
                            diffBrl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          · Cotação {formatBRL(mktPrice)} ({diffBrl >= 0 ? '+' : ''}
                          {formatBRL(diffBrl)} / {diffPct >= 0 ? '+' : ''}
                          {diffPct.toFixed(2).replace('.', ',')}%)
                        </span>
                      );
                    })()}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-violet-600/20 transition-all shrink-0"
              >
                {editingId ? (
                  <>
                    <Save className="h-3.5 w-3.5" /> Salvar Alterações
                  </>
                ) : (
                  'Registrar Lançamento'
                )}
              </button>
            </div>
          </form>
        </Card>

        {/* B3 CSV Import + API Architecture */}
        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-2 mb-3">
              <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Importar CSV da B3
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
              Importe seu extrato de negociações exportado diretamente da{' '}
              <strong>Área do Investidor B3</strong> (.csv separado por ponto-e-vírgula).
            </p>

            <label className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-slate-300 dark:border-[#2A334B] hover:border-violet-500 cursor-pointer transition-colors bg-slate-50/50 dark:bg-[#0B0E14]">
              <Upload className="h-6 w-6 text-violet-500 mb-2" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Selecionar arquivo CSV da B3
              </span>
              <span className="text-[10px] text-slate-400 mt-1">
                Data;Tipo;Ticker;Qtd;Preço;Valor
              </span>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleCsvUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleSampleImport}
              className="mt-3 w-full py-2 rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 text-xs font-semibold transition-all"
            >
              Testar com Arquivo Exemplo B3 (3 ordens)
            </button>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Conectores de APIs Financeiras
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenIntegrations}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-500 hover:underline"
              >
                <Settings2 className="h-3.5 w-3.5" /> Configurar
              </button>
            </div>
            <div className="space-y-2 text-[11px]">
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#0E121B]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Yahoo Finance</span>
                <span className="font-mono-num text-emerald-500">B3, FIIs & Stocks US</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#0E121B]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">CoinGecko v3</span>
                <span className="font-mono-num text-amber-500">Cripto BRL/USD</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-[#0E121B]">
                <span className="font-semibold text-slate-700 dark:text-slate-200">AwesomeAPI / BCB</span>
                <span className="font-mono-num text-blue-500">USD · CDI · IPCA</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Total por Corretora */}
      {brokerSummary.items.length > 0 && (
        <Card className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Landmark className="h-4 w-4 text-violet-500" />
                Total por Corretora
                <InfoTooltip
                  title="Total Aplicado por Corretora"
                  text="Consolida o total líquido investido (Compras − Vendas) e a quantidade de ordens em cada corretora. Clique em uma corretora para filtrar o histórico abaixo."
                />
              </h2>
              <p className="text-[11px] text-slate-400">
                Clique em uma corretora para filtrar os lançamentos abaixo
              </p>
            </div>
            <div className="flex items-center gap-2">
              {brokerFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setBrokerFilter('ALL')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-violet-500/15 text-violet-500 hover:bg-violet-500/25"
                >
                  Mostrar todas ({transactions.length})
                </button>
              )}
              <span className="text-xs font-mono-num text-slate-500">
                Líquido total:{' '}
                <MoneyValue
                  value={formatBRL(brokerSummary.totalNet)}
                  privacyMode={privacyMode}
                  className="font-bold text-slate-900 dark:text-white"
                />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {brokerSummary.items.map((item) => {
              const isSelected = brokerFilter === item.broker;
              return (
                <button
                  key={item.broker}
                  type="button"
                  onClick={() =>
                    setBrokerFilter((prev) => (prev === item.broker ? 'ALL' : item.broker))
                  }
                  className={`text-left p-3.5 rounded-xl border transition-all space-y-2 ${
                    isSelected
                      ? 'bg-violet-500/10 border-violet-500 ring-1 ring-violet-500'
                      : 'bg-slate-50 dark:bg-[#0E121B] border-slate-200/80 dark:border-[#1E2536] hover:border-violet-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.broker}
                    </span>
                    <span className="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-500 shrink-0">
                      {item.pct.toFixed(1)}%
                    </span>
                  </div>
                  <MoneyValue
                    value={formatBRL(item.net)}
                    privacyMode={privacyMode}
                    className={`text-base font-extrabold block ${
                      item.net >= 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  />
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                    <span>{item.count} {item.count === 1 ? 'ordem' : 'ordens'}</span>
                    <span>
                      C: {privacyMode ? '••' : formatBRL(item.bought, true)}
                      {item.sold > 0 ? ` · V: ${privacyMode ? '••' : formatBRL(item.sold, true)}` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* History Table */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Histórico de Lançamentos ({visibleTransactions.length}
            {brokerFilter !== 'ALL' ? ` · ${brokerFilter}` : ''})
          </h2>
          {brokerFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setBrokerFilter('ALL')}
              className="text-xs font-semibold text-violet-500 hover:underline"
            >
              Limpar filtro de corretora
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2536] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-3">Data</th>
                <th className="py-3 px-3">Operação</th>
                <th className="py-3 px-3">Ativo</th>
                <th className="py-3 px-3">Corretora</th>
                <th className="py-3 px-3 text-right">Qtd</th>
                <th className="py-3 px-3 text-right">Preço Unit.</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Observação</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/70">
              {visibleTransactions.map((tx) => {
                const meta = ASSET_CLASS_META[tx.assetClass];
                const total = tx.quantity * tx.unitPrice + tx.fees;
                const isEditingRow = editingId === tx.id;
                return (
                  <tr
                    key={tx.id}
                    className={`hover:bg-slate-50 dark:hover:bg-[#181E2E] transition-colors ${
                      isEditingRow ? 'bg-violet-500/10' : ''
                    }`}
                  >
                    <td className="py-3 px-3 font-mono-num text-slate-500">{tx.date}</td>
                    <td className="py-3 px-3">
                      {tx.type === 'COMPRA' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-500">
                          <ArrowDownLeft className="h-3 w-3" /> Compra
                        </span>
                      ) : tx.type === 'VENDA' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-500">
                          <ArrowUpRight className="h-3 w-3" /> Venda
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-400">
                          <Gift className="h-3 w-3" /> Bonificação
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white mr-2">
                        {tx.ticker}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${meta.badgeClass}`}>
                        {meta.shortLabel}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {tx.broker ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-500/12 text-blue-500">
                          <Landmark className="h-2.5 w-2.5 shrink-0" />
                          {tx.broker}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-right text-slate-700 dark:text-slate-300">
                      {formatNumber(tx.quantity, 6)}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-right text-slate-600 dark:text-slate-300">
                      {formatBRL(tx.unitPrice)}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <MoneyValue
                        value={formatBRL(total)}
                        privacyMode={privacyMode}
                        className="font-bold text-slate-900 dark:text-white"
                      />
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {tx.notes ?? '—'}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(tx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500 hover:bg-violet-500/10"
                          title="Editar lançamento"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Excluir lançamento',
                              message: `Deseja excluir o lançamento de ${tx.ticker}?`,
                              confirmLabel: 'Excluir',
                              tone: 'danger',
                            });
                            if (ok) {
                              if (editingId === tx.id) setEditingId(null);
                              onDeleteTransaction(tx.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                          title="Excluir lançamento"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
