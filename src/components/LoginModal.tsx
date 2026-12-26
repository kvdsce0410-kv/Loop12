import React, { useState, useEffect, useCallback } from 'react';
import { translations } from '../locales/translations';
import { Lock, Loader2, ShieldCheck } from 'lucide-react';
import { HenIcon } from './HenIcon';

interface LoginModalProps {
  language: 'en' | 'kn';
  onLoginSuccess: (token: string) => void;
  setLanguage: (lang: 'en' | 'kn') => void;
}

type AuthMode = 'loading' | 'setup' | 'login' | 'error';

const PIN_REGEX = /^\d{4}$/;

export const LoginModal: React.FC<LoginModalProps> = ({
  language,
  onLoginSuccess,
  setLanguage
}) => {
  const t = translations[language];
  const [mode, setMode] = useState<AuthMode>('loading');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lockedSeconds, setLockedSeconds] = useState(0);

  const checkAuthStatus = useCallback(async (lang: 'en' | 'kn') => {
    setMode('loading');
    setErrorMsg('');
    try {
      const res = await fetch('/api/auth/status');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLockedSeconds(Number(data.lockedSecondsRemaining || 0));
      setMode(data.isPinConfigured ? 'login' : 'setup');
    } catch {
      setMode('error');
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Could not connect to the notebook server. Please try again.'
      );
    }
  }, []);

  useEffect(() => {
    checkAuthStatus(language);
    // Only check auth status once on mount; toggling language must not reset PIN entry state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lockedSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockedSeconds(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockedSeconds]);

  const formatLockTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!PIN_REGEX.test(pin)) {
      setErrorMsg(t.pinDigitsError);
      return;
    }
    if (pin !== confirmPin) {
      setErrorMsg(t.pinMismatchError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, confirmPin })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 403) {
          setPin('');
          setConfirmPin('');
          setMode('login');
          setErrorMsg(
            language === 'kn'
              ? 'ಪಿನ್ ಈಗಾಗಲೇ ರಚಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪಿನ್ ಹಾಕಿ.'
              : 'A PIN is already set up. Please enter your PIN.'
          );
          return;
        }
        setErrorMsg(data.error || t.pinDigitsError);
        return;
      }

      if (data.token) {
        setPin('');
        setConfirmPin('');
        onLoginSuccess(data.token);
      } else {
        setErrorMsg(
          language === 'kn' ? 'ಲಾಗಿನ್ ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not unlock notebook.'
        );
      }
    } catch {
      setErrorMsg(
        language === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Could not reach server. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockedSeconds > 0) return;
    setErrorMsg('');

    if (!PIN_REGEX.test(pin)) {
      setErrorMsg(t.pinDigitsError);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.needsSetup) {
          setPin('');
          setConfirmPin('');
          setMode('setup');
          setErrorMsg('');
          return;
        }
        if (res.status === 429) {
          const secs = Number(data.lockedSecondsRemaining || 120);
          setLockedSeconds(secs);
          setPin('');
          setErrorMsg(
            language === 'kn'
              ? `ಹಲವು ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. ${formatLockTime(secs)} ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
              : data.error || `Too many wrong attempts. Try again in ${formatLockTime(secs)}.`
          );
          return;
        }
        setPin('');
        if (typeof data.attemptsRemaining === 'number') {
          setErrorMsg(
            language === 'kn'
              ? `ತಪ್ಪಾದ ಪಿನ್. ಇನ್ನೂ ${data.attemptsRemaining} ಅವಕಾಶಗಳು ಬಾಕಿ ಇವೆ.`
              : `Wrong PIN. ${data.attemptsRemaining} attempt${data.attemptsRemaining === 1 ? '' : 's'} remaining.`
          );
        } else {
          setErrorMsg(t.invalidPin);
        }
        return;
      }

      if (data.token) {
        setPin('');
        onLoginSuccess(data.token);
      } else {
        setErrorMsg(t.invalidPin);
      }
    } catch {
      setErrorMsg(
        language === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Could not reach server. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9F2] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-sm w-full p-7 sm:p-8 border border-[#E4EBE6] shadow-[0_8px_30px_rgba(32,91,69,0.08)] text-center">
        <div className="flex justify-center mb-5">
          <div className="bg-[#EEF5F0] rounded-xl p-1 flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-4 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'en' ? 'bg-[#205B45] text-white' : 'text-[#303632]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-4 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'kn' ? 'bg-[#205B45] text-white' : 'text-[#303632]'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>

        <div className="w-16 h-16 bg-[#205B45] text-[#E6C875] rounded-2xl mx-auto flex items-center justify-center mb-4">
          <HenIcon className="w-9 h-9" />
        </div>

        <h1 className="text-2xl font-extrabold text-[#205B45]">
          {language === 'kn' ? 'ರವಿ ಚಿಕನ್ ಸೆಂಟರ್' : 'Ravi Chicken Center'}
        </h1>
        <p className="text-sm text-[#5B665F] mt-1">{t.subtitle}</p>

        {mode === 'loading' && (
          <div className="mt-8 py-6 flex flex-col items-center justify-center gap-3 text-[#5B665F]">
            <Loader2 className="w-6 h-6 animate-spin text-[#205B45]" />
            <p className="text-sm font-medium">{t.loading}</p>
          </div>
        )}

        {mode === 'error' && (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-red-600 font-bold">{errorMsg}</p>
            <button
              type="button"
              onClick={() => checkAuthStatus(language)}
              className="w-full bg-[#205B45] hover:bg-[#287A58] text-white py-4 rounded-xl font-bold text-lg transition"
            >
              {t.retry}
            </button>
          </div>
        )}

        {mode === 'setup' && (
          <form onSubmit={handleSetup} className="mt-6 space-y-4">
            <div className="space-y-1">
              <div className="inline-flex items-center justify-center gap-1.5 text-[#205B45] font-bold text-base">
                <ShieldCheck className="w-5 h-5" />
                <span>{t.createPinTitle}</span>
              </div>
              <p className="text-xs text-[#5B665F]">{t.createPinHint}</p>
            </div>

            <div className="space-y-3 text-left">
              <div>
                <label className="block text-xs font-bold text-[#5B665F] mb-1 text-center">
                  {t.enterPin}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#5B665F]">
                    <Lock className="w-5 h-5" />
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="new-password"
                    maxLength={4}
                    placeholder="• • • •"
                    value={pin}
                    onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setPin(digits);
                      setErrorMsg('');
                    }}
                    className="w-full pl-12 pr-4 py-4 text-center text-2xl font-bold tracking-[0.4em] rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45]"
                    autoFocus
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5B665F] mb-1 text-center">
                  {t.confirmPinPlaceholder}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#5B665F]">
                    <Lock className="w-5 h-5" />
                  </div>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="new-password"
                    maxLength={4}
                    placeholder="• • • •"
                    value={confirmPin}
                    onChange={e => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setConfirmPin(digits);
                      setErrorMsg('');
                    }}
                    className="w-full pl-12 pr-4 py-4 text-center text-2xl font-bold tracking-[0.4em] rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45]"
                    required
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <p className="text-sm text-red-600 font-bold">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white py-4 rounded-xl font-bold text-lg transition flex items-center justify-center gap-2"
            >
              {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
              <span>{t.setupPinButton}</span>
            </button>
          </form>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#5B665F]">
                <Lock className="w-5 h-5" />
              </div>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
                maxLength={4}
                placeholder="• • • •"
                value={pin}
                disabled={lockedSeconds > 0 || isSubmitting}
                onChange={e => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPin(digits);
                  setErrorMsg('');
                }}
                className="w-full pl-12 pr-4 py-4 text-center text-2xl font-bold tracking-[0.4em] rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45] disabled:opacity-60"
                autoFocus
                required
              />
            </div>

            <p className="text-sm text-[#5B665F]">{t.enterPin}</p>

            {lockedSeconds > 0 ? (
              <p className="text-sm text-red-600 font-bold">
                {language === 'kn'
                  ? `ಹಲವು ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. ${formatLockTime(lockedSeconds)} ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
                  : `Too many wrong attempts. Try again in ${formatLockTime(lockedSeconds)}.`}
              </p>
            ) : (
              errorMsg && (
                <p className="text-sm text-red-600 font-bold">{errorMsg}</p>
              )
            )}

            <button
              type="submit"
              disabled={lockedSeconds > 0 || isSubmitting}
              className="w-full bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white py-4 rounded-xl font-bold text-lg transition flex items-center justify-center gap-2"
            >
              {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
              <span>{t.loginButton}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
