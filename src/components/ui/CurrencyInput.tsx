import React from 'react';

interface CurrencyInputProps {
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  autoFocus?: boolean;
  prefix?: string;
}

export function formatCentsToBrl(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  const value = safe / 100;
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Input monetário no padrão brasileiro (ex: 1.234,56) com máscara automática de centavos
 * estilo aplicativo bancário (Nubank/Inter) e teclado numérico no celular.
 */
export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  value,
  onChange,
  placeholder = '0,00',
  required,
  className = '',
  autoFocus,
  prefix = 'R$',
}) => {
  const cents = Math.round((Number.isFinite(value) ? value : 0) * 100);
  const display = cents > 0 ? formatCentsToBrl(cents) : '';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (!digits) {
      onChange(0);
      return;
    }
    // Cap at 999.999.999,99 to prevent overflow
    const trimmed = digits.slice(0, 11);
    const nextCents = parseInt(trimmed, 10);
    onChange(Number((nextCents / 100).toFixed(2)));
  };

  return (
    <div className="relative flex items-center w-full">
      {prefix && (
        <span className="absolute left-3 text-xs font-bold text-slate-400 pointer-events-none select-none">
          {prefix}
        </span>
      )}
      <input
        type="text"
        inputMode="numeric"
        autoFocus={autoFocus}
        required={required}
        value={display}
        onChange={handleChange}
        placeholder={placeholder}
        className={`w-full font-mono-num font-bold ${prefix ? 'pl-9' : 'pl-3'} pr-3 ${className}`}
      />
    </div>
  );
};
