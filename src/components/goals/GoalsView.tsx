import React, { useMemo, useState } from 'react';
import {
  Target,
  Sliders,
  TrendingUp,
  Plus,
  Trash2,
  Sparkles,
  CheckCircle2,
  Scale,
} from 'lucide-react';
import type {
  Asset,
  AssetClass,
  FinancialGoal,
} from '../../types/investments';
import {
  calculateRebalancing,
  formatBRL,
} from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { FISimulatorView } from '../simulator/FISimulatorView';
import { FinancialComparatorsView } from '../simulator/FinancialComparatorsView';

interface GoalsViewProps {
  assets: Asset[];
  currentPatrimony: number;
  monthlyPassiveIncome: number;
  targetAllocation: Record<AssetClass, number>;
  goals: FinancialGoal[];
  privacyMode: boolean;
  onSaveTargetAllocation: (next: Record<AssetClass, number>) => void;
  onAddGoal: (goal: Omit<FinancialGoal, 'id'>) => void;
  onDeleteGoal: (id: string) => void;
}

const GOAL_COLORS = ['#8B5CF6', '#10B981', '#3B82F6', '#F59E0B', '#EC4899'];

export const GoalsView: React.FC<GoalsViewProps> = ({
  assets,
  currentPatrimony,
  monthlyPassiveIncome,
  targetAllocation,
  goals,
  privacyMode,
  onSaveTargetAllocation,
  onAddGoal,
  onDeleteGoal,
}) => {
  const [subTab, setSubTab] = useState<'rebalance' | 'goals' | 'simulator' | 'comparators'>('rebalance');
  const [contribution, setContribution] = useState<number>(5000);
  const [draftTargets, setDraftTargets] = useState<Record<AssetClass, number>>(targetAllocation);

  // New Goal form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FinancialGoal['category']>('PATRIMONIO');
  const [targetAmount, setTargetAmount] = useState<number>(1000000);
  const [deadline, setDeadline] = useState('2030-12-31');

  const totalPct = Object.values(draftTargets).reduce((a, b) => a + b, 0);

  const rebalancing = useMemo(
    () => calculateRebalancing(assets, draftTargets, contribution),
    [assets, draftTargets, contribution]
  );

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || targetAmount <= 0) return;
    onAddGoal({
      title: title.trim(),
      category,
      targetAmount,
      deadline,
      color: GOAL_COLORS[goals.length % GOAL_COLORS.length],
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
        <button
          onClick={() => setSubTab('rebalance')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            subTab === 'rebalance'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5" /> Metas de Alocação (Rebalanceamento)
        </button>
        <button
          onClick={() => setSubTab('goals')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            subTab === 'goals'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Target className="h-3.5 w-3.5" /> Objetivos Financeiros ({goals.length})
        </button>
        <button
          onClick={() => setSubTab('simulator')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            subTab === 'simulator'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" /> Simulador Independência
        </button>
        <button
          onClick={() => setSubTab('comparators')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
            subTab === 'comparators'
              ? 'bg-violet-600 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Scale className="h-3.5 w-3.5" /> Comparadores (RF / Compra)
        </button>
      </div>

      {/* SUB-TAB 1: METAS DE ALOCAÇÃO EDITÁVEIS */}
      {subTab === 'rebalance' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Definir Porcentagem Alvo
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ajuste a meta de cada classe e clique em salvar
              </p>
            </div>

            <div className="space-y-3 text-xs">
              {(
                [
                  { key: 'ACAO_BR', label: 'Ações (B3)' },
                  { key: 'FII', label: 'Fundos Imobiliários (FIIs)' },
                  { key: 'RENDA_FIXA', label: 'Renda Fixa' },
                  { key: 'STOCK_US', label: 'Exterior (Stocks US)' },
                  { key: 'CRIPTO', label: 'Criptomoedas' },
                ] as const
              ).map((cls) => (
                <div key={cls.key} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {cls.label}
                    </span>
                    <span className="font-mono-num font-bold text-violet-500">
                      {draftTargets[cls.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={draftTargets[cls.key]}
                    onChange={(e) =>
                      setDraftTargets((p) => ({ ...p, [cls.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-violet-600"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#1E2536]">
              <span
                className={`text-xs font-mono-num font-bold ${
                  totalPct === 100 ? 'text-emerald-500' : 'text-amber-500'
                }`}
              >
                Total: {totalPct}% {totalPct === 100 ? '✓' : '(ideal: 100%)'}
              </span>
              <button
                onClick={() => onSaveTargetAllocation(draftTargets)}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
              >
                Salvar Metas
              </button>
            </div>
          </Card>

          <Card className="xl:col-span-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  Sugestão de Novo Aporte
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400">
                    <Sparkles className="h-3 w-3" /> Inteligente
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Onde investir para aproximar sua carteira das metas acima
                </p>
              </div>
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] rounded-xl px-3 py-1.5">
                <span className="text-xs text-slate-500">Valor do Aporte: R$</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={contribution}
                  onChange={(e) => setContribution(Math.max(0, Number(e.target.value)))}
                  className="w-24 bg-transparent text-sm font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              {rebalancing.map((item) => (
                <div
                  key={item.assetClass}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <div className="flex items-center gap-3 font-mono-num">
                      <span className="text-slate-500">
                        Atual <strong>{item.currentPct.toFixed(1)}%</strong> / Meta{' '}
                        <strong className="text-violet-500">{item.targetPct}%</strong>
                      </span>
                      {item.suggestedContribution > 10 ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-bold">
                          Aportar{' '}
                          <MoneyValue
                            value={formatBRL(item.suggestedContribution)}
                            privacyMode={privacyMode}
                          />
                        </span>
                      ) : (
                        <span className="text-slate-400">Aguardar</span>
                      )}
                    </div>
                  </div>
                  <div className="relative h-2 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, item.currentPct)}%`, backgroundColor: item.color }}
                    />
                    {item.targetPct > 0 && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white"
                        style={{ left: `${Math.min(99, item.targetPct)}%` }}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* SUB-TAB 2: OBJETIVOS FINANCEIROS (CRUD) */}
      {subTab === 'goals' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card>
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-violet-500" /> Nova Meta Financeira
            </h2>
            <form onSubmit={handleCreateGoal} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Título da Meta *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Primeiro R$ 1 Milhão"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Tipo de Meta</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FinancialGoal['category'])}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="PATRIMONIO">Patrimônio Total (R$)</option>
                  <option value="RENDA_PASSIVA">Renda Passiva Mensal (R$)</option>
                  <option value="RESERVA">Reserva de Emergência (R$)</option>
                  <option value="APOSENTADORIA">Independência / Aposentadoria (R$)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Valor Alvo (R$)</label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Prazo</label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
              >
                Criar Meta
              </button>
            </form>
          </Card>

          <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((g) => {
              const current =
                g.category === 'RENDA_PASSIVA' ? monthlyPassiveIncome : currentPatrimony;
              const pct = Math.min(100, (current / g.targetAmount) * 100);
              const done = pct >= 100;
              return (
                <Card key={g.id} hover className="flex flex-col justify-between space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1.5"
                        style={{ backgroundColor: `${g.color}22`, color: g.color }}
                      >
                        {g.category === 'RENDA_PASSIVA'
                          ? 'Renda Passiva / mês'
                          : g.category === 'RESERVA'
                          ? 'Reserva'
                          : 'Patrimônio'}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {g.title}
                        {done && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                      </h3>
                      <p className="text-[11px] text-slate-400">Prazo: {g.deadline}</p>
                    </div>
                    <button
                      onClick={() => onDeleteGoal(g.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      title="Excluir meta"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5 font-mono-num">
                      <MoneyValue
                        value={formatBRL(current)}
                        privacyMode={privacyMode}
                        className="font-bold text-slate-900 dark:text-white"
                      />
                      <span className="text-slate-400">
                        Meta:{' '}
                        <MoneyValue value={formatBRL(g.targetAmount)} privacyMode={privacyMode} />
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-[#1E2536] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: g.color }}
                      />
                    </div>
                    <p className="text-right font-mono-num text-[11px] font-bold mt-1.5" style={{ color: g.color }}>
                      {pct.toFixed(1).replace('.', ',')}% concluído
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SIMULADOR DE INDEPENDÊNCIA FINANCEIRA */}
      {subTab === 'simulator' && (
        <FISimulatorView currentPatrimony={currentPatrimony} privacyMode={privacyMode} />
      )}

      {/* SUB-TAB 4: COMPARADORES (RENDA FIXA & FINANCIAMENTO vs CONSÓRCIO vs À VISTA) */}
      {subTab === 'comparators' && (
        <FinancialComparatorsView privacyMode={privacyMode} />
      )}
    </div>
  );
};
