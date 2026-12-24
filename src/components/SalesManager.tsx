import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { TrendingUp, CheckCircle2, AlertCircle, Loader2, Trash2 } from 'lucide-react';

interface SalesManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

export const SalesManager: React.FC<SalesManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];
  const [sales, setSales] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    amount: '',
    cashReceived: '',
    digitalReceived: '',
    notes: ''
  });
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchSales();
  }, []);

  const fetchSales = async () => {
    try {
      const res = await fetch('/api/sales');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSales(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load sales', e);
      setErrorMsg(language === 'kn' ? 'ಮಾರಾಟ ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.' : 'Could not load sales.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');
    if (!formData.amount || Number(formData.amount) <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಮೊತ್ತ ಬರೆಯಿರಿ.' : 'Please enter a valid sales amount.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setSuccessMsg(language === 'kn' ? 'ಮಾರಾಟ ಉಳಿಸಲಾಗಿದೆ!' : 'Sales saved!');
      setTimeout(() => setSuccessMsg(''), 4000);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        amount: '',
        cashReceived: '',
        digitalReceived: '',
        notes: ''
      });
      await fetchSales();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to save sales', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save sales.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/sales/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setConfirmDeleteId(null);
      await fetchSales();
      onDataChange?.();
    } catch (e) {
      console.error('Failed to delete sale', e);
      setErrorMsg(language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <h2 className="text-xl sm:text-2xl font-bold text-[#235D42] mb-5 flex items-center space-x-2">
          <TrendingUp className="w-6 h-6" />
          <span>{t.addSales}</span>
        </h2>

        {successMsg && (
          <div className="mb-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center space-x-2 text-base font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center space-x-2 text-base font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.salesDate}</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.salesAmount}</label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                placeholder="e.g. 25000"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-xl font-bold focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#5E6D63] mb-1.5">{t.cashReceived}</label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                placeholder="0"
                value={formData.cashReceived}
                onChange={e => setFormData({ ...formData, cashReceived: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#5E6D63] mb-1.5">{t.digitalReceived}</label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                placeholder="0"
                value={formData.digitalReceived}
                onChange={e => setFormData({ ...formData, digitalReceived: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.notes}</label>
            <input
              type="text"
              placeholder={language === 'kn' ? 'ಉದಾ: ಭಾನುವಾರ ಮಾರಾಟ' : 'e.g. Sunday rush'}
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full bg-[#235D42] hover:bg-[#1b4a34] disabled:opacity-60 text-white py-4 rounded-xl font-bold text-lg transition flex items-center justify-center space-x-2"
          >
            {isSaving && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>{isSaving ? t.saving : t.saveSales}</span>
          </button>
        </form>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <h3 className="text-lg font-bold text-[#26352B] mb-4">{t.sales}</h3>
        {sales.length === 0 ? (
          <p className="text-base text-[#5E6D63] text-center py-6">{t.noRecords}</p>
        ) : (
          <div className="space-y-3">
            {sales.map(s => (
              <div key={s.id} className="p-4 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-[#26352B]">{s.date}</p>
                  <p className="text-sm text-[#5E6D63]">
                    {t.cash}: ₹{Number(s.cashReceived || 0).toLocaleString('en-IN')} • UPI: ₹{Number(s.digitalReceived || 0).toLocaleString('en-IN')}
                    {s.notes ? ` • ${s.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xl font-extrabold text-[#235D42]">₹{Number(s.amount || 0).toLocaleString('en-IN')}</span>
                  {confirmDeleteId === s.id ? (
                    <div className="flex items-center space-x-1.5">
                      <button type="button" onClick={() => handleDelete(s.id)} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold">{t.confirmYes}</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-3 py-1.5 bg-gray-200 text-[#26352B] rounded-lg text-sm font-bold">{t.cancel}</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(s.id)} className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50" title={t.delete}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
