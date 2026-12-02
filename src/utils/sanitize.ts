/**
 * Utilitários de validação e sanitização de inputs antes da persistência no Firestore.
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function sanitizeText(value: unknown, maxLength = 160): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLength);
}

export function sanitizeNumber(
  value: unknown,
  fallback = 0,
  min = -1_000_000_000_000,
  max = 1_000_000_000_000
): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeIsoDate(value: unknown, fallback?: string): string {
  const str = typeof value === 'string' ? value.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  return fallback ?? new Date().toISOString().slice(0, 10);
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}
