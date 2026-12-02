import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Target,
  CalendarCheck,
  Sparkles,
  TrendingUp,
  Coins,
  Calculator,
  Scale,
  RefreshCw,
  Table2,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { formatBRL } from '../../utils/finance';
import { Card } from '../ui/Card';
import { MoneyValue } from '../ui/MoneyValue';
import { InfoTooltip } from '../ui/InfoTooltip';

interface FISimulatorViewProps {
  currentPatrimony: number;
  privacyMode: boolean;
}

type InterestMode = 'COMPOSTO_REINVEST' | 'COMPOSTO_PARCIAL' | 'SIMPLES';
type RateUnit = 'ANUAL' | 'MENSAL';
type HorizonUnit = 'ANOS' | 'MESES';
type ChartTab = 'comparativo' | 'renda' | 'composicao';

interface YearPoint {
  year: number;
  calendarYear: number;
  invested: number;
  compoundFull: number;
  compoundPartial: number;
  simpleTotal: number;
  selectedTotal: number;
  selectedInterest: number;
  yearlyInterest: number;
  withdrawnCumulative: number;
  monthlyPassive: number;
  advantageOverSimple: number;
}

const SCENARIO_PRESETS = [
  {
    id: 'poupanca',
    label: 'Poupança',
    rateAnnual: 6.5,
    inflation: 4.5,
    tax: 0,
    dy: 6.0,
    color: 'text-slate-400',
  },
  {
    id: 'conservador',
    label: 'Conservador (CDI)',
    rateAnnual: 11.0,
    inflation: 4.5,
    tax: 15,
    dy: 8.0,
    color: 'text-blue-400',
  },
  {
    id: 'moderado',
    label: 'Carteira Equilibrada',
    rateAnnual: 13.0,
    inflation: 4.5,
    tax: 7.5,
    dy: 8.5,
    color: 'text-violet-400',
  },
  {
    id: 'arrojado',
    label: 'Ações + FIIs',
    rateAnnual: 15.0,
    inflation: 4.5,
    tax: 0,
    dy: 9.5,
    color: 'text-emerald-400',
  },
];

export const FISimulatorView: React.FC<FISimulatorViewProps> = ({
  currentPatrimony,
  privacyMode,
}) => {
  // Regime & Display modes
  const [mode, setMode] = useState<InterestMode>('COMPOSTO_REINVEST');
  const [chartTab, setChartTab] = useState<ChartTab>('comparativo');
  const [adjustForInflation, setAdjustForInflation] = useState<boolean>(true);
  const [showTable, setShowTable] = useState<boolean>(false);

  // Core inputs
  const [initialPatrimony, setInitialPatrimony] = useState<number>(
    Math.max(0, Math.round(currentPatrimony))
  );
  const [monthlyContribution, setMonthlyContribution] = useState<number>(1500);
  const [annualContribGrowthPct, setAnnualContribGrowthPct] = useState<number>(0);

  // Rate inputs
  const [rateUnit, setRateUnit] = useState<RateUnit>('ANUAL');
  const [rateValue, setRateValue] = useState<number>(12.0);
  const [inflationPct, setInflationPct] = useState<number>(4.5);
  const [taxRatePct, setTaxRatePct] = useState<number>(0);

  // Reinvestment % (used in COMPOSTO_PARCIAL; in COMPOSTO_REINVEST = 100%, in SIMPLES = 0%)
  const [reinvestPct, setReinvestPct] = useState<number>(70);

  // Horizon
  const [horizonUnit, setHorizonUnit] = useState<HorizonUnit>('ANOS');
  const [horizonValue, setHorizonValue] = useState<number>(15);

  // Independence target
  const [targetMonthlyIncome, setTargetMonthlyIncome] = useState<number>(6000);
  const [safeYieldAnnualPct, setSafeYieldAnnualPct] = useState<number>(8.0);

  // Effective rate calculations
  const annualNominalRate = useMemo(() => {
    if (rateUnit === 'ANUAL') return rateValue;
    return (Math.pow(1 + rateValue / 100, 12) - 1) * 100;
  }, [rateUnit, rateValue]);

  const monthlyNominalRate = useMemo(() => {
    if (rateUnit === 'MENSAL') return rateValue;
    return (Math.pow(1 + rateValue / 100, 1 / 12) - 1) * 100;
  }, [rateUnit, rateValue]);

  const totalMonths = useMemo(
    () => Math.max(1, Math.min(600, horizonUnit === 'ANOS' ? horizonValue * 12 : horizonValue)),
    [horizonUnit, horizonValue]
  );

  // Complete Month-by-Month Simulation Engine
  const sim = useMemo(() => {
    const startYear = new Date().getFullYear();
    const netFactor = 1 - taxRatePct / 100;
    const rMonthGross = monthlyNominalRate / 100;
    const rMonthNet = rMonthGross * netFactor;
    const infMonth = Math.pow(1 + inflationPct / 100, 1 / 12) - 1;

    // Effective reinvestment fraction for partial mode
    const partialReinvest = Math.max(0, Math.min(100, reinvestPct)) / 100;

    // Target patrimony to generate targetMonthlyIncome at safeYieldAnnualPct
    const monthlySafeYield = Math.max(0.001, safeYieldAnnualPct / 100 / 12);
    const targetPatrimony = targetMonthlyIncome / monthlySafeYield;

    let invested = initialPatrimony;
    let compoundFull = initialPatrimony;
    let compoundPartial = initialPatrimony;
    let partialWithdrawn = 0;
    let simplePrincipal = initialPatrimony;
    let simpleInterestAcc = 0;

    let currentMonthlyContrib = monthlyContribution;
    let fiMonth: number | null = null;
    let magicMonth: number | null = null; // When monthly interest >= monthly contribution
    let prevYearSelected = initialPatrimony;
    let prevYearInvested = initialPatrimony;

    const points: YearPoint[] = [
      {
        year: 0,
        calendarYear: startYear,
        invested: Math.round(initialPatrimony),
        compoundFull: Math.round(initialPatrimony),
        compoundPartial: Math.round(initialPatrimony),
        simpleTotal: Math.round(initialPatrimony),
        selectedTotal: Math.round(initialPatrimony),
        selectedInterest: 0,
        yearlyInterest: 0,
        withdrawnCumulative: 0,
        monthlyPassive: Math.round(initialPatrimony * monthlySafeYield),
        advantageOverSimple: 0,
      },
    ];

    for (let m = 1; m <= totalMonths; m++) {
      // Annual contribution growth every 12 months
      if (m > 1 && (m - 1) % 12 === 0 && annualContribGrowthPct > 0) {
        currentMonthlyContrib *= 1 + annualContribGrowthPct / 100;
      }

      // 1. Compound 100% Reinvested
      const fullInterestMonth = compoundFull * rMonthNet;
      compoundFull += fullInterestMonth + currentMonthlyContrib;

      // 2. Compound Partial Reinvestment
      const partialInterestMonth = compoundPartial * rMonthNet;
      compoundPartial += partialInterestMonth * partialReinvest + currentMonthlyContrib;
      partialWithdrawn += partialInterestMonth * (1 - partialReinvest);

      // 3. Simple Interest (interest ONLY on principal, never on prior interest)
      const simpleInterestMonth = simplePrincipal * rMonthNet;
      simpleInterestAcc += simpleInterestMonth;
      simplePrincipal += currentMonthlyContrib;
      const simpleTotal = simplePrincipal + simpleInterestAcc;

      invested += currentMonthlyContrib;

      // Deflator for real purchasing power (today's R$)
      const deflator = adjustForInflation ? Math.pow(1 + infMonth, m) : 1;

      const selectedRaw =
        mode === 'COMPOSTO_REINVEST'
          ? compoundFull
          : mode === 'COMPOSTO_PARCIAL'
          ? compoundPartial
          : simpleTotal;

      const selectedInterestMonth =
        mode === 'COMPOSTO_REINVEST'
          ? fullInterestMonth
          : mode === 'COMPOSTO_PARCIAL'
          ? partialInterestMonth
          : simpleInterestMonth;

      const selectedDeflated = selectedRaw / deflator;

      if (fiMonth === null && selectedDeflated >= targetPatrimony) {
        fiMonth = m;
      }
      if (
        magicMonth === null &&
        currentMonthlyContrib > 0 &&
        selectedInterestMonth >= currentMonthlyContrib
      ) {
        magicMonth = m;
      }

      const isYearEnd = m % 12 === 0 || m === totalMonths;
      if (isYearEnd) {
        const yearNum = Number((m / 12).toFixed(1));
        const cFullDef = compoundFull / deflator;
        const cPartDef = compoundPartial / deflator;
        const sTotDef = simpleTotal / deflator;
        const invDef = invested / deflator;
        const selDef = selectedDeflated;
        const withDef = partialWithdrawn / deflator;

        const yearlyContribDelta = invDef - prevYearInvested;
        const yearlyInterest = Math.max(0, selDef - prevYearSelected - yearlyContribDelta);
        prevYearSelected = selDef;
        prevYearInvested = invDef;

        points.push({
          year: yearNum,
          calendarYear: startYear + Math.ceil(m / 12),
          invested: Math.round(invDef),
          compoundFull: Math.round(cFullDef),
          compoundPartial: Math.round(cPartDef),
          simpleTotal: Math.round(sTotDef),
          selectedTotal: Math.round(selDef),
          selectedInterest: Math.max(0, Math.round(selDef - invDef)),
          yearlyInterest: Math.round(yearlyInterest),
          withdrawnCumulative: Math.round(withDef),
          monthlyPassive: Math.round(selDef * monthlySafeYield),
          advantageOverSimple: Math.round(cFullDef - sTotDef),
        });
      }
    }

    const last = points[points.length - 1];
    const fiYears = fiMonth !== null ? Math.floor(fiMonth / 12) : null;
    const fiRemMonths = fiMonth !== null ? fiMonth % 12 : null;
    let estimatedDateLabel = 'Fora do prazo simulado';
    if (fiMonth !== null) {
      const targetDate = new Date();
      targetDate.setMonth(targetDate.getMonth() + fiMonth);
      estimatedDateLabel = targetDate.toLocaleDateString('pt-BR', {
        month: 'short',
        year: 'numeric',
      });
    }

    const magicYears = magicMonth !== null ? (magicMonth / 12).toFixed(1) : null;

    // Effective real annual rate (Fisher equation)
    const netAnnual = (Math.pow(1 + rMonthNet, 12) - 1) * 100;
    const realAnnualRate = ((1 + netAnnual / 100) / (1 + inflationPct / 100) - 1) * 100;

    return {
      points,
      targetPatrimony: Math.round(targetPatrimony),
      finalSelected: last.selectedTotal,
      finalCompoundFull: last.compoundFull,
      finalCompoundPartial: last.compoundPartial,
      finalSimple: last.simpleTotal,
      totalInvested: last.invested,
      totalInterest: last.selectedInterest,
      withdrawnCumulative: last.withdrawnCumulative,
      finalMonthlyPassive: last.monthlyPassive,
      advantageOverSimple: last.compoundFull - last.simpleTotal,
      fiMonth,
      fiYears,
      fiRemMonths,
      estimatedDateLabel,
      magicYears,
      netAnnual,
      realAnnualRate,
    };
  }, [
    initialPatrimony,
    monthlyContribution,
    annualContribGrowthPct,
    monthlyNominalRate,
    inflationPct,
    taxRatePct,
    reinvestPct,
    totalMonths,
    targetMonthlyIncome,
    safeYieldAnnualPct,
    adjustForInflation,
    mode,
  ]);

  const applyPreset = (p: (typeof SCENARIO_PRESETS)[number]) => {
    setRateUnit('ANUAL');
    setRateValue(p.rateAnnual);
    setInflationPct(p.inflation);
    setTaxRatePct(p.tax);
    setSafeYieldAnnualPct(p.dy);
  };

  const pieData = [
    { name: 'Total Aportado', value: sim.totalInvested, color: '#3B82F6' },
    { name: 'Juros Acumulados', value: Math.max(0, sim.totalInterest), color: '#10B981' },
  ];

  const interestSharePct =
    sim.finalSelected > 0 ? (sim.totalInterest / sim.finalSelected) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* TOP BAR: REGIME SELECTOR + SCENARIO PRESETS + REAL/NOMINAL TOGGLE */}
      <Card className="p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Regime selector */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536] flex-wrap">
            <button
              type="button"
              onClick={() => setMode('COMPOSTO_REINVEST')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'COMPOSTO_REINVEST'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" /> Juros Compostos (Reinvestindo 100%)
            </button>
            <button
              type="button"
              onClick={() => setMode('COMPOSTO_PARCIAL')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'COMPOSTO_PARCIAL'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reinvestimento Parcial ({reinvestPct}%)
            </button>
            <button
              type="button"
              onClick={() => setMode('SIMPLES')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                mode === 'SIMPLES'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Scale className="h-3.5 w-3.5" /> Juros Simples
            </button>
          </div>

          {/* Nominal vs Real purchasing power toggle */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setAdjustForInflation((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                adjustForInflation
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                  : 'bg-slate-50 dark:bg-[#0B0E14] text-slate-500 border-slate-200 dark:border-[#1E2536]'
              }`}
              title="Desconta a inflação para mostrar valores no poder de compra de hoje"
            >
              {adjustForInflation ? '✓ Poder de Compra Hoje (Real)' : 'Valor Nominal (Sem descontar IPCA)'}
            </button>
          </div>
        </div>

        {/* Scenario presets */}
        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-slate-200/70 dark:border-[#1E2536]">
          <span className="text-[11px] font-semibold text-slate-400">Cenários rápidos:</span>
          {SCENARIO_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] hover:border-violet-500/40 text-slate-700 dark:text-slate-300 transition-colors"
            >
              {p.label} <span className={`font-mono-num ${p.color}`}>({p.rateAnnual}% a.a.)</span>
            </button>
          ))}
          <span className="ml-auto text-[11px] font-mono-num text-slate-400">
            Taxa líquida: <strong className="text-slate-700 dark:text-slate-200">{sim.netAnnual.toFixed(2)}% a.a.</strong> · Real:{' '}
            <strong className={sim.realAnnualRate >= 0 ? 'text-emerald-500' : 'text-rose-500'}>
              {sim.realAnnualRate.toFixed(2)}% a.a.
            </strong>
          </span>
        </div>
      </Card>

      {/* KPI RESULTS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Patrimônio Final ({horizonUnit === 'ANOS' ? `${horizonValue} anos` : `${horizonValue}m`})
            </span>
            <div className="p-2 rounded-xl bg-violet-500/12 text-violet-500">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={formatBRL(sim.finalSelected)}
            privacyMode={privacyMode}
            className="text-xl font-bold text-slate-900 dark:text-white mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Aportado:{' '}
            <MoneyValue value={formatBRL(sim.totalInvested, true)} privacyMode={privacyMode} className="font-semibold text-blue-500" />{' '}
            · Juros:{' '}
            <MoneyValue value={formatBRL(sim.totalInterest, true)} privacyMode={privacyMode} className="font-semibold text-emerald-500" />
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center">
              Vantagem Compostos vs. Simples
              <InfoTooltip
                title="Efeito Bola de Neve"
                text="Mostra quanto dinheiro extra você ganha ao reinvestir os juros (juros sobre juros) em comparação com juros simples, onde o rendimento incide apenas sobre o valor aportado."
              />
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/12 text-emerald-500">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={`+${formatBRL(sim.advantageOverSimple)}`}
            privacyMode={privacyMode}
            className="text-xl font-bold text-emerald-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Simples daria{' '}
            <MoneyValue value={formatBRL(sim.finalSimple, true)} privacyMode={privacyMode} className="font-semibold text-amber-500" />{' '}
            vs{' '}
            <MoneyValue value={formatBRL(sim.finalCompoundFull, true)} privacyMode={privacyMode} className="font-semibold text-violet-500" />
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center">
              Independência Financeira (Meta)
              <InfoTooltip
                title="Independência Financeira (FI)"
                text="Patrimônio Alvo = Renda Mensal Desejada ÷ (DY anual ÷ 12). É o valor necessário para que seus rendimentos paguem seu custo de vida sem precisar trabalhar."
              />
            </span>
            <div className="p-2 rounded-xl bg-blue-500/12 text-blue-500">
              <CalendarCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="font-mono-num text-xl font-bold text-blue-500 mt-3 capitalize">
            {sim.estimatedDateLabel}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {sim.fiYears !== null
              ? `Em ${sim.fiYears}a ${sim.fiRemMonths}m · Alvo ${formatBRL(sim.targetPatrimony, true)}`
              : `Alvo: ${formatBRL(sim.targetPatrimony, true)} (${safeYieldAnnualPct}% a.a.)`}
          </p>
        </Card>

        <Card hover>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {mode === 'COMPOSTO_PARCIAL' ? 'Renda Final + Sacada' : 'Renda Passiva Projetada'}
            </span>
            <div className="p-2 rounded-xl bg-amber-500/12 text-amber-500">
              <Coins className="h-4 w-4" />
            </div>
          </div>
          <MoneyValue
            value={`${formatBRL(sim.finalMonthlyPassive)}/mês`}
            privacyMode={privacyMode}
            className="text-xl font-bold text-violet-500 mt-3"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {mode === 'COMPOSTO_PARCIAL'
              ? `Sacado no período: ${formatBRL(sim.withdrawnCumulative, true)}`
              : sim.magicYears
              ? `Juros superam aporte em ${sim.magicYears} anos`
              : `Baseado em DY de ${safeYieldAnnualPct}% a.a.`}
          </p>
        </Card>
      </div>

      {/* CONTROLS + CHARTS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* LEFT: COMPLETE PARAMETERS PANEL */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-violet-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Parâmetros
              </h2>
            </div>
            {currentPatrimony > 0 && (
              <button
                type="button"
                onClick={() => setInitialPatrimony(Math.round(currentPatrimony))}
                className="text-[11px] font-semibold text-violet-500 hover:underline"
              >
                Usar carteira ({formatBRL(currentPatrimony, true)})
              </button>
            )}
          </div>

          <div className="space-y-3.5 text-xs">
            {/* Patrimônio Inicial */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Valor Inicial (R$)</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={initialPatrimony}
                  onChange={(e) => setInitialPatrimony(Math.max(0, Number(e.target.value)))}
                  className="w-28 text-right px-2 py-1 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <input
                type="range"
                min={0}
                max={500000}
                step={1000}
                value={Math.min(500000, initialPatrimony)}
                onChange={(e) => setInitialPatrimony(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>

            {/* Aporte Mensal */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Aporte Mensal (R$)</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={monthlyContribution}
                  onChange={(e) => setMonthlyContribution(Math.max(0, Number(e.target.value)))}
                  className="w-28 text-right px-2 py-1 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <input
                type="range"
                min={0}
                max={20000}
                step={100}
                value={Math.min(20000, monthlyContribution)}
                onChange={(e) => setMonthlyContribution(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>

            {/* Taxa de Juros + Anual/Mensal */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Taxa de Juros (%)</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={rateUnit === 'ANUAL' ? 50 : 10}
                    step={0.1}
                    value={rateValue}
                    onChange={(e) => setRateValue(Math.max(0, Number(e.target.value)))}
                    className="w-20 text-right px-2 py-1 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-emerald-500"
                  />
                  <select
                    value={rateUnit}
                    onChange={(e) => {
                      const next = e.target.value as RateUnit;
                      if (next === 'MENSAL' && rateUnit === 'ANUAL') {
                        setRateValue(Number(monthlyNominalRate.toFixed(2)));
                      } else if (next === 'ANUAL' && rateUnit === 'MENSAL') {
                        setRateValue(Number(annualNominalRate.toFixed(2)));
                      }
                      setRateUnit(next);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <option value="ANUAL">% a.a.</option>
                    <option value="MENSAL">% a.m.</option>
                  </select>
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mb-1">
                Equivalente: <strong className="font-mono-num">{annualNominalRate.toFixed(2)}% a.a.</strong> ·{' '}
                <strong className="font-mono-num">{monthlyNominalRate.toFixed(2)}% a.m.</strong>
              </p>
              <input
                type="range"
                min={0.5}
                max={rateUnit === 'ANUAL' ? 25 : 2.5}
                step={rateUnit === 'ANUAL' ? 0.5 : 0.05}
                value={Math.min(rateUnit === 'ANUAL' ? 25 : 2.5, rateValue)}
                onChange={(e) => setRateValue(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>

            {/* Prazo (Anos ou Meses) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Período</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={horizonUnit === 'ANOS' ? 50 : 600}
                    value={horizonValue}
                    onChange={(e) => setHorizonValue(Math.max(1, Number(e.target.value)))}
                    className="w-16 text-right px-2 py-1 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                  />
                  <select
                    value={horizonUnit}
                    onChange={(e) => {
                      const next = e.target.value as HorizonUnit;
                      if (next === 'MESES' && horizonUnit === 'ANOS') {
                        setHorizonValue(horizonValue * 12);
                      } else if (next === 'ANOS' && horizonUnit === 'MESES') {
                        setHorizonValue(Math.max(1, Math.round(horizonValue / 12)));
                      }
                      setHorizonUnit(next);
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <option value="ANOS">Anos</option>
                    <option value="MESES">Meses</option>
                  </select>
                </div>
              </div>
              <input
                type="range"
                min={1}
                max={horizonUnit === 'ANOS' ? 40 : 360}
                step={1}
                value={Math.min(horizonUnit === 'ANOS' ? 40 : 360, horizonValue)}
                onChange={(e) => setHorizonValue(Number(e.target.value))}
                className="w-full accent-violet-600"
              />
            </div>

            {/* Reinvestimento Parcial Slider (highlighted when COMPOSTO_PARCIAL) */}
            {mode === 'COMPOSTO_PARCIAL' && (
              <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/25">
                <div className="flex justify-between mb-1">
                  <span className="font-semibold text-violet-400">Reinvestir dos Juros</span>
                  <span className="font-mono-num font-bold text-violet-400">
                    {reinvestPct}% (Saca {100 - reinvestPct}%)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={reinvestPct}
                  onChange={(e) => setReinvestPct(Number(e.target.value))}
                  className="w-full accent-violet-500"
                />
              </div>
            )}

            {/* Advanced Row: Inflação, IR, Reajuste Aporte */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">IPCA (% a.a.)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.1}
                  value={inflationPct}
                  onChange={(e) => setInflationPct(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">IR Juros (%)</label>
                <input
                  type="number"
                  min={0}
                  max={27.5}
                  step={0.5}
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(Math.max(0, Math.min(35, Number(e.target.value))))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Aporte +%/ano</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={1}
                  value={annualContribGrowthPct}
                  onChange={(e) => setAnnualContribGrowthPct(Math.max(0, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Meta Renda Passiva + DY */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-[#1E2536]">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Renda Alvo / Mês (R$)</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={targetMonthlyIncome}
                  onChange={(e) => setTargetMonthlyIncome(Math.max(100, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-violet-500"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">DY / Retirada (% a.a.)</label>
                <input
                  type="number"
                  min={2}
                  max={18}
                  step={0.5}
                  value={safeYieldAnnualPct}
                  onChange={(e) => setSafeYieldAnnualPct(Math.max(1, Number(e.target.value)))}
                  className="w-full px-2 py-1.5 rounded-lg font-mono-num font-bold bg-slate-100 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#1E2536] text-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-violet-500/10 border border-violet-500/20 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-violet-500 shrink-0 mt-0.5" />
            <span>
              <strong>Bola de Neve:</strong>{' '}
              <span className="font-mono-num font-bold text-emerald-500">
                {interestSharePct.toFixed(1)}%
              </span>{' '}
              do seu patrimônio final virá dos juros.
              {sim.magicYears && (
                <>
                  {' '}
                  No ano <strong>{sim.magicYears}</strong>, os juros mensais superam o seu próprio aporte!
                </>
              )}
            </span>
          </div>
        </Card>

        {/* RIGHT: INTERACTIVE CHARTS */}
        <Card className="xl:col-span-2 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {chartTab === 'comparativo'
                  ? 'Comparativo: Compostos vs. Simples vs. Aportado'
                  : chartTab === 'renda'
                  ? 'Evolução da Renda Passiva Mensal'
                  : 'Composição Final: Aportes vs. Juros'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {adjustForInflation
                  ? `Valores corrigidos pelo IPCA (${inflationPct}% a.a.) em poder de compra de hoje`
                  : 'Valores nominais futuros (sem descontar inflação)'}
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0B0E14] p-1 border border-slate-200 dark:border-[#1E2536]">
              <button
                type="button"
                onClick={() => setChartTab('comparativo')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  chartTab === 'comparativo'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Curva Comparativa
              </button>
              <button
                type="button"
                onClick={() => setChartTab('renda')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  chartTab === 'renda'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Renda Mensal
              </button>
              <button
                type="button"
                onClick={() => setChartTab('composicao')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                  chartTab === 'composicao'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Composição
              </button>
            </div>
          </div>

          {/* CHART TAB 1: COMPARATIVO */}
          {chartTab === 'comparativo' && (
            <>
              <div className="h-80 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={sim.points} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fiCompFull" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.38} />
                        <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="fiInvGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis
                      dataKey="calendarYear"
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={70}
                      tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131722',
                        border: '1px solid #1E2536',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v: number, name: string) => [
                        privacyMode ? 'R$ ••••••' : formatBRL(v),
                        name === 'compoundFull'
                          ? 'Composto (100% Reinvest.)'
                          : name === 'compoundPartial'
                          ? `Composto (${reinvestPct}% Reinvest.)`
                          : name === 'simpleTotal'
                          ? 'Juros Simples'
                          : 'Total Aportado',
                      ]}
                    />
                    <ReferenceLine
                      y={sim.targetPatrimony}
                      stroke="#10B981"
                      strokeDasharray="6 4"
                      strokeWidth={2}
                      label={{
                        value: 'Meta FI',
                        position: 'insideTopRight',
                        fill: '#10B981',
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="compoundFull"
                      stroke="#8B5CF6"
                      strokeWidth={mode === 'COMPOSTO_REINVEST' ? 3 : 2}
                      fill="url(#fiCompFull)"
                    />
                    {mode === 'COMPOSTO_PARCIAL' && (
                      <Line
                        type="monotone"
                        dataKey="compoundPartial"
                        stroke="#06B6D4"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    )}
                    <Line
                      type="monotone"
                      dataKey="simpleTotal"
                      stroke="#F59E0B"
                      strokeWidth={mode === 'SIMPLES' ? 3 : 2}
                      strokeDasharray={mode === 'SIMPLES' ? undefined : '5 4'}
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="invested"
                      stroke="#3B82F6"
                      strokeWidth={1.8}
                      fill="url(#fiInvGrad)"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-violet-500" /> Juros Compostos (100%)
                </span>
                {mode === 'COMPOSTO_PARCIAL' && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-cyan-500" /> Parcial ({reinvestPct}%)
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" /> Juros Simples
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" /> Só Aportado
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 bg-emerald-500" /> Meta FI
                </span>
              </div>
            </>
          )}

          {/* CHART TAB 2: RENDA PASSIVA MENSAL */}
          {chartTab === 'renda' && (
            <div className="h-80 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sim.points} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fiPassiveGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="calendarYear" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#94A3B8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={66}
                    tickFormatter={(v) => (privacyMode ? '•••' : formatBRL(v, true))}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(v: number) => [
                      privacyMode ? 'R$ ••••••' : `${formatBRL(v)}/mês`,
                      'Renda Passiva',
                    ]}
                  />
                  <ReferenceLine
                    y={targetMonthlyIncome}
                    stroke="#8B5CF6"
                    strokeDasharray="6 4"
                    strokeWidth={2}
                    label={{
                      value: `Meta ${formatBRL(targetMonthlyIncome, true)}/mês`,
                      position: 'insideTopRight',
                      fill: '#8B5CF6',
                      fontSize: 11,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="monthlyPassive"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#fiPassiveGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* CHART TAB 3: COMPOSIÇÃO + COMPARATIVO FINAL */}
          {chartTab === 'composicao' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center flex-1">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#131722',
                        border: '1px solid #1E2536',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#F8FAFC',
                      }}
                      formatter={(v: number) => [privacyMode ? 'R$ ••••••' : formatBRL(v), 'Valor']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">Composto (100% Reinvestido)</p>
                  <MoneyValue value={formatBRL(sim.finalCompoundFull)} privacyMode={privacyMode} className="text-base font-extrabold text-violet-500 mt-0.5" />
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">Composto Parcial ({reinvestPct}% Reinvest.)</p>
                  <MoneyValue value={formatBRL(sim.finalCompoundPartial)} privacyMode={privacyMode} className="text-base font-extrabold text-cyan-500 mt-0.5" />
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">Juros Simples (Sem juros sobre juros)</p>
                  <MoneyValue value={formatBRL(sim.finalSimple)} privacyMode={privacyMode} className="text-base font-extrabold text-amber-500 mt-0.5" />
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200 dark:border-[#1E2536]">
                  <p className="text-[11px] text-slate-400">Total Aportado do Bolso</p>
                  <MoneyValue value={formatBRL(sim.totalInvested)} privacyMode={privacyMode} className="text-base font-extrabold text-blue-500 mt-0.5" />
                </div>
              </div>
            </div>
          )}

          {/* Mini Bar: Juros Ganhos por Ano */}
          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#1E2536]">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
              <span>Juros gerados a cada ano (aceleração da bola de neve)</span>
              <span className="font-mono-num font-semibold text-emerald-500">
                Último ano: +{formatBRL(sim.points[sim.points.length - 1]?.yearlyInterest ?? 0, true)}
              </span>
            </div>
            <div className="h-20 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sim.points.slice(1)}>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131722',
                      border: '1px solid #1E2536',
                      borderRadius: '10px',
                      fontSize: '11px',
                      color: '#F8FAFC',
                    }}
                    formatter={(v: number) => [privacyMode ? 'R$ •••' : formatBRL(v), 'Juros no Ano']}
                    labelFormatter={(l) => `Ano ${l}`}
                  />
                  <Bar dataKey="yearlyInterest" fill="#10B981" radius={[3, 3, 0, 0]} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
      </div>

      {/* YEAR-BY-YEAR BREAKDOWN TABLE */}
      <Card className="p-0 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTable((s) => !s)}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-[#181E2E] transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Table2 className="h-4 w-4 text-violet-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tabela Comparativa Ano a Ano ({sim.points.length - 1} anos)
              </h3>
              <p className="text-[11px] text-slate-400">
                Veja a evolução exata: Aportado, Juros no Ano, Compostos, Simples, Diferença e Renda Passiva
              </p>
            </div>
          </div>
          {showTable ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showTable && (
          <div className="overflow-x-auto border-t border-slate-200 dark:border-[#1E2536]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#0E121B] text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-[#1E2536]">
                  <th className="py-2.5 px-4">Ano</th>
                  <th className="py-2.5 px-3 text-right">Aportado</th>
                  <th className="py-2.5 px-3 text-right">Juros no Ano</th>
                  <th className="py-2.5 px-3 text-right">Compostos (100%)</th>
                  <th className="py-2.5 px-3 text-right">Juros Simples</th>
                  <th className="py-2.5 px-3 text-right">Ganho Bola de Neve</th>
                  <th className="py-2.5 px-4 text-right">Renda Passiva/mês</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-[#1E2536]/60 font-mono-num">
                {sim.points.map((pt) => {
                  const hitFI = pt.selectedTotal >= sim.targetPatrimony;
                  return (
                    <tr
                      key={pt.year}
                      className={
                        hitFI
                          ? 'bg-emerald-500/5 hover:bg-emerald-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-[#181E2E]'
                      }
                    >
                      <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {pt.calendarYear}{' '}
                        <span className="text-[10px] text-slate-400">({pt.year}a)</span>
                        {hitFI && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 font-sans font-bold">
                            <Target className="h-2.5 w-2.5" /> FI
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-blue-500">
                        <MoneyValue value={formatBRL(pt.invested)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 px-3 text-right text-emerald-500">
                        +<MoneyValue value={formatBRL(pt.yearlyInterest)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-violet-500">
                        <MoneyValue value={formatBRL(pt.compoundFull)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-500">
                        <MoneyValue value={formatBRL(pt.simpleTotal)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-500">
                        +<MoneyValue value={formatBRL(pt.advantageOverSimple)} privacyMode={privacyMode} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                        <MoneyValue value={formatBRL(pt.monthlyPassive)} privacyMode={privacyMode} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
