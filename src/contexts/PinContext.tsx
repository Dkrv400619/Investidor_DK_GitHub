import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  clearStoredPin,
  generateSalt,
  hashPin,
  loadStoredPin,
  saveStoredPin,
  verifyPinHash,
  type StoredPinRecord,
} from '../utils/pinCrypto';
import { isValidPinFormat } from '../utils/sanitize';

const MAX_ATTEMPTS = 5;

interface PinContextValue {
  hasPin: boolean;
  isUnlocked: boolean;
  pinLength: number;
  attemptsRemaining: number;
  isLockedOut: boolean;
  setupPin: (pin: string) => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  changePin: (currentPin: string, newPin: string) => Promise<{ ok: boolean; error?: string }>;
  resetPinWithPassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  lockNow: () => void;
}

const PinContext = createContext<PinContextValue | null>(null);

export const PinProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, reauthenticateWithPassword } = useAuth();
  const [storedPin, setStoredPin] = useState<StoredPinRecord | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [attemptsRemaining, setAttemptsRemaining] = useState(MAX_ATTEMPTS);
  const wasHiddenRef = useRef(false);

  // Carrega o hash do PIN do usuário logado e SEMPRE exige desbloqueio ao abrir/trocar usuário
  useEffect(() => {
    if (!user) {
      setStoredPin(null);
      setIsUnlocked(false);
      setAttemptsRemaining(MAX_ATTEMPTS);
      return;
    }
    const existing = loadStoredPin(user.uid);
    setStoredPin(existing);
    setIsUnlocked(false);
    setAttemptsRemaining(MAX_ATTEMPTS);
  }, [user]);

  // Trava automaticamente ao voltar do segundo plano (visibilitychange / mobile PWA switch)
  useEffect(() => {
    if (!user || !storedPin) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenRef.current = true;
      } else if (document.visibilityState === 'visible' && wasHiddenRef.current) {
        wasHiddenRef.current = false;
        setIsUnlocked(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user, storedPin]);

  const setupPin = useCallback(
    async (pin: string) => {
      if (!user) throw new Error('Usuário não autenticado.');
      if (!isValidPinFormat(pin)) {
        throw new Error('O PIN deve conter entre 4 e 6 dígitos numéricos.');
      }
      const salt = generateSalt();
      const hash = await hashPin(pin, salt, user.uid);
      const record: StoredPinRecord = {
        hash,
        salt,
        length: pin.length,
        updatedAt: new Date().toISOString(),
      };
      saveStoredPin(user.uid, record);
      setStoredPin(record);
      setAttemptsRemaining(MAX_ATTEMPTS);
      setIsUnlocked(true);
    },
    [user]
  );

  const unlockWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!user || !storedPin) return false;
      if (attemptsRemaining <= 0) return false;

      const valid = await verifyPinHash(pin, storedPin, user.uid);
      if (valid) {
        setIsUnlocked(true);
        setAttemptsRemaining(MAX_ATTEMPTS);
        return true;
      }
      setAttemptsRemaining((prev) => Math.max(0, prev - 1));
      return false;
    },
    [user, storedPin, attemptsRemaining]
  );

  const changePin = useCallback(
    async (currentPin: string, newPin: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user || !storedPin) return { ok: false, error: 'PIN não configurado.' };
      if (!isValidPinFormat(newPin)) {
        return { ok: false, error: 'O novo PIN deve ter entre 4 e 6 dígitos numéricos.' };
      }
      const valid = await verifyPinHash(currentPin, storedPin, user.uid);
      if (!valid) {
        return { ok: false, error: 'PIN atual incorreto.' };
      }
      const salt = generateSalt();
      const hash = await hashPin(newPin, salt, user.uid);
      const record: StoredPinRecord = {
        hash,
        salt,
        length: newPin.length,
        updatedAt: new Date().toISOString(),
      };
      saveStoredPin(user.uid, record);
      setStoredPin(record);
      return { ok: true };
    },
    [user, storedPin]
  );

  const resetPinWithPassword = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      if (!user) return { ok: false, error: 'Usuário não autenticado.' };
      try {
        await reauthenticateWithPassword(password);
        clearStoredPin(user.uid);
        setStoredPin(null);
        setAttemptsRemaining(MAX_ATTEMPTS);
        setIsUnlocked(false);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Senha da conta incorreta. Tente novamente.' };
      }
    },
    [user, reauthenticateWithPassword]
  );

  const lockNow = useCallback(() => {
    if (storedPin) {
      setIsUnlocked(false);
    }
  }, [storedPin]);

  return (
    <PinContext.Provider
      value={{
        hasPin: Boolean(storedPin),
        isUnlocked,
        pinLength: storedPin?.length ?? 4,
        attemptsRemaining,
        isLockedOut: attemptsRemaining <= 0,
        setupPin,
        unlockWithPin,
        changePin,
        resetPinWithPassword,
        lockNow,
      }}
    >
      {children}
    </PinContext.Provider>
  );
};

export function usePin(): PinContextValue {
  const ctx = useContext(PinContext);
  if (!ctx) throw new Error('usePin must be used inside PinProvider');
  return ctx;
}
