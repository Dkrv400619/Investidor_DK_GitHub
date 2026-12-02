import React, { useEffect, useState } from 'react';
import { X, Plus, CreditCard, Sparkles, Repeat, RefreshCw, Layers } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  computeOpportunityCost,
  generateCreditCardInstallments,
  generateScheduledTransactions,
  isInvestmentAccount,
  type BankAccount,
  type PersonalTransaction,
  type RecurrenceFrequency,
  type RecurrenceType,
} from '../../types/personalFinance';
import { formatBRL } from '../../utils/finance';
import { CurrencyInput } from '../ui/CurrencyInput';
import { AutocompleteInput, type AutocompleteOption } from '../ui/AutocompleteInput';

interface AddPersonalTxModalProps {
  open: boolean;
  accounts: BankAccount[];
  allCategories: string[];
  subcategoriesByCategory: Record<string, string[]>;
  descriptionOptions: AutocompleteOption[];
  txTemplateByDesc: Map<string, PersonalTransaction>;
  onClose: () => void;
  onAddSingle: (tx: Omit<PersonalTransaction, 'id'>) => void;
  onAddMultiple: (txs: Omit<PersonalTransaction, 'id'>[]) => void;
}

export const AddPersonalTxModal: React.FC<AddPersonalTxModalProps> = ({
  open,
  accounts,
  allCategories,
  subcategoriesByCategory,
  descriptionOptions,
  txTemplateByDesc,
  onClose,
  onAddSingle,
  onAddMultiple,
}) => {
  const [txType, setTxType] = useState<'DESPESA' | 'RECEITA' | 'TRANSFERENCIA'>('DESPESA');
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [subcategory, setSubcategory] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [targetAccountId, setTargetAccountId] = useState(
    accounts[1]?.id ?? accounts[0]?.id ?? ''
  );
  const [paymentMethod, setPaymentMethod] = useState('Conta / Débito');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('UNICA');
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>('MENSAL');
  const [repeatCount, setRepeatCount] = useState<number>(1);
  const [installments, setInstallments] = useState<number>(2);
  const [splitTotalAmount, setSplitTotalAmount] = useState<boolean>(true);
  const [status, setStatus] = useState<'PAGO' | 'PENDENTE'>('PAGO');
  const [notes, setNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');

  useEffect(() => {
    if (!open) return;
    setAmount(0);
    setDescription('');
    setSubcategory('');
    setNotes('');
    setTagsRaw('');
    setRecurrence('UNICA');
    setRecurrenceFrequency('MENSAL');
    setRepeatCount(1);
    setInstallments(2);
    setSplitTotalAmount(true);
    setDate(new Date().toISOString().slice(0, 10));
    if (!accountId && accounts[0]?.id) setAccountId(accounts[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const selectedAccount = accounts.find((a) => a.id === accountId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || amount <= 0 || !accountId) return;

    const parsedTags = tagsRaw
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t.toLowerCase() : `#${t.toLowerCase()}`));
    const tags = parsedTags.length > 0 ? Array.from(new Set(parsedTags)) : undefined;

    if (txType === 'TRANSFERENCIA') {
      const destId =
        targetAccountId && targetAccountId !== accountId
          ? targetAccountId
          : accounts.find((a) => a.id !== accountId)?.id;
      if (!destId) return;
      const destAcc = accounts.find((a) => a.id === destId);
      const isToInvest = isInvestmentAccount(destAcc);
      const resolvedTransferCat =
        category.trim() &&
        !category.trim().toLowerCase().includes('transfer')
          ? category.trim()
          : isToInvest
          ? 'Investimentos'
          : 'Transferência entre Contas';
      const baseTransfer: Omit<PersonalTransaction, 'id'> = {
        type: 'TRANSFERENCIA',
        description: description.trim() || 'Transferência entre contas',
        category: resolvedTransferCat,
        tags,
        notes: notes.trim() || undefined,
        paymentMethod: 'Transferência',
        amount,
        date,
        accountId,
        targetAccountId: destId,
        status,
        recurrence,
        recurrenceFrequency: recurrence === 'RECORRENTE' ? recurrenceFrequency : recurrence === 'FIXA_MENSAL' ? 'MENSAL' : undefined,
      };
      if (recurrence === 'FIXA_MENSAL' || recurrence === 'RECORRENTE') {
        const list = generateScheduledTransactions({
          baseTx: baseTransfer,
          recurrence,
          frequency: recurrenceFrequency,
          count: repeatCount,
        });
        if (list.length > 1) onAddMultiple(list);
        else onAddSingle(list[0]);
      } else {
        onAddSingle(baseTransfer);
      }
    } else if (txType === 'DESPESA' && paymentMethod === 'Cartão de Crédito' && recurrence === 'PARCELADA') {
      const closingDay = selectedAccount?.creditCard?.closingDay ?? 15;
      const dueDay = selectedAccount?.creditCard?.dueDay ?? 22;
      const totalForCard = splitTotalAmount ? amount : Number((amount * installments).toFixed(2));
      const list = generateCreditCardInstallments({
        description: description.trim(),
        totalAmount: totalForCard,
        installments,
        purchaseDate: date,
        closingDay,
        dueDay,
        accountId,
        category: category.trim() || 'Outros',
        subcategory: subcategory.trim() || undefined,
        tags,
        notes: notes.trim() || undefined,
      });
      onAddMultiple(list);
    } else if (recurrence === 'PARCELADA') {
      const list = generateScheduledTransactions({
        baseTx: {
          type: txType,
          description: description.trim(),
          category: category.trim() || 'Outros',
          subcategory: subcategory.trim() || undefined,
          tags,
          notes: notes.trim() || undefined,
          paymentMethod,
          amount,
          date,
          accountId,
          status,
        },
        recurrence: 'PARCELADA',
        count: installments,
        splitAmount: splitTotalAmount,
      });
      onAddMultiple(list);
    } else if (recurrence === 'FIXA_MENSAL' || recurrence === 'RECORRENTE') {
      const list = generateScheduledTransactions({
        baseTx: {
          type: txType,
          description: description.trim(),
          category: category.trim() || 'Outros',
          subcategory: subcategory.trim() || undefined,
          tags,
          notes: notes.trim() || undefined,
          paymentMethod,
          amount,
          date,
          accountId,
          status,
        },
        recurrence,
        frequency: recurrenceFrequency,
        count: repeatCount,
      });
      if (list.length > 1) onAddMultiple(list);
      else onAddSingle(list[0]);
    } else if (txType === 'DESPESA' && paymentMethod === 'Cartão de Crédito') {
      const closingDay = selectedAccount?.creditCard?.closingDay ?? 15;
      const dueDay = selectedAccount?.creditCard?.dueDay ?? 22;
      const list = generateCreditCardInstallments({
        description: description.trim(),
        totalAmount: amount,
        installments: 1,
        purchaseDate: date,
        closingDay,
        dueDay,
        accountId,
        category: category.trim() || 'Outros',
        subcategory: subcategory.trim() || undefined,
        tags,
        notes: notes.trim() || undefined,
      });
      onAddMultiple(list);
    } else {
      onAddSingle({
        type: txType,
        description: description.trim(),
        category: category.trim() || 'Outros',
        subcategory: subcategory.trim() || undefined,
        tags,
        notes: notes.trim() || undefined,
        paymentMethod,
        amount,
        date,
        accountId,
        status,
        recurrence: 'UNICA',
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-5 sm:p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center">
              <Plus className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Nova Transação
              </h3>
              <p className="text-[11px] text-slate-400">
                Digite o valor no padrão brasileiro (ex: 1.250,90)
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

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
            <button
              type="button"
              onClick={() => {
                setTxType('DESPESA');
                setCategory(EXPENSE_CATEGORIES[0]);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                txType === 'DESPESA'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Despesa
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('RECEITA');
                setCategory(INCOME_CATEGORIES[0]);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                txType === 'RECEITA'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Receita
            </button>
            <button
              type="button"
              onClick={() => {
                setTxType('TRANSFERENCIA');
                setCategory('Transferência entre Contas');
                setSubcategory('');
                if (!targetAccountId || targetAccountId === accountId) {
                  const other = accounts.find((a) => a.id !== accountId);
                  if (other) setTargetAccountId(other.id);
                }
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all ${
                txType === 'TRANSFERENCIA'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Transferência
            </button>
          </div>

          {/* Highlighted BRL Currency Input */}
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Valor (R$) *</label>
            <CurrencyInput
              autoFocus
              required
              value={amount}
              onChange={setAmount}
              placeholder="0,00"
              className={`py-3 rounded-xl text-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] focus:outline-none focus:border-violet-500 ${
                txType === 'RECEITA' ? 'text-emerald-500' : 'text-rose-500'
              }`}
            />
          </div>

          {/* Description with Smart Autocomplete */}
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Descrição *</label>
            <AutocompleteInput
              required
              value={description}
              onChange={setDescription}
              onSelectOption={(opt) => {
                const tpl = txTemplateByDesc.get(opt.value.trim().toLowerCase());
                if (tpl) {
                  setTxType(tpl.type === 'RECEITA' ? 'RECEITA' : 'DESPESA');
                  setCategory(tpl.category);
                  setSubcategory(tpl.subcategory ?? '');
                  setAccountId(tpl.accountId);
                  if (tpl.paymentMethod) setPaymentMethod(tpl.paymentMethod);
                  if (tpl.recurrence) setRecurrence(tpl.recurrence);
                  if (tpl.recurrenceFrequency) setRecurrenceFrequency(tpl.recurrenceFrequency);
                }
              }}
              options={descriptionOptions}
              placeholder="Ex: Cafe da manhã, 99, Supermercado..."
              emptyHint="Nova descrição — digite normalmente"
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>

          {/* Category + Subcategory */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
              <AutocompleteInput
                value={category}
                onChange={(val) => {
                  setCategory(val);
                  if (subcategory && !(subcategoriesByCategory[val] ?? []).includes(subcategory)) {
                    setSubcategory('');
                  }
                }}
                options={allCategories}
                placeholder="Categoria"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Subcategoria</label>
              <AutocompleteInput
                value={subcategory}
                onChange={setSubcategory}
                options={subcategoriesByCategory[category] ?? []}
                placeholder="Opcional..."
                emptyHint="Digite para criar nova"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Date + Account + Payment / Target Account */}
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {txType === 'TRANSFERENCIA' ? 'Conta Origem' : 'Conta'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            {txType === 'TRANSFERENCIA' ? (
              <div>
                <label className="block text-[11px] text-blue-500 font-semibold mb-1">
                  Conta Destino
                </label>
                <select
                  value={targetAccountId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setTargetAccountId(nextId);
                    const nextAcc = accounts.find((a) => a.id === nextId);
                    if (isInvestmentAccount(nextAcc)) {
                      setCategory('Investimentos');
                    } else if (category === 'Investimentos') {
                      setCategory('Transferência entre Contas');
                    }
                  }}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-blue-500/40 text-slate-900 dark:text-white"
                >
                  {accounts
                    .filter((a) => a.id !== accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Pagamento</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="Conta / Débito">Conta / Débito</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                  <option value="Pix">Pix</option>
                  <option value="Dinheiro">Dinheiro</option>
                </select>
              </div>
            )}
          </div>

          {/* Recorrência: Única / Fixa Mensal / Recorrente / Parcelada */}
          <div className="space-y-2">
            <label className="block text-[11px] text-slate-400">Repetição / Condição</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              {(
                [
                  { id: 'UNICA', label: 'Única', Icon: null },
                  { id: 'FIXA_MENSAL', label: 'Fixa Mensal', Icon: Repeat },
                  { id: 'RECORRENTE', label: 'Recorrente', Icon: RefreshCw },
                  { id: 'PARCELADA', label: 'Parcelada', Icon: Layers },
                ] as const
              ).map(({ id, label, Icon }) => {
                const disabled = id === 'PARCELADA' && txType === 'TRANSFERENCIA';
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setRecurrence(id);
                      if (id === 'FIXA_MENSAL' && repeatCount === 1) setRepeatCount(12);
                      if (id === 'RECORRENTE' && repeatCount === 1) setRepeatCount(6);
                      if (id === 'PARCELADA' && installments < 2) setInstallments(2);
                    }}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all disabled:opacity-35 ${
                      recurrence === id
                        ? id === 'FIXA_MENSAL'
                          ? 'bg-sky-600 text-white shadow-xs'
                          : id === 'RECORRENTE'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : id === 'PARCELADA'
                          ? 'bg-violet-600 text-white shadow-xs'
                          : 'bg-slate-700 text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {Icon && <Icon className="h-3 w-3 shrink-0" />}
                    {label}
                  </button>
                );
              })}
            </div>

            {recurrence === 'FIXA_MENSAL' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-500/25">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  <Repeat className="h-3.5 w-3.5" /> Repetir mensalmente:
                </span>
                <div className="flex items-center gap-1">
                  {[
                    { n: 1, label: 'Só este mês' },
                    { n: 3, label: '3m' },
                    { n: 6, label: '6m' },
                    { n: 12, label: '12m' },
                  ].map((opt) => (
                    <button
                      key={opt.n}
                      type="button"
                      onClick={() => setRepeatCount(opt.n)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                        repeatCount === opt.n
                          ? 'bg-sky-600 text-white'
                          : 'bg-white dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2536]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {recurrence === 'RECORRENTE' && (
              <div className="grid grid-cols-2 gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25">
                <div>
                  <label className="block text-[10px] text-amber-600 dark:text-amber-400 font-semibold mb-1">
                    Frequência
                  </label>
                  <select
                    value={recurrenceFrequency}
                    onChange={(e) => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                    className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white text-[11px] font-semibold"
                  >
                    <option value="SEMANAL">Semanal (7 dias)</option>
                    <option value="QUINZENAL">Quinzenal (15 dias)</option>
                    <option value="MENSAL">Mensal</option>
                    <option value="ANUAL">Anual</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-amber-600 dark:text-amber-400 font-semibold mb-1">
                    Ocorrências
                  </label>
                  <select
                    value={repeatCount}
                    onChange={(e) => setRepeatCount(Number(e.target.value))}
                    className="w-full px-2 py-1 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] font-mono-num text-slate-900 dark:text-white text-[11px] font-semibold"
                  >
                    {[1, 2, 3, 4, 6, 12, 24].map((n) => (
                      <option key={n} value={n}>
                        {n === 1 ? '1x (só marcar)' : `${n}x lançamentos`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {recurrence === 'PARCELADA' && txType !== 'TRANSFERENCIA' && (
              <div className="space-y-2 px-3 py-2.5 rounded-xl bg-violet-500/10 border border-violet-500/25">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-violet-500 shrink-0" />
                    <span className="font-semibold text-violet-500">Parcelas:</span>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(Number(e.target.value))}
                      className="px-2 py-1 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] font-mono-num font-bold text-slate-900 dark:text-white"
                    >
                      {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 24, 36, 48].map((n) => (
                        <option key={n} value={n}>
                          {n}x{' '}
                          {amount > 0
                            ? `(${formatBRL(splitTotalAmount ? amount / n : amount)}/mês)`
                            : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="inline-flex rounded-lg bg-white dark:bg-[#0B0E14] p-0.5 border border-slate-200 dark:border-[#1E2536] text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setSplitTotalAmount(true)}
                      className={`px-2 py-0.5 rounded ${
                        splitTotalAmount ? 'bg-violet-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      Valor Total
                    </button>
                    <button
                      type="button"
                      onClick={() => setSplitTotalAmount(false)}
                      className={`px-2 py-0.5 rounded ${
                        !splitTotalAmount ? 'bg-violet-600 text-white' : 'text-slate-500'
                      }`}
                    >
                      Por Parcela
                    </button>
                  </div>
                </div>
                {paymentMethod === 'Cartão de Crédito' && (
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <CreditCard className="h-3 w-3 text-violet-400" />
                    Fatura fecha dia {selectedAccount?.creditCard?.closingDay ?? 15} · Vence dia{' '}
                    {selectedAccount?.creditCard?.dueDay ?? 22}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Status (hidden only when Credit Card auto-computes invoice status) */}
          {!(txType === 'DESPESA' && paymentMethod === 'Cartão de Crédito' && recurrence === 'PARCELADA') && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PAGO' | 'PENDENTE')}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="PAGO">Efetivada (Pago)</option>
                <option value="PENDENTE">Prevista (Pendente)</option>
              </select>
            </div>
          )}

          {/* Notes + Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Observação</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes opcionais..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tags (#ferias2026)</label>
              <input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="#viagem #casa"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500 font-medium"
              />
            </div>
          </div>

          {/* Ponte Gasto vs. Patrimônio */}
          {txType === 'DESPESA' && amount >= 20 && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300 flex items-start gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                <strong>Ponte Gasto vs. Patrimônio:</strong>{' '}
                {recurrence === 'PARCELADA' && installments > 1
                  ? `parcela de ${formatBRL(splitTotalAmount ? amount / installments : amount)}/mês por 10 anos equivale a ${formatBRL(computeOpportunityCost(splitTotalAmount ? amount / installments : amount, 10, 0.008))}`
                  : `manter ${formatBRL(amount)}/mês por 10 anos equivale a deixar de acumular ${formatBRL(computeOpportunityCost(amount, 10, 0.008))}`}{' '}
                (a 0,8% a.m.).
              </span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2536]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!description.trim() || amount <= 0}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-semibold disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              {recurrence === 'PARCELADA'
                ? `Agendar ${installments} Parcelas`
                : recurrence === 'FIXA_MENSAL' && repeatCount > 1
                ? `Salvar Fixa (${repeatCount} meses)`
                : recurrence === 'RECORRENTE' && repeatCount > 1
                ? `Agendar ${repeatCount}x Recorrente`
                : 'Salvar Transação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
