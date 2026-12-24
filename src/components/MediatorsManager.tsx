import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import {
  Users,
  Plus,
  Phone,
  X,
  Edit2,
  Power,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Clock
} from 'lucide-react';

interface MediatorsManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
  onGoToPayments?: () => void;
}

const emptyForm = {
  name: '',
  kannadaName: '',
  phone: '',
  address: '',
  notes: ''
};

export const MediatorsManager: React.FC<MediatorsManagerProps> = ({
  language,
  onDataChange,
  onGoToPayments
}) => {
  const t = translations[language];

  const [mediators, setMediators] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedMediatorId, setSelectedMediatorId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && showModal && !isSaving) {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal, isSaving]);

  const fetchData = async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const [medRes, purRes, billRes] = await Promise.all([
        fetch('/api/mediators'),
        fetch('/api/purchases'),
        fetch('/api/bills')
      ]);
      if (!medRes.ok) throw new Error(`HTTP ${medRes.status}`);
      const [medData, purData, billData] = await Promise.all([
        medRes.json(),
        purRes.ok ? purRes.json() : [],
        billRes.ok ? billRes.json() : []
      ]);
      setMediators(Array.isArray(medData) ? medData : []);
      setPurchases(Array.isArray(purData) ? purData : []);
      setBills(Array.isArray(billData) ? billData : []);
    } catch (e) {
      console.error('Failed to load mediators', e);
      setLoadError(language === 'kn' ? 'ಮಧ್ಯವರ್ತಿಗಳ ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.' : 'Could not load mediators.');
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (m: any) => {
    setEditingId(m.id);
    setFormData({
      name: m.name || '',
      kannadaName: m.kannadaName || '',
      phone: m.phone || '',
      address: m.address || '',
      notes: m.notes || ''
    });
    setFormError('');
    setShowModal(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setShowModal(false);
    setEditingId(null);
    setFormError('');
    setFormData(emptyForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError(language === 'kn' ? 'ದಯವಿಟ್ಟು ಹೆಸರು ಬರೆಯಿರಿ.' : 'Please enter the mediator name.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    const payload = {
      name: trimmedName,
      kannadaName: formData.kannadaName.trim() || trimmedName,
      phone: formData.phone.trim(),
      address: formData.address.trim(),
      notes: formData.notes.trim()
    };

    try {
      const url = editingId ? `/api/mediators/${editingId}` : '/api/mediators';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);

      setShowModal(false);
      setEditingId(null);
      setFormData(emptyForm);
      setSuccessMsg(
        editingId
          ? (language === 'kn' ? 'ವಿವರ ಬದಲಿಸಲಾಗಿದೆ!' : 'Mediator updated!')
          : (language === 'kn' ? 'ಹೊಸ ಮಧ್ಯವರ್ತಿ ಸೇರಿಸಲಾಗಿದೆ!' : 'Mediator added!')
      );
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchData();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to save mediator', e);
      setFormError(e?.message || (language === 'kn' ? 'ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (m: any) => {
    const nextStatus = m.status === 'inactive' ? 'active' : 'inactive';
    try {
      const res = await fetch(`/api/mediators/${m.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await fetchData();
      onDataChange?.();
    } catch (e) {
      console.error('Failed to toggle status', e);
      setLoadError(language === 'kn' ? 'ಸ್ಥಿತಿ ಬದಲಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not update status.');
    }
  };

  const selectedMediator = mediators.find(m => m.id === selectedMediatorId) || null;
  const medPurchases = purchases.filter(p => p.mediatorId === selectedMediatorId);
  const medBills = bills.filter(b => b.mediatorId === selectedMediatorId);

  if (selectedMediator) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedMediatorId(null)}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white border border-[#DCE6DF] text-[#235D42] font-bold text-sm hover:bg-[#EDF4EF]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToList}</span>
        </button>

        <div className="bg-white p-6 rounded-2xl border border-[#DCE6DF]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#235D42]">
                {language === 'kn' ? (selectedMediator.kannadaName || selectedMediator.name) : selectedMediator.name}
              </h2>
              {selectedMediator.phone && (
                <p className="text-base text-[#5E6D63] flex items-center space-x-1.5 mt-1">
                  <Phone className="w-4 h-4" />
                  <span>{selectedMediator.phone}</span>
                </p>
              )}
              {selectedMediator.address && (
                <p className="text-sm text-[#5E6D63] mt-0.5">{selectedMediator.address}</p>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => openEditModal(selectedMediator)}
                className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#DCE6DF] text-[#235D42] font-bold text-sm"
              >
                {t.edit}
              </button>
              {onGoToPayments && (selectedMediator.pendingBalance || 0) > 0 && (
                <button
                  type="button"
                  onClick={onGoToPayments}
                  className="px-4 py-2.5 rounded-xl bg-[#235D42] text-white font-bold text-sm"
                >
                  {t.payNow}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-5 text-center">
            <div className="bg-[#FAF7F2] p-3.5 rounded-xl border border-[#DCE6DF]">
              <span className="text-xs font-bold text-[#5E6D63] block">{t.totalBilled}</span>
              <span className="text-lg font-extrabold text-[#26352B]">₹{(selectedMediator.totalBilled || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200">
              <span className="text-xs font-bold text-emerald-700 block">{t.totalPaid}</span>
              <span className="text-lg font-extrabold text-emerald-800">₹{(selectedMediator.totalPaid || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200">
              <span className="text-xs font-bold text-amber-800 block">{t.balanceDue}</span>
              <span className="text-lg font-extrabold text-amber-900">₹{(selectedMediator.pendingBalance || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Purchases & Bills */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#DCE6DF]">
          <h3 className="text-lg font-bold text-[#26352B] mb-4">{t.recentPurchases} &amp; {t.billVerification}</h3>
          {medPurchases.length === 0 ? (
            <p className="text-base text-[#5E6D63] text-center py-6">{t.noRecords}</p>
          ) : (
            <div className="space-y-3">
              {medPurchases.map(p => {
                const bill = medBills.find(b => b.purchaseId === p.id);
                const isPaid = bill?.paymentStatus === 'Paid';
                return (
                  <div key={p.id} className="p-4 rounded-xl border border-[#DCE6DF] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-[#26352B]">
                        {p.date} • {p.categoryName}
                      </p>
                      <p className="text-sm text-[#5E6D63]">
                        {p.netWeight} kg × ₹{p.finalRate} = ₹{Number(p.totalAmount || 0).toLocaleString('en-IN')}
                      </p>
                      {bill && (
                        <p className="text-xs text-[#5E6D63] mt-0.5">
                          {t.mediatorBillAmt}: ₹{Number(bill.mediatorBillAmount || 0).toLocaleString('en-IN')} ({bill.status})
                        </p>
                      )}
                    </div>
                    {bill && (
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-bold inline-flex items-center space-x-1 self-start sm:self-center ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : bill.paymentStatus === 'Partly Paid'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {isPaid ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                        <span>{isPaid ? t.fullyPaid : bill.paymentStatus === 'Partly Paid' ? t.partlyPaid : t.notPaid}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Keep Edit Modal usable from detail view too */}
        {showModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={closeModal}>
            <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-[#DCE6DF]" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-[#235D42]">{t.editMediator}</h3>
                <button type="button" onClick={closeModal} className="p-1.5 rounded-lg text-[#5E6D63] hover:bg-[#EDF4EF]">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {formError && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-semibold">{formError}</div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#26352B] mb-1">{t.supplierName}</label>
                  <input type="text" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] text-base" required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#26352B] mb-1">{t.kannadaNameLabel}</label>
                  <input type="text" value={formData.kannadaName} onChange={e => setFormData({ ...formData, kannadaName: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] text-base" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#26352B] mb-1">{t.phone}</label>
                  <input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] text-base" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#26352B] mb-1">{t.address}</label>
                  <input type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] text-base" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#26352B] mb-1">{t.notes}</label>
                  <input type="text" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] text-base" />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={closeModal} className="px-4 py-3 rounded-xl bg-gray-100 text-[#26352B] font-bold text-sm">{t.cancel}</button>
                  <button type="submit" disabled={isSaving} className="px-6 py-3 rounded-xl bg-[#235D42] text-white font-bold text-sm inline-flex items-center space-x-1.5">
                    {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isSaving ? t.saving : t.save}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-2xl font-bold text-[#235D42] flex items-center space-x-2">
            <Users className="w-6 h-6" />
            <span>{t.mediators}</span>
          </h2>
          <button
            type="button"
            onClick={openAddModal}
            className="bg-[#235D42] hover:bg-[#1b4a34] text-white px-5 py-3 rounded-xl font-bold text-base inline-flex items-center justify-center space-x-2 transition"
          >
            <Plus className="w-5 h-5 text-[#F6D38A]" />
            <span>{t.addNewMediator}</span>
          </button>
        </div>

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center space-x-2 text-base font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {loadError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{loadError}</span>
            </div>
            <button type="button" onClick={fetchData} className="px-3 py-1.5 bg-red-100 rounded-lg">{t.retry}</button>
          </div>
        )}

        {isLoading ? (
          <div className="bg-white p-10 rounded-2xl border border-[#DCE6DF] text-center text-[#5E6D63]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-[#235D42]" />
            <p className="text-base">{t.loading}</p>
          </div>
        ) : mediators.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-[#DCE6DF] text-center">
            <p className="text-base text-[#5E6D63] mb-4">{t.noRecords}</p>
            <button
              type="button"
              onClick={openAddModal}
              className="bg-[#235D42] text-white px-5 py-3 rounded-xl font-bold text-base inline-flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>{t.addNewMediator}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mediators.map(m => {
              const isActive = m.status !== 'inactive';
              return (
                <div
                  key={m.id}
                  className={`bg-white p-5 rounded-2xl border border-[#DCE6DF] space-y-4 ${!isActive ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-[#26352B]">
                        {language === 'kn' ? (m.kannadaName || m.name) : m.name}
                      </h3>
                      <p className="text-sm text-[#5E6D63]">
                        {m.purchaseCount || 0} {t.totalPurchasesCount}
                        {m.phone ? ` • ${m.phone}` : ''}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {isActive ? t.active : t.inactive}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#FAF7F2] p-2.5 rounded-xl">
                      <span className="text-xs text-[#5E6D63] block">{t.totalBilled}</span>
                      <span className="text-sm font-extrabold text-[#26352B]">₹{(m.totalBilled || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="bg-emerald-50 p-2.5 rounded-xl">
                      <span className="text-xs text-emerald-700 block">{t.totalPaid}</span>
                      <span className="text-sm font-extrabold text-emerald-800">₹{(m.totalPaid || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="bg-amber-50 p-2.5 rounded-xl">
                      <span className="text-xs text-amber-800 block">{t.balanceDue}</span>
                      <span className="text-sm font-extrabold text-amber-900">₹{(m.pendingBalance || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedMediatorId(m.id)}
                      className="px-4 py-2 rounded-xl bg-[#235D42] hover:bg-[#1b4a34] text-white text-sm font-bold"
                    >
                      {t.openAccount}
                    </button>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(m)}
                        className="p-2 rounded-xl bg-[#FAF7F2] border border-[#DCE6DF] text-[#235D42] hover:bg-[#EDF4EF]"
                        title={t.edit}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(m)}
                        className="p-2 rounded-xl bg-[#FAF7F2] border border-[#DCE6DF] text-[#5E6D63] hover:bg-gray-100"
                        title={isActive ? t.inactive : t.active}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-[#DCE6DF]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-[#235D42]">
                {editingId ? t.editMediator : t.addNewMediator}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="p-1.5 rounded-lg text-[#5E6D63] hover:bg-[#EDF4EF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1">{t.supplierName}</label>
                <input
                  type="text"
                  placeholder="e.g. Ganesh"
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1">{t.kannadaNameLabel}</label>
                <input
                  type="text"
                  placeholder="ಉದಾ: ಗಣೇಶ್"
                  value={formData.kannadaName}
                  onChange={e => setFormData({ ...formData, kannadaName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1">{t.phone}</label>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 9844012345"
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1">{t.address}</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#26352B] mb-1">{t.notes}</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] text-base focus:outline-none focus:border-[#235D42]"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-[#26352B] font-bold rounded-xl text-sm"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-3 bg-[#235D42] hover:bg-[#1b4a34] disabled:opacity-60 text-white font-bold rounded-xl text-sm inline-flex items-center space-x-1.5"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSaving ? t.saving : t.save}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
