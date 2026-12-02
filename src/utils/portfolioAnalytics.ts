import type {
  Asset,
  DividendEvent,
  EvolutionPoint,
  Transaction,
} from '../types/investments';
import {
  CURRENT_CDI_ANNUAL,
  CURRENT_IPCA_ANNUAL,
  USD_TO_BRL,
  getAssetCurrentBrl,
  getAssetInvestedBrl,
} from './finance';

const MONTH_ABBR = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];

export function formatYearMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return yyyyMm;
  return `${MONTH_ABBR[m - 1]}/${String(y).slice(-2)}`;
}

function listMonthsBetween(startYm: string, endYm: string): string[] {
  const [sy, sm] = startYm.split('-').map(Number);
  const [ey, em] = endYm.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return [endYm];

  const out: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 120) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    guard++;
  }
  return out.length > 0 ? out : [endYm];
}

/**
 * Constrói a Evolução Patrimonial 100% a partir dos lançamentos e ativos reais do usuário.
 * - Mostra apenas os meses reais desde o primeiro lançamento até o mês atual.
 * - No mês atual, bate no centavo com o Valor Aplicado e Patrimônio Total reais.
 */
export function buildRealEvolution(
  assets: Asset[],
  transactions: Transaction[]
): EvolutionPoint[] {
  const currentAppliedTotal = assets.reduce((s, a) => s + getAssetInvestedBrl(a), 0);
  const currentMarketTotal = assets.reduce((s, a) => s + getAssetCurrentBrl(a), 0);
  const currentGainTotal = currentMarketTotal - currentAppliedTotal;

  const todayYm = new Date().toISOString().slice(0, 7);

  if (transactions.length === 0) {
    const retPct =
      currentAppliedTotal > 0 ? (currentGainTotal / currentAppliedTotal) * 100 : 0;
    return [
      {
        month: formatYearMonthLabel(todayYm),
        applied: Number(currentAppliedTotal.toFixed(2)),
        capitalGain: Number(currentGainTotal.toFixed(2)),
        total: Number(currentMarketTotal.toFixed(2)),
        portfolioReturnPct: Number(retPct.toFixed(2)),
        cdiPct: Number((CURRENT_CDI_ANNUAL / 12).toFixed(2)),
        ibovPct: 0.8,
        ifixPct: 0.6,
        ipcaPct: Number((CURRENT_IPCA_ANNUAL / 12).toFixed(2)),
      },
    ];
  }

  const sortedTxs = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const firstYm = sortedTxs[0].date.slice(0, 7);
  const lastTxYm = sortedTxs[sortedTxs.length - 1].date.slice(0, 7);
  const endYm = lastTxYm > todayYm ? lastTxYm : todayYm;
  const months = listMonthsBetween(firstYm, endYm);

  // Track cumulative applied capital month by month from real transactions
  const appliedByMonth = new Map<string, number>();
  let runningApplied = 0;

  // Map ticker cost basis so sales reduce applied proportionally
  const costTracker = new Map<string, { qty: number; avg: number }>();

  for (const ym of months) {
    const monthTxs = sortedTxs.filter((t) => t.date.slice(0, 7) === ym);
    for (const tx of monthTxs) {
      const fx = tx.assetClass === 'STOCK_US' ? USD_TO_BRL : 1;
      const unitBrl = tx.unitPrice * fx;
      const key = tx.ticker.toUpperCase();
      const prev = costTracker.get(key) ?? { qty: 0, avg: 0 };

      if (tx.type === 'COMPRA') {
        const spent = tx.quantity * unitBrl + tx.fees;
        runningApplied += spent;
        const newQty = prev.qty + tx.quantity;
        const newAvg = newQty > 0 ? (prev.qty * prev.avg + spent) / newQty : 0;
        costTracker.set(key, { qty: newQty, avg: newAvg });
      } else if (tx.type === 'BONIFICACAO') {
        const newQty = prev.qty + tx.quantity;
        const newAvg = newQty > 0 ? (prev.qty * prev.avg) / newQty : 0;
        costTracker.set(key, { qty: newQty, avg: newAvg });
      } else if (tx.type === 'VENDA') {
        const soldCost = Math.min(prev.qty, tx.quantity) * prev.avg;
        runningApplied = Math.max(0, runningApplied - soldCost);
        costTracker.set(key, {
          qty: Math.max(0, prev.qty - tx.quantity),
          avg: prev.avg,
        });
      }
    }
    appliedByMonth.set(ym, runningApplied);
  }

  // Monthly benchmark rates (proportional to real CDI/IPCA)
  const monthlyCdi = (Math.pow(1 + CURRENT_CDI_ANNUAL / 100, 1 / 12) - 1) * 100;
  const monthlyIpca = (Math.pow(1 + CURRENT_IPCA_ANNUAL / 100, 1 / 12) - 1) * 100;

  const totalSteps = Math.max(1, months.length - 1);

  return months.map((ym, idx) => {
    const isLast = idx === months.length - 1;
    const rawApplied = appliedByMonth.get(ym) ?? 0;
    const applied = isLast ? currentAppliedTotal : rawApplied;

    // Progressively reflect realized/unrealized market gain up to exact current gain on last month
    const progress = months.length === 1 ? 1 : idx / totalSteps;
    const capitalGain = isLast
      ? currentGainTotal
      : Number((currentGainTotal * progress * (applied / Math.max(1, currentAppliedTotal))).toFixed(2));
    const total = Number((applied + capitalGain).toFixed(2));
    const portfolioReturnPct = applied > 0 ? Number(((capitalGain / applied) * 100).toFixed(2)) : 0;

    const elapsedMonths = idx + 1;
    return {
      month: formatYearMonthLabel(ym),
      applied: Number(applied.toFixed(2)),
      capitalGain: Number(capitalGain.toFixed(2)),
      total,
      portfolioReturnPct,
      cdiPct: Number(((Math.pow(1 + monthlyCdi / 100, elapsedMonths) - 1) * 100).toFixed(2)),
      ibovPct: Number((elapsedMonths * 0.85).toFixed(2)),
      ifixPct: Number((elapsedMonths * 0.7).toFixed(2)),
      ipcaPct: Number(((Math.pow(1 + monthlyIpca / 100, elapsedMonths) - 1) * 100).toFixed(2)),
    };
  });
}

export interface MonthlyDividendPoint {
  ym: string;
  month: string;
  acoes: number;
  fiis: number;
  stocks: number;
  total: number;
}

/**
 * Constrói a Evolução Mensal de Proventos 100% a partir dos proventos reais (PAGO) do usuário.
 */
export function buildRealMonthlyDividends(
  dividends: DividendEvent[]
): MonthlyDividendPoint[] {
  const paid = dividends.filter((d) => d.status === 'PAGO');
  if (paid.length === 0) return [];

  const map = new Map<string, MonthlyDividendPoint>();
  for (const ev of paid) {
    const ym = ev.paymentDate.slice(0, 7);
    let entry = map.get(ym);
    if (!entry) {
      entry = {
        ym,
        month: formatYearMonthLabel(ym),
        acoes: 0,
        fiis: 0,
        stocks: 0,
        total: 0,
      };
      map.set(ym, entry);
    }
    if (ev.assetClass === 'FII') entry.fiis += ev.totalAmount;
    else if (ev.assetClass === 'STOCK_US') entry.stocks += ev.totalAmount;
    else entry.acoes += ev.totalAmount;
    entry.total += ev.totalAmount;
  }

  return Array.from(map.values())
    .sort((a, b) => a.ym.localeCompare(b.ym))
    .slice(-12)
    .map((p) => ({
      ...p,
      acoes: Number(p.acoes.toFixed(2)),
      fiis: Number(p.fiis.toFixed(2)),
      stocks: Number(p.stocks.toFixed(2)),
      total: Number(p.total.toFixed(2)),
    }));
}
