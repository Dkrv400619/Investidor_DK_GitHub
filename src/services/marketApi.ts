import type { Asset, AssetClass, Transaction } from '../types/investments';

/**
 * Integração REAL com APIs financeiras externas:
 * - Yahoo Finance (via proxy /api/yahoo -> Ações B3 .SA, FIIs .SA e Stocks US ao vivo sem token)
 * - CoinGecko v3 (Criptomoedas em BRL/USD + 24h change)
 * - AwesomeAPI (Cotação USD/BRL em tempo real)
 * - Banco Central do Brasil - SGS (CDI / IPCA)
 * - brapi.dev (Opcional / complemento com token para B3)
 */

export interface BrapiQuoteResponse {
  symbol: string;
  regularMarketPrice: number;
  regularMarketChangePercent: number;
  priceEarnings?: number;
  earningsPerShare?: number;
}

export interface CoinGeckoPriceResponse {
  [coinId: string]: {
    brl: number;
    usd: number;
    usd_24h_change: number;
  };
}

export interface BcbSeriesPoint {
  data: string;
  valor: string;
}

export interface SingleTickerLookup {
  ticker: string;
  price: number; // BRL for BR/FII/CRIPTO, USD for STOCK_US
  priceUsd?: number;
  change24h?: number;
  marketCapRank?: number;
  allTimeHighUsd?: number;
  name?: string;
  sector?: string;
  industry?: string;
  pl?: number;
  source: string;
}

const SECTOR_PT_MAP: Record<string, string> = {
  Energy: 'Energia',
  Industrials: 'Bens Industriais',
  'Real Estate': 'Fundos Imobiliários',
  Technology: 'Tecnologia',
  'Financial Services': 'Financeiro',
  'Basic Materials': 'Materiais Básicos',
  Utilities: 'Utilidade Pública',
  Healthcare: 'Saúde',
  'Consumer Defensive': 'Consumo Não Cíclico',
  'Consumer Cyclical': 'Consumo Cíclico',
  'Communication Services': 'Comunicação',
};

function translateSector(raw?: string): string | undefined {
  if (!raw) return undefined;
  return SECTOR_PT_MAP[raw] ?? raw;
}

export interface LiveSyncResult {
  updatedAssets: Asset[];
  usdToBrl?: number;
  cdiAnnual?: number;
  ipcaAnnual?: number;
  cryptoCount: number;
  b3Count: number;
  stocksUsCount: number;
  errors: string[];
  timestamp: string;
}

const TICKER_TO_COINGECKO: Record<string, string> = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  SOL: 'solana',
  USDT: 'tether',
  USDC: 'usd-coin',
  BNB: 'binancecoin',
  ADA: 'cardano',
  XRP: 'ripple',
  LINK: 'chainlink',
  AVAX: 'avalanche-2',
  MATIC: 'matic-network',
  DOT: 'polkadot',
  DOGE: 'dogecoin',
  LTC: 'litecoin',
};

function toYahooSymbol(ticker: string, assetClass: AssetClass): string {
  const clean = ticker.trim().toUpperCase();
  if (assetClass === 'ACAO_BR' || assetClass === 'FII') {
    return clean.endsWith('.SA') ? clean : `${clean}.SA`;
  }
  if (assetClass === 'CRIPTO') {
    return clean.endsWith('-USD') ? clean : `${clean}-USD`;
  }
  return clean;
}

export const marketApi = {
  async fetchUsdBrl(): Promise<number> {
    const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL');
    if (!res.ok) throw new Error(`AwesomeAPI HTTP ${res.status}`);
    const data = await res.json();
    const bid = parseFloat(data?.USDBRL?.bid);
    if (Number.isNaN(bid)) throw new Error('Cotação USD-BRL inválida');
    return bid;
  },

  async fetchYahooQuote(
    ticker: string,
    assetClass: AssetClass
  ): Promise<{ price: number; name?: string; currency?: string; prevClose?: number } | null> {
    const symbol = toYahooSymbol(ticker, assetClass);
    const url = `/api/yahoo/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=1d`;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const meta = data?.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === 'number' && meta.regularMarketPrice > 0) {
        return {
          price: Number(meta.regularMarketPrice.toFixed(2)),
          name: meta.shortName || meta.longName || undefined,
          currency: meta.currency,
          prevClose: meta.chartPreviousClose,
        };
      }
    } catch {
      return null;
    }
    return null;
  },

  async fetchYahooHistory(
    ticker: string,
    assetClass: AssetClass,
    range: '1mo' | '6mo' | '1y' | '5y' = '1y'
  ): Promise<{ date: string; price: number }[]> {
    if (assetClass === 'RENDA_FIXA') return [];
    const symbol = toYahooSymbol(ticker, assetClass);
    const interval = range === '1mo' ? '1d' : range === '6mo' ? '1wk' : '1mo';
    const url = `/api/yahoo/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=${interval}&range=${range}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      const result = data?.chart?.result?.[0];
      const timestamps: number[] = result?.timestamp ?? [];
      const closes: (number | null)[] =
        result?.indicators?.quote?.[0]?.close ?? [];
      const points: { date: string; price: number }[] = [];
      for (let i = 0; i < timestamps.length; i++) {
        const val = closes[i];
        if (typeof val === 'number' && val > 0) {
          const d = new Date(timestamps[i] * 1000);
          const label =
            range === '1mo'
              ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
              : d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
          points.push({ date: label, price: Number(val.toFixed(2)) });
        }
      }
      return points;
    } catch {
      return [];
    }
  },

  async fetchB3Quotes(tickers: string[], token?: string): Promise<BrapiQuoteResponse[]> {
    if (tickers.length === 0 || !token) return [];
    const results: BrapiQuoteResponse[] = [];
    const query = tickers.join(',');
    const url = `https://brapi.dev/api/quote/${encodeURIComponent(query)}?token=${encodeURIComponent(token)}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data?.results)) {
      results.push(...data.results);
    }
    return results;
  },

  async fetchCryptoPrices(coinIds: string[]): Promise<CoinGeckoPriceResponse> {
    if (coinIds.length === 0) return {};
    const ids = coinIds.join(',');
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
      ids
    )}&vs_currencies=brl,usd&include_24hr_change=true`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    return res.json();
  },

  async fetchBcbIndicator(seriesCode: 4391 | 433, lastN = 12): Promise<BcbSeriesPoint[]> {
    const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados/ultimos/${lastN}?formato=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`BCB SGS HTTP ${res.status}`);
    return res.json();
  },

  async fetchYahooMetadata(
    ticker: string,
    assetClass: AssetClass
  ): Promise<{ name?: string; sector?: string; industry?: string } | null> {
    const symbol = toYahooSymbol(ticker, assetClass);
    const url = `/api/yahoo/v1/finance/search?q=${encodeURIComponent(
      symbol
    )}&quotesCount=1&newsCount=0`;
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const q = data?.quotes?.[0];
      if (!q) return null;
      return {
        name: q.longname || q.shortname || undefined,
        sector: translateSector(q.sectorDisp || q.sector),
        industry: q.industryDisp || q.industry || undefined,
      };
    } catch {
      return null;
    }
  },

  /**
   * Busca a cotação e metadados (Nome, Setor, Cotação BRL/USD, etc.) ao vivo de um único ticker
   */
  async lookupTickerQuote(
    rawTicker: string,
    assetClass: AssetClass,
    brapiToken?: string
  ): Promise<SingleTickerLookup | null> {
    const ticker = rawTicker.trim().toUpperCase();
    if (!ticker || assetClass === 'RENDA_FIXA') return null;

    if (assetClass === 'CRIPTO') {
      const cgId = TICKER_TO_COINGECKO[ticker] ?? ticker.toLowerCase();
      try {
        const [simpleData, marketRes] = await Promise.all([
          this.fetchCryptoPrices([cgId]),
          fetch(
            `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
              cgId
            )}`
          )
            .then((r) => (r.ok ? r.json() : []))
            .catch(() => []),
        ]);
        const quote = simpleData[cgId];
        const mkt = Array.isArray(marketRes) ? marketRes[0] : undefined;
        if (quote && quote.brl > 0) {
          return {
            ticker,
            price: Number(quote.brl.toFixed(2)),
            priceUsd: Number(quote.usd.toFixed(2)),
            change24h: Number((quote.usd_24h_change ?? 0).toFixed(2)),
            marketCapRank: mkt?.market_cap_rank ?? undefined,
            allTimeHighUsd: mkt?.ath ?? undefined,
            name: mkt?.name || cgId.charAt(0).toUpperCase() + cgId.slice(1),
            sector: ticker === 'BTC' ? 'Reserva de Valor' : 'Criptoativo / Web3',
            source: 'CoinGecko',
          };
        }
      } catch {
        // Fallback below
      }
    }

    // Fonte primária para Ações B3, FIIs e Stocks US: Yahoo Chart + Yahoo Search (Nome + Setor + Cotação)
    const [yahoo, meta] = await Promise.all([
      this.fetchYahooQuote(ticker, assetClass),
      this.fetchYahooMetadata(ticker, assetClass),
    ]);

    if (yahoo && yahoo.price > 0) {
      return {
        ticker,
        price: yahoo.price,
        name: meta?.name || yahoo.name,
        sector: meta?.sector || (assetClass === 'FII' ? 'Fundos Imobiliários' : undefined),
        industry: meta?.industry,
        source: 'Yahoo Finance',
      };
    }

    // Fallback opcional: brapi.dev (se usuário configurou token)
    if (brapiToken && (assetClass === 'ACAO_BR' || assetClass === 'FII')) {
      try {
        const url = `https://brapi.dev/api/quote/${encodeURIComponent(ticker)}?fundamental=true&token=${encodeURIComponent(brapiToken)}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const item = data?.results?.[0];
          if (item && typeof item.regularMarketPrice === 'number' && item.regularMarketPrice > 0) {
            return {
              ticker,
              price: Number(item.regularMarketPrice.toFixed(2)),
              name: item.longName || item.shortName || undefined,
              sector: meta?.sector,
              pl: typeof item.priceEarnings === 'number' ? Number(item.priceEarnings.toFixed(2)) : undefined,
              source: 'brapi.dev',
            };
          }
        }
      } catch {
        // ignore
      }
    }

    return null;
  },

  /**
   * Sincronização completa ao vivo de TODOS os ativos da carteira
   */
  async syncAllMarketData(
    assets: Asset[],
    brapiToken?: string
  ): Promise<LiveSyncResult> {
    const errors: string[] = [];
    let usdToBrl: number | undefined;
    let cdiAnnual: number | undefined;
    let ipcaAnnual: number | undefined;
    let cryptoCount = 0;
    let b3Count = 0;
    let stocksUsCount = 0;

    // 1. USD/BRL via AwesomeAPI
    try {
      usdToBrl = await this.fetchUsdBrl();
    } catch {
      errors.push('USD/BRL (AwesomeAPI) indisponível');
    }

    // 2. CoinGecko para todas as Criptomoedas em 1 chamada
    const cryptoAssets = assets.filter((a) => a.assetClass === 'CRIPTO');
    const coinIds = Array.from(
      new Set(
        cryptoAssets
          .map((a) => TICKER_TO_COINGECKO[a.ticker.toUpperCase()] ?? a.ticker.toLowerCase())
          .filter(Boolean)
      )
    );
    let cryptoPrices: CoinGeckoPriceResponse = {};
    if (coinIds.length > 0) {
      try {
        cryptoPrices = await this.fetchCryptoPrices(coinIds);
      } catch {
        errors.push('CoinGecko temporariamente indisponível');
      }
    }

    // 3. Yahoo Finance em paralelo para TODAS as Ações B3, FIIs e Stocks US
    const marketAssets = assets.filter(
      (a) =>
        a.assetClass === 'ACAO_BR' ||
        a.assetClass === 'FII' ||
        a.assetClass === 'STOCK_US'
    );

    const yahooEntries = await Promise.all(
      marketAssets.map(async (a) => {
        const q = await this.fetchYahooQuote(a.ticker, a.assetClass);
        return [a.id, q] as const;
      })
    );
    const yahooMap = new Map(yahooEntries);

    // 4. Fallback brapi.dev (caso usuário tenha token e algum ativo B3 não veio do Yahoo)
    const missingB3 = marketAssets
      .filter(
        (a) =>
          (a.assetClass === 'ACAO_BR' || a.assetClass === 'FII') &&
          !yahooMap.get(a.id)
      )
      .map((a) => a.ticker.toUpperCase());

    const brapiMap = new Map<string, BrapiQuoteResponse>();
    if (missingB3.length > 0 && brapiToken) {
      try {
        const quotes = await this.fetchB3Quotes(missingB3, brapiToken);
        for (const q of quotes) {
          if (q.symbol && typeof q.regularMarketPrice === 'number') {
            brapiMap.set(q.symbol.toUpperCase(), q);
          }
        }
      } catch {
        // ignore
      }
    }

    // 5. BCB SGS (CDI e IPCA acumulados 12m)
    try {
      const [cdiPts, ipcaPts] = await Promise.all([
        this.fetchBcbIndicator(4391, 12),
        this.fetchBcbIndicator(433, 12),
      ]);
      if (cdiPts.length > 0) {
        const acc = cdiPts.reduce((accVal, p) => accVal * (1 + parseFloat(p.valor) / 100), 1);
        cdiAnnual = Number(((acc - 1) * 100).toFixed(2));
      }
      if (ipcaPts.length > 0) {
        const acc = ipcaPts.reduce((accVal, p) => accVal * (1 + parseFloat(p.valor) / 100), 1);
        ipcaAnnual = Number(((acc - 1) * 100).toFixed(2));
      }
    } catch {
      // Silently keep current rates if CORS blocked
    }

    // Merge live prices into assets (and update last priceHistory point)
    const updatedAssets = assets.map((asset) => {
      if (asset.assetClass === 'CRIPTO') {
        const cgId = TICKER_TO_COINGECKO[asset.ticker.toUpperCase()] ?? asset.ticker.toLowerCase();
        const quote = cryptoPrices[cgId];
        if (quote && quote.brl > 0) {
          cryptoCount++;
          const newPriceBrl = Number(quote.brl.toFixed(2));
          const updatedHistory =
            asset.priceHistory.length > 0
              ? [
                  ...asset.priceHistory.slice(0, -1),
                  { ...asset.priceHistory[asset.priceHistory.length - 1], price: newPriceBrl },
                ]
              : asset.priceHistory;
          return {
            ...asset,
            priceBrl: newPriceBrl,
            priceUsd: Number(quote.usd.toFixed(2)),
            currentPrice: newPriceBrl,
            change24h: Number((quote.usd_24h_change ?? asset.change24h).toFixed(2)),
            priceHistory: updatedHistory,
          };
        }
      }

      if (
        asset.assetClass === 'ACAO_BR' ||
        asset.assetClass === 'FII' ||
        asset.assetClass === 'STOCK_US'
      ) {
        const yq = yahooMap.get(asset.id);
        const bq = brapiMap.get(asset.ticker.toUpperCase());
        const livePrice = yq?.price ?? bq?.regularMarketPrice;

        if (livePrice && livePrice > 0) {
          if (asset.assetClass === 'STOCK_US') stocksUsCount++;
          else b3Count++;

          const rounded = Number(livePrice.toFixed(2));
          const updatedHistory =
            asset.priceHistory.length > 0
              ? [
                  ...asset.priceHistory.slice(0, -1),
                  { ...asset.priceHistory[asset.priceHistory.length - 1], price: rounded },
                ]
              : asset.priceHistory;
          return {
            ...asset,
            currentPrice: rounded,
            priceHistory: updatedHistory,
          };
        }
      }

      return asset;
    });

    return {
      updatedAssets,
      usdToBrl,
      cdiAnnual,
      ipcaAnnual,
      cryptoCount,
      b3Count,
      stocksUsCount,
      errors,
      timestamp: new Date().toLocaleTimeString('pt-BR'),
    };
  },
};

function inferAssetClassFromTicker(ticker: string): AssetClass {
  const clean = ticker.trim().toUpperCase();
  if (['BTC', 'ETH', 'SOL', 'USDT', 'LINK', 'ADA', 'XRP', 'BNB', 'DOGE'].includes(clean)) {
    return 'CRIPTO';
  }
  if (
    /^[A-Z]{4}11$/.test(clean) &&
    !['TAEE11', 'KLBN11', 'SANB11', 'SAPR11', 'ALUP11', 'BPAC11'].includes(clean)
  ) {
    return 'FII';
  }
  if (/^[A-Z]{4}[3456]$/.test(clean) || /^[A-Z]{4}11$/.test(clean)) {
    return 'ACAO_BR';
  }
  if (
    clean.includes('CDB') ||
    clean.includes('LCI') ||
    clean.includes('LCA') ||
    clean.includes('TESOURO') ||
    clean.includes('IPCA')
  ) {
    return 'RENDA_FIXA';
  }
  return 'STOCK_US';
}

export function parseB3Csv(csvText: string, portfolioId: string): Transaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const transactions: Transaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length < 5) continue;

    const [rawDate, rawType, rawTicker, rawQty, rawPrice] = cols;
    const ticker = rawTicker.toUpperCase().replace(/F$/, '');
    const quantity = parseFloat(rawQty.replace(/\./g, '').replace(',', '.'));
    const unitPrice = parseFloat(
      rawPrice.replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.')
    );

    if (!ticker || Number.isNaN(quantity) || Number.isNaN(unitPrice)) continue;

    let normalizedDate = rawDate;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)) {
      const [d, m, y] = rawDate.split('/');
      normalizedDate = `${y}-${m}-${d}`;
    }

    const upperType = rawType.toUpperCase();
    const type: Transaction['type'] = upperType.includes('VEND')
      ? 'VENDA'
      : upperType.includes('BONIF')
      ? 'BONIFICACAO'
      : 'COMPRA';

    transactions.push({
      id: `b3-import-${Date.now()}-${i}`,
      portfolioId,
      ticker,
      assetName: ticker,
      assetClass: inferAssetClassFromTicker(ticker),
      type,
      date: normalizedDate,
      quantity,
      unitPrice,
      fees: 0,
      notes: 'Importado via CSV B3',
    });
  }

  return transactions;
}

export const SAMPLE_B3_CSV = `Data do Negócio;Tipo de Movimentação;Código de Negociação;Quantidade;Preço;Valor
12/11/2026;Compra;ITUB4;50;42,50;2125,00
18/11/2026;Compra;HGLG11;5;146,30;731,50
24/11/2026;Venda;WEGE3;150;54,50;8175,00`;
