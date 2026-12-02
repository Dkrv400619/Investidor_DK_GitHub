import React from 'react';
import { Card } from './Card';

export const ViewSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Carregando conteúdo">
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i} className="p-4 space-y-3">
          <div className="h-3 w-24 rounded bg-slate-200 dark:bg-[#1E2536]" />
          <div className="h-7 w-36 rounded-lg bg-slate-200 dark:bg-[#1E2536]" />
          <div className="h-2.5 w-28 rounded bg-slate-200/80 dark:bg-[#1E2536]/80" />
        </Card>
      ))}
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <Card className="xl:col-span-2 p-5 space-y-4">
        <div className="h-4 w-48 rounded bg-slate-200 dark:bg-[#1E2536]" />
        <div className="h-64 w-full rounded-xl bg-slate-200/70 dark:bg-[#1E2536]/70" />
      </Card>
      <Card className="p-5 space-y-3">
        <div className="h-4 w-36 rounded bg-slate-200 dark:bg-[#1E2536]" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-10 w-full rounded-xl bg-slate-200/70 dark:bg-[#1E2536]/70" />
        ))}
      </Card>
    </div>
  </div>
);

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <Card className="p-8 text-center flex flex-col items-center justify-center gap-2.5">
    <div className="h-11 w-11 rounded-2xl bg-violet-500/10 text-violet-500 flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
      >
        {actionLabel}
      </button>
    )}
  </Card>
);
