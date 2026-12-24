import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import {
  Settings,
  Save,
  Database,
  CheckCircle2,
  AlertCircle,
  Loader2,
  SlidersHorizontal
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
    defaultRateAdjustment: -4,
    mtWeightRule: 'deduct_per_kg'
  });

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setErrorMsg('');
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.shopProfile) setShopProfile(data.shopProfile);
      if (data.settings) setSettings(data.settings);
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
        fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(shopProfile)
        }),
        fetch('/api/settings', {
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

  const handleExportBackup = () => {
    window.location.href = '/api/backup/export';
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 bg-[#EDF4EF] rounded-xl text-[#235D42]">
          <Settings className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-[#235D42]">{t.settings}</h2>
          <p className="text-sm text-[#5E6D63]">
            {language === 'kn'
              ? 'ಅಂಗಡಿ ಹೆಸರು, ದರ ಬದಲಾವಣೆ ಮತ್ತು ಡೇಟಾ ಬ್ಯಾಕಪ್'
              : 'Shop name, default calculation rule, and backup'}
          </p>
        </div>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF] space-y-5">
        {successMsg && (
          <div className="p-4 bg-[#EDF4EF] border border-[#235D42]/30 text-[#235D42] rounded-xl flex items-center gap-2 text-base font-semibold">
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
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">
                {language === 'kn' ? 'ಅಂಗಡಿ ಹೆಸರು (English)' : 'Shop Name (English)'}
              </label>
              <input
                type="text"
                value={shopProfile.name}
                onChange={e => setShopProfile({ ...shopProfile, name: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">
                {language === 'kn' ? 'ಅಂಗಡಿ ಹೆಸರು (ಕನ್ನಡ)' : 'Shop Name (Kannada)'}
              </label>
              <input
                type="text"
                value={shopProfile.kannadaName}
                onChange={e => setShopProfile({ ...shopProfile, kannadaName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">
                {language === 'kn' ? 'ಮಾಲೀಕರ ಹೆಸರು' : 'Owner Name'}
              </label>
              <input
                type="text"
                value={shopProfile.ownerName}
                onChange={e => setShopProfile({ ...shopProfile, ownerName: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.phone}</label>
              <input
                type="text"
                value={shopProfile.phone}
                onChange={e => setShopProfile({ ...shopProfile, phone: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.address}</label>
            <input
              type="text"
              value={shopProfile.address}
              onChange={e => setShopProfile({ ...shopProfile, address: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
            />
          </div>

          <div className="pt-4 border-t border-[#EDF4EF]">
            <h3 className="text-base font-bold text-[#235D42] mb-3 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                {language === 'kn' ? 'ಡೀಫಾಲ್ಟ್ ಲೆಕ್ಕಾಚಾರ' : 'Default Purchase Calculation'}
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1.5">
                  {language === 'kn' ? 'ಡೀಫಾಲ್ಟ್ ದರ ಬದಲಾವಣೆ (₹)' : 'Default Rate Adjustment (₹)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.defaultRateAdjustment}
                  onChange={e =>
                    setSettings({ ...settings, defaultRateAdjustment: Number(e.target.value) })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base font-bold"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1.5">
                  {language === 'kn' ? 'MT ತೂಕದ ನಿಯಮ' : 'MT Weight Rule'}
                </label>
                <select
                  value={settings.mtWeightRule}
                  onChange={e => setSettings({ ...settings, mtWeightRule: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] text-base"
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
            className="bg-[#235D42] hover:bg-[#1b4a34] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-base transition inline-flex items-center gap-2"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? t.saving : t.save}</span>
          </button>
        </form>
      </div>

      {/* Backup */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF] space-y-3">
        <h3 className="text-lg font-bold text-[#235D42] flex items-center gap-2">
          <Database className="w-5 h-5" />
          <span>{language === 'kn' ? 'ಡೇಟಾ ಬ್ಯಾಕಪ್' : 'Save a Backup Copy'}</span>
        </h3>
        <p className="text-sm text-[#5E6D63]">
          {language === 'kn'
            ? 'ನಿಮ್ಮ ಎಲ್ಲಾ ದಾಖಲೆಗಳ ಸುರಕ್ಷಿತ ಪ್ರತಿಯನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.'
            : 'Download a safe copy of all shop records to your phone or computer.'}
        </p>
        <button
          type="button"
          onClick={handleExportBackup}
          className="bg-[#FAF7F2] hover:bg-[#EDF4EF] text-[#235D42] border border-[#DCE6DF] px-5 py-3 rounded-xl font-bold text-sm inline-flex items-center gap-2 transition"
        >
          <Database className="w-4 h-4" />
          <span>{language === 'kn' ? 'ಬ್ಯಾಕಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download Backup File'}</span>
        </button>
      </div>
    </div>
  );
};
