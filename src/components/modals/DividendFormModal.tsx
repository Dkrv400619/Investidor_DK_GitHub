import React, { useEffect, useState } from 'react';
import { X, Coins, Trash2 } from 'lucide-react';
import type { Asset, DividendEvent } from '../../types/investments';

interface DividendFormModalProps {
  open: boolean;
  editingDividend: DividendEvent | null;
  assets: Asset[];
  onClose: () => void;
  onSave: (event: DividendEvent) => void;
  onDelete?: (id: string) => void;
}

export const DividendFormModal: React.FC<DividendFormModalProps> = ({
  open,
  editingDividend,
  assets,
  onClose,
  onSave,
  onDelete,
}) => {
  const [assetId, setAssetId] = useState(assets[0]?.id ?? '');
  const [type, setType] = useState<DividendEvent['type']>('Dividendo');
  const [exDate, setExDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentDate, setPaymentDate] = useState('2026-12-15');
  const [amountPerShare, setAmountPerShare] = useState<number>(0.5);
  const [quantity, setQuantity] = useState<number>(100);
  const [status, setStatus] = useState<DividendEvent['status']>('A_RECEBER');

  useEffect(() => {
    if (!open) return;
    if (editingDividend) {
      setAssetId(editingDividend.assetId);
      setType(editingDividend.type);
      setExDate(editingDividend.exDate);
      setPaymentDate(editingDividend.paymentDate);
      setAmountPerShare(editingDividend.amountPerShare);
      setQuantity(editingDividend.quantity);
      setStatus(editingDividend.status);
    } else if (assets[0]) {
      setAssetId(assets[0].id);
      setType(assets[0].assetClass === 'FII' ? 'Rendimento' : 'Dividendo');
      setQuantity(assets[0].quantity);
      setAmountPerShare(0.5);
      setStatus('A_RECEBER');
    }
  }, [open, editingDividend, assets]);

  if (!open) return null;

  const selectedAsset = assets.find((a) => a.id === assetId) ?? assets[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset) return;
    onSave({
      id: editingDividend?.id ?? `div-${Date.now()}`,
      assetId: selectedAsset.id,
      ticker: selectedAsset.ticker,
      assetClass: selectedAsset.assetClass,
      portfolioId: selectedAsset.portfolioId,
      type,
      exDate,
      paymentDate,
      amountPerShare,
      quantity,
      totalAmount: Number((amountPerShare * quantity).toFixed(2)),
      status,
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
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-emerald-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingDividend ? 'Editar Provento' : 'Novo Provento'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Ativo</label>
            <select
              value={assetId}
              onChange={(e) => {
                setAssetId(e.target.value);
                const found = assets.find((a) => a.id === e.target.value);
                if (found) {
                  setQuantity(found.quantity);
                  if (found.assetClass === 'FII') setType('Rendimento');
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
            >
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.ticker} — {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as DividendEvent['type'])}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="Dividendo">Dividendo (Isento)</option>
                <option value="JCP">JCP (15% IR Fonte)</option>
                <option value="Rendimento">Rendimento FII (Isento)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DividendEvent['status'])}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              >
                <option value="A_RECEBER">A Receber</option>
                <option value="PAGO">Pago</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Data Com</label>
              <input
                type="date"
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Pagamento</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Valor por Cota (R$)</label>
              <input
                type="number"
                step="0.001"
                min={0}
                value={amountPerShare}
                onChange={(e) => setAmountPerShare(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Quantidade</label>
              <input
                type="number"
                step="any"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl font-mono-num bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-300">Total Líquido Calculado:</span>
            <span className="font-mono-num font-bold text-emerald-500 text-sm">
              R$ {(amountPerShare * quantity).toFixed(2).replace('.', ',')}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingDividend && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingDividend.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-rose-500 hover:bg-rose-500/10 px-3 py-2 rounded-xl font-semibold"
              >
                <Trash2 className="h-4 w-4" /> Excluir
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-500"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                Salvar Provento
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
