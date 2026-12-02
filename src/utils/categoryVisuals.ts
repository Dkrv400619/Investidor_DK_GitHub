import type React from 'react';
import {
  Utensils,
  Car,
  Home,
  ShoppingBag,
  Repeat,
  HeartPulse,
  Sparkles,
  Gamepad2,
  GraduationCap,
  Flame,
  FileWarning,
  Receipt,
  TrendingUp,
  ShieldCheck,
  Gift,
  PawPrint,
  Briefcase,
  Coins,
  BadgeDollarSign,
  RotateCcw,
  ArrowLeftRight,
  Tag,
  Landmark,
  PiggyBank,
  Wallet,
} from 'lucide-react';
import type { BankAccount } from '../types/personalFinance';

export interface VisualMeta {
  color: string;
  Icon: React.ElementType;
}

export const COLOR_PALETTE: { hex: string; name: string }[] = [
  { hex: '#8B5CF6', name: 'Roxo (Nubank)' },
  { hex: '#F97316', name: 'Laranja (Inter/Itaú)' },
  { hex: '#3B82F6', name: 'Azul (Caixa/BTG)' },
  { hex: '#10B981', name: 'Esmeralda (Stone/Inv.)' },
  { hex: '#EF4444', name: 'Vermelho (Santander)' },
  { hex: '#DC2626', name: 'Rubi (Bradesco)' },
  { hex: '#EAB308', name: 'Amarelo (BB/C6)' },
  { hex: '#F59E0B', name: 'Âmbar' },
  { hex: '#EC4899', name: 'Rosa' },
  { hex: '#F43F5E', name: 'Coral' },
  { hex: '#D946EF', name: 'Fúcsia' },
  { hex: '#6366F1', name: 'Índigo' },
  { hex: '#0EA5E9', name: 'Azul Celeste' },
  { hex: '#06B6D4', name: 'Ciano' },
  { hex: '#14B8A6', name: 'Turquesa' },
  { hex: '#22C55E', name: 'Verde Claro' },
  { hex: '#84CC16', name: 'Lima' },
  { hex: '#B45309', name: 'Bronze' },
  { hex: '#64748B', name: 'Cinza Ardósia' },
  { hex: '#334155', name: 'Grafite' },
];

const CUSTOM_CAT_COLORS_KEY = 'dk_custom_cat_colors_v1';

let customColorsCache: Record<string, string> | null = null;

export function getCustomCategoryColors(): Record<string, string> {
  if (customColorsCache) return customColorsCache;
  try {
    const raw = window.localStorage.getItem(CUSTOM_CAT_COLORS_KEY);
    customColorsCache = raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    customColorsCache = {};
  }
  return customColorsCache;
}

export function setCustomCategoryColor(category: string, color: string): Record<string, string> {
  const key = (category || '').trim().toLowerCase();
  if (!key) return getCustomCategoryColors();
  const next = { ...getCustomCategoryColors(), [key]: color };
  customColorsCache = next;
  try {
    window.localStorage.setItem(CUSTOM_CAT_COLORS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

const FALLBACK_COLORS = COLOR_PALETTE.map((c) => c.hex);

const CATEGORY_MAP: Record<string, VisualMeta> = {
  alimentação: { color: '#F97316', Icon: Utensils },
  transporte: { color: '#3B82F6', Icon: Car },
  moradia: { color: '#8B5CF6', Icon: Home },
  compras: { color: '#EC4899', Icon: ShoppingBag },
  assinaturas: { color: '#06B6D4', Icon: Repeat },
  saúde: { color: '#EF4444', Icon: HeartPulse },
  'cuidados pessoais': { color: '#D946EF', Icon: Sparkles },
  lazer: { color: '#14B8A6', Icon: Gamepad2 },
  educação: { color: '#6366F1', Icon: GraduationCap },
  'gastos fúteis': { color: '#F43F5E', Icon: Flame },
  'dívidas e obrigações': { color: '#DC2626', Icon: FileWarning },
  'impostos e taxas': { color: '#64748B', Icon: Receipt },
  investimentos: { color: '#10B981', Icon: TrendingUp },
  'reserva de emergência': { color: '#0EA5E9', Icon: ShieldCheck },
  'família / presentes': { color: '#F59E0B', Icon: Gift },
  pet: { color: '#84CC16', Icon: PawPrint },
  salário: { color: '#10B981', Icon: Briefcase },
  'freelance / extra': { color: '#22C55E', Icon: Coins },
  'proventos / dividendos': { color: '#10B981', Icon: BadgeDollarSign },
  reembolsos: { color: '#06B6D4', Icon: RotateCcw },
  reembolso: { color: '#06B6D4', Icon: RotateCcw },
  transferências: { color: '#3B82F6', Icon: ArrowLeftRight },
  transferência: { color: '#3B82F6', Icon: ArrowLeftRight },
  'transferência entre contas': { color: '#3B82F6', Icon: ArrowLeftRight },
  outros: { color: '#64748B', Icon: Tag },
};

export function getCategoryVisual(category: string): VisualMeta {
  const key = (category || '').trim().toLowerCase();
  const customColor = getCustomCategoryColors()[key];

  if (CATEGORY_MAP[key]) {
    return customColor ? { ...CATEGORY_MAP[key], color: customColor } : CATEGORY_MAP[key];
  }

  // Partial match fallback for custom/legacy names
  for (const [k, meta] of Object.entries(CATEGORY_MAP)) {
    if (key.includes(k) || k.includes(key)) {
      if (key.length >= 4) {
        return customColor ? { ...meta, color: customColor } : meta;
      }
    }
  }

  // Deterministic vibrant color for any user-created category
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % FALLBACK_COLORS.length;
  }
  return {
    color: customColor || FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length],
    Icon: Tag,
  };
}

export function getAccountVisual(account?: BankAccount): VisualMeta {
  const color = account?.color || '#6366F1';
  if (!account) return { color, Icon: Landmark };
  if (account.type === 'POUPANCA') return { color, Icon: PiggyBank };
  if (account.type === 'CORRETORA') return { color, Icon: TrendingUp };
  if (account.type === 'CARTEIRA') return { color, Icon: Wallet };
  return { color, Icon: Landmark };
}
