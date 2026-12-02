import React, { useState } from 'react';
import { Target, Plus, Trash2, CheckCircle2, Coins } from 'lucide-react';
import type { PersonalGoal } from '../../types/personalFinance';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';

interface PersonalGoalsViewProps {
  goals: PersonalGoal[];
  privacyMode: boolean;
  onAddGoal: (goal: Omit<PersonalGoal, 'id'>) => void;
  onDepositGoal: (id: string, amount: number) => void;
  onDeleteGoal: (id: string) => void;
}

const COLORS = ['#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899'];

export const PersonalGoalsView: React.FC<PersonalGoalsViewProps> = ({
  goals,
  privacyMode,
  onAddGoal,
  onDepositGoal,
  onDeleteGoal,
}) => {
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState<number>(5000);
  const [currentAmount, setCurrentAmount] = useState<number>(0);
  const [deadline, setDeadline] = useState('2027-12-31');
  const [depositDrafts, setDepositDrafts] = useState<Record<string, number>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || targetAmount <= 0) return;
    onAddGoal({
      title: title.trim(),
      targetAmount,
      currentAmount,
      deadline,
      color: COLORS[goals.length % COLORS.length],
    });
    setTitle('');
    setCurrentAmount(0);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <Card>
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
          <Plus className="h-4 w-4 text-violet-500" /> Novo Objetivo Pessoal
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Nome do Objetivo *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Carro Novo, Viagem, Reserva..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Meta (R$)</label>
              <input
                type="number"
                step="100"
                min={50}
                value={targetAmount}
                onChange={(e) => setTargetAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Já Guardado (R$)</label>
              <input
                type="number"
                step="50"
                min={0}
                value={currentAmount}
                onChange={(e) => setCurrentAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Data Alvo</label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
          >
            Criar Objetivo
          </button>
        </form>
      </Card>

      <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
        {goals.map((g) => {
          const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
          const done = pct >= 100;
          const depositVal = depositDrafts[g.id] ?? 100;
          return (
            <Card key={g.id} hover className="flex flex-col justify-between space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${g.color}22`, color: g.color }}
                  >
                    <Target className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {g.title}
                      {done && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                    </h3>
                    <p className="text-[11px] text-slate-400">Prazo: {g.deadline}</p>
                  </div>
                </div>
                <button
                  onClick={() => onDeleteGoal(g.id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono-num mb-1.5">
                  <MoneyValue value={formatBRL(g.currentAmount)} privacyMode={privacyMode} className="font-bold text-slate-900 dark:text-white" />
                  <span className="text-slate-400">Meta: {formatBRL(g.targetAmount)}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: g.color }}
                  />
                </div>
                <p className="text-right text-[11px] font-mono-num font-bold mt-1" style={{ color: g.color }}>
                  {pct.toFixed(1)}% concluído
                </p>
              </div>

              {!done && (
                <div className="flex items-center gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
                  <input
                    type="number"
                    min={10}
                    step={50}
                    value={depositVal}
                    onChange={(e) =>
                      setDepositDrafts((p) => ({ ...p, [g.id]: Number(e.target.value) }))
                    }
                    className="w-24 px-2.5 py-1.5 rounded-lg text-xs font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={() => {
                      if (depositVal > 0) onDepositGoal(g.id, depositVal);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Coins className="h-3.5 w-3.5" /> Guardar na Meta
                  </button>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
