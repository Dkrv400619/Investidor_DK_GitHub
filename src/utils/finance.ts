import {
  ASSET_CLASS_META,
  type Asset,
  type AssetClass,
  type ChecklistItem,
  type ChecklistResult,
  type FixedIncomeAsset,
  type RebalanceSuggestion,
} from '../types/investments';

export let USD_TO_BRL = 5.56;
export let CURRENT_CDI_ANNUAL = 11.25; // % a.a.
export let CURRENT_IPCA_ANNUAL = 4.55; // % a.a.

export function setLiveMarketRates(rates: {
  usd?: number;
  cdi?: number;
  ipca?: number;
}) {
  if (rates.usd && rates.usd > 0) USD_TO_BRL = rates.usd;
  if (rates.cdi && rates.cdi > 0) CURRENT_CDI_ANNUAL = rates.cdi;
  if (rates.ipca && rates.ipca > 0) CURRENT_IPCA_ANNUAL = rates.ipca;
}

export function formatBRL(value: number, compact = false): string {
  if (compact && Math.abs(value) >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (compact && Math.abs(value) >= 1_000) {
    return `R$ ${(value / 1_000).toFixed(1).replace('.', ',')}k`;
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatUSD(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number, showSign = false): string {
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(2).replace('.', ',')}%`;
}

export function formatNumber(value: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

/**
 * Tabela Regressiva de IR para Renda Fixa no Brasil
 */
export function getRegressiveIRRate(daysInvested: number): number {
  if (daysInvested <= 180) return 0.225;
  if (daysInvested <= 360) return 0.2;
  if (daysInvested <= 720) return 0.175;
  return 0.15;
}

export interface FixedIncomeCalculation {
  daysInvested: number;
  annualEffectiveRate: number;
  grossValue: number;
  grossProfit: number;
  irRate: number;
  irAmount: number;
  netValue: number;
  netProfit: number;
  netReturnPct: number;
}

export function calculateFixedIncomePosition(
  asset: FixedIncomeAsset,
  referenceDateStr = new Date().toISOString().slice(0, 10),
  cdiAnnual = CURRENT_CDI_ANNUAL,
  ipcaAnnual = CURRENT_IPCA_ANNUAL
): FixedIncomeCalculation {
  const start = new Date(asset.applicationDate);
  const now = new Date(referenceDateStr);
  const daysInvested = Math.max(
    0,
    Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
  );
  const years = daysInvested / 365;

  let annualEffectiveRate = 0;
  if (asset.indexer === 'CDI') {
    annualEffectiveRate = (cdiAnnual * (asset.contractedRate / 100)) / 100;
  } else if (asset.indexer === 'IPCA') {
    annualEffectiveRate =
      (1 + ipcaAnnual / 100) * (1 + asset.contractedRate / 100) - 1;
  } else {
    annualEffectiveRate = asset.contractedRate / 100;
  }

  const grossValue = asset.investedAmount * Math.pow(1 + annualEffectiveRate, years);
  const grossProfit = grossValue - asset.investedAmount;
  const irRate = asset.taxExempt ? 0 : getRegressiveIRRate(daysInvested);
  const irAmount = grossProfit * irRate;
  const netValue = grossValue - irAmount;
  const netProfit = netValue - asset.investedAmount;
  const netReturnPct = (netProfit / asset.investedAmount) * 100;

  return {
    daysInvested,
    annualEffectiveRate: annualEffectiveRate * 100,
    grossValue,
    grossProfit,
    irRate: irRate * 100,
    irAmount,
    netValue,
    netProfit,
    netReturnPct,
  };
}

export function getAssetInvestedBrl(asset: Asset): number {
  if (asset.assetClass === 'RENDA_FIXA') {
    return asset.investedAmount;
  }
  const raw = asset.quantity * asset.averagePrice;
  return asset.currency === 'USD' ? raw * USD_TO_BRL : raw;
}

export function getAssetCurrentBrl(asset: Asset): number {
  if (asset.assetClass === 'RENDA_FIXA') {
    return calculateFixedIncomePosition(asset).grossValue;
  }
  if (asset.assetClass === 'CRIPTO') {
    return asset.quantity * asset.priceBrl;
  }
  const raw = asset.quantity * asset.currentPrice;
  return asset.currency === 'USD' ? raw * USD_TO_BRL : raw;
}

export function getAssetNetBrl(asset: Asset): number {
  if (asset.assetClass === 'RENDA_FIXA') {
    return calculateFixedIncomePosition(asset).netValue;
  }
  return getAssetCurrentBrl(asset);
}

export function getAssetProfitBrl(asset: Asset): number {
  return getAssetCurrentBrl(asset) - getAssetInvestedBrl(asset);
}

export function getAssetProfitPct(asset: Asset): number {
  const invested = getAssetInvestedBrl(asset);
  if (invested <= 0) return 0;
  return (getAssetProfitBrl(asset) / invested) * 100;
}

export function getAssetYieldOnCost(asset: Asset): number {
  if (asset.assetClass === 'ACAO_BR' || asset.assetClass === 'STOCK_US') {
    const annualDividendPerShare = (asset.dy / 100) * asset.currentPrice;
    if (asset.averagePrice <= 0) return 0;
    return (annualDividendPerShare / asset.averagePrice) * 100;
  }
  if (asset.assetClass === 'FII') {
    const annualDividendPerShare = (asset.dy12m / 100) * asset.currentPrice;
    if (asset.averagePrice <= 0) return 0;
    return (annualDividendPerShare / asset.averagePrice) * 100;
  }
  if (asset.assetClass === 'RENDA_FIXA') {
    return calculateFixedIncomePosition(asset).annualEffectiveRate;
  }
  return 0;
}

/**
 * Checklist do Investidor (Estilo Investidor10)
 */
export function evaluateAssetChecklist(asset: Asset): ChecklistResult {
  let items: ChecklistItem[] = [];

  if (asset.assetClass === 'ACAO_BR' || asset.assetClass === 'STOCK_US') {
    const isUs = asset.assetClass === 'STOCK_US';
    items = [
      {
        id: 'profit-5y',
        label: 'Lucro consistente nos últimos 5 anos',
        description: 'Empresa apresentou lucro líquido positivo em todos os últimos 5 exercícios.',
        passed: asset.profitableLast5Years,
        value: asset.profitableLast5Years ? 'Sim (5/5 anos)' : 'Inconsistente',
        target: '5 anos seguidos',
      },
      {
        id: 'roe',
        label: 'Rentabilidade (ROE > 15%)',
        description: 'Retorno sobre o patrimônio líquido demonstra vantagem competitiva.',
        passed: asset.roe >= 15,
        value: formatPercent(asset.roe),
        target: '≥ 15,00%',
      },
      {
        id: 'debt',
        label: 'Endividamento controlado',
        description: 'Dívida Líquida / EBITDA abaixo de 2,5x reduz risco financeiro.',
        passed: asset.debtToEbitda <= 2.5,
        value: `${asset.debtToEbitda.toFixed(2).replace('.', ',')}x`,
        target: '≤ 2,50x',
      },
      {
        id: 'pl',
        label: isUs ? 'Valuation (P/L ≤ 38x)' : 'Valuation atrativo (P/L ≤ 15x)',
        description: 'Múltiplo Preço/Lucro compatível com o perfil de crescimento do mercado.',
        passed: isUs ? asset.pl <= 38 : asset.pl > 0 && asset.pl <= 15,
        value: `${asset.pl.toFixed(1).replace('.', ',')}x`,
        target: isUs ? '≤ 38,0x' : '≤ 15,0x',
      },
      {
        id: 'margin',
        label: 'Margem Líquida saudável (> 10%)',
        description: 'Boa capacidade de converter receita em lucro líquido.',
        passed: asset.netMargin >= 10,
        value: formatPercent(asset.netMargin),
        target: '≥ 10,00%',
      },
      {
        id: 'cagr',
        label: 'Crescimento de Lucros (CAGR 5a > 5%)',
        description: 'Expansão composta de resultados nos últimos 5 anos.',
        passed: asset.cagrProfit5y >= 5,
        value: formatPercent(asset.cagrProfit5y),
        target: '≥ 5,00%',
      },
    ];
  } else if (asset.assetClass === 'FII') {
    items = [
      {
        id: 'pvp',
        label: 'Preço justo ou descontado (P/VP ≤ 1,05)',
        description: 'Cota negociada próxima ou abaixo do valor patrimonial.',
        passed: asset.pvp <= 1.05,
        value: asset.pvp.toFixed(2).replace('.', ','),
        target: '≤ 1,05',
      },
      {
        id: 'dy12m',
        label: 'Dividend Yield atrativo (DY 12m ≥ 9%)',
        description: 'Rendimento anual isento de IR competitivo frente à NTN-B.',
        passed: asset.dy12m >= 9,
        value: formatPercent(asset.dy12m),
        target: '≥ 9,00%',
      },
      {
        id: 'vacancy',
        label: 'Vacância sob controle (≤ 8%)',
        description: 'Baixa ociosidade dos imóveis ou carteira de CRIs adimplente.',
        passed: asset.vacancy <= 8,
        value: formatPercent(asset.vacancy),
        target: '≤ 8,00%',
      },
      {
        id: 'liquidity',
        label: 'Alta liquidez diária (≥ R$ 1M/dia)',
        description: 'Facilidade para entrar e sair da posição sem distorcer o preço.',
        passed: asset.liquidityDaily >= 1_000_000,
        value: formatBRL(asset.liquidityDaily, true),
        target: '≥ R$ 1,0M',
      },
      {
        id: 'diversification',
        label: 'Portfólio diversificado (≥ 5 ativos/CRIs)',
        description: 'Mitigação de risco de concentração em um único inquilino ou ativo.',
        passed: asset.propertiesCount >= 5,
        value: `${asset.propertiesCount} ativos`,
        target: '≥ 5 ativos',
      },
    ];
  } else if (asset.assetClass === 'RENDA_FIXA') {
    const calc = calculateFixedIncomePosition(asset);
    items = [
      {
        id: 'real-rate',
        label: 'Taxa efetiva acima de 10% a.a.',
        description: 'Retorno nominal anual competitivo para preservação e ganho real.',
        passed: calc.annualEffectiveRate >= 10,
        value: `${calc.annualEffectiveRate.toFixed(2).replace('.', ',')}% a.a.`,
        target: '≥ 10,00% a.a.',
      },
      {
        id: 'fgc',
        label: 'Proteção FGC ou Risco Soberano',
        description: 'Garantia do Fundo Garantidor de Créditos ou Tesouro Nacional.',
        passed: asset.fgcCovered || asset.subType === 'TESOURO_DIRETO',
        value: asset.subType === 'TESOURO_DIRETO' ? 'Soberano' : asset.fgcCovered ? 'FGC até R$ 250k' : 'Sem FGC',
        target: 'FGC / Soberano',
      },
      {
        id: 'tax',
        label: 'Eficiência tributária (Isento ou IR ≤ 17,5%)',
        description: 'Isenção de IR (LCI/LCA) ou prazo longo na tabela regressiva.',
        passed: asset.taxExempt || calc.irRate <= 17.5,
        value: asset.taxExempt ? 'Isento (0%)' : `${calc.irRate.toFixed(1).replace('.', ',')}%`,
        target: 'Isento ou ≤ 17,5%',
      },
      {
        id: 'liquidity',
        label: 'Adequação de liquidez',
        description: 'Liquidez diária para reserva ou vencimento alinhado ao objetivo.',
        passed: asset.liquidity === 'Diária' || calc.annualEffectiveRate >= 11,
        value: asset.liquidity,
        target: 'Diária ou prêmio > 11%',
      },
    ];
  } else if (asset.assetClass === 'CRIPTO') {
    const profitPct = getAssetProfitPct(asset);
    items = [
      {
        id: 'rank',
        label: 'Ativo consolidado (Top 10 Market Cap)',
        description: 'Maior liquidez global e menor risco de descontinuidade de rede.',
        passed: asset.marketCapRank <= 10,
        value: `#${asset.marketCapRank} Global`,
        target: 'Top 10',
      },
      {
        id: 'pm-margin',
        label: 'Preço médio abaixo da cotação atual',
        description: 'Posição em lucro operacional com margem de segurança.',
        passed: profitPct > 0,
        value: formatPercent(profitPct, true),
        target: '> 0,00%',
      },
      {
        id: 'ath-discount',
        label: 'Sem euforia extrema (≤ 98% do ATH)',
        description: 'Distância saudável em relação à máxima histórica em USD.',
        passed: asset.priceUsd <= asset.allTimeHighUsd * 0.98,
        value: `${((asset.priceUsd / asset.allTimeHighUsd) * 100).toFixed(1)}% do ATH`,
        target: '≤ 98% ATH',
      },
      {
        id: 'volatility',
        label: 'Variação 24h controlada (|Δ| < 12%)',
        description: 'Volatilidade intradiária dentro do padrão normal de mercado cripto.',
        passed: Math.abs(asset.change24h) < 12,
        value: formatPercent(asset.change24h, true),
        target: '< ±12%',
      },
    ];
  }

  const score = items.filter((item) => item.passed).length;
  const maxScore = items.length;
  return {
    score,
    maxScore,
    percentage: maxScore > 0 ? Math.round((score / maxScore) * 100) : 0,
    items,
  };
}

/**
 * Rebalanceamento Inteligente: calcula quanto aportar em cada classe
 */
export function calculateRebalancing(
  assets: Asset[],
  targetAllocation: Record<AssetClass, number>,
  newContribution = 5000
): RebalanceSuggestion[] {
  const classes: AssetClass[] = [
    'ACAO_BR',
    'FII',
    'RENDA_FIXA',
    'STOCK_US',
    'CRIPTO',
  ];

  const totalsByClass: Record<AssetClass, number> = {
    ACAO_BR: 0,
    FII: 0,
    RENDA_FIXA: 0,
    STOCK_US: 0,
    CRIPTO: 0,
  };

  for (const asset of assets) {
    totalsByClass[asset.assetClass] += getAssetCurrentBrl(asset);
  }

  const totalCurrent = Object.values(totalsByClass).reduce((a, b) => a + b, 0);
  const projectedTotal = totalCurrent + Math.max(0, newContribution);

  // Calculate raw deficit for each class relative to projected total
  const deficits: Record<AssetClass, number> = {
    ACAO_BR: 0,
    FII: 0,
    RENDA_FIXA: 0,
    STOCK_US: 0,
    CRIPTO: 0,
  };

  let totalPositiveDeficit = 0;
  for (const cls of classes) {
    const desiredValue = projectedTotal * ((targetAllocation[cls] ?? 0) / 100);
    const deficit = Math.max(0, desiredValue - totalsByClass[cls]);
    deficits[cls] = deficit;
    totalPositiveDeficit += deficit;
  }

  return classes.map((cls) => {
    const currentValue = totalsByClass[cls];
    const currentPct = totalCurrent > 0 ? (currentValue / totalCurrent) * 100 : 0;
    const targetPct = targetAllocation[cls] ?? 0;
    const diffPct = targetPct - currentPct;

    const suggestedContribution =
      totalPositiveDeficit > 0 && newContribution > 0
        ? (deficits[cls] / totalPositiveDeficit) * newContribution
        : 0;

    let status: 'COMPRAR' | 'AGUARDAR' | 'IDEAL' = 'IDEAL';
    if (diffPct > 1.5) status = 'COMPRAR';
    else if (diffPct < -1.5) status = 'AGUARDAR';

    return {
      assetClass: cls,
      label: ASSET_CLASS_META[cls].label,
      color: ASSET_CLASS_META[cls].color,
      currentValue,
      currentPct,
      targetPct,
      diffPct,
      suggestedContribution,
      status,
    };
  });
}

/**
 * Cálculo de Preço Médio Ponderado
 */
export function calculateWeightedAveragePrice(
  currentQty: number,
  currentAvgPrice: number,
  txType: 'COMPRA' | 'VENDA' | 'BONIFICACAO' | 'DESDOBRAMENTO' | 'GRUPAMENTO',
  txQty: number,
  txUnitPrice: number,
  txFees = 0
): { newQuantity: number; newAveragePrice: number } {
  if (txType === 'COMPRA') {
    const totalCost = currentQty * currentAvgPrice + txQty * txUnitPrice + txFees;
    const newQuantity = currentQty + txQty;
    return {
      newQuantity,
      newAveragePrice: newQuantity > 0 ? totalCost / newQuantity : 0,
    };
  }
  if (txType === 'BONIFICACAO') {
    const totalCost = currentQty * currentAvgPrice + txQty * txUnitPrice;
    const newQuantity = currentQty + txQty;
    return {
      newQuantity,
      newAveragePrice: newQuantity > 0 ? totalCost / newQuantity : 0,
    };
  }
  if (txType === 'DESDOBRAMENTO') {
    // Split 1:N — multiplica quantidade pelo fator e divide o preço médio pelo mesmo fator
    const factor = Math.max(0.0001, txQty);
    return {
      newQuantity: currentQty * factor,
      newAveragePrice: currentAvgPrice / factor,
    };
  }
  if (txType === 'GRUPAMENTO') {
    // Inplit N:1 — divide quantidade pelo fator e multiplica o preço médio pelo mesmo fator
    const factor = Math.max(0.0001, txQty);
    return {
      newQuantity: currentQty / factor,
      newAveragePrice: currentAvgPrice * factor,
    };
  }
  // VENDA não altera o preço médio ponderado
  const newQuantity = Math.max(0, currentQty - txQty);
  return {
    newQuantity,
    newAveragePrice: newQuantity > 0 ? currentAvgPrice : 0,
  };
}

export interface FISimulationPoint {
  year: number;
  calendarYear: number;
  invested: number;
  patrimony: number;
  passiveIncomeMonthly: number;
  targetReached: boolean;
}

export interface FISimulationResult {
  points: FISimulationPoint[];
  targetPatrimony: number;
  yearsToFI: number | null;
  estimatedDateLabel: string;
  finalPatrimony: number;
  finalMonthlyIncome: number;
  totalContributed: number;
  totalCompoundInterest: number;
}

export function simulateFinancialIndependence(params: {
  initialPatrimony: number;
  monthlyContribution: number;
  realAnnualRatePct: number;
  years: number;
  targetMonthlyIncome: number;
  safeWithdrawalAnnualPct?: number;
}): FISimulationResult {
  const {
    initialPatrimony,
    monthlyContribution,
    realAnnualRatePct,
    years,
    targetMonthlyIncome,
    safeWithdrawalAnnualPct = 6.0, // 0.5% a.m. real sustentável
  } = params;

  const monthlyRate = Math.pow(1 + realAnnualRatePct / 100, 1 / 12) - 1;
  const targetPatrimony = (targetMonthlyIncome * 12) / (safeWithdrawalAnnualPct / 100);
  const startYear = 2026;

  let patrimony = initialPatrimony;
  let invested = initialPatrimony;
  let yearsToFI: number | null =
    patrimony >= targetPatrimony ? 0 : null;

  const points: FISimulationPoint[] = [
    {
      year: 0,
      calendarYear: startYear,
      invested: Math.round(invested),
      patrimony: Math.round(patrimony),
      passiveIncomeMonthly: Math.round(
        (patrimony * (safeWithdrawalAnnualPct / 100)) / 12
      ),
      targetReached: patrimony >= targetPatrimony,
    },
  ];

  for (let y = 1; y <= years; y++) {
    for (let m = 1; m <= 12; m++) {
      patrimony = patrimony * (1 + monthlyRate) + monthlyContribution;
      invested += monthlyContribution;
      if (yearsToFI === null && patrimony >= targetPatrimony) {
        yearsToFI = Number(((y - 1) + m / 12).toFixed(1));
      }
    }
    points.push({
      year: y,
      calendarYear: startYear + y,
      invested: Math.round(invested),
      patrimony: Math.round(patrimony),
      passiveIncomeMonthly: Math.round(
        (patrimony * (safeWithdrawalAnnualPct / 100)) / 12
      ),
      targetReached: patrimony >= targetPatrimony,
    });
  }

  let estimatedDateLabel = 'Além do prazo simulado';
  if (yearsToFI !== null) {
    const monthsTotal = Math.round(yearsToFI * 12);
    const targetDate = new Date(2026, 10 + monthsTotal, 1);
    estimatedDateLabel = targetDate.toLocaleDateString('pt-BR', {
      month: 'short',
      year: 'numeric',
    });
  }

  return {
    points,
    targetPatrimony,
    yearsToFI,
    estimatedDateLabel,
    finalPatrimony: patrimony,
    finalMonthlyIncome: (patrimony * (safeWithdrawalAnnualPct / 100)) / 12,
    totalContributed: invested,
    totalCompoundInterest: Math.max(0, patrimony - invested),
  };
}
