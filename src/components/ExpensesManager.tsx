import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import { Receipt, CheckCircle2, AlertCircle, Loader2, Trash2, Edit2, X } from 'lucide-react';

interface ExpensesManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

const getLocalToday = () => new Date().toLocaleDateString('en-CA');

export const ExpensesManager: React.FC<ExpensesManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];
  const [expenses, setExpenses] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    date: getLocalToday(),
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
      const res = await authFetch('/api/expenses');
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

  const resetForm = (keepCategory = true) => {
    setEditingId(null);
    setFormData(prev => ({
      date: getLocalToday(),
      category: keepCategory ? prev.category : 'Worker Payments',
      amount: '',
      notes: ''
    }));
  };

  const handleStartEdit = (ex: any) => {
    setEditingId(ex.id);
    setConfirmDeleteId(null);
    setErrorMsg('');
    setFormData({
      date: ex.date || getLocalToday(),
      category: ex.category || 'Other',
      amount: String(ex.amount ?? ''),
      notes: ex.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');
    const amt = Number(formData.amount);
    if (!formData.amount || isNaN(amt) || amt <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ ಮೊತ್ತ ಬರೆಯಿರಿ.' : 'Please enter a valid amount.');
      return;
    }

    setIsSaving(true);
    try {
      const url = editingId ? `/api/expenses/${editingId}` : '/api/expenses';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          amount: amt
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setSuccessMsg(
        editingId
          ? (language === 'kn' ? 'ಖರ್ಚು ಬದಲಾವಣೆ ಉಳಿಸಲಾಗಿದೆ!' : 'Expense updated!')
          : (language === 'kn' ? 'ಖರ್ಚು ಉಳಿಸಲಾಗಿದೆ!' : 'Expense saved!')
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      resetForm(true);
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
      const res = await authFetch(`/api/expenses/${id}`, { method: 'DELETE' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm(true);
      await fetchExpenses();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to delete expense', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <div className="flex items-center justify-between mb-5 gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-[#205B45] flex items-center space-x-2">
            <Receipt className="w-6 h-6" />
            <span>
              {editingId
                ? (language === 'kn' ? 'ಖರ್ಚು ಬದಲಿಸಿ' : 'Edit Expense')
                : t.addExpense}
            </span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => resetForm(true)}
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

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-bold text-[#303632] mb-2">{t.expenseCategory}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {expenseCategories.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, category: c.id })}
                  className={`min-h-[44px] px-3 py-3 rounded-xl text-sm font-bold border-2 transition ${
                    formData.category === c.id
                      ? 'bg-[#205B45] text-white border-[#205B45]'
                      : 'bg-[#FFF9F2] text-[#303632] border-[#E4EBE6] hover:bg-[#EEF5F0]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.purchaseDate}</label>
              <input
                type="date"
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.expenseAmount}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="e.g. 500"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-xl font-bold tabular-nums focus:outline-none focus:border-[#205B45]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.notes}</label>
            <input
              type="text"
              placeholder={language === 'kn' ? 'ಉದಾ: ಆಟೋ ಬಾಡಿಗೆ' : 'e.g. Auto rent'}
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
                ? (language === 'kn' ? 'ಬದಲಾವಣೆ ಉಳಿಸಿ' : 'Update Expense')
                : t.saveExpense}
            </span>
          </button>
        </form>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <h3 className="text-lg font-bold text-[#303632] mb-4">{t.expenses}</h3>
        {expenses.length === 0 ? (
          <p className="text-base text-[#5B665F] text-center py-6">{t.noRecords}</p>
        ) : (
          <div className="space-y-3">
            {expenses.map(ex => (
              <div key={ex.id} className="p-4 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#303632]">{getCategoryLabel(ex.category)}</p>
                  <p className="text-sm text-[#5B665F] tabular-nums">
                    {ex.date}{ex.notes ? ` • ${ex.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xl font-extrabold text-[#205B45] tabular-nums">₹{Number(ex.amount || 0).toLocaleString('en-IN')}</span>
                  {confirmDeleteId === ex.id ? (
                    <div className="flex items-center space-x-1.5">
                      <button type="button" onClick={() => handleDelete(ex.id)} className="min-h-[40px] px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold">{t.confirmYes}</button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="min-h-[40px] px-3 py-1.5 bg-gray-200 text-[#303632] rounded-lg text-sm font-bold">{t.cancel}</button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(ex)}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-lg bg-white border border-[#E4EBE6] text-[#205B45] hover:bg-[#EEF5F0]"
                        title={t.edit}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ex.id)}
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

