import React from 'react';
import { cn } from '../../utils/cn';

interface MoneyValueProps {
  value: string;
  privacyMode: boolean;
  className?: string;
}

export const MoneyValue: React.FC<MoneyValueProps> = ({
  value,
  privacyMode,
  className,
}) => {
  return (
    <span
      className={cn(
        'font-mono-num inline-block transition-all duration-200',
        privacyMode && 'privacy-blur',
        className
      )}
    >
      {privacyMode ? 'R$ ••••••' : value}
    </span>
  );
};
