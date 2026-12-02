import type {
  BankAccount,
  PersonalTransaction,
  PersonalTxType,
} from '../types/personalFinance';

const ACCOUNT_PRESETS: Record<
  string,
  {
    id: string;
    name: string;
    institution: string;
    type: BankAccount['type'];
    color: string;
    creditCard?: BankAccount['creditCard'];
  }
> = {
  NUBANK: {
    id: 'acc-nubank',
    name: 'Nubank',
    institution: 'Nu Pagamentos',
    type: 'CONTA_CORRENTE',
    color: '#8B5CF6',
    creditCard: { closingDay: 15, dueDay: 22, limit: 3500 },
  },
  INTER: {
    id: 'acc-inter',
    name: 'Inter',
    institution: 'Banco Inter',
    type: 'CONTA_CORRENTE',
    color: '#F97316',
    creditCard: { closingDay: 10, dueDay: 17, limit: 2500 },
  },
  BANPARA: {
    id: 'acc-banpara',
    name: 'Banpará',
    institution: 'Banco do Estado do Pará',
    type: 'CONTA_CORRENTE',
    color: '#3B82F6',
  },
  'BANPARA P': {
    id: 'acc-banpara-p',
    name: 'Banpará P',
    institution: 'Banpará Poupança',
    type: 'POUPANCA',
    color: '#06B6D4',
  },
  INVESTIMENTO: {
    id: 'acc-investimento',
    name: 'INVESTIMENTO',
    institution: 'Corretora / Investimentos',
    type: 'CORRETORA',
    color: '#10B981',
  },
};

function resolveAccountId(rawName: string, accountsMap: Map<string, BankAccount>): string {
  const clean = rawName.trim();
  const key = clean.toUpperCase();
  if (ACCOUNT_PRESETS[key]) {
    const preset = ACCOUNT_PRESETS[key];
    if (!accountsMap.has(preset.id)) {
      accountsMap.set(preset.id, { ...preset, initialBalance: 0 });
    }
    return preset.id;
  }

  const slugId = `acc-${key.replace(/[^A-Z0-9]+/g, '-').toLowerCase()}`;
  if (!accountsMap.has(slugId)) {
    accountsMap.set(slugId, {
      id: slugId,
      name: clean || 'Conta',
      institution: clean || 'Banco',
      type: 'CONTA_CORRENTE',
      initialBalance: 0,
      color: '#6366F1',
    });
  }
  return slugId;
}

export function parseFinancyCsv(csvText: string): {
  accounts: BankAccount[];
  transactions: PersonalTransaction[];
} {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const accountsMap = new Map<string, BankAccount>();
  // Pre-register the 5 main accounts in order
  for (const preset of Object.values(ACCOUNT_PRESETS)) {
    accountsMap.set(preset.id, { ...preset, initialBalance: 0 });
  }

  const transactions: PersonalTransaction[] = [];
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('Data;Descricao;')) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (
      line.startsWith('Total Entradas;') ||
      line.startsWith('RESUMO FINANCEIRO;')
    ) {
      break;
    }

    const cols = line.split(';').map((c) => c.trim());
    if (cols.length < 8) continue;

    const [rawDate, desc, category, rawAccount, rawType, paymentMethod, rawStatus, rawVal, rawSubcat, rawNotes] = cols;
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(rawDate)) continue;

    const [dd, mm, yyyy] = rawDate.split('/');
    const isoDate = `${yyyy}-${mm}-${dd}`;
    const numericVal = parseFloat(rawVal.replace(/\./g, '').replace(',', '.'));
    if (Number.isNaN(numericVal)) continue;

    const absAmount = Math.abs(numericVal);
    const status: 'PAGO' | 'PENDENTE' =
      rawStatus.toLowerCase().includes('efetiv') || rawStatus.toLowerCase().includes('pag')
        ? 'PAGO'
        : 'PENDENTE';

    let type: PersonalTxType = 'DESPESA';
    let accountId = 'acc-nubank';
    let targetAccountId: string | undefined;

    if (rawType.toLowerCase().includes('receit')) {
      type = 'RECEITA';
      accountId = resolveAccountId(rawAccount, accountsMap);
    } else if (
      rawType.toLowerCase().includes('transfer') ||
      rawType.toLowerCase().includes('fatura') ||
      rawAccount.includes('->')
    ) {
      type = 'TRANSFERENCIA';
      const [fromRaw, toRaw] = rawAccount.split('->').map((s) => s.trim());
      accountId = resolveAccountId(fromRaw || 'Banpara', accountsMap);
      if (toRaw && toRaw.toLowerCase() !== 'destino') {
        targetAccountId = resolveAccountId(toRaw, accountsMap);
      }
    } else {
      type = 'DESPESA';
      accountId = resolveAccountId(rawAccount, accountsMap);
    }

    transactions.push({
      id: `financy-${i}-${isoDate}`,
      type,
      description: desc || category || 'Movimentação',
      category: category || 'Outros',
      ...(rawSubcat ? { subcategory: rawSubcat } : {}),
      amount: Number(absAmount.toFixed(2)),
      date: isoDate,
      accountId,
      targetAccountId,
      status,
      ...(paymentMethod ? { paymentMethod } : {}),
      ...(rawNotes ? { notes: rawNotes } : {}),
    });
  }

  return {
    accounts: Array.from(accountsMap.values()),
    transactions,
  };
}
