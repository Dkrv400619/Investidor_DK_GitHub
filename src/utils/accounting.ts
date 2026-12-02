import type { Asset, DividendEvent, Transaction } from '../types/investments';
import {
  calculateFixedIncomePosition,
  calculateWeightedAveragePrice,
  formatBRL,
  formatNumber,
} from './finance';

export interface MonthlyTaxBucket {
  salesTotal: number;
  realizedProfit: number;
  taxDue: number;
  exempt: boolean;
  exemptReason?: string;
}

export interface MonthlyDarfReport {
  month: string; // YYYY-MM
  darfCode: string;
  dueDateLabel: string;
  acoesBr: MonthlyTaxBucket;
  fiis: MonthlyTaxBucket;
  cripto: MonthlyTaxBucket;
  stocksUs: MonthlyTaxBucket;
  totalDarf: number;
  belowMinimum: boolean;
}

export interface BensEDireitosItem {
  assetId: string;
  ticker: string;
  rfGroup: string;
  rfCode: string;
  rfLabel: string;
  acquisitionCostBrl: number;
  discrimination: string;
}

export interface AccountingSummary {
  monthlyReports: MonthlyDarfReport[];
  accumulatedLossAcoes: number;
  accumulatedLossFii: number;
  accumulatedLossCripto: number;
  bensEDireitos: BensEDireitosItem[];
  exemptDividendsTotal: number;
  jcpGrossTotal: number;
  fixedIncomeEstimatedIr: number;
}

function getDueDateLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return 'Último dia útil do mês seguinte';
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  const lastDay = new Date(nextYear, nextMonth, 0).getDate();
  return `${String(lastDay).padStart(2, '0')}/${String(nextMonth).padStart(2, '0')}/${nextYear}`;
}

function getRfClassification(asset: Asset): { group: string; code: string; label: string } {
  switch (asset.assetClass) {
    case 'ACAO_BR':
      return { group: '03', code: '01', label: 'Ações (inclusive listadas em bolsa)' };
    case 'FII':
      return { group: '07', code: '03', label: 'Fundos de Investimento Imobiliário (FII)' };
    case 'RENDA_FIXA':
      return asset.subType === 'TESOURO_DIRETO'
        ? { group: '04', code: '02', label: 'Títulos Públicos (Tesouro Direto)' }
        : asset.taxExempt
        ? { group: '04', code: '03', label: 'Títulos Isentos de Tributação (LCI/LCA)' }
        : { group: '04', code: '02', label: 'Títulos Públicos e Privados (CDB/Renda Fixa)' };
    case 'STOCK_US':
      return { group: '03', code: '01', label: 'Ações no Exterior (Stocks / ETFs US)' };
    case 'CRIPTO':
      return {
        group: '08',
        code: asset.ticker.toUpperCase() === 'BTC' ? '01' : '02',
        label: asset.ticker.toUpperCase() === 'BTC' ? 'Criptoativo Bitcoin (BTC)' : 'Outras Criptomoedas (Altcoins)',
      };
  }
}

export function computeAccountingSummary(
  assets: Asset[],
  transactions: Transaction[],
  dividends: DividendEvent[],
  usdToBrl: number
): AccountingSummary {
  // 1. Track running average price per ticker chronologically to compute realized P&L on sales
  const sortedTxs = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const avgByTicker = new Map<string, { qty: number; avg: number }>();

  interface MonthBucketsRaw {
    acoesSales: number;
    acoesProfit: number;
    fiiSales: number;
    fiiProfit: number;
    criptoSales: number;
    criptoProfit: number;
    stocksSales: number;
    stocksProfit: number;
  }

  const byMonth = new Map<string, MonthBucketsRaw>();

  for (const tx of sortedTxs) {
    const key = tx.ticker.toUpperCase();
    const cur = avgByTicker.get(key) ?? { qty: 0, avg: 0 };
    const priceBrl = tx.assetClass === 'STOCK_US' ? tx.unitPrice * usdToBrl : tx.unitPrice;
    const feesBrl = tx.assetClass === 'STOCK_US' ? tx.fees * usdToBrl : tx.fees;

    if (tx.type === 'VENDA') {
      const ym = tx.date.slice(0, 7);
      const bucket = byMonth.get(ym) ?? {
        acoesSales: 0,
        acoesProfit: 0,
        fiiSales: 0,
        fiiProfit: 0,
        criptoSales: 0,
        criptoProfit: 0,
        stocksSales: 0,
        stocksProfit: 0,
      };
      const saleValue = tx.quantity * priceBrl;
      const costBasis = tx.quantity * (cur.avg > 0 ? cur.avg : priceBrl);
      const realized = saleValue - costBasis - feesBrl;

      if (tx.assetClass === 'ACAO_BR') {
        bucket.acoesSales += saleValue;
        bucket.acoesProfit += realized;
      } else if (tx.assetClass === 'FII') {
        bucket.fiiSales += saleValue;
        bucket.fiiProfit += realized;
      } else if (tx.assetClass === 'CRIPTO') {
        bucket.criptoSales += saleValue;
        bucket.criptoProfit += realized;
      } else if (tx.assetClass === 'STOCK_US') {
        bucket.stocksSales += saleValue;
        bucket.stocksProfit += realized;
      }
      byMonth.set(ym, bucket);
    }

    const updated = calculateWeightedAveragePrice(
      cur.qty,
      cur.avg,
      tx.type,
      tx.quantity,
      priceBrl,
      feesBrl
    );
    avgByTicker.set(key, { qty: updated.newQuantity, avg: updated.newAveragePrice });
  }

  // 2. Compute monthly DARFs with loss carryforward
  let lossAcoes = 0;
  let lossFii = 0;
  let lossCripto = 0;

  const monthlyReports: MonthlyDarfReport[] = [];
  const monthsAsc = Array.from(byMonth.keys()).sort();

  for (const month of monthsAsc) {
    const raw = byMonth.get(month)!;

    // Ações BR (15%, exempt if sales <= R$ 20.000)
    let acoesTax = 0;
    let acoesExempt = false;
    let acoesExemptReason: string | undefined;
    if (raw.acoesProfit < 0) {
      lossAcoes += Math.abs(raw.acoesProfit);
    } else if (raw.acoesProfit > 0) {
      if (raw.acoesSales <= 20_000) {
        acoesExempt = true;
        acoesExemptReason = 'Vendas ≤ R$ 20.000 no mês';
      } else {
        const net = Math.max(0, raw.acoesProfit - lossAcoes);
        lossAcoes = Math.max(0, lossAcoes - raw.acoesProfit);
        acoesTax = net * 0.15;
      }
    }

    // FIIs (20%, no exemption)
    let fiiTax = 0;
    if (raw.fiiProfit < 0) {
      lossFii += Math.abs(raw.fiiProfit);
    } else if (raw.fiiProfit > 0) {
      const net = Math.max(0, raw.fiiProfit - lossFii);
      lossFii = Math.max(0, lossFii - raw.fiiProfit);
      fiiTax = net * 0.2;
    }

    // Cripto (15%, exempt if sales <= R$ 35.000)
    let criptoTax = 0;
    let criptoExempt = false;
    let criptoExemptReason: string | undefined;
    if (raw.criptoProfit < 0) {
      lossCripto += Math.abs(raw.criptoProfit);
    } else if (raw.criptoProfit > 0) {
      if (raw.criptoSales <= 35_000) {
        criptoExempt = true;
        criptoExemptReason = 'Vendas ≤ R$ 35.000 no mês';
      } else {
        const net = Math.max(0, raw.criptoProfit - lossCripto);
        lossCripto = Math.max(0, lossCripto - raw.criptoProfit);
        criptoTax = net * 0.15;
      }
    }

    // Stocks US (15% sobre ganho anual/mensal)
    const stocksTax = raw.stocksProfit > 0 ? raw.stocksProfit * 0.15 : 0;

    const totalDarf = Number((acoesTax + fiiTax + criptoTax + stocksTax).toFixed(2));
    monthlyReports.push({
      month,
      darfCode: '6015',
      dueDateLabel: getDueDateLabel(month),
      acoesBr: {
        salesTotal: Number(raw.acoesSales.toFixed(2)),
        realizedProfit: Number(raw.acoesProfit.toFixed(2)),
        taxDue: Number(acoesTax.toFixed(2)),
        exempt: acoesExempt,
        exemptReason: acoesExemptReason,
      },
      fiis: {
        salesTotal: Number(raw.fiiSales.toFixed(2)),
        realizedProfit: Number(raw.fiiProfit.toFixed(2)),
        taxDue: Number(fiiTax.toFixed(2)),
        exempt: false,
      },
      cripto: {
        salesTotal: Number(raw.criptoSales.toFixed(2)),
        realizedProfit: Number(raw.criptoProfit.toFixed(2)),
        taxDue: Number(criptoTax.toFixed(2)),
        exempt: criptoExempt,
        exemptReason: criptoExemptReason,
      },
      stocksUs: {
        salesTotal: Number(raw.stocksSales.toFixed(2)),
        realizedProfit: Number(raw.stocksProfit.toFixed(2)),
        taxDue: Number(stocksTax.toFixed(2)),
        exempt: false,
      },
      totalDarf,
      belowMinimum: totalDarf > 0 && totalDarf < 10,
    });
  }

  // 3. Bens e Direitos (IRPF)
  const bensEDireitos: BensEDireitosItem[] = assets
    .filter((a) => a.quantity > 0)
    .map((asset) => {
      const rf = getRfClassification(asset);
      const costBrl =
        asset.assetClass === 'RENDA_FIXA'
          ? asset.investedAmount
          : asset.currency === 'USD'
          ? asset.quantity * asset.averagePrice * usdToBrl
          : asset.quantity * asset.averagePrice;

      const discrimination =
        asset.assetClass === 'RENDA_FIXA'
          ? `${asset.subType} ${asset.name} — Emissor: ${asset.issuer}, taxa ${asset.rateLabel}, aplicação em ${asset.applicationDate}, vencimento ${asset.maturityDate}. Valor aplicado: ${formatBRL(costBrl)}.`
          : `${formatNumber(asset.quantity, asset.assetClass === 'CRIPTO' ? 6 : 2)} unidades de ${asset.ticker} (${asset.name}), custo médio de ${
              asset.currency === 'USD'
                ? `US$ ${asset.averagePrice.toFixed(2)}`
                : formatBRL(asset.averagePrice)
            }, custo total de aquisição ${formatBRL(costBrl)}.`;

      return {
        assetId: asset.id,
        ticker: asset.ticker,
        rfGroup: rf.group,
        rfCode: rf.code,
        rfLabel: rf.label,
        acquisitionCostBrl: Number(costBrl.toFixed(2)),
        discrimination,
      };
    });

  // 4. Proventos Isentos vs JCP + IR Renda Fixa
  const paidDividends = dividends.filter((d) => d.status === 'PAGO');
  const exemptDividendsTotal = paidDividends
    .filter((d) => d.type === 'Dividendo' || d.type === 'Rendimento')
    .reduce((s, d) => s + d.totalAmount, 0);
  const jcpGrossTotal = paidDividends
    .filter((d) => d.type === 'JCP')
    .reduce((s, d) => s + d.totalAmount, 0);

  const fixedIncomeEstimatedIr = assets
    .filter((a): a is Extract<Asset, { assetClass: 'RENDA_FIXA' }> => a.assetClass === 'RENDA_FIXA')
    .reduce((s, a) => s + calculateFixedIncomePosition(a).irAmount, 0);

  return {
    monthlyReports: monthlyReports.reverse(),
    accumulatedLossAcoes: Number(lossAcoes.toFixed(2)),
    accumulatedLossFii: Number(lossFii.toFixed(2)),
    accumulatedLossCripto: Number(lossCripto.toFixed(2)),
    bensEDireitos,
    exemptDividendsTotal: Number(exemptDividendsTotal.toFixed(2)),
    jcpGrossTotal: Number(jcpGrossTotal.toFixed(2)),
    fixedIncomeEstimatedIr: Number(fixedIncomeEstimatedIr.toFixed(2)),
  };
}

export function exportAccountingCsv(summary: AccountingSummary): string {
  const header = 'Grupo;Codigo;Ticker;Classificacao;CustoAquisicaoBRL;Discriminacao';
  const rows = summary.bensEDireitos.map(
    (b) =>
      `${b.rfGroup};${b.rfCode};"${b.ticker}";"${b.rfLabel}";${b.acquisitionCostBrl.toFixed(2)};"${b.discrimination.replace(/"/g, '""')}"`
  );
  return [header, ...rows].join('\n');
}
