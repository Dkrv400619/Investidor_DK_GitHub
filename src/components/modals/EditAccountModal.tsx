import React, { useEffect, useState } from 'react';
import { X, Save, SlidersHorizontal, CreditCard, MinusCircle, PlusCircle, CheckCircle2 } from 'lucide-react';
import type { AccountType, BankAccount } from '../../types/personalFinance';
import { COLOR_PALETTE } from '../../utils/categoryVisuals';
import { formatBRL } from '../../utils/finance';
import { CurrencyInput } from '../ui/CurrencyInput';

interface EditAccountModalProps {
  account: BankAccount | null;
  currentBalance: number;
  onClose: () => void;
  onSave: (updated: BankAccount) => void;
}

const ACC_COLORS = COLOR_PALETTE;

export const EditAccountModal: React.FC<EditAccountModalProps> = ({
  account,
  currentBalance,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<AccountType>('CONTA_CORRENTE');
  const [color, setColor] = useState(ACC_COLORS[0].hex);

  // Neutral balance adjustment (alters initialBalance without creating fake expenses/incomes)
  const [adjustMode, setAdjustMode] = useState<'none' | 'remove' | 'add' | 'set_real'>('none');
  const [adjustAmount, setAdjustAmount] = useState<number>(0);
  const [realTargetBalance, setRealTargetBalance] = useState<number>(0);

  // Credit card optional settings
  const [hasCard, setHasCard] = useState(false);
  const [cardLimit, setCardLimit] = useState<number>(3500);
  const [closingDay, setClosingDay] = useState<number>(15);
  const [dueDay, setDueDay] = useState<number>(22);

  useEffect(() => {
    if (!account) return;
    setName(account.name);
    setInstitution(account.institution);
    setType(account.type);
    setColor(account.color);
    setAdjustMode('none');
    setAdjustAmount(0);
    setRealTargetBalance(Math.max(0, Number(currentBalance.toFixed(2))));
    setHasCard(Boolean(account.creditCard));
    setCardLimit(account.creditCard?.limit ?? 3500);
    setClosingDay(account.creditCard?.closingDay ?? 15);
    setDueDay(account.creditCard?.dueDay ?? 22);
  }, [account, currentBalance]);

  if (!account) return null;

  // Compute preview of delta and new balance
  let delta = 0;
  if (adjustMode === 'remove') delta = -Math.abs(adjustAmount);
  else if (adjustMode === 'add') delta = Math.abs(adjustAmount);
  else if (adjustMode === 'set_real') delta = Number((realTargetBalance - currentBalance).toFixed(2));

  const previewNewBalance = Number((currentBalance + delta).toFixed(2));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const nextInitialBalance = Number((account.initialBalance + delta).toFixed(2));

    onSave({
      ...account,
      name: name.trim(),
      institution: institution.trim() || name.trim(),
      type,
      color,
      initialBalance: nextInitialBalance,
      creditCard: hasCard
        ? {
            limit: Math.max(0, cardLimit),
            closingDay: Math.max(1, Math.min(31, closingDay)),
            dueDay: Math.max(1, Math.min(31, dueDay)),
          }
        : undefined,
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
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-violet-500" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Editar Conta & Ajuste de Saldo
              </h3>
              <p className="text-[11px] text-slate-400">
                Saldo atual no app: <strong className="font-mono-num text-slate-700 dark:text-slate-200">{formatBRL(currentBalance)}</strong>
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* AJUSTE DE SALDO NEUTRO ("DESPESA MORTA" / RECONCILIAÇÃO) */}
          <div className="p-3.5 rounded-xl bg-violet-500/8 border border-violet-500/25 space-y-3">
            <div>
              <p className="font-bold text-violet-600 dark:text-violet-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" /> Ajuste Neutro de Saldo (Não afeta gráficos nem despesas)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Retire sobras ou corrija o saldo para bater com seu banco sem criar despesa falsa nos relatórios.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'none', label: 'Sem ajuste' },
                  { id: 'remove', label: '− Retirar valor' },
                  { id: 'add', label: '+ Somar valor' },
                  { id: 'set_real', label: '= Saldo real' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAdjustMode(m.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
                    adjustMode === m.id
                      ? m.id === 'remove'
                        ? 'bg-rose-600 text-white'
                        : m.id === 'add'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-violet-600 text-white'
                      : 'bg-white dark:bg-[#0B0E14] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#1E2536]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {adjustMode === 'remove' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] text-rose-500 font-semibold flex items-center gap-1">
                  <MinusCircle className="h-3.5 w-3.5" /> Valor a retirar da conta (R$)
                </label>
                <CurrencyInput
                  value={adjustAmount}
                  onChange={setAdjustAmount}
                  placeholder="0,00"
                  className="py-2 rounded-xl text-base bg-white dark:bg-[#0B0E14] border border-rose-500/40 text-rose-500"
                />
              </div>
            )}

            {adjustMode === 'add' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] text-emerald-500 font-semibold flex items-center gap-1">
                  <PlusCircle className="h-3.5 w-3.5" /> Valor a somar na conta (R$)
                </label>
                <CurrencyInput
                  value={adjustAmount}
                  onChange={setAdjustAmount}
                  placeholder="0,00"
                  className="py-2 rounded-xl text-base bg-white dark:bg-[#0B0E14] border border-emerald-500/40 text-emerald-500"
                />
              </div>
            )}

            {adjustMode === 'set_real' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] text-violet-500 font-semibold">
                  Qual é o saldo real da conta no banco hoje? (R$)
                </label>
                <CurrencyInput
                  value={realTargetBalance}
                  onChange={setRealTargetBalance}
                  placeholder="0,00"
                  className="py-2 rounded-xl text-base bg-white dark:bg-[#0B0E14] border border-violet-500/40 text-violet-500"
                />
              </div>
            )}

            {adjustMode !== 'none' && (
              <div className="flex items-center justify-between pt-2 border-t border-violet-500/20 text-[11px] font-mono-num">
                <span className="text-slate-500">
                  Ajuste:{' '}
                  <strong className={delta >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
                    {delta >= 0 ? '+' : ''}
                    {formatBRL(delta)}
                  </strong>
                </span>
                <span className="text-slate-500">
                  Novo saldo:{' '}
                  <strong className="text-slate-900 dark:text-white text-xs">
                    {formatBRL(previewNewBalance)}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* DADOS DA CONTA */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nome da Conta *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Instituição</label>
              <input
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="CONTA_CORRENTE">Conta Corrente</option>
                <option value="POUPANCA">Poupança</option>
                <option value="CORRETORA">Corretora / Investimentos</option>
                <option value="CARTEIRA">Carteira (Dinheiro)</option>
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] text-slate-400">Cor da Conta / Banco</label>
                <span className="text-[10px] font-mono-num text-slate-400">{color.toUpperCase()}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {ACC_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => setColor(c.hex)}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      color.toLowerCase() === c.hex.toLowerCase()
                        ? 'ring-2 ring-offset-2 ring-violet-500 scale-110'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <label
                  title="Escolher qualquer cor personalizada"
                  className="h-6 px-2 rounded-full border border-dashed border-slate-400/70 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-300 cursor-pointer hover:border-violet-500"
                >
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-4 w-4 rounded border-0 bg-transparent cursor-pointer p-0"
                  />
                  + Cor
                </label>
              </div>
            </div>
          </div>

          {/* CARTÃO DE CRÉDITO VINCULADO */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] space-y-2.5">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={hasCard}
                onChange={(e) => setHasCard(e.target.checked)}
                className="accent-violet-600 rounded"
              />
              <CreditCard className="h-4 w-4 text-violet-500" />
              Possui Cartão de Crédito vinculado
            </label>

            {hasCard && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Limite (R$)</label>
                  <CurrencyInput
                    value={cardLimit}
                    onChange={setCardLimit}
                    prefix=""
                    className="py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Dia Fecha</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={closingDay}
                    onChange={(e) => setClosingDay(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Dia Vence</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg font-mono-num bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#1E2536]">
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
              <Save className="h-3.5 w-3.5" /> Salvar Conta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
