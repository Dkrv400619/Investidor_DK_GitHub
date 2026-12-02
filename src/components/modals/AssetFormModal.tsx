import React, { useEffect, useState } from 'react';
import { X, Save, PlusCircle, Trash2, Search, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import type {
  Asset,
  AssetClass,
  CryptoAsset,
  FiiAsset,
  FixedIncomeAsset,
  Portfolio,
  StockAsset,
} from '../../types/investments';
import { marketApi } from '../../services/marketApi';
import { formatBRL, formatPercent, formatUSD } from '../../utils/finance';

interface AssetFormModalProps {
  open: boolean;
  editingAsset: Asset | null;
  portfolios: Portfolio[];
  defaultPortfolioId: string;
  usdToBrl: number;
  brapiToken?: string;
  onClose: () => void;
  onSave: (asset: Asset) => void;
  onDelete?: (assetId: string) => void;
}

function buildDefaultHistory(currentPrice: number) {
  const months = [
    'Dez/25', 'Jan/26', 'Fev/26', 'Mar/26', 'Abr/26', 'Mai/26',
    'Jun/26', 'Jul/26', 'Ago/26', 'Set/26', 'Out/26', 'Nov/26',
  ];
  return months.map((date, idx) => ({
    date,
    price: Number((currentPrice * (0.9 + (idx / 11) * 0.1)).toFixed(2)),
  }));
}

export const AssetFormModal: React.FC<AssetFormModalProps> = ({
  open,
  editingAsset,
  portfolios,
  defaultPortfolioId,
  usdToBrl,
  brapiToken,
  onClose,
  onSave,
  onDelete,
}) => {
  const [assetClass, setAssetClass] = useState<AssetClass>('ACAO_BR');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [portfolioId, setPortfolioId] = useState(defaultPortfolioId);
  const [ticker, setTicker] = useState('');
  const [name, setName] = useState('');
  const [sector, setSector] = useState('Financeiro');
  const [quantity, setQuantity] = useState<number>(100);
  const [averagePrice, setAveragePrice] = useState<number>(30);
  const [currentPrice, setCurrentPrice] = useState<number>(32);

  // Stock fields
  const [pl, setPl] = useState<number>(10);
  const [pvp, setPvp] = useState<number>(1.5);
  const [dy, setDy] = useState<number>(6.5);
  const [roe, setRoe] = useState<number>(18);
  const [netMargin, setNetMargin] = useState<number>(15);
  const [debtToEbitda, setDebtToEbitda] = useState<number>(1.2);

  // FII fields
  const [segment, setSegment] = useState<FiiAsset['segment']>('Tijolo');
  const [dy12m, setDy12m] = useState<number>(10.5);
  const [lastDividend, setLastDividend] = useState<number>(0.95);
  const [vacancy, setVacancy] = useState<number>(3.5);

  // Fixed Income fields
  const [subType, setSubType] = useState<FixedIncomeAsset['subType']>('CDB');
  const [issuer, setIssuer] = useState('Banco Inter');
  const [indexer, setIndexer] = useState<FixedIncomeAsset['indexer']>('CDI');
  const [contractedRate, setContractedRate] = useState<number>(110);
  const [investedAmount, setInvestedAmount] = useState<number>(10000);
  const [applicationDate, setApplicationDate] = useState('2026-01-15');
  const [maturityDate, setMaturityDate] = useState('2028-01-15');
  const [liquidity, setLiquidity] = useState<FixedIncomeAsset['liquidity']>('Diária');
  const [taxExempt, setTaxExempt] = useState(false);

  // Crypto fields
  const [priceUsd, setPriceUsd] = useState<number>(94000);
  const [change24h, setChange24h] = useState<number>(2.1);
  const [network, setNetwork] = useState('Bitcoin Mainnet');

  useEffect(() => {
    if (!open) return;
    setLookupStatus(null);
    if (editingAsset) {
      setAssetClass(editingAsset.assetClass);
      setPortfolioId(editingAsset.portfolioId);
      setTicker(editingAsset.ticker);
      setName(editingAsset.name);
      setSector(editingAsset.sector);
      setQuantity(editingAsset.quantity);
      setAveragePrice(editingAsset.averagePrice);
      setCurrentPrice(editingAsset.currentPrice);

      if (editingAsset.assetClass === 'ACAO_BR' || editingAsset.assetClass === 'STOCK_US') {
        setPl(editingAsset.pl);
        setPvp(editingAsset.pvp);
        setDy(editingAsset.dy);
        setRoe(editingAsset.roe);
        setNetMargin(editingAsset.netMargin);
        setDebtToEbitda(editingAsset.debtToEbitda);
      } else if (editingAsset.assetClass === 'FII') {
        setSegment(editingAsset.segment);
        setPvp(editingAsset.pvp);
        setDy12m(editingAsset.dy12m);
        setLastDividend(editingAsset.lastDividend);
        setVacancy(editingAsset.vacancy);
      } else if (editingAsset.assetClass === 'RENDA_FIXA') {
        setSubType(editingAsset.subType);
        setIssuer(editingAsset.issuer);
        setIndexer(editingAsset.indexer);
        setContractedRate(editingAsset.contractedRate);
        setInvestedAmount(editingAsset.investedAmount);
        setApplicationDate(editingAsset.applicationDate);
        setMaturityDate(editingAsset.maturityDate);
        setLiquidity(editingAsset.liquidity);
        setTaxExempt(editingAsset.taxExempt);
      } else if (editingAsset.assetClass === 'CRIPTO') {
        setPriceUsd(editingAsset.priceUsd);
        setChange24h(editingAsset.change24h);
        setNetwork(editingAsset.network);
      }
    } else {
      setAssetClass('ACAO_BR');
      setPortfolioId(defaultPortfolioId === 'all' ? portfolios[0]?.id ?? 'previdenciaria' : defaultPortfolioId);
      setTicker('');
      setName('');
      setSector('Financeiro');
      setQuantity(100);
      setAveragePrice(25);
      setCurrentPrice(27);
      setInvestedAmount(10000);
      setTaxExempt(false);
    }
  }, [open, editingAsset, defaultPortfolioId, portfolios]);

  if (!open) return null;

  const handleLookupQuote = async (tickerOverride?: string) => {
    const code = (tickerOverride ?? ticker).trim().toUpperCase();
    if (!code || code.length < 2 || assetClass === 'RENDA_FIXA') return;
    setIsLookingUp(true);
    setLookupStatus(null);
    const quote = await marketApi.lookupTickerQuote(code, assetClass, brapiToken);
    setIsLookingUp(false);
    if (quote) {
      setCurrentPrice(quote.price);
      if (!editingAsset) {
        setAveragePrice(quote.price);
      }
      if (quote.name) {
        setName(quote.name);
      }
      if (quote.sector) {
        setSector(quote.sector);
      }
      if (quote.pl && (assetClass === 'ACAO_BR' || assetClass === 'STOCK_US')) {
        setPl(quote.pl);
      }
      if (assetClass === 'CRIPTO') {
        if (quote.priceUsd) setPriceUsd(quote.priceUsd);
        if (typeof quote.change24h === 'number') setChange24h(quote.change24h);
      }
      setLookupStatus({
        ok: true,
        msg: `Dados carregados (${quote.source}): ${quote.name ?? code}${
          quote.sector ? ` · Setor: ${quote.sector}` : ''
        } · ${assetClass === 'STOCK_US' ? formatUSD(quote.price) : formatBRL(quote.price)}`,
      });
    } else {
      setLookupStatus({
        ok: false,
        msg:
          assetClass === 'CRIPTO'
            ? 'Ticker cripto não encontrado na CoinGecko.'
            : 'Cotação não encontrada (para alguns tickers B3, configure o token gratuito da brapi.dev em Integrações).',
      });
    }
  };

  // Cálculo automático em tempo real (Quantidade × Preço)
  const fx = assetClass === 'STOCK_US' ? usdToBrl : 1;
  const calcInvestedBrl =
    assetClass === 'RENDA_FIXA' ? investedAmount : (quantity || 0) * (averagePrice || 0) * fx;
  const calcCurrentBrl =
    assetClass === 'RENDA_FIXA' ? investedAmount : (quantity || 0) * (currentPrice || 0) * fx;
  const calcProfitBrl = calcCurrentBrl - calcInvestedBrl;
  const calcProfitPct = calcInvestedBrl > 0 ? (calcProfitBrl / calcInvestedBrl) * 100 : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticker.trim() || !name.trim()) return;

    const id = editingAsset?.id ?? `asset-${Date.now()}`;
    const cleanTicker = ticker.trim().toUpperCase();
    const history =
      editingAsset?.priceHistory ??
      buildDefaultHistory(assetClass === 'RENDA_FIXA' ? investedAmount : currentPrice);

    let saved: Asset;

    if (assetClass === 'ACAO_BR' || assetClass === 'STOCK_US') {
      const stock: StockAsset = {
        id,
        portfolioId,
        ticker: cleanTicker,
        name: name.trim(),
        assetClass,
        quantity,
        averagePrice,
        currentPrice,
        currency: assetClass === 'STOCK_US' ? 'USD' : 'BRL',
        sector: sector.trim() || 'Geral',
        priceHistory: history,
        pl,
        pvp,
        dy,
        roe,
        netMargin,
        debtToEbitda,
        cagrProfit5y: editingAsset && (editingAsset.assetClass === 'ACAO_BR' || editingAsset.assetClass === 'STOCK_US') ? editingAsset.cagrProfit5y : 12,
        payout: editingAsset && (editingAsset.assetClass === 'ACAO_BR' || editingAsset.assetClass === 'STOCK_US') ? editingAsset.payout : 50,
        profitableLast5Years: true,
        evEbitda: Number((pl * 0.75).toFixed(1)),
        lpa: pl > 0 ? Number((currentPrice / pl).toFixed(2)) : 0,
        vpa: pvp > 0 ? Number((currentPrice / pvp).toFixed(2)) : 0,
        lastDividend: Number(((currentPrice * (dy / 100)) / 4).toFixed(2)),
      };
      saved = stock;
    } else if (assetClass === 'FII') {
      const fii: FiiAsset = {
        id,
        portfolioId,
        ticker: cleanTicker,
        name: name.trim(),
        assetClass: 'FII',
        quantity,
        averagePrice,
        currentPrice,
        currency: 'BRL',
        sector: sector.trim() || segment,
        priceHistory: history,
        segment,
        pvp,
        dyMonthly: Number((dy12m / 12).toFixed(2)),
        dy12m,
        lastDividend,
        vacancy,
        netWorthPerShare: pvp > 0 ? Number((currentPrice / pvp).toFixed(2)) : currentPrice,
        propertiesCount: editingAsset && editingAsset.assetClass === 'FII' ? editingAsset.propertiesCount : 12,
        liquidityDaily: editingAsset && editingAsset.assetClass === 'FII' ? editingAsset.liquidityDaily : 4_500_000,
      };
      saved = fii;
    } else if (assetClass === 'RENDA_FIXA') {
      const rateLabel =
        indexer === 'CDI'
          ? `${contractedRate}% CDI${taxExempt ? ' (Isento)' : ''}`
          : indexer === 'IPCA'
          ? `IPCA + ${contractedRate.toFixed(2).replace('.', ',')}%`
          : `${contractedRate.toFixed(2).replace('.', ',')}% a.a.`;

      const fi: FixedIncomeAsset = {
        id,
        portfolioId,
        ticker: cleanTicker,
        name: name.trim(),
        assetClass: 'RENDA_FIXA',
        subType,
        issuer: issuer.trim() || 'Emissor',
        indexer,
        rateLabel,
        contractedRate,
        investedAmount,
        quantity: 1,
        averagePrice: investedAmount,
        currentPrice: investedAmount,
        currency: 'BRL',
        sector: subType === 'TESOURO_DIRETO' ? 'Título Público' : 'Crédito Bancário',
        applicationDate,
        maturityDate,
        liquidity,
        taxExempt: subType === 'LCI' || subType === 'LCA' ? true : taxExempt,
        fgcCovered: subType === 'CDB' || subType === 'LCI' || subType === 'LCA',
        priceHistory: history,
      };
      saved = fi;
    } else {
      const computedBrl = currentPrice > 0 ? currentPrice : Number((priceUsd * usdToBrl).toFixed(2));
      const crypto: CryptoAsset = {
        id,
        portfolioId,
        ticker: cleanTicker,
        name: name.trim(),
        assetClass: 'CRIPTO',
        quantity,
        averagePrice,
        currentPrice: computedBrl,
        priceBrl: computedBrl,
        priceUsd,
        change24h,
        marketCapRank: editingAsset && editingAsset.assetClass === 'CRIPTO' ? editingAsset.marketCapRank : 5,
        allTimeHighUsd: editingAsset && editingAsset.assetClass === 'CRIPTO' ? editingAsset.allTimeHighUsd : priceUsd * 1.15,
        network: network.trim() || 'Mainnet',
        currency: 'BRL',
        sector: sector.trim() || 'Ativo Digital',
        priceHistory: history,
      };
      saved = crypto;
    }

    onSave(saved);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3 mb-5">
          <div className="flex items-center gap-2">
            {editingAsset ? (
              <Save className="h-5 w-5 text-violet-500" />
            ) : (
              <PlusCircle className="h-5 w-5 text-violet-500" />
            )}
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingAsset ? `Editar Ativo — ${editingAsset.ticker}` : 'Cadastrar Novo Ativo'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Classe + Carteira */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Classe de Ativo
              </label>
              <select
                value={assetClass}
                disabled={Boolean(editingAsset)}
                onChange={(e) => setAssetClass(e.target.value as AssetClass)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white disabled:opacity-60"
              >
                <option value="ACAO_BR">Ações (B3)</option>
                <option value="FII">Fundos Imobiliários (FII)</option>
                <option value="RENDA_FIXA">Renda Fixa (CDB, LCI, LCA, Tesouro)</option>
                <option value="STOCK_US">Exterior (Stocks US)</option>
                <option value="CRIPTO">Criptomoedas</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Carteira
              </label>
              <select
                value={portfolioId}
                onChange={(e) => setPortfolioId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Ticker, Nome, Setor */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Ticker / Código *
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  onBlur={() => {
                    if (ticker.trim().length >= 3 && assetClass !== 'RENDA_FIXA') {
                      handleLookupQuote();
                    }
                  }}
                  placeholder={assetClass === 'RENDA_FIXA' ? 'Ex: CDB 115% CDI' : 'Ex: PETR4, HGLG11, BTC'}
                  className="w-full px-3 py-2 rounded-xl font-mono-num font-bold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
                {assetClass !== 'RENDA_FIXA' && (
                  <button
                    type="button"
                    disabled={isLookingUp || !ticker.trim()}
                    onClick={() => handleLookupQuote()}
                    title="Buscar cotação ao vivo"
                    className="px-2.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white disabled:opacity-50 shrink-0 transition-colors"
                  >
                    {isLookingUp ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Nome do Ativo *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Petrobras PN"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Setor
              </label>
              <input
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                placeholder="Ex: Energia, Logística..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Status da busca ao vivo */}
          {lookupStatus && (
            <div
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-medium border ${
                lookupStatus.ok
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400'
              }`}
            >
              {lookupStatus.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{lookupStatus.msg}</span>
            </div>
          )}

          {/* Posição Financeira */}
          {assetClass !== 'RENDA_FIXA' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Quantidade (Cotas / Unid.)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Preço Médio ({assetClass === 'STOCK_US' ? 'USD' : 'BRL'})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={averagePrice}
                    onChange={(e) => setAveragePrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Cotação Atual ({assetClass === 'STOCK_US' ? 'USD' : 'BRL'})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={currentPrice}
                    onChange={(e) => setCurrentPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl font-mono-num font-semibold bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Cálculo Automático em Tempo Real */}
              <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-violet-500/8 border border-violet-500/20">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Aplicado
                  </p>
                  <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {formatBRL(calcInvestedBrl)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Posição Atual ({quantity || 0}x)
                  </p>
                  <p className="font-mono-num text-sm font-bold text-violet-600 dark:text-violet-300 mt-0.5">
                    {formatBRL(calcCurrentBrl)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Resultado Est.
                  </p>
                  <p
                    className={`font-mono-num text-sm font-bold mt-0.5 ${
                      calcProfitBrl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {calcProfitBrl >= 0 ? '+' : ''}
                    {formatBRL(calcProfitBrl)} ({formatPercent(calcProfitPct, true)})
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
                  <select
                    value={subType}
                    onChange={(e) => setSubType(e.target.value as FixedIncomeAsset['subType'])}
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    <option value="CDB">CDB</option>
                    <option value="LCI">LCI (Isento)</option>
                    <option value="LCA">LCA (Isento)</option>
                    <option value="TESOURO_DIRETO">Tesouro Direto</option>
                    <option value="DEBENTURE">Debênture</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Indexador</label>
                  <select
                    value={indexer}
                    onChange={(e) => setIndexer(e.target.value as FixedIncomeAsset['indexer'])}
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    <option value="CDI">% CDI</option>
                    <option value="IPCA">IPCA +</option>
                    <option value="PREFIXADO">Prefixado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Taxa ({indexer === 'CDI' ? '% CDI' : '% a.a.'})
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={contractedRate}
                    onChange={(e) => setContractedRate(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Valor Aplicado (R$)</label>
                  <input
                    type="number"
                    step="100"
                    value={investedAmount}
                    onChange={(e) => setInvestedAmount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Emissor</label>
                  <input
                    value={issuer}
                    onChange={(e) => setIssuer(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Aplicação</label>
                  <input
                    type="date"
                    value={applicationDate}
                    onChange={(e) => setApplicationDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Vencimento</label>
                  <input
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Liquidez</label>
                  <select
                    value={liquidity}
                    onChange={(e) => setLiquidity(e.target.value as FixedIncomeAsset['liquidity'])}
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    <option value="Diária">Diária</option>
                    <option value="No Vencimento">No Vencimento</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Indicadores específicos */}
          {(assetClass === 'ACAO_BR' || assetClass === 'STOCK_US') && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
              {[
                { label: 'P/L', val: pl, set: setPl },
                { label: 'P/VP', val: pvp, set: setPvp },
                { label: 'DY (%)', val: dy, set: setDy },
                { label: 'ROE (%)', val: roe, set: setRoe },
                { label: 'Margem (%)', val: netMargin, set: setNetMargin },
                { label: 'Dív/EBITDA', val: debtToEbitda, set: setDebtToEbitda },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block text-[10px] text-slate-400 mb-1">{f.label}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={f.val}
                    onChange={(e) => f.set(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              ))}
            </div>
          )}

          {assetClass === 'FII' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Segmento</label>
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as FiiAsset['segment'])}
                  className="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="Tijolo">Tijolo</option>
                  <option value="Papel">Papel</option>
                  <option value="Fiagro">Fiagro</option>
                  <option value="FOF">FOF</option>
                  <option value="Híbrido">Híbrido</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">P/VP</label>
                <input
                  type="number"
                  step="0.01"
                  value={pvp}
                  onChange={(e) => setPvp(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">DY 12m (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={dy12m}
                  onChange={(e) => setDy12m(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Últ. Rend. (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={lastDividend}
                  onChange={(e) => setLastDividend(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Vacância (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={vacancy}
                  onChange={(e) => setVacancy(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {assetClass === 'CRIPTO' && (
            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Preço USD</label>
                <input
                  type="number"
                  step="any"
                  value={priceUsd}
                  onChange={(e) => setPriceUsd(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Var. 24h (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={change24h}
                  onChange={(e) => setChange24h(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Rede / Blockchain</label>
                <input
                  value={network}
                  onChange={(e) => setNetwork(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1E2536]">
            {editingAsset && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingAsset.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-500/10 font-semibold transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                Excluir Ativo
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold shadow-md shadow-violet-600/20"
              >
                {editingAsset ? 'Salvar Alterações' : 'Adicionar à Carteira'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
