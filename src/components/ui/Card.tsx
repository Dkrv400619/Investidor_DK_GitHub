import React from 'react';
import { cn } from '../../utils/cn';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  hover = false,
  ...props
}) => {
  return (
    <div
      className={cn(
        'fintech-card p-5',
        hover && 'fintech-card-hover',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const SkeletonBox: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={cn(
      'animate-pulse rounded-lg bg-slate-200/80 dark:bg-[#1E2536]/80',
      className
    )}
  />
);
