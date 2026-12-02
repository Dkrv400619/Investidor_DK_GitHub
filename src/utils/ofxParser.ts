import type { PersonalTransaction } from '../types/personalFinance';

function guessCategoryFromMemo(memo: string): { category: string; subcategory?: string } {
  const m = memo.toLowerCase();
  if (/uber|99|posto|combust|shell|ipiranga|passagem/.test(m)) {
    return {
      category: 'Transporte',
      subcategory: /uber|99/.test(m) ? 'Uber / 99' : /posto|combust/.test(m) ? 'Combustível' : undefined,
    };
  }
  if (/supermerc|atacad|padaria|restaur|ifood|lanche|pizza|cafe|açaí|sorvete/.test(m)) {
    return {
      category: 'Alimentação',
      subcategory: /supermerc|atacad/.test(m)
        ? 'Supermercado'
        : /ifood/.test(m)
        ? 'Delivery'
        : /padaria|cafe/.test(m)
        ? 'Padaria'
        : 'Restaurante',
    };
  }
  if (/farmac|drogaria|drogasil|raia|hospital|clinic|exame/.test(m)) {
    return { category: 'Saúde', subcategory: 'Farmácia' };
  }
  if (/netflix|spotify|youtube|google|prime|amazon|apple|assinat/.test(m)) {
    return { category: 'Assinaturas' };
  }
  if (/equatorial|energia|enel|aluguel|condomin|internet|vivo|claro|tim/.test(m)) {
    return { category: 'Moradia' };
  }
  if (/magalu|mercado livre|shopee|amazon|loja|compra/.test(m)) {
    return { category: 'Compras' };
  }
  if (/salário|salario|pagamento gov|provento/.test(m)) {
    return { category: 'Salário' };
  }
  return { category: 'Outros' };
}

/**
 * Parser de extratos bancários e de cartão no padrão OFX (Nubank, Inter, Itaú, BB, Banpará, etc.)
 */
export function parseOfxStatement(
  ofxText: string,
  accountId: string,
  paymentMethod = 'Conta / Débito'
): Omit<PersonalTransaction, 'id'>[] {
  const blocks = ofxText.match(/<STMTTRN>[\s\S]*?(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>))/gi) ?? [];
  const results: Omit<PersonalTransaction, 'id'>[] = [];

  for (const block of blocks) {
    const dtMatch = block.match(/<DTPOSTED>(\d{8})/i);
    const amtMatch = block.match(/<TRNAMT>([-+]?\d+(?:[.,]\d+)?)/i);
    const memoMatch =
      block.match(/<MEMO>([^<\r\n]+)/i) ?? block.match(/<NAME>([^<\r\n]+)/i);

    if (!dtMatch || !amtMatch) continue;

    const rawDate = dtMatch[1];
    const isoDate = `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
    const numAmt = parseFloat(amtMatch[1].replace(',', '.'));
    if (Number.isNaN(numAmt) || numAmt === 0) continue;

    const desc = (memoMatch?.[1] ?? 'Lançamento OFX').trim();
    const isIncome = numAmt > 0;
    const guessed = guessCategoryFromMemo(desc);

    results.push({
      type: isIncome ? 'RECEITA' : 'DESPESA',
      description: desc,
      category: isIncome && guessed.category === 'Outros' ? 'Salário' : guessed.category,
      subcategory: guessed.subcategory,
      amount: Number(Math.abs(numAmt).toFixed(2)),
      date: isoDate,
      accountId,
      paymentMethod,
      notes: 'Importado via OFX',
      status: 'PAGO',
    });
  }

  return results;
}
