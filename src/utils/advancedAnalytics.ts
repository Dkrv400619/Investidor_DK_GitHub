import type { Asset, EvolutionPoint } from '../types/investments';
import {
  computeAccountBalance,
  getEffectiveOutflowCategory,
  isBudgetOrCategoryOutflow,
  type BankAccount,
  type CategoryBudget,
  type PersonalTransaction,
} from '../types/personalFinance';
import { getAssetCurrentBrl, CURRENT_CDI_ANNUAL } from './finance';

// ============================================================================
// FASE A: INTELIGÊNCIA FINANCEIRA PESSOAL
// ============================================================================

export interface DetectedSubscription {
  merchant: string;
  category: string;
  occurrences: number;
  avgIntervalDays: number;
  stdIntervalDays: number;
  frequency: 'Mensal' | 'Anual';
  lastAmount: number;
  avgAmount: number;
  annualizedCost: number;
  lastDate: string;
  priceIncreasePct: number;
  flaggedAlert: string | null;
}

/**
 * #10 Detector Automático de Assinaturas Recorrentes e Gastos Esquecidos
 * Agrupa por descrição normalizada, calcula média e desvio padrão do intervalo entre cobranças.
 */
export function detectRecurringSubscriptions(
  txs: PersonalTransaction[]
): DetectedSubscription[] {
  const byMerchant = new Map<string, PersonalTransaction[]>();

  for (const t of txs) {
    if (t.type !== 'DESPESA' || t.amount <= 0) continue;
    // Normaliza removendo sufixos de parcela como "(4/10)"
    const normalized = t.description
      .replace(/\(\d+\/\d+\)/g, '')
      .trim()
      .toLowerCase();
    if (!normalized || normalized.length < 2) continue;
    const list = byMerchant.get(normalized) ?? [];
    list.push(t);
    byMerchant.set(normalized, list);
  }

  const results: DetectedSubscription[] = [];

  for (const [, list] of byMerchant.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));

    // Calcula intervalos em dias entre ocorrências consecutivas
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const d1 = new Date(`${sorted[i - 1].date}T00:00:00`).getTime();
      const d2 = new Date(`${sorted[i].date}T00:00:00`).getTime();
      const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      if (diffDays > 0) intervals.push(diffDays);
    }
    if (intervals.length === 0) continue;

    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance =
      intervals.reduce((a, b) => a + Math.pow(b - avgInterval, 2), 0) / intervals.length;
    const stdInterval = Math.sqrt(variance);

    const isMonthly = avgInterval >= 25 && avgInterval <= 35 && stdInterval <= 5;
    const isAnnual = avgInterval >= 350 && avgInterval <= 380 && stdInterval <= 10;
    if (!isMonthly && !isAnnual) continue;

    const amounts = sorted.map((s) => s.amount);
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const firstAmount = amounts[0];
    const lastAmount = amounts[amounts.length - 1];
    const priceIncreasePct =
      firstAmount > 0 ? ((lastAmount - firstAmount) / firstAmount) * 100 : 0;

    // Checa se houve cobrança duplicada no mesmo mês
    const monthCounts = new Map<string, number>();
    for (const s of sorted) {
      const ym = s.date.slice(0, 7);
      monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1);
    }
    const hasDuplicate = Array.from(monthCounts.values()).some((c) => c >= 2);

    let flaggedAlert: string | null = null;
    if (priceIncreasePct > 15) {
      flaggedAlert = `Aumento de +${priceIncreasePct.toFixed(0)}% detectado`;
    } else if (hasDuplicate) {
      flaggedAlert = 'Possível cobrança duplicada no mesmo mês';
    }

    const lastTx = sorted[sorted.length - 1];
    results.push({
      merchant: lastTx.description.replace(/\(\d+\/\d+\)/g, '').trim(),
      category: lastTx.category,
      occurrences: sorted.length,
      avgIntervalDays: Number(avgInterval.toFixed(1)),
      stdIntervalDays: Number(stdInterval.toFixed(1)),
      frequency: isAnnual ? 'Anual' : 'Mensal',
      lastAmount,
      avgAmount: Number(avgAmount.toFixed(2)),
      annualizedCost: Number((isAnnual ? lastAmount : lastAmount * 12).toFixed(2)),
      lastDate: lastTx.date,
      priceIncreasePct: Number(priceIncreasePct.toFixed(1)),
      flaggedAlert,
    });
  }

  return results.sort((a, b) => b.annualizedCost - a.annualizedCost);
}

export interface BudgetRunRateItem {
  budget: CategoryBudget;
  spent: number;
  consumedPct: number;
  projectedEndOfMonth: number;
  projectedPct: number;
  alertLevel: 'ok' | 'warn' | 'over' | 'runrate';
  alertMessage: string | null;
}

/**
 * #4 Orçamento Mensal com Projeção Linear (Run Rate) e Gatilhos de Alerta
 */
export function computeBudgetRunRate(
  budgets: CategoryBudget[],
  txs: PersonalTransaction[],
  ym: string,
  accounts?: BankAccount[]
): BudgetRunRateItem[] {
  const [y, m] = ym.split('-').map(Number);
  const daysInMonth = new Date(y || 2026, m || 11, 0).getDate();
  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === y && today.getMonth() + 1 === m;
  const currentDay = isCurrentMonth ? Math.max(1, today.getDate()) : daysInMonth;

  const monthExpenses = txs.filter(
    (t) => isBudgetOrCategoryOutflow(t, accounts) && t.status === 'PAGO' && t.date.startsWith(ym)
  );

  return budgets
    .map((budget) => {
      const spent = monthExpenses
        .filter(
          (t) =>
            getEffectiveOutflowCategory(t, accounts).toLowerCase() === budget.category.toLowerCase()
        )
        .reduce((s, t) => s + t.amount, 0);
      const consumedPct =
        budget.monthlyLimit > 0 ? (spent / budget.monthlyLimit) * 100 : 0;
      const projectedEndOfMonth = (spent / currentDay) * daysInMonth;
      const projectedPct =
        budget.monthlyLimit > 0
          ? (projectedEndOfMonth / budget.monthlyLimit) * 100
          : 0;

      let alertLevel: BudgetRunRateItem['alertLevel'] = 'ok';
      let alertMessage: string | null = null;

      if (consumedPct >= 100) {
        alertLevel = 'over';
        alertMessage = `Estourado em ${formatSimpleBrl(spent - budget.monthlyLimit)}`;
      } else if (consumedPct >= 80) {
        alertLevel = 'warn';
        alertMessage = `${consumedPct.toFixed(0)}% consumido — atenção ao teto`;
      } else if (currentDay >= 10 && projectedEndOfMonth > budget.monthlyLimit) {
        alertLevel = 'runrate';
        alertMessage = `Ritmo atual projeta ${formatSimpleBrl(projectedEndOfMonth)} no fim do mês`;
      }

      return {
        budget,
        spent,
        consumedPct,
        projectedEndOfMonth,
        projectedPct,
        alertLevel,
        alertMessage,
      };
    })
    .sort((a, b) => b.consumedPct - a.consumedPct);
}

function formatSimpleBrl(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export interface CashflowProjectionPoint {
  date: string;
  label: string;
  projectedBalance: number;
  inflows: number;
  outflows: number;
  isNegativeRisk: boolean;
}

/**
 * #11 Fluxo de Caixa Projetado (D+30, D+90, D+365)
 * Combina saldo atual + receitas/despesas previstas + média móvel de receitas e gastos variáveis.
 */
export function computeProjectedCashflow(
  accounts: BankAccount[],
  txs: PersonalTransaction[],
  horizonDays: 30 | 90 | 365
): {
  points: CashflowProjectionPoint[];
  startingBalance: number;
  endingBalance: number;
  minBalance: number;
  negativeRiskDays: number;
  avgMonthlyIncome: number;
  avgMonthlyExpense: number;
} {
  const startingBalance = accounts.reduce(
    (s, acc) => s + computeAccountBalance(acc, txs),
    0
  );

  // Médias mensais dos últimos 3 meses efetivados
  const incByMonth = new Map<string, number>();
  const expByMonth = new Map<string, number>();
  for (const t of txs) {
    if (t.status !== 'PAGO') continue;
    const ym = t.date.slice(0, 7);
    if (t.type === 'RECEITA') incByMonth.set(ym, (incByMonth.get(ym) ?? 0) + t.amount);
    if (t.type === 'DESPESA') expByMonth.set(ym, (expByMonth.get(ym) ?? 0) + t.amount);
  }
  const incVals = Array.from(incByMonth.values()).slice(-3);
  const expVals = Array.from(expByMonth.values()).slice(-3);
  const avgMonthlyIncome =
    incVals.length > 0 ? incVals.reduce((a, b) => a + b, 0) / incVals.length : 0;
  const avgMonthlyExpense =
    expVals.length > 0 ? expVals.reduce((a, b) => a + b, 0) / expVals.length : 0;

  // Mapeia lançamentos previstos futuros por data exata
  const pendingByDate = new Map<string, { in: number; out: number }>();
  for (const t of txs) {
    if (t.status !== 'PENDENTE') continue;
    const cur = pendingByDate.get(t.date) ?? { in: 0, out: 0 };
    if (t.type === 'RECEITA') cur.in += t.amount;
    if (t.type === 'DESPESA') cur.out += t.amount;
    pendingByDate.set(t.date, cur);
  }

  const dailyVarExpense = (avgMonthlyExpense * 0.65) / 30; // parcela variável diária estimada
  const start = new Date();
  let running = startingBalance;
  let minBalance = startingBalance;
  let negativeRiskDays = 0;

  const step = horizonDays === 365 ? 7 : horizonDays === 90 ? 3 : 1;
  const points: CashflowProjectionPoint[] = [];

  for (let d = 0; d <= horizonDays; d++) {
    const dt = new Date(start);
    dt.setDate(start.getDate() + d);
    const iso = dt.toISOString().slice(0, 10);
    const pend = pendingByDate.get(iso);

    let dayIn = pend?.in ?? 0;
    let dayOut = pend?.out ?? 0;

    if (d > 0) {
      // Salário estimado no dia 28 de cada mês (padrão do histórico)
      if (dt.getDate() === 28 && avgMonthlyIncome > 0 && dayIn === 0) {
        dayIn += avgMonthlyIncome;
      }
      dayOut += dailyVarExpense;
      running += dayIn - dayOut;
    }

    if (running < minBalance) minBalance = running;
    if (running < 0) negativeRiskDays++;

    if (d % step === 0 || d === horizonDays) {
      points.push({
        date: iso,
        label: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`,
        projectedBalance: Math.round(running),
        inflows: Math.round(dayIn),
        outflows: Math.round(dayOut),
        isNegativeRisk: running < 0,
      });
    }
  }

  return {
    points,
    startingBalance,
    endingBalance: Math.round(running),
    minBalance: Math.round(minBalance),
    negativeRiskDays,
    avgMonthlyIncome,
    avgMonthlyExpense,
  };
}

export interface ZScoreInsight {
  category: string;
  currentSpend: number;
  avgSpend: number;
  zScore: number;
  pctAboveAvg: number;
  message: string;
}

/**
 * #46 Insights Automáticos por Z-Score (Detecção de Anomalias de Gasto por Categoria)
 */
export function computeZScoreInsights(
  txs: PersonalTransaction[],
  activeYm: string
): ZScoreInsight[] {
  const byCatMonth = new Map<string, Map<string, number>>();
  for (const t of txs) {
    if (t.type !== 'DESPESA' || t.status !== 'PAGO') continue;
    const ym = t.date.slice(0, 7);
    let mMap = byCatMonth.get(t.category);
    if (!mMap) {
      mMap = new Map<string, number>();
      byCatMonth.set(t.category, mMap);
    }
    mMap.set(ym, (mMap.get(ym) ?? 0) + t.amount);
  }

  const insights: ZScoreInsight[] = [];
  for (const [category, mMap] of byCatMonth.entries()) {
    const currentSpend = mMap.get(activeYm) ?? 0;
    const histVals = Array.from(mMap.entries())
      .filter(([ym]) => ym !== activeYm)
      .map(([, v]) => v);
    if (histVals.length < 2 || currentSpend <= 0) continue;

    const mean = histVals.reduce((a, b) => a + b, 0) / histVals.length;
    const variance =
      histVals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / histVals.length;
    const std = Math.sqrt(variance);
    const zScore = std > 1 ? (currentSpend - mean) / std : 0;
    const delta = currentSpend - mean;

    if (zScore >= 1.2 && delta >= 50) {
      const pctAboveAvg = mean > 0 ? ((currentSpend - mean) / mean) * 100 : 0;
      insights.push({
        category,
        currentSpend,
        avgSpend: mean,
        zScore: Number(zScore.toFixed(2)),
        pctAboveAvg: Number(pctAboveAvg.toFixed(0)),
        message: `Seus gastos com ${category} ficaram ${pctAboveAvg.toFixed(0)}% acima da sua média histórica (${formatSimpleBrl(mean)}).`,
      });
    }
  }

  return insights.sort((a, b) => b.zScore - a.zScore);
}

export interface AmortizationRow {
  month: number;
  installment: number;
  amortization: number;
  interest: number;
  remainingBalance: number;
}

/**
 * #8 Tabela de Amortização SAC vs. Price + Custo Total
 */
export function computeAmortizationSchedule(
  principal: number,
  monthlyRatePct: number,
  months: number,
  system: 'PRICE' | 'SAC'
): {
  rows: AmortizationRow[];
  firstInstallment: number;
  lastInstallment: number;
  totalPaid: number;
  totalInterest: number;
  cetAnnualPct: number;
} {
  const n = Math.max(1, Math.min(420, Math.round(months)));
  const i = Math.max(0, monthlyRatePct) / 100;
  const rows: AmortizationRow[] = [];
  let balance = principal;
  let totalPaid = 0;
  let totalInterest = 0;

  if (system === 'PRICE') {
    const pmt =
      i === 0
        ? principal / n
        : principal * ((i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1));
    for (let k = 1; k <= n; k++) {
      const interest = balance * i;
      const amort = Math.min(balance, pmt - interest);
      balance = Math.max(0, balance - amort);
      const inst = amort + interest;
      totalPaid += inst;
      totalInterest += interest;
      rows.push({
        month: k,
        installment: Number(inst.toFixed(2)),
        amortization: Number(amort.toFixed(2)),
        interest: Number(interest.toFixed(2)),
        remainingBalance: Number(balance.toFixed(2)),
      });
    }
  } else {
    const fixedAmort = principal / n;
    for (let k = 1; k <= n; k++) {
      const interest = balance * i;
      const amort = Math.min(balance, fixedAmort);
      balance = Math.max(0, balance - amort);
      const inst = amort + interest;
      totalPaid += inst;
      totalInterest += interest;
      rows.push({
        month: k,
        installment: Number(inst.toFixed(2)),
        amortization: Number(amort.toFixed(2)),
        interest: Number(interest.toFixed(2)),
        remainingBalance: Number(balance.toFixed(2)),
      });
    }
  }

  const cetAnnualPct = (Math.pow(1 + i, 12) - 1) * 100;
  return {
    rows,
    firstInstallment: rows[0]?.installment ?? 0,
    lastInstallment: rows[rows.length - 1]?.installment ?? 0,
    totalPaid: Number(totalPaid.toFixed(2)),
    totalInterest: Number(totalInterest.toFixed(2)),
    cetAnnualPct: Number(cetAnnualPct.toFixed(2)),
  };
}

// ============================================================================
// FASE B: ANÁLISE QUANTITATIVA & RISCO DA CARTEIRA
// ============================================================================

export interface PortfolioRiskMetrics {
  hhiAsset: number; // 0..1
  effectiveAssetsN: number;
  hhiSector: number;
  concentrationLabel: 'Bem Diversificada' | 'Moderada' | 'Concentrada';
  annualizedVolatilityPct: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  annualizedReturnPct: number;
}

/**
 * #26 & #27 HHI, N Efetivo, Volatilidade Anualizada, Drawdown Máximo (MDD) e Índice de Sharpe
 */
export function computePortfolioRiskMetrics(
  assets: Asset[],
  evolution: EvolutionPoint[]
): PortfolioRiskMetrics {
  const totalBrl = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);

  let hhiAsset = 0;
  const sectorMap = new Map<string, number>();
  for (const a of assets) {
    const val = getAssetCurrentBrl(a);
    const w = totalBrl > 0 ? val / totalBrl : 0;
    hhiAsset += w * w;
    sectorMap.set(a.sector, (sectorMap.get(a.sector) ?? 0) + val);
  }

  let hhiSector = 0;
  for (const val of sectorMap.values()) {
    const w = totalBrl > 0 ? val / totalBrl : 0;
    hhiSector += w * w;
  }

  const effectiveAssetsN = hhiAsset > 0 ? 1 / hhiAsset : 0;
  const concentrationLabel: PortfolioRiskMetrics['concentrationLabel'] =
    hhiAsset <= 0.15
      ? 'Bem Diversificada'
      : hhiAsset <= 0.28
      ? 'Moderada'
      : 'Concentrada';

  // Retornos mensais a partir da evolução real
  const monthlyReturns: number[] = [];
  let peak = 0;
  let maxDrawdownPct = 0;

  for (let i = 0; i < evolution.length; i++) {
    const val = evolution[i].total;
    if (val > peak) peak = val;
    if (peak > 0) {
      const dd = ((val - peak) / peak) * 100;
      if (dd < maxDrawdownPct) maxDrawdownPct = dd;
    }
    if (i > 0 && evolution[i - 1].total > 0) {
      // Usa variação da rentabilidade acumulada para eliminar ruído de aportes
      const r =
        (evolution[i].portfolioReturnPct - evolution[i - 1].portfolioReturnPct) /
        100;
      monthlyReturns.push(r);
    }
  }

  const meanM =
    monthlyReturns.length > 0
      ? monthlyReturns.reduce((a, b) => a + b, 0) / monthlyReturns.length
      : 0.01;
  const varM =
    monthlyReturns.length > 1
      ? monthlyReturns.reduce((a, b) => a + Math.pow(b - meanM, 2), 0) /
        (monthlyReturns.length - 1)
      : 0.0009;
  const stdM = Math.sqrt(varM);

  const annualizedVolatilityPct = stdM * Math.sqrt(12) * 100;
  const annualizedReturnPct = meanM * 12 * 100;
  const riskFree = CURRENT_CDI_ANNUAL;
  const sharpeRatio =
    annualizedVolatilityPct > 0.1
      ? (annualizedReturnPct - riskFree) / annualizedVolatilityPct
      : 0;

  return {
    hhiAsset: Number(hhiAsset.toFixed(3)),
    effectiveAssetsN: Number(effectiveAssetsN.toFixed(1)),
    hhiSector: Number(hhiSector.toFixed(3)),
    concentrationLabel,
    annualizedVolatilityPct: Number(annualizedVolatilityPct.toFixed(2)),
    maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
    sharpeRatio: Number(sharpeRatio.toFixed(2)),
    annualizedReturnPct: Number(annualizedReturnPct.toFixed(2)),
  };
}

export interface StressTestScenario {
  id: string;
  name: string;
  period: string;
  description: string;
  impactBrl: number;
  impactPct: number;
  projectedValueBrl: number;
}

/**
 * #29 Teste de Estresse (Simulação de Crises Históricas)
 */
export function runPortfolioStressTests(assets: Asset[]): StressTestScenario[] {
  const total = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
  if (total <= 0) return [];

  const scenarios: {
    id: string;
    name: string;
    period: string;
    description: string;
    shocks: Record<Asset['assetClass'], number>;
  }[] = [
    {
      id: 'covid-2020',
      name: 'Pandemia COVID-19',
      period: 'Mar/2020',
      description: 'Circuit breakers na B3, queda forte em ações/FIIs e alta do dólar.',
      shocks: { ACAO_BR: -0.37, FII: -0.22, STOCK_US: -0.18, CRIPTO: -0.42, RENDA_FIXA: -0.02 },
    },
    {
      id: 'crise-2008',
      name: 'Crise Global Subprime',
      period: 'Out/2008',
      description: 'Colapso financeiro global com forte aversão a risco em renda variável.',
      shocks: { ACAO_BR: -0.45, FII: -0.25, STOCK_US: -0.35, CRIPTO: -0.6, RENDA_FIXA: 0.02 },
    },
    {
      id: 'joesley-2017',
      name: 'Joesley Day',
      period: 'Mai/2017',
      description: 'Choque político doméstico repentino com circuit breaker na B3.',
      shocks: { ACAO_BR: -0.11, FII: -0.07, STOCK_US: 0.06, CRIPTO: 0.04, RENDA_FIXA: -0.01 },
    },
    {
      id: 'choque-juros',
      name: 'Alta Forte de Juros (+3% Selic)',
      period: 'Cenário Macro',
      description: 'Aperto monetário pressionando FIIs e ações, beneficiando pós-fixados.',
      shocks: { ACAO_BR: -0.14, FII: -0.12, STOCK_US: -0.06, CRIPTO: -0.2, RENDA_FIXA: 0.04 },
    },
  ];

  return scenarios.map((sc) => {
    let impactBrl = 0;
    for (const a of assets) {
      const val = getAssetCurrentBrl(a);
      impactBrl += val * (sc.shocks[a.assetClass] ?? 0);
    }
    return {
      id: sc.id,
      name: sc.name,
      period: sc.period,
      description: sc.description,
      impactBrl: Math.round(impactBrl),
      impactPct: Number(((impactBrl / total) * 100).toFixed(2)),
      projectedValueBrl: Math.round(total + impactBrl),
    };
  });
}

export interface MonteCarloPoint {
  year: number;
  p10: number;
  p50: number;
  p90: number;
}

/**
 * #30 Simulação de Monte Carlo (Movimento Browniano Geométrico — 1.000 cenários)
 */
export function runMonteCarloSimulation(params: {
  initialPatrimony: number;
  monthlyContribution: number;
  expectedAnnualReturnPct: number;
  annualVolatilityPct: number;
  years: number;
  targetAmount: number;
  runs?: number;
}): {
  points: MonteCarloPoint[];
  finalP10: number;
  finalP50: number;
  finalP90: number;
  successProbabilityPct: number;
} {
  const runs = params.runs ?? 800;
  const years = Math.max(1, Math.min(40, params.years));
  const mu = params.expectedAnnualReturnPct / 100;
  const sigma = Math.max(0.01, params.annualVolatilityPct / 100);
  const dt = 1 / 12;
  const drift = (mu - 0.5 * sigma * sigma) * dt;
  const volStep = sigma * Math.sqrt(dt);

  // Deterministic PRNG (LCG) so charts don't jitter wildly on unrelated re-renders
  let seed = 421337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const randNormal = () => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const yearlyValues: number[][] = Array.from({ length: years + 1 }, () => []);
  let hits = 0;

  for (let r = 0; r < runs; r++) {
    let val = params.initialPatrimony;
    yearlyValues[0].push(val);
    for (let y = 1; y <= years; y++) {
      for (let m = 0; m < 12; m++) {
        const z = randNormal();
        val = val * Math.exp(drift + volStep * z) + params.monthlyContribution;
      }
      yearlyValues[y].push(val);
    }
    if (val >= params.targetAmount) hits++;
  }

  const percentile = (arr: number[], p: number) => {
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
    return Math.round(sorted[idx] ?? 0);
  };

  const startYear = new Date().getFullYear();
  const points: MonteCarloPoint[] = yearlyValues.map((arr, idx) => ({
    year: startYear + idx,
    p10: percentile(arr, 0.1),
    p50: percentile(arr, 0.5),
    p90: percentile(arr, 0.9),
  }));

  const last = points[points.length - 1];
  return {
    points,
    finalP10: last.p10,
    finalP50: last.p50,
    finalP90: last.p90,
    successProbabilityPct: Number(((hits / runs) * 100).toFixed(1)),
  };
}

// ============================================================================
// FASE C: COMPARADORES DE INVESTIMENTO & COMPRA
// ============================================================================

export function getRegressiveIrRate(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export interface FixedIncomeComparisonItem {
  name: string;
  grossAmount: number;
  irPaid: number;
  custodyFee: number;
  netAmount: number;
  netProfit: number;
  netAnnualRatePct: number;
  equivalentCdiPct: number;
  taxExempt: boolean;
}

/**
 * #38 Comparador de Renda Fixa (CDB vs. LCI/LCA vs. Tesouro Selic/Prefixado/IPCA+ vs. Poupança)
 */
export function compareFixedIncomeProducts(params: {
  amount: number;
  days: number;
  cdiAnnualPct: number;
  ipcaAnnualPct: number;
  cdbPctCdi: number;
  lciPctCdi: number;
  tesouroPrePct: number;
  tesouroIpcaSpreadPct: number;
}): FixedIncomeComparisonItem[] {
  const {
    amount,
    days,
    cdiAnnualPct,
    ipcaAnnualPct,
    cdbPctCdi,
    lciPctCdi,
    tesouroPrePct,
    tesouroIpcaSpreadPct,
  } = params;
  const years = Math.max(0.05, days / 365);
  const irRate = getRegressiveIrRate(days);

  const calc = (
    name: string,
    grossAnnualPct: number,
    taxExempt: boolean,
    isTesouroSelic = false,
    hasB3Custody = false
  ): FixedIncomeComparisonItem => {
    const grossAmount = amount * Math.pow(1 + grossAnnualPct / 100, years);
    const grossProfit = Math.max(0, grossAmount - amount);
    const irPaid = taxExempt ? 0 : grossProfit * irRate;

    // Taxa B3: 0,20% a.a. (Tesouro Selic isento até R$ 10.000)
    const taxableBaseForB3 = isTesouroSelic ? Math.max(0, amount - 10000) : amount;
    const custodyFee = hasB3Custody ? taxableBaseForB3 * 0.002 * years : 0;

    const netAmount = grossAmount - irPaid - custodyFee;
    const netProfit = netAmount - amount;
    const netAnnualRatePct =
      amount > 0 ? (Math.pow(netAmount / amount, 1 / years) - 1) * 100 : 0;
    const cdiNetFactor = (cdiAnnualPct / 100) * (1 - irRate);
    const equivalentCdiPct =
      cdiNetFactor > 0 ? (netAnnualRatePct / 100 / cdiNetFactor) * 100 : 0;

    return {
      name,
      grossAmount: Number(grossAmount.toFixed(2)),
      irPaid: Number(irPaid.toFixed(2)),
      custodyFee: Number(custodyFee.toFixed(2)),
      netAmount: Number(netAmount.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      netAnnualRatePct: Number(netAnnualRatePct.toFixed(2)),
      equivalentCdiPct: Number(equivalentCdiPct.toFixed(1)),
      taxExempt,
    };
  };

  const ipcaPlusGross = ((1 + ipcaAnnualPct / 100) * (1 + tesouroIpcaSpreadPct / 100) - 1) * 100;
  const poupancaAnnual = cdiAnnualPct > 8.5 ? 6.17 + 1.2 : cdiAnnualPct * 0.7;

  return [
    calc(`CDB ${cdbPctCdi}% CDI`, (cdiAnnualPct * cdbPctCdi) / 100, false),
    calc(`LCI / LCA ${lciPctCdi}% CDI (Isento)`, (cdiAnnualPct * lciPctCdi) / 100, true),
    calc('Tesouro Selic (100% CDI)', cdiAnnualPct, false, true, true),
    calc(`Tesouro Prefixado ${tesouroPrePct}%`, tesouroPrePct, false, false, true),
    calc(`Tesouro IPCA+ ${tesouroIpcaSpreadPct}%`, ipcaPlusGross, false, false, true),
    calc('Poupança (Isento)', poupancaAnnual, true),
  ].sort((a, b) => b.netAmount - a.netAmount);
}

/**
 * #40 Simulador Financiamento (SAC/Price) vs. Consórcio vs. À Vista
 */
export function compareFinancingVsConsortiumVsCash(params: {
  assetPrice: number;
  downPayment: number;
  months: number;
  financingRateAnnualPct: number;
  consortiumAdminFeePct: number;
  consortiumContemplationMonth: number;
  monthlyRent: number;
  investmentNetAnnualPct: number;
}): {
  cashTotalCost: number;
  cashOpportunityCost: number;
  financingPriceTotal: number;
  financingSacTotal: number;
  consortiumTotal: number;
  bestOption: string;
} {
  const {
    assetPrice,
    downPayment,
    months,
    financingRateAnnualPct,
    consortiumAdminFeePct,
    consortiumContemplationMonth,
    monthlyRent,
    investmentNetAnnualPct,
  } = params;

  const rInvM = Math.pow(1 + investmentNetAnnualPct / 100, 1 / 12) - 1;
  const rFinM = Math.pow(1 + financingRateAnnualPct / 100, 1 / 12) - 1;

  // 1. À Vista: paga assetPrice hoje + custo de oportunidade de não investir esse capital
  const cashOpportunityCost = assetPrice * (Math.pow(1 + rInvM, months) - 1);
  const cashTotalCost = assetPrice + cashOpportunityCost;

  // 2. Financiamento (Price e SAC)
  const financed = Math.max(0, assetPrice - downPayment);
  const priceSched = computeAmortizationSchedule(financed, rFinM * 100, months, 'PRICE');
  const sacSched = computeAmortizationSchedule(financed, rFinM * 100, months, 'SAC');
  const downOpportunity = downPayment * (Math.pow(1 + rInvM, months) - 1);

  const financingPriceTotal = downPayment + downOpportunity + priceSched.totalPaid;
  const financingSacTotal = downPayment + downOpportunity + sacSched.totalPaid;

  // 3. Consórcio: valor do bem + taxa adm + aluguel pago até contemplação
  const consortiumFee = assetPrice * (consortiumAdminFeePct / 100);
  const rentUntilContemplation =
    Math.min(months, Math.max(0, consortiumContemplationMonth)) * monthlyRent;
  const consortiumTotal = assetPrice + consortiumFee + rentUntilContemplation;

  const options = [
    { name: 'À Vista (considerando custo de oportunidade)', val: cashTotalCost },
    { name: 'Financiamento SAC', val: financingSacTotal },
    { name: 'Financiamento Price', val: financingPriceTotal },
    { name: 'Consórcio', val: consortiumTotal },
  ].sort((a, b) => a.val - b.val);

  return {
    cashTotalCost: Math.round(cashTotalCost),
    cashOpportunityCost: Math.round(cashOpportunityCost),
    financingPriceTotal: Math.round(financingPriceTotal),
    financingSacTotal: Math.round(financingSacTotal),
    consortiumTotal: Math.round(consortiumTotal),
    bestOption: options[0].name,
  };
}
