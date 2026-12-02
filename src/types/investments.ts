export type AssetClass = 'ACAO_BR' | 'STOCK_US' | 'FII' | 'RENDA_FIXA' | 'CRIPTO';

export type AppProfile = 'investimentos' | 'financas';

export type NavigationTab =
  | 'resumo'
  | 'posicoes'
  | 'proventos'
  | 'patrimonio'
  | 'rentabilidade'
  | 'analise'
  | 'lancamentos'
  | 'darfs'
  | 'irpf'
  | 'metas'
  | 'pf-resumo'
  | 'pf-transacoes'
  | 'pf-contas'
  | 'pf-orcamentos'
  | 'pf-dividas'
  | 'pf-objetivos'
  | 'pf-relatorios'
  | 'configuracoes';

export interface FinancialGoal {
  id: string;
  title: string;
  category: 'PATRIMONIO' | 'RENDA_PASSIVA' | 'RESERVA' | 'APOSENTADORIA';
  targetAmount: number;
  deadline: string; // YYYY-MM-DD
  color: string;
}

export interface PricePoint {
  date: string;
  price: number;
}

export interface Portfolio {
  id: string;
  name: string;
  description: string;
  color: string;
  targetAllocation: Record<AssetClass, number>;
}

export interface AssetThesis {
  whyBought: string;
  sellTrigger: string;
  lastReviewed: string; // YYYY-MM-DD
}

export interface BaseAsset {
  id: string;
  portfolioId: string;
  ticker: string;
  name: string;
  assetClass: AssetClass;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  currency: 'BRL' | 'USD';
  sector: string;
  priceHistory: PricePoint[];
  thesis?: AssetThesis;
}

export interface StockAsset extends BaseAsset {
  assetClass: 'ACAO_BR' | 'STOCK_US';
  pl: number;
  pvp: number;
  dy: number; // % annual
  roe: number; // %
  netMargin: number; // %
  debtToEbitda: number;
  cagrProfit5y: number; // %
  payout: number; // %
  profitableLast5Years: boolean;
  evEbitda: number;
  lpa: number;
  vpa: number;
  lastDividend: number;
}

export interface FiiAsset extends BaseAsset {
  assetClass: 'FII';
  segment: 'Tijolo' | 'Papel' | 'Fiagro' | 'FOF' | 'Híbrido';
  pvp: number;
  dyMonthly: number; // %
  dy12m: number; // %
  lastDividend: number;
  vacancy: number; // %
  netWorthPerShare: number;
  propertiesCount: number;
  liquidityDaily: number; // BRL
}

export interface FixedIncomeAsset extends BaseAsset {
  assetClass: 'RENDA_FIXA';
  subType: 'CDB' | 'LCI' | 'LCA' | 'TESOURO_DIRETO' | 'DEBENTURE';
  issuer: string;
  indexer: 'CDI' | 'IPCA' | 'PREFIXADO';
  rateLabel: string;
  contractedRate: number; // e.g., 110 for 110% CDI, 6.45 for IPCA+6.45%, 12.5 for 12.5% Pre
  investedAmount: number;
  applicationDate: string; // YYYY-MM-DD
  maturityDate: string; // YYYY-MM-DD
  liquidity: 'Diária' | 'No Vencimento';
  taxExempt: boolean;
  fgcCovered: boolean;
}

export interface CryptoAsset extends BaseAsset {
  assetClass: 'CRIPTO';
  priceUsd: number;
  priceBrl: number;
  change24h: number; // %
  marketCapRank: number;
  allTimeHighUsd: number;
  network: string;
}

export type Asset = StockAsset | FiiAsset | FixedIncomeAsset | CryptoAsset;

export interface DividendEvent {
  id: string;
  assetId: string;
  ticker: string;
  assetClass: AssetClass;
  portfolioId: string;
  type: 'Dividendo' | 'JCP' | 'Rendimento';
  exDate: string;
  paymentDate: string;
  amountPerShare: number;
  quantity: number;
  totalAmount: number;
  status: 'PAGO' | 'A_RECEBER';
}

export interface FixedIncomeTxMeta {
  subType: FixedIncomeAsset['subType'];
  issuer: string;
  indexer: FixedIncomeAsset['indexer'];
  contractedRate: number;
  maturityDate: string;
  liquidity: FixedIncomeAsset['liquidity'];
  taxExempt: boolean;
}

export interface Transaction {
  id: string;
  portfolioId: string;
  ticker: string;
  assetName: string;
  assetClass: AssetClass;
  type: 'COMPRA' | 'VENDA' | 'BONIFICACAO' | 'DESDOBRAMENTO' | 'GRUPAMENTO';
  date: string;
  quantity: number;
  unitPrice: number;
  fees: number;
  broker?: string; // Nome da corretora (ex: Inter, XP, BTG, Nubank, Binance)
  notes?: string;
  fixedIncomeMeta?: FixedIncomeTxMeta;
}

export interface EvolutionPoint {
  month: string;
  applied: number;
  capitalGain: number;
  total: number;
  portfolioReturnPct: number;
  cdiPct: number;
  ibovPct: number;
  ifixPct: number;
  ipcaPct: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  passed: boolean;
  value: string;
  target: string;
}

export interface ChecklistResult {
  score: number;
  maxScore: number;
  percentage: number;
  items: ChecklistItem[];
}

export interface RebalanceSuggestion {
  assetClass: AssetClass;
  label: string;
  color: string;
  currentValue: number;
  currentPct: number;
  targetPct: number;
  diffPct: number;
  suggestedContribution: number;
  status: 'COMPRAR' | 'AGUARDAR' | 'IDEAL';
}

export const ASSET_CLASS_META: Record<
  AssetClass,
  { label: string; shortLabel: string; color: string; badgeClass: string }
> = {
  ACAO_BR: {
    label: 'Ações (B3)',
    shortLabel: 'Ações BR',
    color: '#8B5CF6',
    badgeClass: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  },
  FII: {
    label: 'Fundos Imobiliários',
    shortLabel: 'FIIs',
    color: '#10B981',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
  RENDA_FIXA: {
    label: 'Renda Fixa',
    shortLabel: 'Renda Fixa',
    color: '#3B82F6',
    badgeClass: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  },
  STOCK_US: {
    label: 'Exterior (Stocks)',
    shortLabel: 'Stocks US',
    color: '#06B6D4',
    badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  },
  CRIPTO: {
    label: 'Criptomoedas',
    shortLabel: 'Cripto',
    color: '#F59E0B',
    badgeClass: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  },
};
