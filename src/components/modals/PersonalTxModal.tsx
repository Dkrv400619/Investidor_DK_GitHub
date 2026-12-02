import React, { useEffect, useState } from 'react';
import { X, Save, Trash2, Sparkles, Repeat, RefreshCw, Layers } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SUBCATEGORIES_BY_CATEGORY,
  computeOpportunityCost,
  isInvestmentAccount,
  type BankAccount,
  type PersonalTransaction,
  type PersonalTxType,
  type RecurrenceFrequency,
  type RecurrenceType,
} from '../../types/personalFinance';
import { formatBRL } from '../../utils/finance';
import { useDialog } from '../ui/DialogProvider';
import { AutocompleteInput } from '../ui/AutocompleteInput';
import { CurrencyInput } from '../ui/CurrencyInput';

interface PersonalTxModalProps {
  tx: PersonalTransaction | null;
  accounts: BankAccount[];
  allCategories: string[];
  subcategoriesByCategory?: Record<string, string[]>;
  onClose: () => void;
  onSave: (updated: PersonalTransaction) => void;
  onDelete: (id: string) => void;
}

export const PersonalTxModal: React.FC<PersonalTxModalProps> = ({
  tx,
  accounts,
  allCategories,
  subcategoriesByCategory,
  onClose,
  onSave,
  onDelete,
}) => {
  const { confirm } = useDialog();
  const [txType, setTxType] = useState<PersonalTxType>('DESPESA');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [accountId, setAccountId] = useState('');
  const [targetAccountId, setTargetAccountId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [status, setStatus] = useState<'PAGO' | 'PENDENTE'>('PAGO');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('UNICA');
  const [recurrenceFrequency, setRecurrenceFrequency] = useState<RecurrenceFrequency>('MENSAL');
  const [installmentInfo, setInstallmentInfo] = useState('');

  useEffect(() => {
    if (!tx) return;
    setTxType(tx.type);
    setDescription(tx.description);
    setAmount(tx.amount);
    setDate(tx.date);
    setCategory(tx.category);
    setSubcategory(tx.subcategory ?? '');
    setAccountId(tx.accountId);
    const fallbackTarget =
      accounts.find((a) => a.id !== tx.accountId)?.id ?? accounts[0]?.id ?? '';
    setTargetAccountId(tx.targetAccountId ?? fallbackTarget);
    setPaymentMethod(tx.paymentMethod ?? 'Conta / Débito');
    setNotes(tx.notes ?? '');
    setTagsRaw((tx.tags ?? []).join(' '));
    setStatus(tx.status);
    setRecurrence(tx.recurrence ?? (tx.installmentInfo ? 'PARCELADA' : 'UNICA'));
    setRecurrenceFrequency(tx.recurrenceFrequency ?? 'MENSAL');
    setInstallmentInfo(tx.installmentInfo ?? '');
  }, [tx, accounts]);

  if (!tx) return null;

  const handleChangeType = (next: 'DESPESA' | 'RECEITA' | 'TRANSFERENCIA') => {
    setTxType(next);
    if (next === 'TRANSFERENCIA') {
      setCategory('Transferência entre Contas');
      setSubcategory('');
      setPaymentMethod('Transferência');
      if (!targetAccountId || targetAccountId === accountId) {
        const other = accounts.find((a) => a.id !== accountId);
        if (other) setTargetAccountId(other.id);
      }
    } else {
      if (category.toLowerCase().includes('transfer')) {
        setCategory(next === 'RECEITA' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      }
      if (paymentMethod === 'Transferência') {
        setPaymentMethod('Conta / Débito');
      }
    }
  };

  const categoryOptions = Array.from(
    new Set([
      ...(txType === 'RECEITA' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES),
      ...allCategories,
      category,
    ])
  ).filter(Boolean);

  const subMap = subcategoriesByCategory ?? SUBCATEGORIES_BY_CATEGORY;
  const subSuggestions = subMap[category] ?? SUBCATEGORIES_BY_CATEGORY[category] ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || amount < 0) return;
    if (txType === 'TRANSFERENCIA' && (!targetAccountId || targetAccountId === accountId)) {
      return;
    }
    const parsedTags = tagsRaw
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t.toLowerCase() : `#${t.toLowerCase()}`));
    onSave({
      ...tx,
      type: txType,
      description: description.trim(),
      amount: Number(amount),
      date,
      category:
        txType === 'TRANSFERENCIA'
          ? category.trim() || 'Transferência entre Contas'
          : category.trim() || 'Outros',
      subcategory: txType === 'TRANSFERENCIA' ? undefined : subcategory.trim() || undefined,
      tags: parsedTags.length > 0 ? Array.from(new Set(parsedTags)) : undefined,
      accountId,
      targetAccountId: txType === 'TRANSFERENCIA' ? targetAccountId : undefined,
      paymentMethod:
        txType === 'TRANSFERENCIA' ? 'Transferência' : paymentMethod.trim() || undefined,
      notes: notes.trim() || undefined,
      status,
      recurrence,
      recurrenceFrequency:
        recurrence === 'RECORRENTE'
          ? recurrenceFrequency
          : recurrence === 'FIXA_MENSAL'
          ? 'MENSAL'
          : undefined,
      installmentInfo: recurrence === 'PARCELADA' ? installmentInfo.trim() || undefined : undefined,
    });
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
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3 mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Editar Transação
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Type Switcher: Despesa / Receita / Transferência */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
            <button
              type="button"
              onClick={() => handleChangeType('DESPESA')}
              className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                txType === 'DESPESA'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Despesa
            </button>
            <button
              type="button"
              onClick={() => handleChangeType('RECEITA')}
              className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                txType === 'RECEITA'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Receita
            </button>
            <button
              type="button"
              onClick={() => handleChangeType('TRANSFERENCIA')}
              className={`py-1.5 rounded-lg text-xs font-bold transition-all ${
                txType === 'TRANSFERENCIA'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Transferência
            </button>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Descrição *</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Valor (R$) *</label>
              <CurrencyInput
                required
                value={amount}
                onChange={setAmount}
                className="py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
              <AutocompleteInput
                value={category}
                onChange={(val) => setCategory(val)}
                options={categoryOptions}
                placeholder="Selecione ou digite..."
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Subcategoria</label>
              <AutocompleteInput
                value={subcategory}
                onChange={(val) => setSubcategory(val)}
                options={subSuggestions}
                placeholder="Ex: Padaria, Uber, Aluguel..."
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {txType === 'TRANSFERENCIA' ? (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Conta Origem</label>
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
              <div>
                <label className="block text-[11px] text-blue-500 font-semibold mb-1">Conta Destino</label>
                <select
                  value={targetAccountId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setTargetAccountId(nextId);
                    const nextAcc = accounts.find((a) => a.id === nextId);
                    if (isInvestmentAccount(nextAcc)) {
                      setCategory('Investimentos');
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
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'PAGO' | 'PENDENTE')}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="PAGO">Efetivada (Pago)</option>
                  <option value="PENDENTE">Prevista (Pendente)</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Conta</label>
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
                  <option value="Transferência">Transferência</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'PAGO' | 'PENDENTE')}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="PAGO">Efetivada (Pago)</option>
                  <option value="PENDENTE">Prevista (Pendente)</option>
                </select>
              </div>
            </div>
          )}

          {/* Recorrência: Única / Fixa Mensal / Recorrente / Parcelada */}
          <div className="space-y-2">
            <label className="block text-[11px] text-slate-400">Repetição / Condição</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536]">
              {(
                [
                  { id: 'UNICA', label: 'Única', Icon: null },
                  { id: 'FIXA_MENSAL', label: 'Fixa Mensal', Icon: Repeat },
                  { id: 'RECORRENTE', label: 'Recorrente', Icon: RefreshCw },
                  { id: 'PARCELADA', label: 'Parcelada', Icon: Layers },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRecurrence(id)}
                  className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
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
              ))}
            </div>

            {recurrence === 'RECORRENTE' && (
              <select
                value={recurrenceFrequency}
                onChange={(e) => setRecurrenceFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-amber-500/40 text-slate-900 dark:text-white text-[11px] font-semibold"
              >
                <option value="SEMANAL">Frequência: Semanal</option>
                <option value="QUINZENAL">Frequência: Quinzenal</option>
                <option value="MENSAL">Frequência: Mensal</option>
                <option value="ANUAL">Frequência: Anual</option>
              </select>
            )}

            {recurrence === 'PARCELADA' && (
              <input
                value={installmentInfo}
                onChange={(e) => setInstallmentInfo(e.target.value)}
                placeholder="Ex: 2/12 (número da parcela)"
                className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-violet-500/40 text-slate-900 dark:text-white font-mono-num text-[11px]"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Observação</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: parcela, local, detalhes..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tags (#viagem #ferias2026)</label>
              <input
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="#ferias2026 #casa"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500 font-medium"
              />
            </div>
          </div>

          {txType === 'DESPESA' && amount >= 20 && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-600 dark:text-amber-300 flex items-start gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                <strong>Ponte Gasto vs. Patrimônio:</strong> manter um gasto recorrente de{' '}
                <strong className="font-mono-num">{formatBRL(amount)}/mês</strong> por 10 anos equivale a deixar de acumular{' '}
                <strong className="font-mono-num">{formatBRL(computeOpportunityCost(amount, 10, 0.008))}</strong> (a 0,8% a.m.).
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1E2536]">
            <button
              type="button"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Excluir transação',
                  message: `Deseja realmente excluir "${tx.description}"?`,
                  confirmLabel: 'Excluir',
                  tone: 'danger',
                });
                if (ok) {
                  onDelete(tx.id);
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-500/10 font-semibold"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
              >
                <Save className="h-3.5 w-3.5" /> Salvar
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
