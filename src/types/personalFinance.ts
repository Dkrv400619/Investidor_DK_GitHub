export type AccountType = 'CONTA_CORRENTE' | 'POUPANCA' | 'CORRETORA' | 'CARTEIRA';

export interface CreditCardConfig {
  closingDay: number; // Dia de fechamento da fatura (ex: 15)
  dueDay: number; // Dia de vencimento da fatura (ex: 22)
  limit: number; // Limite total do cartão (R$)
}

export interface BankAccount {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  initialBalance: number;
  color: string;
  creditCard?: CreditCardConfig;
}

export type PersonalTxType = 'RECEITA' | 'DESPESA' | 'TRANSFERENCIA' | 'APORTE_INVESTIMENTO' | 'RESGATE_INVESTIMENTO';

export type RecurrenceType = 'UNICA' | 'FIXA_MENSAL' | 'RECORRENTE' | 'PARCELADA';
export type RecurrenceFrequency = 'SEMANAL' | 'QUINZENAL' | 'MENSAL' | 'ANUAL';

export interface PersonalTransaction {
  id: string;
  type: PersonalTxType;
  description: string;
  category: string;
  subcategory?: string;
  tags?: string[]; // Ex: ['#ferias2026', '#casa-nova']
  amount: number;
  date: string; // Data de caixa / vencimento da fatura (YYYY-MM-DD)
  purchaseDate?: string; // Data real da compra (competência) para compras no cartão
  installmentInfo?: string; // Ex: '1/12', '2/12'
  recurrence?: RecurrenceType; // Única, Fixa Mensal, Recorrente ou Parcelada
  recurrenceFrequency?: RecurrenceFrequency; // Frequência quando Recorrente
  accountId: string; // Conta de origem (ou destino para receita/resgate)
  targetAccountId?: string; // Para transferência entre contas
  linkedTicker?: string; // Para aporte/resgate integrado aos investimentos
  paymentMethod?: string; // Ex: Cartão de Crédito, Conta / Débito
  notes?: string; // Observação / detalhes
  status: 'PAGO' | 'PENDENTE';
}

export const SUBCATEGORIES_BY_CATEGORY: Record<string, string[]> = {
  Alimentação: [
    'Supermercado',
    'Padaria',
    'Restaurante',
    'Fast food',
    'Lanchonete',
    'Delivery',
    'Bebidas',
    'Açougue / Feira',
    'Café da manhã',
    'Almoço',
    'Janta',
    'Lanche',
  ],
  Transporte: [
    'Uber / 99',
    'Combustível',
    'Passagem',
    'Manutenção Veículo',
    'Estacionamento / Pedágio',
    'IPVA / Seguro',
    'Transporte Público',
    'Outros',
  ],
  Moradia: [
    'Aluguel',
    'Energia elétrica',
    'Água / Saneamento',
    'Internet / Telefone',
    'Condomínio',
    'Manutenção',
    'Gás',
    'Lavanderia',
    'Móveis / Decoração',
  ],
  Compras: [
    'Roupas',
    'Calçados',
    'Eletrônicos',
    'Ferramentas',
    'Casa / Utensílios',
    'Presentes',
    'Parcelamentos',
    'Outros',
  ],
  Assinaturas: [
    'Netflix',
    'YouTube',
    'Spotify',
    'Amazon Prime',
    'Armazenamento em nuvem',
    'Software / Apps',
    'Streaming',
    'Notícias / Cursos',
    'Outros',
  ],
  Saúde: [
    'Farmácia',
    'Consultas',
    'Exames',
    'Plano de Saúde',
    'Dentista',
    'Academia / Suplementos',
  ],
  'Cuidados pessoais': [
    'Cabeleireiro',
    'Barbearia',
    'Cosméticos / Perfumaria',
    'Higiene Pessoal',
    'Estética',
    'Outros',
  ],
  Lazer: [
    'Jogos',
    'Cinema / Show',
    'Viagem',
    'Passeios',
    'Bar / Balada',
    'Esportes',
    'Outros',
  ],
  Educação: [
    'Cursos',
    'Livros',
    'Faculdade / Pós',
    'Material Escolar',
    'Certificações',
  ],
  'Gastos Fúteis': ['Hotel', 'Balada / Bar', 'Boliche', 'Impulso', 'Outros'],
  'Dívidas e obrigações': [
    'Acordo de dívida',
    'Fatura Cartão',
    'Boleto',
    'Empréstimo',
    'Financiamento',
  ],
  'Impostos e taxas': ['Tarifas Bancárias', 'Seguros', 'IRPF / DARF', 'Taxas / Multas'],
  Investimentos: ['Ações', 'FIIs', 'Renda Fixa / CDB', 'Criptomoedas', 'Tesouro Direto'],
  'Reserva de Emergência': ['Aporte Reserva', 'Poupança'],
  'Família / Presentes': ['Ajuda Família', 'Presentes', 'Aniversários'],
  Pet: ['Ração', 'Veterinário', 'Banho e Tosa', 'Medicamentos'],
  Salário: ['Salário Mensal', '13º Salário', 'Férias', 'Adiantamento', 'Bônus / PLR'],
  'Freelance / Extra': ['Serviços', 'Hora Extra', 'Comissão', 'Vendas'],
  'Proventos / Dividendos': ['Dividendos', 'JCP', 'Rendimentos FIIs', 'Rendimento CDB'],
  Reembolsos: ['Reembolso Família', 'Reembolso Trabalho', 'Cashback / Estorno'],
  Outros: ['Diversos'],
};

export interface CategoryBudget {
  id: string;
  category: string;
  monthlyLimit: number;
  percentage?: number; // % do salário base definida pelo usuário
  color: string;
}

export interface DebtItem {
  id: string;
  name: string;
  creditor: string;
  type: 'EMPRESTIMO' | 'FINANCIAMENTO' | 'CARTAO' | 'ACORDO' | 'OUTRO';
  originalAmount: number;
  paidAmount: number;
  monthlyInstallment: number;
  interestRateMonthly: number; // % a.m.
  dueDay: number;
  totalInstallments: number;
  paidInstallments: number;
}

export interface PersonalGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  color: string;
}

export const INITIAL_BUDGETS: CategoryBudget[] = [
  { id: 'bud-1', category: 'Alimentação', monthlyLimit: 900, color: '#10B981' },
  { id: 'bud-2', category: 'Transporte', monthlyLimit: 600, color: '#3B82F6' },
  { id: 'bud-3', category: 'Moradia', monthlyLimit: 1800, color: '#8B5CF6' },
  { id: 'bud-4', category: 'Compras', monthlyLimit: 400, color: '#F59E0B' },
  { id: 'bud-5', category: 'Assinaturas', monthlyLimit: 220, color: '#06B6D4' },
  { id: 'bud-6', category: 'Gastos Fúteis', monthlyLimit: 250, color: '#F43F5E' },
  { id: 'bud-7', category: 'Saúde', monthlyLimit: 250, color: '#EC4899' },
];

export const INITIAL_DEBTS: DebtItem[] = [
  {
    id: 'debt-1',
    name: 'Acordo Santander',
    creditor: 'Banco Santander',
    type: 'ACORDO',
    originalAmount: 640.08,
    paidAmount: 213.36,
    monthlyInstallment: 53.34,
    interestRateMonthly: 1.9,
    dueDay: 5,
    totalInstallments: 12,
    paidInstallments: 4,
  },
  {
    id: 'debt-2',
    name: 'Parcelamento Boleto Inter',
    creditor: 'Banco Inter',
    type: 'CARTAO',
    originalAmount: 670.8,
    paidAmount: 223.6,
    monthlyInstallment: 55.9,
    interestRateMonthly: 2.4,
    dueDay: 17,
    totalInstallments: 12,
    paidInstallments: 4,
  },
  {
    id: 'debt-3',
    name: 'Parcelas Cartão Nubank (Magalu/Impacto/Aspirador)',
    creditor: 'Nubank',
    type: 'CARTAO',
    originalAmount: 1450.0,
    paidAmount: 420.0,
    monthlyInstallment: 161.88,
    interestRateMonthly: 0,
    dueDay: 25,
    totalInstallments: 10,
    paidInstallments: 3,
  },
];

export const INITIAL_PERSONAL_GOALS: PersonalGoal[] = [
  {
    id: 'pgoal-1',
    title: 'Reserva de Emergência (6 meses)',
    targetAmount: 12000,
    currentAmount: 990,
    deadline: '2027-12-31',
    color: '#3B82F6',
  },
  {
    id: 'pgoal-2',
    title: 'Quitar Todas as Dívidas',
    targetAmount: 2760,
    currentAmount: 857,
    deadline: '2027-06-30',
    color: '#10B981',
  },
  {
    id: 'pgoal-3',
    title: 'Viagem de Férias',
    targetAmount: 3500,
    currentAmount: 450,
    deadline: '2027-10-01',
    color: '#8B5CF6',
  },
];

export const EXPENSE_CATEGORIES = [
  'Alimentação',
  'Transporte',
  'Moradia',
  'Compras',
  'Assinaturas',
  'Saúde',
  'Cuidados pessoais',
  'Lazer',
  'Educação',
  'Gastos Fúteis',
  'Dívidas e obrigações',
  'Impostos e taxas',
  'Investimentos',
  'Reserva de Emergência',
  'Família / Presentes',
  'Pet',
  'Outros',
];

export const INCOME_CATEGORIES = [
  'Salário',
  'Freelance / Extra',
  'Proventos / Dividendos',
  'Reembolsos',
  'Outros',
];

export const INITIAL_BANK_ACCOUNTS: BankAccount[] = [
  {
    id: 'acc-itau',
    name: 'Conta Corrente Itaú',
    institution: 'Itaú Unibanco',
    type: 'CONTA_CORRENTE',
    initialBalance: 2450.0,
    color: '#F97316',
  },
  {
    id: 'acc-nubank',
    name: 'Nubank Principal',
    institution: 'Nubank',
    type: 'CONTA_CORRENTE',
    initialBalance: 1180.0,
    color: '#8B5CF6',
  },
  {
    id: 'acc-corretora',
    name: 'Caixa Corretora (B3)',
    institution: 'Corretora',
    type: 'CORRETORA',
    initialBalance: 420.0,
    color: '#10B981',
  },
];

export const INITIAL_PERSONAL_TXS: PersonalTransaction[] = [
  {
    id: 'ptx-1',
    type: 'RECEITA',
    description: 'Salário Mensal',
    category: 'Salário',
    amount: 4800.0,
    date: '2026-11-05',
    accountId: 'acc-itau',
    status: 'PAGO',
  },
  {
    id: 'ptx-2',
    type: 'DESPESA',
    description: 'Aluguel + Condomínio',
    category: 'Moradia',
    amount: 1650.0,
    date: '2026-11-08',
    accountId: 'acc-itau',
    status: 'PAGO',
  },
  {
    id: 'ptx-3',
    type: 'DESPESA',
    description: 'Supermercado do Mês',
    category: 'Alimentação',
    amount: 820.0,
    date: '2026-11-12',
    accountId: 'acc-nubank',
    status: 'PAGO',
  },
  {
    id: 'ptx-4',
    type: 'TRANSFERENCIA',
    description: 'Transferência p/ Corretora',
    category: 'Transferência',
    amount: 600.0,
    date: '2026-11-15',
    accountId: 'acc-itau',
    targetAccountId: 'acc-corretora',
    status: 'PAGO',
  },
  {
    id: 'ptx-5',
    type: 'DESPESA',
    description: 'Energia, Internet e Streaming',
    category: 'Assinaturas',
    amount: 340.0,
    date: '2026-11-18',
    accountId: 'acc-nubank',
    status: 'PAGO',
  },
];

export function computeAccountBalance(
  account: BankAccount,
  txs: PersonalTransaction[]
): number {
  let balance = account.initialBalance;
  for (const tx of txs) {
    if (tx.status !== 'PAGO') continue;
    if (tx.type === 'RECEITA' || tx.type === 'RESGATE_INVESTIMENTO') {
      if (tx.accountId === account.id) balance += tx.amount;
    } else if (tx.type === 'DESPESA' || tx.type === 'APORTE_INVESTIMENTO') {
      if (tx.accountId === account.id) balance -= tx.amount;
    } else if (tx.type === 'TRANSFERENCIA') {
      if (tx.accountId === account.id) balance -= tx.amount;
      if (tx.targetAccountId === account.id) balance += tx.amount;
    }
  }
  return Number(balance.toFixed(2));
}

const GENERIC_TRANSFER_CATEGORIES = new Set([
  '',
  'transferência',
  'transferencia',
  'transferência entre contas',
  'transferencia entre contas',
]);

export function isInvestmentAccount(acc?: BankAccount): boolean {
  if (!acc) return false;
  if (acc.type === 'CORRETORA') return true;
  const name = `${acc.name ?? ''} ${acc.institution ?? ''}`.toLowerCase();
  return name.includes('invest') || name.includes('corretora');
}

/**
 * Retorna true se a transação deve contabilizar em Orçamentos e Gastos por Categoria.
 * Inclui DESPESA e TRANSFERENCIA com categoria específica OU transferências destinadas
 * a uma conta de Investimentos/Corretora (que contabilizam automaticamente em "Investimentos").
 * NÃO inclui APORTE_INVESTIMENTO (compra de ativo usando saldo já transferido para a corretora).
 */
export function isBudgetOrCategoryOutflow(
  tx: PersonalTransaction,
  accounts?: BankAccount[]
): boolean {
  if (tx.type === 'DESPESA') return true;
  if (tx.type === 'TRANSFERENCIA') {
    if (tx.targetAccountId && accounts && accounts.length > 0) {
      const targetAcc = accounts.find((a) => a.id === tx.targetAccountId);
      if (isInvestmentAccount(targetAcc)) return true;
    }
    const cat = (tx.category ?? '').trim().toLowerCase();
    return !GENERIC_TRANSFER_CATEGORIES.has(cat);
  }
  return false;
}

/**
 * Normaliza a categoria efetiva de uma saída/alocação para agrupamento em Orçamentos e Gráficos.
 */
export function getEffectiveOutflowCategory(
  tx: PersonalTransaction,
  accounts?: BankAccount[]
): string {
  const raw = (tx.category ?? '').trim();
  if (tx.type === 'TRANSFERENCIA' && tx.targetAccountId && accounts && accounts.length > 0) {
    const targetAcc = accounts.find((a) => a.id === tx.targetAccountId);
    if (isInvestmentAccount(targetAcc) && GENERIC_TRANSFER_CATEGORIES.has(raw.toLowerCase())) {
      return 'Investimentos';
    }
  }
  if (tx.type === 'APORTE_INVESTIMENTO') {
    if (!raw || raw.toLowerCase() === 'aporte' || raw.toLowerCase() === 'aporte investimento') {
      return 'Investimentos';
    }
  }
  return raw || 'Outros';
}

/**
 * Gera parcelas futuras de Cartão de Crédito separando Competência (purchaseDate)
 * de Caixa (data de vencimento da fatura conforme closingDay e dueDay).
 */
export function generateCreditCardInstallments(params: {
  description: string;
  totalAmount: number;
  installments: number;
  purchaseDate: string; // YYYY-MM-DD
  closingDay: number;
  dueDay: number;
  accountId: string;
  category: string;
  subcategory?: string;
  tags?: string[];
  notes?: string;
}): Omit<PersonalTransaction, 'id'>[] {
  const count = Math.max(1, Math.min(48, Math.round(params.installments)));
  const perInstallment = Number((params.totalAmount / count).toFixed(2));
  const [py, pm, pd] = params.purchaseDate.split('-').map(Number);
  const purchaseDay = pd || 1;

  // Se comprou DEPOIS do fechamento, a 1ª parcela cai no mês seguinte; senão cai no mês atual (ou próximo se dueDay < closingDay)
  let firstInvoiceMonthOffset = purchaseDay > params.closingDay ? 1 : 0;
  if (params.dueDay < params.closingDay) {
    firstInvoiceMonthOffset += 1;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const result: Omit<PersonalTransaction, 'id'>[] = [];

  for (let i = 0; i < count; i++) {
    const dt = new Date(py, (pm || 1) - 1 + firstInvoiceMonthOffset + i, Math.min(28, params.dueDay));
    const dueIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    const label = count > 1 ? `${i + 1}/${count}` : undefined;
    const noteBase = params.notes?.trim() ? `${params.notes.trim()} · ` : '';

    result.push({
      type: 'DESPESA',
      description: count > 1 ? `${params.description} (${i + 1}/${count})` : params.description,
      category: params.category,
      subcategory: params.subcategory,
      tags: params.tags && params.tags.length > 0 ? params.tags : undefined,
      amount: perInstallment,
      date: dueIso,
      purchaseDate: params.purchaseDate,
      installmentInfo: label,
      recurrence: count > 1 ? 'PARCELADA' : 'UNICA',
      accountId: params.accountId,
      paymentMethod: 'Cartão de Crédito',
      notes: `${noteBase}Compra em ${params.purchaseDate.split('-').reverse().join('/')}`,
      status: dueIso <= todayIso ? 'PAGO' : 'PENDENTE',
    });
  }
  return result;
}

/**
 * Gera lançamentos agendados para Fixa Mensal, Recorrente ou Parcelada (fora do cartão).
 */
export function generateScheduledTransactions(params: {
  baseTx: Omit<PersonalTransaction, 'id'>;
  recurrence: RecurrenceType;
  frequency?: RecurrenceFrequency;
  count: number; // Quantidade de ocorrências / parcelas
  splitAmount?: boolean; // true = divide amount pelo count (parcelada valor total)
}): Omit<PersonalTransaction, 'id'>[] {
  const total = Math.max(1, Math.min(48, Math.round(params.count)));
  const [y, m, d] = params.baseTx.date.split('-').map(Number);
  const baseYear = y || new Date().getFullYear();
  const baseMonth = (m || 1) - 1;
  const baseDay = d || 1;
  const freq: RecurrenceFrequency =
    params.recurrence === 'FIXA_MENSAL' || params.recurrence === 'PARCELADA'
      ? 'MENSAL'
      : params.frequency ?? 'MENSAL';

  const perItemAmount =
    params.recurrence === 'PARCELADA' && params.splitAmount
      ? Number((params.baseTx.amount / total).toFixed(2))
      : params.baseTx.amount;

  const result: Omit<PersonalTransaction, 'id'>[] = [];
  for (let i = 0; i < total; i++) {
    let dt: Date;
    if (freq === 'SEMANAL') {
      dt = new Date(baseYear, baseMonth, baseDay + i * 7);
    } else if (freq === 'QUINZENAL') {
      dt = new Date(baseYear, baseMonth, baseDay + i * 15);
    } else if (freq === 'ANUAL') {
      dt = new Date(baseYear + i, baseMonth, Math.min(28, baseDay));
    } else {
      // MENSAL — preserva o dia (limitado ao último dia do mês destino)
      const targetMonthDate = new Date(baseYear, baseMonth + i + 1, 0);
      const clampedDay = Math.min(baseDay, targetMonthDate.getDate());
      dt = new Date(baseYear, baseMonth + i, clampedDay);
    }
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;

    const isParcelada = params.recurrence === 'PARCELADA';
    const installmentLabel = isParcelada && total > 1 ? `${i + 1}/${total}` : undefined;
    const desc =
      isParcelada && total > 1
        ? `${params.baseTx.description} (${i + 1}/${total})`
        : params.baseTx.description;

    result.push({
      ...params.baseTx,
      description: desc,
      amount: perItemAmount,
      date: iso,
      recurrence: params.recurrence,
      recurrenceFrequency: params.recurrence === 'RECORRENTE' ? freq : params.recurrence === 'FIXA_MENSAL' ? 'MENSAL' : undefined,
      installmentInfo: installmentLabel,
      status: i === 0 ? params.baseTx.status : 'PENDENTE',
    });
  }
  return result;
}

/**
 * Ponte "Gasto vs. Patrimônio" (Custo de Oportunidade em Juros Compostos)
 * Calcula quanto um gasto mensal recorrente acumularia se investido a `monthlyRate` por `years` anos.
 */
export function computeOpportunityCost(
  monthlyAmount: number,
  years = 10,
  monthlyRate = 0.008 // 0,8% a.m. (~10% a.a.)
): number {
  if (monthlyAmount <= 0 || years <= 0) return 0;
  const n = years * 12;
  const fv = monthlyAmount * ((Math.pow(1 + monthlyRate, n) - 1) / monthlyRate);
  return Math.round(fv);
}

export interface HealthScoreCriterion {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  status: 'ok' | 'warn' | 'bad';
  tip: string;
}

export interface FinancialHealthScore {
  score: number; // 0..1000
  level: 'Excelente' | 'Saudável' | 'Atenção' | 'Crítico';
  color: string;
  criteria: HealthScoreCriterion[];
}

/**
 * Score Dinâmico de Saúde Financeira (0 a 1000) com critérios objetivos e dicas acionáveis.
 */
export function computeFinancialHealthScore(params: {
  runwayMonths: number;
  savingsRatePct: number;
  creditUsagePct: number;
  creditLimit: number;
  budgetUsagePct: number;
  debtToNetWorthPct: number;
}): FinancialHealthScore {
  const criteria: HealthScoreCriterion[] = [];

  // 1. Reserva / Autonomia (Runway) — até 300 pts (meta >= 6 meses)
  const runwayPts = Math.min(300, Math.round((Math.max(0, params.runwayMonths) / 6) * 300));
  criteria.push({
    id: 'runway',
    label: `Autonomia / Reserva (${params.runwayMonths.toFixed(1)} meses)`,
    points: runwayPts,
    maxPoints: 300,
    status: runwayPts >= 250 ? 'ok' : runwayPts >= 120 ? 'warn' : 'bad',
    tip:
      runwayPts >= 300
        ? 'Reserva de 6+ meses atingida! Excelente blindagem financeira.'
        : `Aumente seus investimentos/reserva para alcançar 6 meses de autonomia e ganhar +${300 - runwayPts} pts.`,
  });

  // 2. Taxa de Poupança (Savings Rate) — até 250 pts (meta >= 20%)
  const savingsPts =
    params.savingsRatePct <= 0
      ? 0
      : Math.min(250, Math.round((params.savingsRatePct / 20) * 250));
  criteria.push({
    id: 'savings',
    label: `Taxa de Poupança (${params.savingsRatePct.toFixed(1)}%)`,
    points: savingsPts,
    maxPoints: 250,
    status: savingsPts >= 200 ? 'ok' : savingsPts >= 100 ? 'warn' : 'bad',
    tip:
      savingsPts >= 250
        ? 'Você está poupando 20%+ da renda líquida!'
        : `Eleve sua taxa de poupança para 20% para ganhar +${250 - savingsPts} pts.`,
  });

  // 3. Uso do Cartão de Crédito — até 200 pts (ideal <= 30%, atenção 30-50%, ruim > 50%)
  const creditPts =
    params.creditUsagePct <= 30
      ? 200
      : params.creditUsagePct <= 50
      ? 120
      : Math.max(0, Math.round(200 - params.creditUsagePct * 2.5));
  const safeTargetBill = Math.round(params.creditLimit * 0.3);
  criteria.push({
    id: 'credit',
    label: `Uso do Cartão (${params.creditUsagePct.toFixed(0)}% do limite)`,
    points: creditPts,
    maxPoints: 200,
    status: creditPts >= 180 ? 'ok' : creditPts >= 100 ? 'warn' : 'bad',
    tip:
      creditPts >= 200
        ? 'Fatura saudável abaixo de 30% do limite.'
        : `Reduza a fatura para menos de R$ ${safeTargetBill.toLocaleString('pt-BR')} (30% do limite) para ganhar +${200 - creditPts} pts.`,
  });

  // 4. Orçamento sob Controle — até 150 pts
  const budgetPts =
    params.budgetUsagePct <= 85
      ? 150
      : params.budgetUsagePct <= 100
      ? 100
      : Math.max(0, Math.round(150 - (params.budgetUsagePct - 100) * 3));
  criteria.push({
    id: 'budget',
    label: `Disciplina de Orçamento (${params.budgetUsagePct.toFixed(0)}% usado)`,
    points: budgetPts,
    maxPoints: 150,
    status: budgetPts >= 130 ? 'ok' : budgetPts >= 80 ? 'warn' : 'bad',
    tip:
      budgetPts >= 150
        ? 'Gastos perfeitamente dentro do teto planejado.'
        : `Mantenha os gastos abaixo de 85% do orçamento mensal para ganhar +${150 - budgetPts} pts.`,
  });

  // 5. Endividamento — até 100 pts
  const debtPts =
    params.debtToNetWorthPct <= 10
      ? 100
      : params.debtToNetWorthPct <= 30
      ? 60
      : 20;
  criteria.push({
    id: 'debt',
    label: `Endividamento (${params.debtToNetWorthPct.toFixed(0)}% do patrimônio)`,
    points: debtPts,
    maxPoints: 100,
    status: debtPts >= 90 ? 'ok' : debtPts >= 50 ? 'warn' : 'bad',
    tip:
      debtPts >= 100
        ? 'Nível de dívidas muito baixo em relação ao seu patrimônio.'
        : `Amortize acordos/parcelas para ficar abaixo de 10% do patrimônio e ganhar +${100 - debtPts} pts.`,
  });

  const score = criteria.reduce((s, c) => s + c.points, 0);
  const level =
    score >= 800
      ? 'Excelente'
      : score >= 600
      ? 'Saudável'
      : score >= 400
      ? 'Atenção'
      : 'Crítico';
  const color =
    score >= 800
      ? '#10B981'
      : score >= 600
      ? '#3B82F6'
      : score >= 400
      ? '#F59E0B'
      : '#F43F5E';

  return { score, level, color, criteria };
}
