import React, { useMemo, useState } from 'react';
import { Copy, Check, Download, ShieldCheck, Landmark, FileSpreadsheet } from 'lucide-react';
import type { Asset, DividendEvent, Transaction } from '../../types/investments';
import { computeAccountingSummary, exportAccountingCsv } from '../../utils/accounting';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';

interface IrpfViewProps {
  assets: Asset[];
  transactions: Transaction[];
  dividends: DividendEvent[];
  usdToBrl: number;
  privacyMode: boolean;
}

export const IrpfView: React.FC<IrpfViewProps> = ({
  assets,
  transactions,
  dividends,
  usdToBrl,
  privacyMode,
}) => {
  const [section, setSection] = useState<'bens' | 'isentos' | 'exclusiva'>('bens');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const summary = useMemo(
    () => computeAccountingSummary(assets, transactions, dividends, usdToBrl),
    [assets, transactions, dividends, usdToBrl]
  );

  const totalCostBrl = useMemo(
    () => summary.bensEDireitos.reduce((s, i) => s + i.acquisitionCostBrl, 0),
    [summary.bensEDireitos]
  );

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadCsv = () => {
    const csv = exportAccountingCsv(summary);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investidor-dk-irpf-2026.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Bens e Direitos (Custo de Aquisição)
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(totalCostBrl)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {summary.bensEDireitos.length} bens classificados por Grupo/Código RF
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rendimentos Isentos (Cód. 09 e 26)
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(summary.exemptDividendsTotal)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-emerald-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Dividendos B3 + Rendimentos FIIs pagos
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tributação Exclusiva (JCP + IR RF)
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <Landmark className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(summary.jcpGrossTotal + summary.fixedIncomeEstimatedIr)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-blue-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            JCP retido na fonte + Provisão Renda Fixa
          </p>
        </Card>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-[#131722] p-1 border border-slate-200 dark:border-[#1E2536]">
          {(
            [
              { id: 'bens', label: `Bens e Direitos (${summary.bensEDireitos.length})` },
              { id: 'isentos', label: 'Rendimentos Isentos' },
              { id: 'exclusiva', label: 'Tributação Exclusiva' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                section === tab.id
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] hover:border-violet-500 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <Download className="h-4 w-4 text-violet-500" />
          Exportar Relatório IRPF (CSV)
        </button>
      </div>

      {/* Bens e Direitos */}
      {section === 'bens' && (
        <Card>
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Ficha "Bens e Direitos" — Programa IRPF
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Valores declarados pelo Custo de Aquisição (Quantidade × Preço Médio). Copie a
              discriminação pronta para colar no programa da Receita Federal.
            </p>
          </div>
          <div className="space-y-3">
            {summary.bensEDireitos.map((item) => (
              <div
                key={item.assetId}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-violet-500/15 text-violet-500">
                      Grupo {item.rfGroup} · Cód {item.rfCode}
                    </span>
                    <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      {item.ticker}
                    </span>
                    <span className="text-xs text-slate-500">{item.rfLabel}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.discrimination}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Situação (Custo)
                    </p>
                    <MoneyValue
                      value={formatBRL(item.acquisitionCostBrl)}
                      privacyMode={privacyMode}
                      className="text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    onClick={() => handleCopy(item.assetId, item.discrimination)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1E2536] bg-white dark:bg-[#131722] hover:border-violet-500 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {copiedId === item.assetId ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" /> Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copiar
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Isentos */}
      {section === 'isentos' && (
        <Card className="space-y-3 text-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Rendimentos Isentos e Não Tributáveis
          </h2>
          <div className="flex justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B]">
            <span>Código 09 — Lucros e Dividendos Recebidos + Código 26 (FIIs)</span>
            <MoneyValue
              value={formatBRL(summary.exemptDividendsTotal)}
              privacyMode={privacyMode}
              className="font-bold text-emerald-500"
            />
          </div>
          <div className="flex justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B]">
            <span>Código 20 — Ganhos Líquidos em Ações com Vendas ≤ R$ 20.000/mês</span>
            <MoneyValue
              value={formatBRL(
                summary.monthlyReports
                  .filter((r) => r.acoesBr.exempt)
                  .reduce((s, r) => s + r.acoesBr.realizedProfit, 0)
              )}
              privacyMode={privacyMode}
              className="font-bold text-emerald-500"
            />
          </div>
        </Card>
      )}

      {/* Exclusiva */}
      {section === 'exclusiva' && (
        <Card className="space-y-3 text-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Rendimentos Sujeitos à Tributação Exclusiva / Definitiva
          </h2>
          <div className="flex justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B]">
            <span>Código 10 — Juros sobre Capital Próprio (JCP Bruto · 15% na fonte)</span>
            <MoneyValue
              value={formatBRL(summary.jcpGrossTotal)}
              privacyMode={privacyMode}
              className="font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B]">
            <span>Código 06 — Provisão de IR em Renda Fixa (Tabela Regressiva)</span>
            <MoneyValue
              value={formatBRL(summary.fixedIncomeEstimatedIr)}
              privacyMode={privacyMode}
              className="font-bold text-blue-500"
            />
          </div>
        </Card>
      )}
    </div>
  );
};
