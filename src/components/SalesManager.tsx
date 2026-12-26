import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import { TrendingUp, CheckCircle2, AlertCircle, Loader2, Trash2, Edit2, X } from 'lucide-react';

interface SalesManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

const getLocalToday = () => new Date().toLocaleDateString('en-CA');

export const SalesManager: React.FC<SalesManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];
  const [sales, setSales] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    date: getLocalToday(),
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
      const res = await authFetch('/api/sales');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSales(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load sales', e);
      setErrorMsg(language === 'kn' ? 'ಮಾರಾಟ ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.' : 'Could not load sales.');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      date: getLocalToday(),
      amount: '',
      cashReceived: '',
      digitalReceived: '',
      notes: ''
    });
  };

  const handleStartEdit = (s: any) => {
    setEditingId(s.id);
    setConfirmDeleteId(null);
    setErrorMsg('');
    setFormData({
      date: s.date || getLocalToday(),
      amount: String(s.amount ?? ''),
      cashReceived: s.cashReceived !== undefined && s.cashReceived !== null && Number(s.cashReceived) !== 0 ? String(s.cashReceived) : '',
      digitalReceived: s.digitalReceived !== undefined && s.digitalReceived !== null && Number(s.digitalReceived) !== 0 ? String(s.digitalReceived) : '',
      notes: s.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');

    const amt = Number(formData.amount);
    const cash = formData.cashReceived === '' ? 0 : Number(formData.cashReceived);
    const digital = formData.digitalReceived === '' ? 0 : Number(formData.digitalReceived);

    if (!formData.amount || isNaN(amt) || amt <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಮೊತ್ತ ಬರೆಯಿರಿ.' : 'Please enter a valid sales amount.');
      return;
    }
    if (isNaN(cash) || cash < 0 || isNaN(digital) || digital < 0) {
      setErrorMsg(
        language === 'kn'
          ? 'ನಗದು ಮತ್ತು UPI ಮೊತ್ತ ಋಣಾತ್ಮಕವಾಗಿರಬಾರದು.'
          : 'Cash and UPI amounts cannot be negative.'
      );
      return;
    }
    if (cash + digital > amt + 0.01) {
      setErrorMsg(
        language === 'kn'
          ? 'ನಗದು + UPI ಮೊತ್ತವು ಒಟ್ಟು ಮಾರಾಟಕ್ಕಿಂತ ಹೆಚ್ಚಿರಬಾರದು.'
          : 'Cash + UPI received cannot exceed total sales amount.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const url = editingId ? `/api/sales/${editingId}` : '/api/sales';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formData.date,
          amount: amt,
          cashReceived: cash,
          digitalReceived: digital,
          notes: formData.notes
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setSuccessMsg(
        editingId
          ? (language === 'kn' ? 'ಮಾರಾಟ ಬದಲಾವಣೆ ಉಳಿಸಲಾಗಿದೆ!' : 'Sale updated!')
          : (language === 'kn' ? 'ಮಾರಾಟ ಉಳಿಸಲಾಗಿದೆ!' : 'Sales saved!')
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      resetForm();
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
      const res = await authFetch(`/api/sales/${id}`, { method: 'DELETE' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await fetchSales();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to delete sale', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <div className="flex items-center justify-between mb-5 gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-[#205B45] flex items-center space-x-2">
            <TrendingUp className="w-6 h-6" />
            <span>
              {editingId
                ? (language === 'kn' ? 'ಮಾರಾಟ ಬದಲಿಸಿ' : 'Edit Sales')
                : t.addSales}
            </span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#303632] text-sm font-bold inline-flex items-center space-x-1 transition"
            >
              <X className="w-4 h-4" />
              <span>{t.cancel}</span>
            </button>
          )}
        </div>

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
              <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.salesDate}</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.salesAmount}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="e.g. 25000"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-xl font-bold tabular-nums focus:outline-none focus:border-[#205B45]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#5B665F] mb-1.5">{t.cashReceived}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0"
                value={formData.cashReceived}
                onChange={e => setFormData({ ...formData, cashReceived: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base tabular-nums focus:outline-none focus:border-[#205B45]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#5B665F] mb-1.5">{t.digitalReceived}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="0"
                value={formData.digitalReceived}
                onChange={e => setFormData({ ...formData, digitalReceived: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base tabular-nums focus:outline-none focus:border-[#205B45]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.notes}</label>
            <input
              type="text"
              placeholder={language === 'kn' ? 'ಉದಾ: ಭಾನುವಾರ ಮಾರಾಟ' : 'e.g. Sunday rush'}
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[52px] bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white py-4 rounded-xl font-bold text-lg transition flex items-center justify-center space-x-2"
          >
            {isSaving && <Loader2 className="w-5 h-5 animate-spin" />}
            <span>
              {isSaving
                ? t.saving
                : editingId
                ? (language === 'kn' ? 'ಬದಲಾವಣೆ ಉಳಿಸಿ' : 'Update Sales')
                : t.saveSales}
            </span>
          </button>
        </form>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <h3 className="text-lg font-bold text-[#303632] mb-4">{t.sales}</h3>
        {sales.length === 0 ? (
          <p className="text-base text-[#5B665F] text-center py-6">{t.noRecords}</p>
        ) : (
          <div className="space-y-3">
            {sales.map(s => (
              <div key={s.id} className="p-4 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#303632] tabular-nums">{s.date}</p>
                  <p className="text-sm text-[#5B665F] tabular-nums">
                    {t.cash}: ₹{Number(s.cashReceived || 0).toLocaleString('en-IN')} • UPI: ₹{Number(s.digitalReceived || 0).toLocaleString('en-IN')}
                    {s.notes ? ` • ${s.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xl font-extrabold text-[#205B45] tabular-nums">₹{Number(s.amount || 0).toLocaleString('en-IN')}</span>
                  {confirmDeleteId === s.id ? (
                    <div className="flex items-center space-x-1.5">
                      <button type="button" onClick={() => handleDelete(s.id)} className="min-h-[40px] px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold">{t.confirmYes}</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="min-h-[40px] px-3 py-1.5 bg-gray-200 text-[#303632] rounded-lg text-sm font-bold">{t.cancel}</button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(s)}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-white border border-[#E4EBE6] text-[#205B45] hover:bg-[#EEF5F0]"
                        title={t.edit}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50"
                        title={t.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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

