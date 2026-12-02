import React, { useEffect, useState } from 'react';
import { X, FolderPlus, Trash2, Save } from 'lucide-react';
import type { AssetClass, Portfolio } from '../../types/investments';

interface NewPortfolioModalProps {
  open: boolean;
  editingPortfolio?: Portfolio | null;
  canDelete?: boolean;
  onClose: () => void;
  onSave: (portfolio: Portfolio) => void;
  onDelete?: (portfolioId: string) => void;
}

const COLORS = ['#8B5CF6', '#10B981', '#3B82F6', '#F59E0B', '#EC4899', '#06B6D4'];

const DEFAULT_TARGETS: Record<AssetClass, number> = {
  ACAO_BR: 30,
  FII: 20,
  RENDA_FIXA: 30,
  STOCK_US: 15,
  CRIPTO: 5,
};

export const NewPortfolioModal: React.FC<NewPortfolioModalProps> = ({
  open,
  editingPortfolio,
  canDelete = false,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [targets, setTargets] = useState<Record<AssetClass, number>>(DEFAULT_TARGETS);

  useEffect(() => {
    if (!open) return;
    if (editingPortfolio) {
      setName(editingPortfolio.name);
      setDescription(editingPortfolio.description);
      setColor(editingPortfolio.color);
      setTargets({ ...editingPortfolio.targetAllocation });
    } else {
      setName('');
      setDescription('');
      setColor(COLORS[0]);
      setTargets({ ...DEFAULT_TARGETS });
    }
  }, [open, editingPortfolio]);

  if (!open) return null;

  const totalPct = Object.values(targets).reduce((a, b) => a + b, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editingPortfolio?.id ?? `wallet-${Date.now()}`,
      name: name.trim(),
      description: description.trim() || 'Carteira personalizada',
      color,
      targetAllocation: targets,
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
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {editingPortfolio ? (
              <Save className="h-5 w-5 text-violet-500" />
            ) : (
              <FolderPlus className="h-5 w-5 text-violet-500" />
            )}
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingPortfolio ? 'Editar Carteira & Metas' : 'Nova Carteira'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1">
                Nome da Carteira *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Aposentadoria, Reserva..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-500 dark:text-slate-400 mb-1">
                Objetivo / Estratégia
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Dividendos crescentes"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-500 dark:text-slate-400 mb-2">
              Cor de Identificação
            </label>
            <div className="flex items-center gap-2.5">
              {COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === c
                      ? 'scale-110 ring-2 ring-violet-500 ring-offset-2 ring-offset-white dark:ring-offset-[#131722]'
                      : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          {/* Metas de Alocação */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Metas de Alocação (Rebalanceamento)
              </span>
              <span
                className={`font-mono-num font-bold ${
                  totalPct === 100 ? 'text-emerald-500' : 'text-amber-500'
                }`}
              >
                Soma: {totalPct}%
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {(
                [
                  { key: 'ACAO_BR', label: 'Ações BR' },
                  { key: 'FII', label: 'FIIs' },
                  { key: 'RENDA_FIXA', label: 'Renda Fixa' },
                  { key: 'STOCK_US', label: 'Stocks US' },
                  { key: 'CRIPTO', label: 'Cripto' },
                ] as const
              ).map((item) => (
                <div key={item.key}>
                  <label className="block text-[10px] text-slate-400 mb-1 truncate">
                    {item.label}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={targets[item.key]}
                    onChange={(e) =>
                      setTargets((prev) => ({
                        ...prev,
                        [item.key]: Math.max(0, Math.min(100, Number(e.target.value))),
                      }))
                    }
                    className="w-full px-2 py-1.5 rounded-lg font-mono-num text-center bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingPortfolio && canDelete && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingPortfolio.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-500/10 font-semibold"
              >
                <Trash2 className="h-4 w-4" />
                Excluir Carteira
              </button>
            ) : (
              <div />
            )}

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
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
              >
                {editingPortfolio ? 'Salvar Alterações' : 'Criar Carteira'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
