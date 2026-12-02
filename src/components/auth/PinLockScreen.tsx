import React, { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck, Delete, KeyRound, LogOut, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePin } from '../../contexts/PinContext';

export const PinLockScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const {
    hasPin,
    pinLength,
    attemptsRemaining,
    isLockedOut,
    setupPin,
    unlockWithPin,
    resetPinWithPassword,
  } = usePin();

  // Setup state (when !hasPin)
  const [desiredLength, setDesiredLength] = useState<4 | 6>(4);
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');

  // Input buffer (used for both unlock and setup)
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Forgot PIN fallback via Firebase password
  const [showForgot, setShowForgot] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');

  const targetLength = hasPin ? pinLength : desiredLength;

  const handleCompleteDigits = useCallback(
    async (value: string) => {
      setBusy(true);
      setError(null);
      try {
        if (!hasPin) {
          if (setupStep === 'create') {
            setFirstPin(value);
            setDigits('');
            setSetupStep('confirm');
          } else {
            if (value !== firstPin) {
              setError('Os PINs não coincidem. Tente novamente.');
              setDigits('');
              setFirstPin('');
              setSetupStep('create');
            } else {
              await setupPin(value);
              setDigits('');
            }
          }
        } else {
          const ok = await unlockWithPin(value);
          if (!ok) {
            setError('PIN incorreto.');
            setDigits('');
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao validar PIN.');
        setDigits('');
      } finally {
        setBusy(false);
      }
    },
    [hasPin, setupStep, firstPin, setupPin, unlockWithPin]
  );

  const pushDigit = useCallback(
    (d: string) => {
      if (busy || (hasPin && isLockedOut) || showForgot) return;
      setError(null);
      setDigits((prev) => {
        if (prev.length >= targetLength) return prev;
        const next = prev + d;
        if (next.length === targetLength) {
          void handleCompleteDigits(next);
        }
        return next;
      });
    },
    [busy, hasPin, isLockedOut, showForgot, targetLength, handleCompleteDigits]
  );

  const popDigit = useCallback(() => {
    if (busy || showForgot) return;
    setDigits((prev) => prev.slice(0, -1));
  }, [busy, showForgot]);

  // Keyboard support (desktop)
  useEffect(() => {
    if (showForgot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pushDigit, popDigit, showForgot]);

  const handleResetWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountPassword) return;
    setBusy(true);
    setError(null);
    const res = await resetPinWithPassword(accountPassword);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Senha incorreta.');
    } else {
      setShowForgot(false);
      setAccountPassword('');
      setSetupStep('create');
      setFirstPin('');
      setDigits('');
    }
  };

  return (
    <div className="min-h-dvh bg-[#0B0E14] text-slate-100 flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-sm rounded-2xl bg-[#131722] border border-[#1E2536] p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="h-12 w-12 rounded-2xl bg-violet-600/20 border border-violet-500/40 text-violet-400 flex items-center justify-center mx-auto">
            {hasPin ? <Lock className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
          </div>
          <h1 className="text-lg font-extrabold text-white">
            {showForgot
              ? 'Redefinir PIN'
              : !hasPin
              ? setupStep === 'create'
                ? 'Crie seu PIN de Acesso'
                : 'Confirme seu PIN'
              : 'Investidor DK Bloqueado'}
          </h1>
          <p className="text-xs text-slate-400">
            {showForgot
              ? 'Confirme a senha da sua conta Firebase para criar um novo PIN.'
              : !hasPin
              ? setupStep === 'create'
                ? 'Este PIN será solicitado sempre que você abrir ou retornar ao app.'
                : 'Digite novamente o mesmo PIN para confirmar.'
              : `Digite seu PIN de ${pinLength} dígitos (${user?.email ?? ''})`}
          </p>
        </div>

        {/* Length selector on initial setup */}
        {!hasPin && setupStep === 'create' && !showForgot && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0E14] border border-[#1E2536] text-xs">
            {([4, 6] as const).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => {
                  setDesiredLength(len);
                  setDigits('');
                }}
                className={`py-1.5 rounded-lg font-bold transition-all ${
                  desiredLength === len ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                PIN de {len} dígitos
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2 justify-center">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {showForgot || (hasPin && isLockedOut) ? (
          <form onSubmit={handleResetWithPassword} className="space-y-3 text-xs">
            {isLockedOut && !showForgot && (
              <p className="text-center text-rose-400 font-semibold">
                Limite de tentativas excedido. Confirme sua senha do Firebase para desbloquear e
                definir um novo PIN.
              </p>
            )}
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Senha da conta ({user?.email})
              </label>
              <input
                type="password"
                required
                autoFocus
                value={accountPassword}
                onChange={(e) => setAccountPassword(e.target.value)}
                placeholder="Digite sua senha do Firebase"
                className="w-full px-3 py-2.5 rounded-xl bg-[#0B0E14] border border-[#1E2536] text-white focus:outline-none focus:border-violet-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !accountPassword}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy ? 'Verificando...' : 'Confirmar Senha e Redefinir PIN'}
            </button>
            {!isLockedOut && (
              <button
                type="button"
                onClick={() => {
                  setShowForgot(false);
                  setError(null);
                }}
                className="w-full py-2 text-slate-400 hover:text-white font-medium"
              >
                Voltar para o PIN
              </button>
            )}
          </form>
        ) : (
          <>
            {/* Dots Indicator */}
            <div className="flex items-center justify-center gap-3 py-2">
              {Array.from({ length: targetLength }).map((_, idx) => {
                const filled = idx < digits.length;
                return (
                  <span
                    key={idx}
                    className={`h-3.5 w-3.5 rounded-full transition-all ${
                      filled
                        ? 'bg-violet-500 scale-110 shadow-md shadow-violet-500/40'
                        : 'bg-[#0B0E14] border-2 border-[#2A334B]'
                    }`}
                  />
                );
              })}
            </div>

            {hasPin && attemptsRemaining < 5 && (
              <p className="text-center text-[11px] text-amber-400 font-mono-num">
                {attemptsRemaining} {attemptsRemaining === 1 ? 'tentativa restante' : 'tentativas restantes'}
              </p>
            )}

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2.5 pt-1">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={busy}
                  onClick={() => pushDigit(num)}
                  className="h-13 rounded-xl bg-[#0B0E14] hover:bg-[#1A2030] active:scale-95 border border-[#1E2536] text-lg font-mono-num font-bold text-white transition-all"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void logout()}
                title="Sair da conta"
                className="h-13 rounded-xl bg-[#0B0E14] hover:bg-rose-500/15 border border-[#1E2536] text-slate-400 hover:text-rose-400 flex items-center justify-center transition-all"
              >
                <LogOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => pushDigit('0')}
                className="h-13 rounded-xl bg-[#0B0E14] hover:bg-[#1A2030] active:scale-95 border border-[#1E2536] text-lg font-mono-num font-bold text-white transition-all"
              >
                0
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={popDigit}
                aria-label="Apagar dígito"
                className="h-13 rounded-xl bg-[#0B0E14] hover:bg-[#1A2030] active:scale-95 border border-[#1E2536] text-slate-400 hover:text-white flex items-center justify-center transition-all"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>

            {hasPin && (
              <div className="pt-2 border-t border-[#1E2536] flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgot(true);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-400 hover:underline"
                >
                  <KeyRound className="h-3.5 w-3.5" /> Esqueci meu PIN
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
