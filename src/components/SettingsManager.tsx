import React, { useState, useEffect, useRef } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Settings,
  Save,
  Database,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  SlidersHorizontal,
  Lock
} from 'lucide-react';

interface SettingsManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

export const SettingsManager: React.FC<SettingsManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];

  const [shopProfile, setShopProfile] = useState({
    name: 'Ravi Chicken Center',
    kannadaName: 'ರವಿ ಚಿಕನ್ ಸೆಂಟರ್',
    ownerName: 'Ravi Kumar',
    phone: '+91 98801 23456',
    address: 'Main Market Road, Bengaluru'
  });

  const [settings, setSettings] = useState({
    defaultRateAdjustment: 0,
    mtWeightRule: 'deduct_per_kg'
  });

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinSuccessMsg, setPinSuccessMsg] = useState('');
  const [pinErrorMsg, setPinErrorMsg] = useState('');
  const [isUpdatingPin, setIsUpdatingPin] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ fileName: string; data: any } | null>(null);
  const [backupSuccessMsg, setBackupSuccessMsg] = useState('');
  const [backupErrorMsg, setBackupErrorMsg] = useState('');
  const [pinLockedSeconds, setPinLockedSeconds] = useState(0);
  const [isTransliterating, setIsTransliterating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const kannadaManuallyEditedRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const cancelPendingTransliteration = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    requestIdRef.current += 1;
    setIsTransliterating(false);
  };

  useEffect(() => {
    if (pinLockedSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setPinLockedSeconds(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pinLockedSeconds]);

  useEffect(() => {
    fetchSettings();
    return () => cancelPendingTransliteration();
  }, []);

  const handleEnglishShopNameChange = (value: string) => {
    cancelPendingTransliteration();
    const trimmed = value.trim();

    if (!trimmed) {
      kannadaManuallyEditedRef.current = false;
      setShopProfile(prev => ({
        ...prev,
        name: value,
        kannadaName: ''
      }));
      return;
    }

    setShopProfile(prev => ({ ...prev, name: value }));

    if (kannadaManuallyEditedRef.current) {
      return;
    }

    const reqId = requestIdRef.current;
    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsTransliterating(true);
      try {
        const res = await authFetch(`/api/transliterate?text=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal
        });
        if (!res.ok) return;
        const data = await res.json();
        if (
          reqId === requestIdRef.current &&
          !kannadaManuallyEditedRef.current &&
          data?.kannada
        ) {
          setShopProfile(prev => ({ ...prev, kannadaName: data.kannada }));
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          // Leave Kannada input editable for manual entry on failure
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setIsTransliterating(false);
          abortControllerRef.current = null;
        }
      }
    }, 250);
  };

  const handleKannadaShopNameChange = (value: string) => {
    cancelPendingTransliteration();
    kannadaManuallyEditedRef.current = Boolean(value.trim());
    setShopProfile(prev => ({ ...prev, kannadaName: value }));
  };

  const fetchSettings = async () => {
    setErrorMsg('');
    try {
      const res = await authFetch('/api/profile');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.shopProfile) setShopProfile(data.shopProfile);
      if (data.settings) setSettings(data.settings);
      kannadaManuallyEditedRef.current = false;
    } catch (e) {
      console.error('Failed to load settings', e);
      setErrorMsg(
        language === 'kn' ? 'ಅಂಗಡಿ ಮಾಹಿತಿ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not load shop info.'
      );
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSaving(true);
    try {
      const [profRes, setRes] = await Promise.all([
        authFetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(shopProfile)
        }),
        authFetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings)
        })
      ]);
      if (!profRes.ok || !setRes.ok) throw new Error('Failed to save settings');
      setSuccessMsg(
        language === 'kn' ? 'ಅಂಗಡಿ ಮಾಹಿತಿ ಉಳಿಸಲಾಗಿದೆ!' : 'Shop info saved!'
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      onDataChange?.();
    } catch (e) {
      console.error('Failed to update profile', e);
      setErrorMsg(
        language === 'kn' ? 'ಮಾಹಿತಿ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not save shop info.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pinLockedSeconds > 0) return;
    setPinErrorMsg('');
    setPinSuccessMsg('');

    const pinRegex = /^\d{4}$/;
    if (!pinRegex.test(currentPin) || !pinRegex.test(newPin)) {
      setPinErrorMsg(t.pinDigitsError);
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinErrorMsg(t.pinMismatchError);
      return;
    }

    setIsUpdatingPin(true);
    try {
      const res = await authFetch('/api/auth/change-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin, confirmNewPin })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429) {
          const secs = Number(data.lockedSecondsRemaining || 120);
          setPinLockedSeconds(secs);
          setCurrentPin('');
          setPinErrorMsg(
            language === 'kn'
              ? `ಹಲವು ತಪ್ಪು ಪ್ರಯತ್ನಗಳು. ${secs} ಸೆಕೆಂಡುಗಳ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
              : data.error || `Too many wrong attempts. Try again in ${secs} seconds.`
          );
          return;
        }
        if (res.status === 403 && typeof data.attemptsRemaining === 'number') {
          setCurrentPin('');
          setPinErrorMsg(
            language === 'kn'
              ? `ಈಗಿನ ಪಿನ್ ತಪ್ಪಾಗಿದೆ. ಇನ್ನೂ ${data.attemptsRemaining} ಅವಕಾಶಗಳು ಬಾಕಿ ಇವೆ.`
              : `Current PIN is incorrect. ${data.attemptsRemaining} attempt${data.attemptsRemaining === 1 ? '' : 's'} remaining.`
          );
          return;
        }
        setPinErrorMsg(data.error || t.invalidPin);
        return;
      }

      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setPinSuccessMsg(t.pinChangedSuccess);
      setTimeout(() => setPinSuccessMsg(''), 4000);
    } catch {
      setPinErrorMsg(
        language === 'kn' ? 'ಪಿನ್ ಬದಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not update PIN. Please try again.'
      );
    } finally {
      setIsUpdatingPin(false);
    }
  };

  const handleExportBackup = async () => {
    setBackupErrorMsg('');
    setBackupSuccessMsg('');
    setIsExporting(true);
    try {
      const res = await authFetch('/api/backup/export');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ravi-chicken-backup-${new Date().toLocaleDateString('en-CA')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupSuccessMsg(
        language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ!' : 'Backup file downloaded!'
      );
      setTimeout(() => setBackupSuccessMsg(''), 4000);
    } catch {
      setBackupErrorMsg(
        language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not download backup file.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupErrorMsg('');
    setBackupSuccessMsg('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid backup file format.');
      }
      setPendingRestore({ fileName: file.name, data: parsed });
    } catch {
      setPendingRestore(null);
      setBackupErrorMsg(
        language === 'kn'
          ? 'ಇದು ಮಾನ್ಯವಾದ ಬ್ಯಾಕಪ್ JSON ಫೈಲ್ ಅಲ್ಲ.'
          : 'The selected file is not a valid JSON backup.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore || isImporting) return;
    setBackupErrorMsg('');
    setBackupSuccessMsg('');
    setIsImporting(true);
    try {
      const res = await authFetch('/api/backup/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pendingRestore.data)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setPendingRestore(null);
      setBackupSuccessMsg(
        language === 'kn'
          ? 'ಬ್ಯಾಕಪ್ ಯಶಸ್ವಿಯಾಗಿ ಮರುಸ್ಥಾಪಿಸಲಾಗಿದೆ! ನಿಮ್ಮ ಪಿನ್ ಸುರಕ್ಷಿತವಾಗಿ ಹಾಗೆಯೇ ಇದೆ.'
          : 'Backup restored successfully! Your login PIN was kept unchanged.'
      );
      setTimeout(() => setBackupSuccessMsg(''), 5000);
      await fetchSettings();
      onDataChange?.();
    } catch (err: any) {
      setBackupErrorMsg(
        err?.message ||
          (language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಮರುಸ್ಥಾಪಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not restore backup file.')
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-[#EEF5F0] rounded-xl text-[#205B45]">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-[#205B45]">{t.settings}</h2>
          <p className="text-sm text-[#5B665F]">
            {language === 'kn'
              ? 'ಅಂಗಡಿ ಹೆಸರು, ಪಿನ್ ಭದ್ರತೆ ಮತ್ತು ಡೇಟಾ ಬ್ಯಾಕಪ್'
              : 'Shop details, PIN security, backup, and app install'}
          </p>
        </div>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] space-y-5">
        {successMsg && (
          <div className="p-4 bg-[#EEF5F0] border border-[#205B45]/30 text-[#205B45] rounded-xl flex items-center gap-2 text-base font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center gap-2 text-base font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {language === 'kn' ? 'ಅಂಗಡಿ ಹೆಸರು (English)' : 'Shop Name (English)'}
              </label>
              <input
                type="text"
                value={shopProfile.name}
                onChange={e => handleEnglishShopNameChange(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {language === 'kn' ? 'ಅಂಗಡಿ ಹೆಸರು (ಕನ್ನಡ)' : 'Shop Name (Kannada)'}
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={shopProfile.kannadaName}
                  onChange={e => handleKannadaShopNameChange(e.target.value)}
                  className="w-full px-4 py-3 pr-10 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                  required
                />
                {isTransliterating && (
                  <Loader2 className="w-4 h-4 animate-spin text-[#205B45] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {language === 'kn' ? 'ಮಾಲೀಕರ ಹೆಸರು' : 'Owner Name'}
              </label>
              <input
                type="text"
                value={shopProfile.ownerName}
                onChange={e => setShopProfile({ ...shopProfile, ownerName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.phone}</label>
              <input
                type="text"
                value={shopProfile.phone}
                onChange={e => setShopProfile({ ...shopProfile, phone: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.address}</label>
            <input
              type="text"
              value={shopProfile.address}
              onChange={e => setShopProfile({ ...shopProfile, address: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
            />
          </div>

          <div className="pt-4 border-t border-[#EEF5F0]">
            <h3 className="text-base font-bold text-[#205B45] mb-3 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                {language === 'kn' ? 'ಡೀಫಾಲ್ಟ್ ಲೆಕ್ಕಾಚಾರ' : 'Default Purchase Calculation'}
              </span>
            </h3>
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1.5">
                  {language === 'kn' ? 'MT ತೂಕದ ನಿಯಮ' : 'MT Weight Rule'}
                </label>
                <select
                  value={settings.mtWeightRule}
                  onChange={e => setSettings({ ...settings, mtWeightRule: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
                >
                  <option value="deduct_per_kg">
                    {language === 'kn' ? 'ಒಟ್ಟು ತೂಕದಿಂದ MT ಕಳೆಯಿರಿ' : 'Subtract MT from weight'}
                  </option>
                  <option value="fixed_deduction">
                    {language === 'kn' ? 'ನಿಗದಿತ ಕಡಿತ' : 'Fixed deduction'}
                  </option>
                  <option value="none">
                    {language === 'kn' ? 'ಸ್ವಯಂ ಕಡಿತ ಬೇಡ' : 'No automatic deduction'}
                  </option>
                </select>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-base transition inline-flex items-center gap-2"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? t.saving : t.save}</span>
          </button>
        </form>
      </div>

      {/* Change PIN */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] space-y-4">
        <div>
          <h3 className="text-lg font-bold text-[#205B45] flex items-center gap-2">
            <Lock className="w-5 h-5" />
            <span>{t.changePin}</span>
          </h3>
          <p className="text-sm text-[#5B665F] mt-1">
            {language === 'kn'
              ? 'ನಿಮ್ಮ 4-ಅಂಕಿಯ ಲಾಗಿನ್ ಪಿನ್ ಬದಲಿಸಿ.'
              : 'Update the 4-digit PIN used to open your notebook.'}
          </p>
        </div>

        {pinSuccessMsg && (
          <div className="p-4 bg-[#EEF5F0] border border-[#205B45]/30 text-[#205B45] rounded-xl flex items-center gap-2 text-base font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{pinSuccessMsg}</span>
          </div>
        )}
        {pinErrorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center gap-2 text-base font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{pinErrorMsg}</span>
          </div>
        )}

        <form onSubmit={handleChangePin} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {t.currentPin}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
                maxLength={4}
                placeholder="• • • •"
                value={currentPin}
                disabled={pinLockedSeconds > 0 || isUpdatingPin}
                onChange={e => {
                  setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinErrorMsg('');
                }}
                className="w-full px-4 py-3 text-center text-lg font-bold tracking-[0.3em] rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45] disabled:opacity-60"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {t.newPin}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={4}
                placeholder="• • • •"
                value={newPin}
                disabled={pinLockedSeconds > 0 || isUpdatingPin}
                onChange={e => {
                  setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinErrorMsg('');
                }}
                className="w-full px-4 py-3 text-center text-lg font-bold tracking-[0.3em] rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45] disabled:opacity-60"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">
                {t.confirmNewPin}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="new-password"
                maxLength={4}
                placeholder="• • • •"
                value={confirmNewPin}
                disabled={pinLockedSeconds > 0 || isUpdatingPin}
                onChange={e => {
                  setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinErrorMsg('');
                }}
                className="w-full px-4 py-3 text-center text-lg font-bold tracking-[0.3em] rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] focus:outline-none focus:border-[#205B45] disabled:opacity-60"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pinLockedSeconds > 0 || isUpdatingPin}
            className="bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-base transition inline-flex items-center gap-2"
          >
            {isUpdatingPin ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            <span>
              {pinLockedSeconds > 0
                ? `${t.updatePinButton} (${pinLockedSeconds}s)`
                : t.updatePinButton}
            </span>
          </button>
        </form>
      </div>

      {/* Backup & Restore */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] space-y-4">
        <div>
          <h3 className="text-lg font-bold text-[#205B45] flex items-center gap-2">
            <Database className="w-5 h-5" />
            <span>{language === 'kn' ? 'ಡೇಟಾ ಬ್ಯಾಕಪ್ ಮತ್ತು ಮರುಸ್ಥಾಪನೆ' : 'Backup & Restore'}</span>
          </h3>
          <p className="text-sm text-[#5B665F] mt-1">
            {language === 'kn'
              ? 'ನಿಮ್ಮ ಎಲ್ಲಾ ದಾಖಲೆಗಳ ಸುರಕ್ಷಿತ ಪ್ರತಿಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಹಳೆಯ ಬ್ಯಾಕಪ್ ಮರುಸ್ಥಾಪಿಸಿ. ನಿಮ್ಮ ಲಾಗಿನ್ ಪಿನ್ ಬದಲಾಗುವುದಿಲ್ಲ.'
              : 'Download a safe copy of all shop records or restore a saved backup file. Your login PIN stays unchanged.'}
          </p>
        </div>

        {backupSuccessMsg && (
          <div className="p-4 bg-[#EEF5F0] border border-[#205B45]/30 text-[#205B45] rounded-xl flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{backupSuccessMsg}</span>
          </div>
        )}
        {backupErrorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center gap-2 text-sm font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{backupErrorMsg}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleSelectBackupFile}
          className="hidden"
        />

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            disabled={isExporting || isImporting}
            className="min-h-[44px] bg-[#FFF9F2] hover:bg-[#EEF5F0] disabled:opacity-60 text-[#205B45] border border-[#E4EBE6] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            <span>{language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download Backup File'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExporting || isImporting}
            className="min-h-[44px] bg-[#FFF9F2] hover:bg-[#EEF5F0] disabled:opacity-60 text-[#303632] border border-[#E4EBE6] px-5 py-2.5 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition"
          >
            <Upload className="w-4 h-4 text-[#205B45]" />
            <span>{language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಮರುಸ್ಥಾಪಿಸಿ' : 'Restore Backup File'}</span>
          </button>
        </div>

        {pendingRestore && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
            <p className="text-sm font-semibold text-amber-900">
              {language === 'kn'
                ? `"${pendingRestore.fileName}" ಫೈಲ್‌ನಿಂದ ದಾಖಲೆಗಳನ್ನು ಮರುಸ್ಥಾಪಿಸಬೇಕೇ? ಈಗಿನ ಅಂಗಡಿ ದಾಖಲೆಗಳು ಬದಲಾಗುತ್ತವೆ (ಪಿನ್ ಹಾಗೆಯೇ ಇರುತ್ತದೆ).`
                : `Restore shop records from "${pendingRestore.fileName}"? Current records will be replaced (your PIN will stay unchanged).`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={isImporting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2"
              >
                {isImporting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{language === 'kn' ? 'ಹೌದು, ಮರುಸ್ಥಾಪಿಸಿ' : 'Yes, Restore'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                disabled={isImporting}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-amber-300 text-[#303632] text-sm font-bold"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PWA Install Card (hidden automatically when installed or unsupported) */}
      <PWAInstallButton language={language} variant="card" />
    </div>
  );
};
