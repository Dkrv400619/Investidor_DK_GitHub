import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Trash2,
  CheckCircle2,
  CheckSquare,
  Square,
  AlertCircle,
  Columns3,
  Eye,
} from 'lucide-react';
import type {
  BankAccount,
  PersonalTransaction,
  PersonalTxType,
} from '../../types/personalFinance';
import { formatBRL } from '../../utils/finance';
import { getCategoryVisual } from '../../utils/categoryVisuals';

export type CsvColumnRole =
  | 'ignore'
  | 'date'
  | 'description'
  | 'amount'
  | 'type'
  | 'category'
  | 'subcategory'
  | 'account'
  | 'paymentMethod'
  | 'status'
  | 'notes'
  | 'tags';

const ROLE_OPTIONS: { value: CsvColumnRole; label: string }[] = [
  { value: 'date', label: 'Data' },
  { value: 'description', label: 'Descrição' },
  { value: 'amount', label: 'Valor (R$)' },
  { value: 'type', label: 'Tipo (Desp/Rec/Transf)' },
  { value: 'category', label: 'Categoria' },
  { value: 'subcategory', label: 'Subcategoria' },
  { value: 'account', label: 'Conta' },
  { value: 'paymentMethod', label: 'Forma Pagamento' },
  { value: 'status', label: 'Status (Pago/Pend)' },
  { value: 'notes', label: 'Observação' },
  { value: 'tags', label: 'Tags (#)' },
  { value: 'ignore', label: '✕ Ignorar / Excluir' },
];

interface CsvImportModalProps {
  open: boolean;
  accounts: BankAccount[];
  onClose: () => void;
  onConfirmImport: (
    txs: Omit<PersonalTransaction, 'id'>[],
    mode: 'append' | 'replace'
  ) => void;
}

function detectDelimiter(sample: string): ';' | ',' | '\t' {
  const firstLines = sample.split(/\r?\n/).slice(0, 5).join('\n');
  const semis = (firstLines.match(/;/g) ?? []).length;
  const commas = (firstLines.match(/,/g) ?? []).length;
  const tabs = (firstLines.match(/\t/g) ?? []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis >= commas) return ';';
  return ',';
}

function splitCsvLine(line: string, delim: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function guessRole(header: string): CsvColumnRole {
  const h = header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (/^data$|date|vencimento|dia/.test(h)) return 'date';
  if (/descri|histor|titulo|estabelec|memo|nome/.test(h)) return 'description';
  if (/valor|amount|quantia|preco|total/.test(h)) return 'amount';
  if (/subcat/.test(h)) return 'subcategory';
  if (/categ/.test(h)) return 'category';
  if (/despesa ou receita|tipo|natureza|type/.test(h)) return 'type';
  if (/conta|banco|account|carteira/.test(h)) return 'account';
  if (/pagament|forma|metodo|payment/.test(h)) return 'paymentMethod';
  if (/status|situac|estado/.test(h)) return 'status';
  if (/observ|nota|detalh|note/.test(h)) return 'notes';
  if (/tag/.test(h)) return 'tags';
  return 'ignore';
}

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim().split(' ')[0];
  // DD/MM/YYYY or DD-MM-YYYY
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  // YYYY-MM-DD or YYYY/MM/DD
  m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (m) {
    return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  // DD/MM/YY
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
  if (m) {
    return `20${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return null;
}

function parseFlexibleAmount(raw: string): number | null {
  const cleaned = raw.replace(/[R$\s]/g, '').trim();
  if (!cleaned) return null;
  // If contains both . and , -> assume BR format 1.234,56 if comma is after dot
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }
  const num = parseFloat(normalized);
  return Number.isNaN(num) ? null : num;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({
  open,
  accounts,
  onClose,
  onConfirmImport,
}) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [delimiter, setDelimiter] = useState<';' | ',' | '\t'>(';');
  const [hasHeader, setHasHeader] = useState(true);
  const [columnRoles, setColumnRoles] = useState<CsvColumnRole[]>([]);
  const [defaultAccountId, setDefaultAccountId] = useState(accounts[0]?.id ?? '');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [excludedRows, setExcludedRows] = useState<Set<number>>(new Set());

  const loadRawCsv = (text: string, name?: string) => {
    const cleaned = text.replace(/^\uFEFF/, '');
    const det = detectDelimiter(cleaned);
    setRawText(cleaned);
    setDelimiter(det);
    setFileName(name ?? null);
    setExcludedRows(new Set());

    const lines = cleaned
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      const firstCols = splitCsvLine(lines[0], det);
      setColumnRoles(firstCols.map((c) => guessRole(c)));
    } else {
      setColumnRoles([]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      loadRawCsv(String(reader.result ?? ''), file.name);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const { headers, dataRows } = useMemo(() => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return { headers: [] as string[], dataRows: [] as string[][] };

    const parsed = lines.map((l) => splitCsvLine(l, delimiter));
    if (hasHeader) {
      return { headers: parsed[0], dataRows: parsed.slice(1) };
    }
    const maxCols = Math.max(...parsed.map((r) => r.length));
    return {
      headers: Array.from({ length: maxCols }, (_, i) => `Coluna ${i + 1}`),
      dataRows: parsed,
    };
  }, [rawText, delimiter, hasHeader]);

  // Keep columnRoles length in sync with headers
  const effectiveRoles = useMemo(() => {
    if (columnRoles.length === headers.length) return columnRoles;
    return headers.map((h, i) => columnRoles[i] ?? guessRole(h));
  }, [headers, columnRoles]);

  const updateColumnRole = (idx: number, role: CsvColumnRole) => {
    setColumnRoles(() => {
      const next = [...effectiveRoles];
      next[idx] = role;
      return next;
    });
  };

  const resolveAccountIdByName = (rawName?: string): string => {
    if (!rawName) return defaultAccountId || accounts[0]?.id || '';
    const clean = rawName.trim().toLowerCase();
    const match = accounts.find(
      (a) =>
        a.name.toLowerCase() === clean ||
        a.name.toLowerCase().includes(clean) ||
        clean.includes(a.name.toLowerCase())
    );
    return match?.id ?? defaultAccountId ?? accounts[0]?.id ?? '';
  };

  // Build live preview transactions from mapped columns
  const previewItems = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const items: { rowIdx: number; tx: Omit<PersonalTransaction, 'id'> }[] = [];

    for (let r = 0; r < dataRows.length; r++) {
      const cols = dataRows[r];
      const getVal = (role: CsvColumnRole) => {
        const idx = effectiveRoles.indexOf(role);
        return idx >= 0 ? (cols[idx] ?? '').trim() : '';
      };

      const rawAmount = getVal('amount');
      const numAmount = parseFlexibleAmount(rawAmount);
      if (numAmount === null) continue;

      const rawDate = getVal('date');
      const isoDate = (rawDate ? parseFlexibleDate(rawDate) : null) ?? todayIso;
      const desc = getVal('description') || getVal('category') || 'Lançamento CSV';
      const rawType = getVal('type').toLowerCase();
      const rawCat = getVal('category');
      const rawSub = getVal('subcategory');
      const rawAcc = getVal('account');
      const rawPay = getVal('paymentMethod');
      const rawStatus = getVal('status').toLowerCase();
      const rawNotes = getVal('notes');
      const rawTags = getVal('tags');

      let type: PersonalTxType = 'DESPESA';
      let accountId = resolveAccountIdByName(rawAcc);
      let targetAccountId: string | undefined;

      if (
        rawType.includes('transfer') ||
        rawType.includes('fatura') ||
        rawAcc.includes('->') ||
        desc.includes('➔')
      ) {
        type = 'TRANSFERENCIA';
        if (rawAcc.includes('->')) {
          const [fromRaw, toRaw] = rawAcc.split('->').map((s) => s.trim());
          accountId = resolveAccountIdByName(fromRaw);
          if (toRaw && toRaw.toLowerCase() !== 'destino') {
            targetAccountId = resolveAccountIdByName(toRaw);
          }
        } else if (desc.includes('➔')) {
          const afterColon = desc.includes(':') ? desc.split(':')[1] : desc;
          const [fromRaw, toRaw] = afterColon.split('➔').map((s) => s.trim());
          accountId = resolveAccountIdByName(fromRaw);
          targetAccountId = resolveAccountIdByName(toRaw);
        }
      } else if (rawType.includes('receit') || (!rawType && numAmount > 0)) {
        type = 'RECEITA';
      } else {
        type = 'DESPESA';
      }

      const status: 'PAGO' | 'PENDENTE' =
        rawStatus.includes('prev') || rawStatus.includes('pend') ? 'PENDENTE' : 'PAGO';

      const parsedTags = rawTags
        ? Array.from(
            new Set(
              rawTags
                .split(/[\s,]+/)
                .map((t) => t.trim())
                .filter(Boolean)
                .map((t) => (t.startsWith('#') ? t.toLowerCase() : `#${t.toLowerCase()}`))
            )
          )
        : undefined;

      items.push({
        rowIdx: r,
        tx: {
          type,
          description: desc,
          category: rawCat || (type === 'TRANSFERENCIA' ? 'Transferência entre Contas' : 'Outros'),
          subcategory: rawSub || undefined,
          tags: parsedTags && parsedTags.length > 0 ? parsedTags : undefined,
          amount: Number(Math.abs(numAmount).toFixed(2)),
          date: isoDate,
          accountId,
          targetAccountId,
          paymentMethod: rawPay || (type === 'TRANSFERENCIA' ? 'Transferência' : 'Conta / Débito'),
          notes: rawNotes || undefined,
          status,
        },
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataRows, effectiveRoles, defaultAccountId, accounts]);

  const selectedItems = useMemo(
    () => previewItems.filter((it) => !excludedRows.has(it.rowIdx)),
    [previewItems, excludedRows]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;
    for (const { tx } of selectedItems) {
      if (tx.type === 'RECEITA') income += tx.amount;
      else if (tx.type === 'DESPESA') expense += tx.amount;
      else transfers += tx.amount;
    }
    return { income, expense, transfers };
  }, [selectedItems]);

  if (!open) return null;

  const hasAmountMapped = effectiveRoles.includes('amount');
  const allSelected = previewItems.length > 0 && excludedRows.size === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2536] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Importador Inteligente de CSV (Mapeamento de Colunas + Preview)
              </h3>
              <p className="text-[11px] text-slate-400">
                Escolha o papel de cada coluna, exclua colunas indesejadas e revise tudo antes de salvar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* STEP 1: Upload or Paste CSV */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-[#1E2536] hover:border-emerald-500 cursor-pointer transition-colors bg-slate-50/50 dark:bg-[#0B0E14]/50">
              <Upload className="h-6 w-6 text-emerald-500" />
              <span className="font-bold text-slate-800 dark:text-slate-200 text-center">
                {fileName ? `Arquivo: ${fileName}` : 'Selecionar arquivo .CSV'}
              </span>
              <span className="text-[10px] text-slate-400 text-center">
                Nubank, Inter, Financy, Excel, etc.
              </span>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <div className="lg:col-span-2 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Ou cole o texto CSV diretamente abaixo:
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={delimiter}
                    onChange={(e) => setDelimiter(e.target.value as ';' | ',' | '\t')}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <option value=";">Separador: Ponto e vírgula (;)</option>
                    <option value=",">Separador: Vírgula (,)</option>
                    <option value="&#9;">Separador: Tab (TAB)</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasHeader}
                      onChange={(e) => setHasHeader(e.target.checked)}
                      className="accent-violet-600"
                    />
                    1ª linha é cabeçalho
                  </label>
                </div>
              </div>
              <textarea
                rows={3}
                value={rawText}
                onChange={(e) => loadRawCsv(e.target.value)}
                placeholder="Descrição;Valor;Tipo;Categoria;Subcategoria;Data;Observação&#10;Supermercado;-150,00;Despesa;Alimentação;Supermercado;01/12/2026;Compras"
                className="w-full px-3 py-2 rounded-xl font-mono-num text-[11px] bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          {/* STEP 2: Column Mapper */}
          {headers.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Columns3 className="h-4 w-4 text-violet-500" />
                  1. Mapear ou Excluir Colunas ({headers.length} detectadas)
                </h4>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] text-slate-400">Conta padrão:</span>
                  <select
                    value={defaultAccountId}
                    onChange={(e) => setDefaultAccountId(e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-900 dark:text-white"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value as 'append' | 'replace')}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-900 dark:text-white"
                  >
                    <option value="append">Adicionar às transações atuais</option>
                    <option value="replace">Substituir todas as transações</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {headers.map((header, idx) => {
                  const role = effectiveRoles[idx] ?? 'ignore';
                  const isIgnored = role === 'ignore';
                  const sampleVal = dataRows[0]?.[idx] ?? '—';
                  return (
                    <div
                      key={`${header}-${idx}`}
                      className={`p-2.5 rounded-xl border transition-all space-y-1.5 ${
                        isIgnored
                          ? 'bg-slate-100/60 dark:bg-[#0B0E14]/50 border-slate-200/60 dark:border-[#1E2536]/60 opacity-60'
                          : 'bg-slate-50 dark:bg-[#0E121B] border-violet-500/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate text-[11px]">
                          {header || `Coluna ${idx + 1}`}
                        </span>
                        {!isIgnored && (
                          <button
                            type="button"
                            onClick={() => updateColumnRole(idx, 'ignore')}
                            title="Excluir / Ignorar esta coluna"
                            className="p-0.5 rounded text-slate-400 hover:text-rose-500 shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <select
                        value={role}
                        onChange={(e) => updateColumnRole(idx, e.target.value as CsvColumnRole)}
                        className={`w-full px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                          isIgnored
                            ? 'bg-white dark:bg-[#131722] border-slate-200 dark:border-[#1E2536] text-slate-400'
                            : 'bg-violet-600 text-white border-violet-500'
                        }`}
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option
                            key={opt.value}
                            value={opt.value}
                            className="bg-white dark:bg-[#131722] text-slate-900 dark:text-white"
                          >
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <p className="text-[10px] text-slate-400 truncate" title={sampleVal}>
                        Ex: {sampleVal || '(vazio)'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {!hasAmountMapped && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  Selecione qual coluna representa o <strong>Valor (R$)</strong> para gerar o preview.
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Interactive Transaction Preview */}
          {previewItems.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Eye className="h-4 w-4 text-emerald-500" />
                  2. Preview das Transações ({selectedItems.length} de {previewItems.length} selecionadas)
                </h4>
                <div className="flex items-center gap-3 font-mono-num text-[11px] flex-wrap">
                  <span className="text-emerald-500 font-bold">
                    Entradas: +{formatBRL(summary.income)}
                  </span>
                  <span className="text-rose-500 font-bold">
                    Saídas: -{formatBRL(summary.expense)}
                  </span>
                  {summary.transfers > 0 && (
                    <span className="text-blue-500 font-bold">
                      Transf.: {formatBRL(summary.transfers)}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1E2536] overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-[#0E121B] text-[10px] uppercase text-slate-500 border-b border-slate-200 dark:border-[#1E2536]">
                      <tr>
                        <th className="py-2 px-3 w-8">
                          <button
                            type="button"
                            onClick={() => {
                              if (allSelected) {
                                setExcludedRows(new Set(previewItems.map((i) => i.rowIdx)));
                              } else {
                                setExcludedRows(new Set());
                              }
                            }}
                            className="text-slate-400 hover:text-violet-500"
                          >
                            {allSelected ? (
                              <CheckSquare className="h-3.5 w-3.5 text-violet-500" />
                            ) : (
                              <Square className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </th>
                        <th className="py-2 px-2">Data</th>
                        <th className="py-2 px-2">Descrição</th>
                        <th className="py-2 px-2">Categoria / Sub</th>
                        <th className="py-2 px-2">Conta</th>
                        <th className="py-2 px-2">Tipo</th>
                        <th className="py-2 px-3 text-right">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/60">
                      {previewItems.slice(0, 150).map(({ rowIdx, tx }) => {
                        const isIncluded = !excludedRows.has(rowIdx);
                        const catVis = getCategoryVisual(tx.category);
                        const accName =
                          accounts.find((a) => a.id === tx.accountId)?.name ?? 'Conta';
                        const dstName = tx.targetAccountId
                          ? accounts.find((a) => a.id === tx.targetAccountId)?.name
                          : null;
                        return (
                          <tr
                            key={rowIdx}
                            onClick={() => {
                              setExcludedRows((prev) => {
                                const next = new Set(prev);
                                if (next.has(rowIdx)) next.delete(rowIdx);
                                else next.add(rowIdx);
                                return next;
                              });
                            }}
                            className={`cursor-pointer transition-colors ${
                              isIncluded
                                ? 'hover:bg-slate-50 dark:hover:bg-[#181E2E]'
                                : 'opacity-40 line-through bg-slate-100/40 dark:bg-[#0B0E14]/40'
                            }`}
                          >
                            <td className="py-2 px-3">
                              {isIncluded ? (
                                <CheckSquare className="h-3.5 w-3.5 text-violet-500" />
                              ) : (
                                <Square className="h-3.5 w-3.5 text-slate-400" />
                              )}
                            </td>
                            <td className="py-2 px-2 font-mono-num text-slate-500 whitespace-nowrap">
                              {tx.date}
                            </td>
                            <td className="py-2 px-2 font-semibold text-slate-900 dark:text-white max-w-[200px] truncate">
                              {tx.description}
                              {tx.notes && (
                                <span className="block text-[9px] font-normal italic text-slate-400 truncate">
                                  {tx.notes}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 rounded font-semibold text-[10px]"
                                style={{
                                  backgroundColor: `${catVis.color}18`,
                                  color: catVis.color,
                                }}
                              >
                                {tx.category}
                                {tx.subcategory ? ` › ${tx.subcategory}` : ''}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-slate-500 whitespace-nowrap">
                              {dstName ? `${accName} → ${dstName}` : accName}
                            </td>
                            <td className="py-2 px-2 whitespace-nowrap">
                              <span
                                className={`text-[10px] font-bold ${
                                  tx.type === 'RECEITA'
                                    ? 'text-emerald-500'
                                    : tx.type === 'TRANSFERENCIA'
                                    ? 'text-blue-500'
                                    : 'text-rose-500'
                                }`}
                              >
                                {tx.type === 'RECEITA'
                                  ? 'Receita'
                                  : tx.type === 'TRANSFERENCIA'
                                  ? 'Transf.'
                                  : 'Despesa'}
                              </span>
                            </td>
                            <td
                              className={`py-2 px-3 text-right font-mono-num font-bold whitespace-nowrap ${
                                tx.type === 'RECEITA'
                                  ? 'text-emerald-500'
                                  : tx.type === 'TRANSFERENCIA'
                                  ? 'text-blue-500'
                                  : 'text-rose-500'
                              }`}
                            >
                              {tx.type === 'RECEITA' ? '+' : tx.type === 'DESPESA' ? '-' : ''}
                              {formatBRL(tx.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {previewItems.length > 150 && (
                  <p className="px-3 py-1.5 text-[10px] text-slate-400 bg-slate-50 dark:bg-[#0E121B] border-t border-slate-200 dark:border-[#1E2536]">
                    Exibindo as primeiras 150 linhas no preview (todas as {selectedItems.length} selecionadas serão importadas).
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-[#1E2536] flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#0E121B]">
          <span className="text-[11px] text-slate-400">
            {selectedItems.length > 0
              ? `Pronto para importar ${selectedItems.length} transação(ões) (${
                  importMode === 'append' ? 'somando às atuais' : 'substituindo as atuais'
                }).`
              : 'Carregue ou cole um CSV para começar.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={() => {
                onConfirmImport(
                  selectedItems.map((i) => i.tx),
                  importMode
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" /> Importar {selectedItems.length} Transações
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
