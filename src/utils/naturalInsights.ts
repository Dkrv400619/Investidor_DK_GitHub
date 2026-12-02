import {
  getEffectiveOutflowCategory,
  isBudgetOrCategoryOutflow,
  type BankAccount,
  type CategoryBudget,
  type PersonalTransaction,
} from '../types/personalFinance';
import {
  computeBudgetRunRate,
  computeProjectedCashflow,
  detectRecurringSubscriptions,
} from './advancedAnalytics';
import { formatBRL } from './finance';

export type InsightTone = 'alerta' | 'dica' | 'elogio' | 'info';

export type InsightGroup =
  | 'economia'
  | 'comparacao'
  | 'habitos'
  | 'previsoes'
  | 'conquistas'
  | 'assinaturas'
  | 'cartao';

export interface NaturalInsight {
  id: string;
  group: InsightGroup;
  groupLabel: string;
  title: string;
  message: string;
  explanation: string; // Exibido no InfoTooltip (?) para explicar a fórmula/cálculo
  tone: InsightTone;
  priority: number; // 1 = mais urgente
  metricHighlight?: string;
  actionLabel?: string;
  actionCategory?: string; // Se presente, abre o CategoryDetailModal
  actionSubTab?: 'evolucao' | 'diagnostico' | 'projecao' | 'assinaturas';
}

const WEEKDAY_FULL = [
  'domingos',
  'segundas-feiras',
  'terças-feiras',
  'quartas-feiras',
  'quintas-feiras',
  'sextas-feiras',
  'sábados',
];

function normalizeMerchant(desc: string): string {
  return desc
    .replace(/\(\d+\/\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getPreviousYm(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const dt = new Date(y, m - 2, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function isInvestmentTx(tx: PersonalTransaction, accounts?: BankAccount[]): boolean {
  if (tx.type === 'APORTE_INVESTIMENTO' || tx.type === 'RESGATE_INVESTIMENTO') return false;
  const cat = getEffectiveOutflowCategory(tx, accounts).toLowerCase();
  return cat.includes('investimento') || cat.includes('reserva de emerg');
}

/**
 * Gera insights personalizados em linguagem natural a partir dos dados reais do usuário.
 * Aplica filtros de relevância mínima para evitar mensagens repetitivas ou irrelevantes.
 */
export function generateNaturalInsights(params: {
  accounts: BankAccount[];
  personalTxs: PersonalTransaction[];
  budgets: CategoryBudget[];
  referenceMonth?: string;
}): NaturalInsight[] {
  const { accounts, personalTxs, budgets } = params;
  const paidTxs = personalTxs.filter((t) => t.status === 'PAGO' && t.date?.length >= 7);
  if (paidTxs.length === 0) return [];

  const allMonths = Array.from(new Set(paidTxs.map((t) => t.date.slice(0, 7)))).sort().reverse();
  const curMonth = params.referenceMonth || allMonths[0];
  const prevMonth = allMonths.find((m) => m < curMonth) ?? getPreviousYm(curMonth);

  const curTxs = paidTxs.filter((t) => t.date.startsWith(curMonth));
  const prevTxs = paidTxs.filter((t) => t.date.startsWith(prevMonth));

  const curExpenses = curTxs.filter((t) => t.type === 'DESPESA');
  const prevExpenses = prevTxs.filter((t) => t.type === 'DESPESA');
  const curIncomes = curTxs.filter((t) => t.type === 'RECEITA');

  const curExpenseTotal = curExpenses.reduce((s, t) => s + t.amount, 0);
  const prevExpenseTotal = prevExpenses.reduce((s, t) => s + t.amount, 0);
  const curIncomeTotal = curIncomes.reduce((s, t) => s + t.amount, 0);

  const insights: NaturalInsight[] = [];

  // 1. COMPARAÇÃO DE PERÍODOS (Mês Atual vs Mês Anterior)
  if (prevExpenseTotal > 0 && curExpenseTotal > 0) {
    const diff = curExpenseTotal - prevExpenseTotal;
    const diffPct = (diff / prevExpenseTotal) * 100;

    if (diff >= 50 && diffPct >= 5) {
      // Encontrar a categoria que mais puxou a alta
      const catDiffs = new Map<string, number>();
      for (const t of curExpenses) catDiffs.set(t.category, (catDiffs.get(t.category) ?? 0) + t.amount);
      for (const t of prevExpenses) catDiffs.set(t.category, (catDiffs.get(t.category) ?? 0) - t.amount);
      const topDriver = Array.from(catDiffs.entries()).sort((a, b) => b[1] - a[1])[0];

      insights.push({
        id: 'mom-expense-up',
        group: 'comparacao',
        groupLabel: 'Comparação de Períodos',
        title: 'Gastos acima do mês passado',
        message: `Você gastou ${formatBRL(diff)} (+${diffPct.toFixed(0)}%) a mais em ${curMonth} do que em ${prevMonth}.${
          topDriver && topDriver[1] > 0
            ? ` O maior responsável foi ${topDriver[0]} (+${formatBRL(topDriver[1])}).`
            : ''
        }`,
        explanation: `Compara o total de despesas efetivadas em ${curMonth} (${formatBRL(curExpenseTotal)}) contra ${prevMonth} (${formatBRL(prevExpenseTotal)}).`,
        tone: 'alerta',
        priority: 1,
        metricHighlight: `+${formatBRL(diff)}`,
        actionLabel: topDriver && topDriver[1] > 0 ? `Ver ${topDriver[0]}` : 'Ver evolução',
        actionCategory: topDriver && topDriver[1] > 0 ? topDriver[0] : undefined,
        actionSubTab: 'evolucao',
      });
    } else if (diff <= -50 && diffPct <= -5) {
      insights.push({
        id: 'mom-expense-down',
        group: 'conquistas',
        groupLabel: 'Conquista',
        title: 'Economia frente ao mês anterior',
        message: `Parabéns! Você gastou ${formatBRL(Math.abs(diff))} (${Math.abs(diffPct).toFixed(0)}%) menos em ${curMonth} do que em ${prevMonth}.`,
        explanation: `Diferença direta entre as despesas pagas de ${curMonth} (${formatBRL(curExpenseTotal)}) e ${prevMonth} (${formatBRL(prevExpenseTotal)}).`,
        tone: 'elogio',
        priority: 3,
        metricHighlight: `-${formatBRL(Math.abs(diff))}`,
        actionLabel: 'Ver comparativo',
        actionSubTab: 'diagnostico',
      });
    }
  }

  // 2. PREVISÃO DE SALDO NEGATIVO (Fluxo Projetado)
  const proj90 = computeProjectedCashflow(accounts, personalTxs, 90);
  if (proj90.negativeRiskDays > 0) {
    const firstNeg = proj90.points.find((p) => p.projectedBalance < 0);
    insights.push({
      id: 'proj-negative-risk',
      group: 'previsoes',
      groupLabel: 'Previsão & Alerta',
      title: 'Risco de saldo negativo no caixa',
      message: `Se mantiver esse ritmo, seu saldo consolidado pode ficar negativo em ${firstNeg?.label ?? 'breve'} (vale projetado de ${formatBRL(proj90.minBalance)}).`,
      explanation:
        'Calculado a partir do seu saldo atual em contas + lançamentos previstos (PENDENTE) + média histórica de receitas e despesas variáveis.',
      tone: 'alerta',
      priority: 1,
      metricHighlight: `${proj90.negativeRiskDays} dias`,
      actionLabel: 'Abrir projeção',
      actionSubTab: 'projecao',
    });
  } else if (proj90.endingBalance > proj90.startingBalance + 200) {
    insights.push({
      id: 'proj-healthy',
      group: 'previsoes',
      groupLabel: 'Previsão de Caixa',
      title: 'Tendência positiva para os próximos 90 dias',
      message: `Sem risco de saldo negativo nos próximos 90 dias. No ritmo atual, seu caixa deve chegar a ${formatBRL(proj90.endingBalance)}.`,
      explanation:
        'Simulação diária de D+90 combinando saldo atual, contas agendadas e sua média mensal histórica.',
      tone: 'elogio',
      priority: 5,
      metricHighlight: formatBRL(proj90.endingBalance),
      actionLabel: 'Ver fluxo projetado',
      actionSubTab: 'projecao',
    });
  }

  // 3. PROJEÇÃO DE ESTOURO DE ORÇAMENTO (Run Rate)
  if (budgets.length > 0) {
    const runRates = computeBudgetRunRate(budgets, personalTxs, curMonth, accounts);
    const totalLimit = runRates.reduce((s, r) => s + r.budget.monthlyLimit, 0);
    const totalProjected = runRates.reduce((s, r) => s + r.projectedEndOfMonth, 0);
    const worst = [...runRates].sort(
      (a, b) => (b.projectedEndOfMonth - b.budget.monthlyLimit) - (a.projectedEndOfMonth - a.budget.monthlyLimit)
    )[0];

    if (totalProjected > totalLimit + 50 && worst) {
      const excess = totalProjected - totalLimit;
      insights.push({
        id: 'budget-overrun-proj',
        group: 'previsoes',
        groupLabel: 'Orçamento',
        title: 'Ritmo acima do orçamento planejado',
        message: `No ritmo atual, você fecha o mês ${formatBRL(excess)} acima do orçamento total. A maior pressão está em ${worst.budget.category} (projeção de ${formatBRL(worst.projectedEndOfMonth)} vs limite de ${formatBRL(worst.budget.monthlyLimit)}).`,
        explanation:
          'Projeção linear (Run Rate): (Gasto acumulado ÷ dia atual) × dias do mês, comparada ao limite definido em Orçamentos.',
        tone: 'alerta',
        priority: 1,
        metricHighlight: `+${formatBRL(excess)}`,
        actionLabel: `Ver ${worst.budget.category}`,
        actionCategory: worst.budget.category,
      });
    }
  }

  // 4. CATEGORIA ACIMA DA MÉDIA HISTÓRICA & CONQUISTA DE ECONOMIA POR CATEGORIA
  const curByCat = new Map<string, number>();
  for (const t of curTxs) {
    if (!isBudgetOrCategoryOutflow(t, accounts)) continue;
    const c = getEffectiveOutflowCategory(t, accounts);
    curByCat.set(c, (curByCat.get(c) ?? 0) + t.amount);
  }

  const histByCatMonths = new Map<string, Map<string, number>>();
  for (const t of paidTxs) {
    if (!isBudgetOrCategoryOutflow(t, accounts)) continue;
    const ym = t.date.slice(0, 7);
    if (ym === curMonth) continue;
    const c = getEffectiveOutflowCategory(t, accounts);
    const mMap = histByCatMonths.get(c) ?? new Map<string, number>();
    mMap.set(ym, (mMap.get(ym) ?? 0) + t.amount);
    histByCatMonths.set(c, mMap);
  }

  let worstOverAvg: { cat: string; cur: number; avg: number; pct: number } | null = null;
  let bestSavingCat: { cat: string; cur: number; prev: number; saved: number; pct: number } | null = null;

  for (const [cat, curVal] of curByCat.entries()) {
    if (cat.toLowerCase().includes('investimento') || cat.toLowerCase().includes('reserva')) continue;
    const mMap = histByCatMonths.get(cat);
    if (mMap && mMap.size > 0) {
      const vals = Array.from(mMap.values());
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      if (avg >= 40 && curVal > avg * 1.2 && curVal - avg >= 40) {
        const pct = ((curVal - avg) / avg) * 100;
        if (!worstOverAvg || curVal - avg > worstOverAvg.cur - worstOverAvg.avg) {
          worstOverAvg = { cat, cur: curVal, avg, pct };
        }
      }
      const prevVal = mMap.get(prevMonth) ?? 0;
      if (prevVal >= 60 && curVal < prevVal * 0.85) {
        const saved = prevVal - curVal;
        const pct = (saved / prevVal) * 100;
        if (!bestSavingCat || saved > bestSavingCat.saved) {
          bestSavingCat = { cat, cur: curVal, prev: prevVal, saved, pct };
        }
      }
    }
  }

  if (worstOverAvg) {
    insights.push({
      id: `cat-over-avg-${worstOverAvg.cat}`,
      group: 'comparacao',
      groupLabel: 'Categoria em Alta',
      title: `Gasto elevado em ${worstOverAvg.cat}`,
      message: `Você está gastando mais com ${worstOverAvg.cat}: ${formatBRL(worstOverAvg.cur)} em ${curMonth}, ${worstOverAvg.pct.toFixed(0)}% acima da sua média de ${formatBRL(worstOverAvg.avg)}.`,
      explanation: `Compara o gasto atual de ${worstOverAvg.cat} com a média mensal histórica dos meses anteriores registrados.`,
      tone: 'alerta',
      priority: 2,
      metricHighlight: `+${worstOverAvg.pct.toFixed(0)}%`,
      actionLabel: `Abrir ${worstOverAvg.cat}`,
      actionCategory: worstOverAvg.cat,
    });
  }

  if (bestSavingCat) {
    insights.push({
      id: `cat-saved-${bestSavingCat.cat}`,
      group: 'conquistas',
      groupLabel: 'Conquista',
      title: `Menos gastos em ${bestSavingCat.cat}`,
      message: `Parabéns! Você gastou ${bestSavingCat.pct.toFixed(0)}% menos com ${bestSavingCat.cat} do que no mês passado (economia de ${formatBRL(bestSavingCat.saved)}).`,
      explanation: `Comparativo entre ${curMonth} (${formatBRL(bestSavingCat.cur)}) e ${prevMonth} (${formatBRL(bestSavingCat.prev)}) na categoria ${bestSavingCat.cat}.`,
      tone: 'elogio',
      priority: 4,
      metricHighlight: `-${bestSavingCat.pct.toFixed(0)}%`,
      actionLabel: `Ver ${bestSavingCat.cat}`,
      actionCategory: bestSavingCat.cat,
    });
  }

  // 5. EFEITO CAFEZINHO (Gastos pequenos frequentes <= R$ 35)
  const smallByBucket = new Map<string, { cat: string; label: string; total: number; count: number }>();
  for (const t of curExpenses) {
    if (t.amount > 0 && t.amount <= 35) {
      const label = t.subcategory?.trim() || t.category;
      const key = `${t.category}__${label}`;
      const cur = smallByBucket.get(key) ?? { cat: t.category, label, total: 0, count: 0 };
      cur.total += t.amount;
      cur.count += 1;
      smallByBucket.set(key, cur);
    }
  }
  const topSmall = Array.from(smallByBucket.values())
    .filter((b) => b.count >= 4 && b.total >= 60)
    .sort((a, b) => b.total - a.total)[0];

  if (topSmall) {
    const potentialSave = topSmall.total * 0.3;
    insights.push({
      id: `small-leaks-${topSmall.label}`,
      group: 'economia',
      groupLabel: 'Economia & Gastos Pequenos',
      title: `Pequenos gastos acumulados em ${topSmall.label}`,
      message: `Compras pequenas (até R$ 35) em ${topSmall.label} somaram ${formatBRL(topSmall.total)} em ${topSmall.count} lançamentos neste mês. Reduzindo 30%, você economizaria ${formatBRL(potentialSave)}/mês (${formatBRL(potentialSave * 12)}/ano).`,
      explanation:
        'Agrupa despesas individuais de até R$ 35,00 com 4 ou mais ocorrências no mês. O potencial de economia assume uma redução realista de 30% na frequência.',
      tone: 'dica',
      priority: 2,
      metricHighlight: formatBRL(topSmall.total),
      actionLabel: `Ver ${topSmall.cat}`,
      actionCategory: topSmall.cat,
    });
  }

  // 6. COMPARAÇÃO DE ESTABELECIMENTOS / DESCRIÇÕES DENTRO DA MESMA CATEGORIA
  const merchantStats = new Map<
    string,
    { merchant: string; category: string; total: number; count: number }
  >();
  for (const t of curExpenses) {
    const m = normalizeMerchant(t.description);
    if (!m || m.length < 3) continue;
    const key = `${t.category.toLowerCase()}__${m.toLowerCase()}`;
    const cur = merchantStats.get(key) ?? { merchant: m, category: t.category, total: 0, count: 0 };
    cur.total += t.amount;
    cur.count += 1;
    merchantStats.set(key, cur);
  }

  let bestMerchantInsight: {
    merchant: string;
    category: string;
    total: number;
    count: number;
    avgTicket: number;
    otherAvg: number;
    potentialSave: number;
  } | null = null;

  for (const item of merchantStats.values()) {
    if (item.count < 2 || item.total < 80) continue;
    const peers = Array.from(merchantStats.values()).filter(
      (p) => p.category === item.category && p.merchant !== item.merchant
    );
    if (peers.length === 0) continue;
    const peersTotal = peers.reduce((s, p) => s + p.total, 0);
    const peersCount = peers.reduce((s, p) => s + p.count, 0);
    if (peersCount === 0) continue;
    const avgTicket = item.total / item.count;
    const otherAvg = peersTotal / peersCount;
    if (avgTicket > otherAvg * 1.15) {
      const potentialSave = (avgTicket - otherAvg) * item.count;
      if (potentialSave >= 25 && (!bestMerchantInsight || potentialSave > bestMerchantInsight.potentialSave)) {
        bestMerchantInsight = {
          merchant: item.merchant,
          category: item.category,
          total: item.total,
          count: item.count,
          avgTicket,
          otherAvg,
          potentialSave,
        };
      }
    }
  }

  if (bestMerchantInsight) {
    insights.push({
      id: `merchant-compare-${bestMerchantInsight.merchant}`,
      group: 'economia',
      groupLabel: 'Comparação de Locais',
      title: `Ticket mais alto em "${bestMerchantInsight.merchant}"`,
      message: `Você gastou ${formatBRL(bestMerchantInsight.total)} em "${bestMerchantInsight.merchant}" (${bestMerchantInsight.count}x) neste mês — média de ${formatBRL(bestMerchantInsight.avgTicket)} por compra, acima da sua média de ${formatBRL(bestMerchantInsight.otherAvg)} em outros locais de ${bestMerchantInsight.category}. Poderia ter economizado ~${formatBRL(bestMerchantInsight.potentialSave)}.`,
      explanation:
        'Compara o ticket médio gasto neste estabelecimento com o ticket médio das demais despesas na mesma categoria durante o mês.',
      tone: 'dica',
      priority: 2,
      metricHighlight: `~${formatBRL(bestMerchantInsight.potentialSave)}`,
      actionLabel: `Ver ${bestMerchantInsight.category}`,
      actionCategory: bestMerchantInsight.category,
    });
  }

  // 7. HÁBITO POR DIA DA SEMANA
  const wdTotals = [0, 0, 0, 0, 0, 0, 0];
  for (const t of paidTxs) {
    if (t.type !== 'DESPESA') continue;
    const [y, m, d] = t.date.split('-').map(Number);
    if (y && m && d) {
      wdTotals[new Date(y, m - 1, d).getDay()] += t.amount;
    }
  }
  const totalWd = wdTotals.reduce((a, b) => a + b, 0);
  if (totalWd > 200) {
    let peakIdx = 0;
    for (let i = 1; i < 7; i++) {
      if (wdTotals[i] > wdTotals[peakIdx]) peakIdx = i;
    }
    const othersAvg = (totalWd - wdTotals[peakIdx]) / 6;
    if (othersAvg > 0 && wdTotals[peakIdx] / othersAvg >= 1.45) {
      const ratio = wdTotals[peakIdx] / othersAvg;
      insights.push({
        id: `weekday-peak-${peakIdx}`,
        group: 'habitos',
        groupLabel: 'Hábitos & Comportamento',
        title: `Pico de consumo nos(as) ${WEEKDAY_FULL[peakIdx]}`,
        message: `Você gasta ${ratio.toFixed(1).replace('.', ',')}x mais nos(as) ${WEEKDAY_FULL[peakIdx]} (${formatBRL(wdTotals[peakIdx])} no histórico) do que na média dos outros dias da semana.`,
        explanation:
          'Soma todas as despesas efetivadas por dia da semana e compara o dia de maior volume com a média dos outros 6 dias.',
        tone: 'info',
        priority: 4,
        metricHighlight: `${ratio.toFixed(1).replace('.', ',')}x`,
        actionLabel: 'Ver gráfico semanal',
        actionSubTab: 'evolucao',
      });
    }
  }

  // 8. ASSINATURAS & COBRANÇAS RECORRENTES
  const subs = detectRecurringSubscriptions(personalTxs);
  if (subs.length > 0) {
    const annualCost = subs.reduce((s, x) => s + x.annualizedCost, 0);
    const flagged = subs.find((s) => s.flaggedAlert);
    insights.push({
      id: 'subs-summary',
      group: 'assinaturas',
      groupLabel: 'Assinaturas & Recorrentes',
      title: `${subs.length} assinatura(s) recorrente(s) ativa(s)`,
      message: `Suas cobranças recorrentes detectadas somam ${formatBRL(annualCost / 12)}/mês (${formatBRL(annualCost)}/ano).${
        flagged ? ` Atenção: "${flagged.merchant}" apresentou ${flagged.flaggedAlert?.toLowerCase()}.` : ''
      }`,
      explanation:
        'Detecta automaticamente lançamentos com o mesmo nome que se repetem em intervalos mensais (25–35d) ou anuais e calcula o custo anualizado.',
      tone: flagged ? 'alerta' : 'dica',
      priority: flagged ? 2 : 4,
      metricHighlight: `${formatBRL(annualCost)}/ano`,
      actionLabel: 'Revisar assinaturas',
      actionSubTab: 'assinaturas',
    });
  }

  // 9. TAXAS, JUROS E MULTAS
  const feeTxs = curExpenses.filter((t) => {
    const text = `${t.category} ${t.subcategory ?? ''} ${t.description}`.toLowerCase();
    return (
      text.includes('juros') ||
      text.includes('multa') ||
      text.includes('tarifa') ||
      text.includes('anuidade') ||
      text.includes('iof') ||
      t.category.toLowerCase().includes('impostos e taxas')
    );
  });
  const feeTotal = feeTxs.reduce((s, t) => s + t.amount, 0);
  if (feeTotal >= 15) {
    insights.push({
      id: 'fees-interest',
      group: 'economia',
      groupLabel: 'Taxas & Juros',
      title: 'Gastos com tarifas, juros ou taxas',
      message: `Você pagou ${formatBRL(feeTotal)} em tarifas, juros ou taxas em ${curMonth} (${feeTxs.length} lançamento${feeTxs.length > 1 ? 's' : ''}). Vale verificar isenções ou débito automático para evitar cobranças desnecessárias.`,
      explanation:
        'Soma despesas na categoria Impostos e taxas ou com palavras-chave como juros, multa, tarifa, anuidade e IOF.',
      tone: 'alerta',
      priority: 2,
      metricHighlight: formatBRL(feeTotal),
      actionLabel: 'Ver Impostos e taxas',
      actionCategory: feeTxs[0]?.category,
    });
  }

  // 10. INVESTIMENTOS & POUPANÇA DO MÊS
  const curInvestTotal = curTxs.filter((t) => isInvestmentTx(t, accounts)).reduce((s, t) => s + t.amount, 0);
  if (curIncomeTotal > 0) {
    const invPct = (curInvestTotal / curIncomeTotal) * 100;
    if (curInvestTotal > 0 && invPct >= 10) {
      insights.push({
        id: 'invest-congrats',
        group: 'conquistas',
        groupLabel: 'Investimentos & Metas',
        title: 'Disciplina de aportes em dia',
        message: `Excelente! Você direcionou ${formatBRL(curInvestTotal)} (${invPct.toFixed(1)}% da sua renda de ${curMonth}) para Investimentos / Reserva.`,
        explanation:
          'Soma aportes integrados e transferências/despesas categorizadas como Investimentos ou Reserva de Emergência divididos pela receita do mês.',
        tone: 'elogio',
        priority: 3,
        metricHighlight: `${invPct.toFixed(1)}%`,
        actionLabel: 'Ver Investimentos',
        actionCategory: 'Investimentos',
      });
    } else if (curInvestTotal === 0 && curIncomeTotal - curExpenseTotal >= 200) {
      const surplus = curIncomeTotal - curExpenseTotal;
      insights.push({
        id: 'invest-opportunity',
        group: 'economia',
        groupLabel: 'Oportunidade de Aporte',
        title: 'Saldo sobrando sem aporte em investimentos',
        message: `Seu mês tem saldo positivo de ${formatBRL(surplus)}, mas ainda sem aportes em Investimentos. Direcionar 15% da renda (${formatBRL(curIncomeTotal * 0.15)}) aceleraria seu patrimônio.`,
        explanation:
          'Detectado quando Receitas − Despesas ≥ R$ 200 no mês atual e o total direcionado para Investimentos ainda está em R$ 0.',
        tone: 'dica',
        priority: 3,
        metricHighlight: formatBRL(surplus),
        actionLabel: 'Ver evolução',
        actionSubTab: 'evolucao',
      });
    }
  }

  // 11. CARTÃO DE CRÉDITO & PARCELAMENTOS FUTUROS
  const creditSpent = curExpenses
    .filter((t) => t.paymentMethod === 'Cartão de Crédito')
    .reduce((s, t) => s + t.amount, 0);
  const futureInstallments = personalTxs
    .filter(
      (t) =>
        t.status === 'PENDENTE' &&
        (t.recurrence === 'PARCELADA' || Boolean(t.installmentInfo))
    )
    .reduce((s, t) => s + t.amount, 0);

  if (curExpenseTotal > 0 && (creditSpent / curExpenseTotal >= 0.45 || futureInstallments >= 200)) {
    const creditPct = (creditSpent / curExpenseTotal) * 100;
    insights.push({
      id: 'credit-card-share',
      group: 'cartao',
      groupLabel: 'Cartão & Parcelas',
      title: 'Peso do Cartão de Crédito e Parcelamentos',
      message: `${creditPct.toFixed(0)}% das suas despesas de ${curMonth} (${formatBRL(creditSpent)}) foram no Cartão de Crédito${
        futureInstallments > 0
          ? ` e você já tem ${formatBRL(futureInstallments)} comprometidos em parcelas futuras.`
          : '.'
      }`,
      explanation:
        'Mede a participação do Cartão de Crédito nas despesas pagas do mês e soma todas as parcelas futuras ainda com status Pendente.',
      tone: creditPct >= 65 ? 'alerta' : 'info',
      priority: creditPct >= 65 ? 2 : 5,
      metricHighlight: `${creditPct.toFixed(0)}%`,
      actionLabel: 'Ver projeção',
      actionSubTab: 'projecao',
    });
  }

  return insights.sort((a, b) => a.priority - b.priority);
}
