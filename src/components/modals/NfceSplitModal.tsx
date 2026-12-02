import React, { useRef, useState } from 'react';
import { QrCode, FileText, Plus, Trash2, X, Camera, CheckCircle2, Split } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  SUBCATEGORIES_BY_CATEGORY,
  type BankAccount,
  type PersonalTransaction,
} from '../../types/personalFinance';
import { parseOfxStatement } from '../../utils/ofxParser';
import { formatBRL } from '../../utils/finance';

interface NfceSplitModalProps {
  open: boolean;
  accounts: BankAccount[];
  onClose: () => void;
  onImportTransactions: (txs: Omit<PersonalTransaction, 'id'>[]) => void;
}

interface SplitItem {
  id: string;
  label: string;
  category: string;
  subcategory: string;
  amount: number;
}

export const NfceSplitModal: React.FC<NfceSplitModalProps> = ({
  open,
  accounts,
  onClose,
  onImportTransactions,
}) => {
  const [tab, setTab] = useState<'nfce' | 'ofx'>('nfce');

  // NFC-e / Split state
  const [storeName, setStoreName] = useState('Supermercado');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState('Conta / Débito');
  const [tagsRaw, setTagsRaw] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [items, setItems] = useState<SplitItem[]>([
    { id: '1', label: 'Alimentos / Hortifruti', category: 'Alimentação', subcategory: 'Supermercado', amount: 220 },
    { id: '2', label: 'Limpeza / Utensílios', category: 'Moradia', subcategory: 'Manutenção', amount: 80 },
  ]);

  // OFX state
  const [ofxAccountId, setOfxAccountId] = useState(accounts[0]?.id ?? '');
  const [ofxPayment, setOfxPayment] = useState('Conta / Débito');
  const [ofxPreview, setOfxPreview] = useState<Omit<PersonalTransaction, 'id'>[]>([]);
  const [ofxFileName, setOfxFileName] = useState<string | null>(null);

  if (!open) return null;

  const totalSplit = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);

  const parseTags = (raw: string): string[] | undefined => {
    const tags = raw
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t.toLowerCase() : `#${t.toLowerCase()}`));
    return tags.length > 0 ? Array.from(new Set(tags)) : undefined;
  };

  const handleParseQrUrl = (raw: string) => {
    setQrInput(raw);
    // Extract 44-digit NF-e/NFC-e access key if present
    const keyMatch = raw.match(/\d{44}/);
    if (keyMatch) {
      const key = keyMatch[0];
      const yy = key.slice(2, 4);
      const mm = key.slice(4, 6);
      if (Number(mm) >= 1 && Number(mm) <= 12) {
        setDate(`20${yy}-${mm}-${new Date().toISOString().slice(8, 10)}`);
      }
    }
  };

  const handleStartCameraScan = async () => {
    setCameraError(null);
    const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      setCameraError('Leitura direta pela câmera não suportada neste navegador. Cole o link/chave do QR Code abaixo ou divida os itens manualmente.');
      return;
    }
    try {
      setScanning(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const scanLoop = async () => {
        if (!videoRef.current) return;
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0 && codes[0].rawValue) {
          handleParseQrUrl(codes[0].rawValue);
          stream.getTracks().forEach((t) => t.stop());
          setScanning(false);
          return;
        }
        requestAnimationFrame(scanLoop);
      };
      void scanLoop();
    } catch {
      setScanning(false);
      setCameraError('Não foi possível acessar a câmera. Verifique as permissões ou cole o link do QR Code.');
    }
  };

  const handleSaveSplit = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = items.filter((it) => it.amount > 0);
    if (valid.length === 0 || !accountId) return;
    const tags = parseTags(tagsRaw);
    const keyMatch = qrInput.match(/\d{44}/);
    const noteSuffix = keyMatch ? `NFC-e ${keyMatch[0].slice(0, 12)}…` : 'Nota Fiscal dividida';

    const txs: Omit<PersonalTransaction, 'id'>[] = valid.map((it) => ({
      type: 'DESPESA',
      description: `${storeName.trim() || 'Nota Fiscal'} — ${it.label.trim() || it.category}`,
      category: it.category,
      subcategory: it.subcategory.trim() || undefined,
      tags,
      amount: Number(it.amount.toFixed(2)),
      date,
      accountId,
      paymentMethod,
      notes: noteSuffix,
      status: 'PAGO',
    }));

    onImportTransactions(txs);
    onClose();
  };

  const handleOfxUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfxFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseOfxStatement(String(reader.result ?? ''), ofxAccountId, ofxPayment);
      setOfxPreview(parsed);
    };
    reader.readAsText(file, 'ISO-8859-1');
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#131722] border border-slate-200 dark:border-[#1E2536] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2536] pb-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-violet-500" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Importar Nota Fiscal (NFC-e) & Extrato OFX
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
          <button
            type="button"
            onClick={() => setTab('nfce')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'nfce' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            <Split className="h-3.5 w-3.5" /> NFC-e / Dividir Cupom por Categoria
          </button>
          <button
            type="button"
            onClick={() => setTab('ofx')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === 'ofx' ? 'bg-violet-600 text-white' : 'text-slate-500'
            }`}
          >
            <FileText className="h-3.5 w-3.5" /> Extrato Bancário (.OFX)
          </button>
        </div>

        {/* TAB 1: NFC-e QR Code & Category Split */}
        {tab === 'nfce' && (
          <form onSubmit={handleSaveSplit} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-violet-500/8 border border-violet-500/20 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-semibold text-violet-500 flex items-center gap-1.5">
                  <QrCode className="h-3.5 w-3.5" /> Ler QR Code da Nota Fiscal (NFC-e)
                </span>
                <button
                  type="button"
                  onClick={handleStartCameraScan}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                >
                  <Camera className="h-3.5 w-3.5" /> Escanear Câmera
                </button>
              </div>
              <input
                value={qrInput}
                onChange={(e) => handleParseQrUrl(e.target.value)}
                placeholder="Ou cole aqui o link / chave de 44 dígitos da NFC-e..."
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
              />
              {cameraError && <p className="text-[11px] text-amber-500">{cameraError}</p>}
              {scanning && (
                <video ref={videoRef} className="w-full max-h-44 rounded-xl bg-black object-cover" />
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">Estabelecimento</label>
                <input
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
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
            </div>

            <div className="grid grid-cols-2 gap-2.5">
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
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Tags (ex: #compras-mes #churrasco)</label>
                <input
                  value={tagsRaw}
                  onChange={(e) => setTagsRaw(e.target.value)}
                  placeholder="#feira #casa"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Split Items */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Divisão dos Itens da Nota (mantém seu orçamento fiel!)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        id: String(Date.now()),
                        label: '',
                        category: 'Alimentação',
                        subcategory: '',
                        amount: 0,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] text-violet-500 font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Adicionar parte
                </button>
              </div>

              {items.map((it) => (
                <div
                  key={it.id}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]"
                >
                  <input
                    value={it.label}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, label: e.target.value } : x))
                      )
                    }
                    placeholder="Ex: Comida, Limpeza..."
                    className="col-span-4 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <select
                    value={it.category}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, category: e.target.value } : x))
                      )
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    list={`split-sub-${it.id}`}
                    value={it.subcategory}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === it.id ? { ...x, subcategory: e.target.value } : x))
                      )
                    }
                    placeholder="Subcat."
                    className="col-span-2 px-2 py-1.5 rounded-lg bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <datalist id={`split-sub-${it.id}`}>
                    {(SUBCATEGORIES_BY_CATEGORY[it.category] ?? []).map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={it.amount || ''}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x) =>
                          x.id === it.id ? { ...x, amount: Number(e.target.value) } : x
                        )
                      )
                    }
                    placeholder="R$"
                    className="col-span-2 px-2 py-1.5 rounded-lg font-mono-num font-bold bg-white dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={items.length <= 1}
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                    className="col-span-1 p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#1E2536]">
              <span className="font-mono-num text-xs">
                Total da Nota: <strong className="text-violet-500">{formatBRL(totalSplit)}</strong> ({items.length} lançamentos)
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-slate-500">
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                >
                  Lançar Nota Dividida
                </button>
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: OFX IMPORT */}
        {tab === 'ofx' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Conta de Destino</label>
                <select
                  value={ofxAccountId}
                  onChange={(e) => setOfxAccountId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Tipo do Extrato</label>
                <select
                  value={ofxPayment}
                  onChange={(e) => setOfxPayment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                >
                  <option value="Conta / Débito">Conta Corrente / Débito</option>
                  <option value="Cartão de Crédito">Fatura Cartão de Crédito</option>
                </select>
              </div>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-slate-300 dark:border-[#1E2536] hover:border-violet-500 cursor-pointer transition-colors">
              <FileText className="h-7 w-7 text-violet-500" />
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {ofxFileName ? `Arquivo: ${ofxFileName}` : 'Clique para selecionar arquivo .OFX do seu banco'}
              </span>
              <span className="text-[11px] text-slate-400">
                Compatível com Nubank, Inter, Itaú, Bradesco, BB, Santander e Banpará
              </span>
              <input type="file" accept=".ofx,.OFX,.qfx" onChange={handleOfxUpload} className="hidden" />
            </label>

            {ofxPreview.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-emerald-500 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> {ofxPreview.length} lançamentos identificados (categorização automática)
                </p>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 dark:divide-[#1E2536] rounded-xl border border-slate-200 dark:border-[#1E2536]">
                  {ofxPreview.slice(0, 20).map((tx, idx) => (
                    <div key={idx} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">{tx.description}</p>
                        <p className="text-[10px] text-slate-400">
                          {tx.date} · {tx.category}{tx.subcategory ? ` › ${tx.subcategory}` : ''}
                        </p>
                      </div>
                      <span className={`font-mono-num font-bold shrink-0 ${tx.type === 'RECEITA' ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {tx.type === 'RECEITA' ? '+' : '-'}{formatBRL(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-slate-500">
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onImportTransactions(ofxPreview);
                      onClose();
                    }}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    Importar {ofxPreview.length} Lançamentos
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
