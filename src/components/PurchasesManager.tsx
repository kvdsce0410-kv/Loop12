import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { ShoppingCart, CheckCircle2, AlertCircle, Loader2, Edit2, Trash2, X } from 'lucide-react';

interface PurchasesManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

export const PurchasesManager: React.FC<PurchasesManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];

  const [purchases, setPurchases] = useState<any[]>([]);
  const [mediators, setMediators] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    mediatorId: '',
    categoryId: '',
    grossWeight: '',
    mtWeight: '0',
    baseRate: '',
    rateAdjustment: '-4',
    notes: ''
  });

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [purRes, medRes, catRes, profRes] = await Promise.all([
        fetch('/api/purchases'),
        fetch('/api/mediators'),
        fetch('/api/categories'),
        fetch('/api/profile')
      ]);
      if (!purRes.ok || !medRes.ok || !catRes.ok) throw new Error('Failed to load');
      const [purData, medData, catData, profData] = await Promise.all([
        purRes.json(),
        medRes.json(),
        catRes.json(),
        profRes.ok ? profRes.json() : null
      ]);
      setPurchases(Array.isArray(purData) ? purData : []);
      setMediators(Array.isArray(medData) ? medData : []);
      setCategories(Array.isArray(catData) ? catData : []);

      const activeMeds = (medData || []).filter((m: any) => m.status !== 'inactive');
      const defaultAdj = profData?.settings?.defaultRateAdjustment;

      setFormData(prev => ({
        ...prev,
        mediatorId: prev.mediatorId || activeMeds[0]?.id || '',
        categoryId: prev.categoryId || catData[0]?.id || '',
        rateAdjustment: defaultAdj !== undefined && prev.baseRate === '' && !editingId ? String(defaultAdj) : prev.rateAdjustment
      }));
    } catch (e) {
      console.error('Failed to load purchase data', e);
      setErrorMsg(language === 'kn' ? 'ಮಾಹಿತಿ ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not load purchases.');
    }
  };

  const gross = Number(formData.grossWeight) || 0;
  const mt = Number(formData.mtWeight) || 0;
  const net = Math.max(0, Math.round((gross - mt) * 100) / 100);
  const base = Number(formData.baseRate) || 0;
  const adj = Number(formData.rateAdjustment) || 0;
  const finalRate = Math.round((base + adj) * 100) / 100;
  const totalAmount = Math.round(net * finalRate * 100) / 100;

  const resetForm = () => {
    setEditingId(null);
    setFormData(prev => ({
      ...prev,
      date: new Date().toISOString().split('T')[0],
      grossWeight: '',
      mtWeight: '0',
      baseRate: '',
      notes: ''
    }));
  };

  const handleStartEdit = (p: any) => {
    setEditingId(p.id);
    setErrorMsg('');
    setFormData({
      date: p.date || new Date().toISOString().split('T')[0],
      mediatorId: p.mediatorId || '',
      categoryId: p.categoryId || '',
      grossWeight: String(p.grossWeight ?? ''),
      mtWeight: String(p.mtWeight ?? '0'),
      baseRate: String(p.baseRate ?? ''),
      rateAdjustment: String(p.rateAdjustment ?? '0'),
      notes: p.notes || ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');

    if (!formData.mediatorId || gross <= 0 || base <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಮಧ್ಯವರ್ತಿ, ತೂಕ ಮತ್ತು ದರ ನಮೂದಿಸಿ.' : 'Please select a mediator and enter weight and rate.');
      return;
    }
    if (mt < 0 || mt >= gross) {
      setErrorMsg(language === 'kn' ? 'MT ತೂಕವು ಒಟ್ಟು ತೂಕಕ್ಕಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.' : 'MT / less weight must be smaller than total weight.');
      return;
    }

    const selectedMed = mediators.find(m => m.id === formData.mediatorId);
    const selectedCat = categories.find(c => c.id === formData.categoryId);

    const payload = {
      ...formData,
      mediatorName: selectedMed?.name || '',
      categoryName: selectedCat?.name || '',
      grossWeight: gross,
      mtWeight: mt,
      baseRate: base,
      rateAdjustment: adj
    };

    setIsSaving(true);
    try {
      const url = editingId ? `/api/purchases/${editingId}` : '/api/purchases';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);

      setSuccessMsg(
        editingId
          ? (language === 'kn' ? 'ಖರೀದಿ ಬದಲಾವಣೆ ಉಳಿಸಲಾಗಿದೆ!' : 'Purchase updated!')
          : (language === 'kn' ? 'ಖರೀದಿ ಉಳಿಸಲಾಗಿದೆ! ಬಿಲ್ ಸಿದ್ಧವಾಗಿದೆ.' : 'Purchase saved! Ready for bill check.')
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      resetForm();
      await fetchData();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to save purchase', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save purchase.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/purchases/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      await fetchData();
      onDataChange?.();
    } catch (e) {
      console.error('Failed to delete', e);
      setErrorMsg(language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to delete purchase.');
    }
  };

  const activeMediators = mediators.filter(m => m.status !== 'inactive' || m.id === formData.mediatorId);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl sm:text-2xl font-bold text-[#235D42] flex items-center space-x-2">
            <ShoppingCart className="w-6 h-6" />
            <span>{editingId ? t.updatePurchase : t.addPurchase}</span>
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 rounded-xl bg-gray-100 text-[#26352B] text-sm font-bold inline-flex items-center space-x-1"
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.mediator}</label>
              <select
                value={formData.mediatorId}
                onChange={e => setFormData({ ...formData, mediatorId: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                required
              >
                {activeMediators.map(m => (
                  <option key={m.id} value={m.id}>
                    {language === 'kn' ? (m.kannadaName || m.name) : m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.category}</label>
              <select
                value={formData.categoryId}
                onChange={e => setFormData({ ...formData, categoryId: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                required
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>
                    {language === 'kn' ? (c.kannadaName || c.name) : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.grossWeight}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="e.g. 50"
                value={formData.grossWeight}
                onChange={e => setFormData({ ...formData, grossWeight: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-lg font-bold focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.mtWeight}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                placeholder="0"
                value={formData.mtWeight}
                onChange={e => setFormData({ ...formData, mtWeight: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-lg focus:outline-none focus:border-[#235D42]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.baseRate}</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                placeholder="e.g. 150"
                value={formData.baseRate}
                onChange={e => setFormData({ ...formData, baseRate: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-lg font-bold focus:outline-none focus:border-[#235D42]"
                required
              />
            </div>
          </div>

          {/* Quick Rate Adjustment Buttons */}
          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-2">{t.rateAdjustment}</label>
            <div className="flex flex-wrap items-center gap-2">
              {['-4', '0', '+4'].map(val => {
                const numeric = String(Number(val));
                const isSelected = String(Number(formData.rateAdjustment)) === numeric && formData.rateAdjustment !== '';
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setFormData({ ...formData, rateAdjustment: numeric })}
                    className={`px-5 py-2.5 rounded-xl text-base font-bold transition border-2 ${
                      isSelected
                        ? 'bg-[#235D42] text-white border-[#235D42]'
                        : 'bg-[#FAF7F2] text-[#26352B] border-[#DCE6DF] hover:bg-[#EDF4EF]'
                    }`}
                  >
                    {val === '0' ? '₹0' : `${val.replace('-', '-₹').replace('+', '+₹')}`}
                  </button>
                );
              })}
              <input
                type="number"
                inputMode="decimal"
                step="0.5"
                value={formData.rateAdjustment}
                onChange={e => setFormData({ ...formData, rateAdjustment: e.target.value })}
                placeholder="Custom"
                className="w-24 px-3 py-2.5 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base font-bold text-center focus:outline-none focus:border-[#235D42]"
              />
            </div>
          </div>

          {/* Clear Auto-Calculation Box */}
          <div className="bg-[#EDF4EF] border-2 border-[#CBE0D2] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-[#235D42]">{t.calculationSummary}</p>
              <p className="text-base text-[#26352B] mt-0.5">
                <strong>{net} kg</strong> × <strong>₹{finalRate}</strong>
              </p>
            </div>
            <div className="sm:text-right">
              <span className="text-sm text-[#5E6D63] block">{t.totalAmount}</span>
              <span className="text-3xl font-extrabold text-[#235D42]">
                ₹{totalAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-[#26352B] mb-1.5">{t.notes}</label>
            <input
              type="text"
              placeholder={language === 'kn' ? 'ಉದಾ: ಬೆಳಗಿನ ಲೋಡ್' : 'e.g. Morning load'}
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
            <span>{isSaving ? t.saving : (editingId ? t.updatePurchase : t.savePurchase)}</span>
          </button>
        </form>
      </div>

      {/* Simple Recent Purchases List */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
        <h3 className="text-lg font-bold text-[#26352B] mb-4">{t.recentPurchases}</h3>

        {purchases.length === 0 ? (
          <p className="text-base text-[#5E6D63] text-center py-6">{t.noRecords}</p>
        ) : (
          <div className="space-y-3">
            {purchases.map(p => (
              <div
                key={p.id}
                className="p-4 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-base font-bold text-[#26352B]">
                    {p.mediatorName} <span className="text-sm font-medium text-[#5E6D63]">• {p.categoryName}</span>
                  </p>
                  <p className="text-sm text-[#5E6D63]">
                    {p.date} • {p.netWeight} kg × ₹{p.finalRate}
                    {p.notes ? ` • ${p.notes}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="text-xl font-extrabold text-[#235D42]">
                    ₹{Number(p.totalAmount || 0).toLocaleString('en-IN')}
                  </span>

                  {confirmDeleteId === p.id ? (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold"
                      >
                        {t.confirmYes}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 bg-gray-200 text-[#26352B] rounded-lg text-sm font-bold"
                      >
                        {t.cancel}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(p)}
                        className="p-2 rounded-lg bg-white border border-[#DCE6DF] text-[#235D42] hover:bg-[#EDF4EF]"
                        title={t.edit}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50"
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
