import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { Receipt, CheckCircle2, AlertCircle, Loader2, Trash2 } from 'lucide-react';

interface ExpensesManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

export const ExpensesManager: React.FC<ExpensesManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];
  const [expenses, setExpenses] = useState<any[]>([]);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    category: 'Worker Payments',
    amount: '',
    notes: ''
  });
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchExpenses();
  }, []);

  const fetchExpenses = async () => {
    try {
      const res = await fetch('/api/expenses');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setExpenses(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load expenses', e);
      setErrorMsg(language === 'kn' ? 'ಖರ್ಚು ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.' : 'Could not load expenses.');
    }
  };

  const expenseCategories = [
    { id: 'Worker Payments', label: t.workerPayments },
    { id: 'Transportation', label: t.transportation },
    { id: 'Electricity', label: t.electricity },
    { id: 'Shop Rent', label: t.shopRent },
    { id: 'Packaging', label: t.packaging },
    { id: 'Other', label: t.other }
  ];

  const getCategoryLabel = (id: string) =>
    expenseCategories.find(c => c.id === id)?.label || id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');
    if (!formData.amount || Number(formData.amount) <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಮೊತ್ತ ಬರೆಯಿರಿ.' : 'Please enter a valid amount.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setSuccessMsg(language === 'kn' ? 'ಖರ್ಚು ಉಳಿಸಲಾಗಿದೆ!' : 'Expense saved!');
      setTimeout(() => setSuccessMsg(''), 4000);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        category: formData.category,
        amount: '',
        notes: ''
      });
      await fetchExpenses();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to save expense', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save expense.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setConfirmDeleteId(null);
      await fetchExpenses();
      onDataChange?.();
    } catch (e) {
      console.error('Failed to delete expense', e);
      setErrorMsg(language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <h2 className="text-xl sm:text-2xl font-bold text-[#235D42] mb-5 flex items-center space-x-2">
          <Receipt className="w-6 h-6" />
          <span>{t.addExpense}</span>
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-2">{t.expenseCategory}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {expenseCategories.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, category: c.id })}
                  className={`px-3 py-3 rounded-xl text-sm font-bold border-2 transition ${
                    formData.category === c.id
                      ? 'bg-[#235D42] text-white border-[#235D42]'
                      : 'bg-[#FAF7F2] text-[#26352B] border-[#DCE6DF] hover:bg-[#EDF4EF]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.purchaseDate}</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.expenseAmount}</label>
              <input
                type="number"
                inputMode="decimal"
                step="1"
                placeholder="e.g. 500"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-xl font-bold focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.notes}</label>
            <input
              type="text"
              placeholder={language === 'kn' ? 'ಉದಾ: ಆಟೋ ಬಾಡಿಗೆ' : 'e.g. Auto rent'}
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
            <span>{isSaving ? t.saving : t.saveExpense}</span>
          </button>
        </form>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <h3 className="text-lg font-bold text-[#26352B] mb-4">{t.expenses}</h3>
        {expenses.length === 0 ? (
          <p className="text-base text-[#5E6D63] text-center py-6">{t.noRecords}</p>
        ) : (
          <div className="space-y-3">
            {expenses.map(ex => (
              <div key={ex.id} className="p-4 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-[#26352B]">{getCategoryLabel(ex.category)}</p>
                  <p className="text-sm text-[#5E6D63]">
                    {ex.date}{ex.notes ? ` • ${ex.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xl font-extrabold text-[#235D42]">₹{Number(ex.amount || 0).toLocaleString('en-IN')}</span>
                  {confirmDeleteId === ex.id ? (
                    <div className="flex items-center space-x-1.5">
                      <button type="button" onClick={() => handleDelete(ex.id)} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold">{t.confirmYes}</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-3 py-1.5 bg-gray-200 text-[#26352B] rounded-lg text-sm font-bold">{t.cancel}</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(ex.id)} className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50" title={t.delete}>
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
