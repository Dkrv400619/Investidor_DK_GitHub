import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, BarChart3 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string | number;
  fallbackTitle?: string;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao renderizar este componente.',
    };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {
    // Error is captured and presented gracefully via fallback UI
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.compact) {
      return (
        <div className="p-4 rounded-xl bg-rose-500/8 border border-rose-500/25 flex flex-col items-center justify-center text-center gap-2 min-h-[160px]">
          <BarChart3 className="h-6 w-6 text-rose-500" />
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            {this.props.fallbackTitle ?? 'Não foi possível renderizar este gráfico'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold mt-1"
          >
            <RefreshCw className="h-3 w-3" /> Tentar novamente
          </button>
        </div>
      );
    }

    return (
      <div className="min-h-[320px] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131722] border border-rose-500/30 p-6 text-center space-y-4 shadow-xl">
          <div className="h-12 w-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {this.props.fallbackTitle ?? 'Algo deu errado nesta tela'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Seus dados continuam salvos com segurança. Você pode tentar recarregar este módulo ou a
              aplicação.
            </p>
          </div>
          <p className="text-[11px] font-mono-num text-rose-500 bg-rose-500/8 rounded-xl p-2.5 break-words">
            {this.state.errorMessage}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Tentar Novamente
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#1E2536] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-violet-500"
            >
              Recarregar App
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export const ChartErrorBoundary: React.FC<{
  children: ReactNode;
  title?: string;
}> = ({ children, title }) => (
  <ErrorBoundary compact fallbackTitle={title ?? 'Erro ao exibir gráfico'}>
    {children}
  </ErrorBoundary>
);
