import React, { useState, useEffect, useRef } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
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
  Clock,
  Trash2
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
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isTransliterating, setIsTransliterating] = useState(false);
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
    fetchData();
    return () => cancelPendingTransliteration();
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

  const handleEnglishNameChange = (value: string) => {
    cancelPendingTransliteration();

    const trimmed = value.trim();
    if (!trimmed) {
      // Clear auto-generated Kannada name when English input is cleared
      setFormData(prev => ({
        ...prev,
        name: value,
        kannadaName: kannadaManuallyEditedRef.current ? prev.kannadaName : ''
      }));
      return;
    }

    setFormData(prev => ({ ...prev, name: value }));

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
          setFormData(prev => ({ ...prev, kannadaName: data.kannada }));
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

  const handleKannadaNameChange = (value: string) => {
    cancelPendingTransliteration();
    kannadaManuallyEditedRef.current = true;
    setFormData(prev => ({ ...prev, kannadaName: value }));
  };

  const fetchData = async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const [medRes, purRes, billRes] = await Promise.all([
        authFetch('/api/mediators'),
        authFetch('/api/purchases'),
        authFetch('/api/bills')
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
    cancelPendingTransliteration();
    kannadaManuallyEditedRef.current = false;
    setEditingId(null);
    setFormData(emptyForm);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (m: any) => {
    cancelPendingTransliteration();
    // Preserve existing saved Kannada names when editing existing mediators
    kannadaManuallyEditedRef.current = Boolean(m.kannadaName && String(m.kannadaName).trim());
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
    cancelPendingTransliteration();
    kannadaManuallyEditedRef.current = false;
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
      const res = await authFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);

      cancelPendingTransliteration();
      kannadaManuallyEditedRef.current = false;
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
      const res = await authFetch(`/api/mediators/${m.id}`, {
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

  const handleDelete = async (id: string) => {
    setLoadError('');
    try {
      const res = await authFetch(`/api/mediators/${id}`, { method: 'DELETE' });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setLoadError(body?.error || (language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete mediator.'));
        setConfirmDeleteId(null);
        return;
      }
      setConfirmDeleteId(null);
      if (selectedMediatorId === id) {
        setSelectedMediatorId(null);
      }
      setSuccessMsg(language === 'kn' ? 'ಮಧ್ಯವರ್ತಿ ಅಳಿಸಲಾಗಿದೆ!' : 'Mediator deleted!');
      setTimeout(() => setSuccessMsg(''), 4000);
      await fetchData();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to delete mediator', e);
      setLoadError(e?.message || (language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete mediator.'));
      setConfirmDeleteId(null);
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
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white border border-[#E4EBE6] text-[#205B45] font-bold text-sm hover:bg-[#EEF5F0]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToList}</span>
        </button>

        {loadError && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{loadError}</span>
            </div>
            <button type="button" onClick={() => setLoadError('')} className="p-1 rounded-lg hover:bg-red-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="bg-white p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#205B45]">
                {language === 'kn' ? (selectedMediator.kannadaName || selectedMediator.name) : selectedMediator.name}
              </h2>
              {selectedMediator.phone && (
                <p className="text-base text-[#5B665F] flex items-center space-x-1.5 mt-1">
                  <Phone className="w-4 h-4" />
                  <span>{selectedMediator.phone}</span>
                </p>
              )}
              {selectedMediator.address && (
                <p className="text-sm text-[#5B665F] mt-0.5">{selectedMediator.address}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditModal(selectedMediator)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FFF9F2] border border-[#E4EBE6] text-[#205B45] font-bold text-sm"
              >
                {t.edit}
              </button>
              {confirmDeleteId === selectedMediator.id ? (
                <div className="flex items-center space-x-1.5">
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedMediator.id)}
                    className="min-h-[42px] px-3 py-2 bg-red-600 text-white rounded-xl text-sm font-bold"
                  >
                    {t.confirmYes}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[42px] px-3 py-2 bg-gray-200 text-[#303632] rounded-xl text-sm font-bold"
                  >
                    {t.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedMediator.id)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold text-sm inline-flex items-center space-x-1.5"
                  title={t.delete}
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t.delete}</span>
                </button>
              )}
              {onGoToPayments && (selectedMediator.pendingBalance || 0) > 0 && (
                <button
                  type="button"
                  onClick={onGoToPayments}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#205B45] text-white font-bold text-sm"
                >
                  {t.payNow}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-5 text-center">
            <div className="bg-[#FFF9F2] p-3.5 rounded-xl border border-[#E4EBE6]">
              <span className="text-xs font-bold text-[#5B665F] block">{t.totalBilled}</span>
              <span className="text-lg font-extrabold text-[#303632]">₹{(selectedMediator.totalBilled || 0).toLocaleString('en-IN')}</span>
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
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
          <h3 className="text-lg font-bold text-[#303632] mb-4">{t.recentPurchases} &amp; {t.billVerification}</h3>
          {medPurchases.length === 0 ? (
            <p className="text-base text-[#5B665F] text-center py-6">{t.noRecords}</p>
          ) : (
            <div className="space-y-3">
              {medPurchases.map(p => {
                const bill = medBills.find(b => b.purchaseId === p.id);
                const isPaid = bill?.paymentStatus === 'Paid';
                return (
                  <div key={p.id} className="p-4 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-base font-bold text-[#303632]">
                        {p.date} • {p.categoryName}
                      </p>
                      <p className="text-sm text-[#5B665F]">
                        {p.netWeight} kg × ₹{p.finalRate} = ₹{Number(p.totalAmount || 0).toLocaleString('en-IN')}
                      </p>
                      {bill && (
                        <p className="text-xs text-[#5B665F] mt-0.5">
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
            <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-[#205B45]">{t.editMediator}</h3>
                <button type="button" onClick={closeModal} className="p-1.5 rounded-lg text-[#5B665F] hover:bg-[#EEF5F0]">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {formError && (
                <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-semibold">{formError}</div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1">{t.supplierName}</label>
                  <input type="text" value={formData.name} onChange={e => handleEnglishNameChange(e.target.value)} className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] text-base" required />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1">{t.kannadaNameLabel}</label>
                  <div className="relative">
                    <input type="text" value={formData.kannadaName} onChange={e => handleKannadaNameChange(e.target.value)} className="w-full px-4 py-3 pr-10 rounded-xl border-2 border-[#E4EBE6] text-base" />
                    {isTransliterating && (
                      <Loader2 className="w-4 h-4 animate-spin text-[#205B45] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1">{t.phone}</label>
                  <input type="tel" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] text-base" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1">{t.address}</label>
                  <input type="text" value={formData.address} onChange={e => setFormData({ ...formData, address: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] text-base" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1">{t.notes}</label>
                  <input type="text" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] text-base" />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button type="button" onClick={closeModal} className="px-4 py-3 rounded-xl bg-gray-100 text-[#303632] font-bold text-sm">{t.cancel}</button>
                  <button type="submit" disabled={isSaving} className="px-6 py-3 rounded-xl bg-[#205B45] text-white font-bold text-sm inline-flex items-center space-x-1.5">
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
          <h2 className="text-2xl font-bold text-[#205B45] flex items-center space-x-2">
            <Users className="w-6 h-6" />
            <span>{t.mediators}</span>
          </h2>
          <button
            type="button"
            onClick={openAddModal}
            className="bg-[#205B45] hover:bg-[#287A58] text-white px-5 py-3 rounded-xl font-bold text-base inline-flex items-center justify-center space-x-2 transition"
          >
            <Plus className="w-5 h-5 text-[#E6C875]" />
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
          <div className="bg-white p-10 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] text-center text-[#5B665F]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-[#205B45]" />
            <p className="text-base">{t.loading}</p>
          </div>
        ) : mediators.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] text-center">
            <p className="text-base text-[#5B665F] mb-4">{t.noRecords}</p>
            <button
              type="button"
              onClick={openAddModal}
              className="bg-[#205B45] text-white px-5 py-3 rounded-xl font-bold text-base inline-flex items-center space-x-2"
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
                  className={`bg-white p-5 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] space-y-4 ${!isActive ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-[#303632]">
                        {language === 'kn' ? (m.kannadaName || m.name) : m.name}
                      </h3>
                      <p className="text-sm text-[#5B665F]">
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
                    <div className="bg-[#FFF9F2] p-2.5 rounded-xl">
                      <span className="text-xs text-[#5B665F] block">{t.totalBilled}</span>
                      <span className="text-sm font-extrabold text-[#303632]">₹{(m.totalBilled || 0).toLocaleString('en-IN')}</span>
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
                      className="px-4 py-2 rounded-xl bg-[#205B45] hover:bg-[#287A58] text-white text-sm font-bold"
                    >
                      {t.openAccount}
                    </button>
                    <div className="flex items-center space-x-2">
                      {confirmDeleteId === m.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id)}
                            className="min-h-[40px] px-3 py-1.5 bg-red-600 text-white rounded-xl text-xs font-bold"
                          >
                            {t.confirmYes}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-3 py-1.5 bg-gray-200 text-[#303632] rounded-xl text-xs font-bold"
                          >
                            {t.cancel}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-xl bg-[#FFF9F2] border border-[#E4EBE6] text-[#205B45] hover:bg-[#EEF5F0]"
                            title={t.edit}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(m)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-xl bg-[#FFF9F2] border border-[#E4EBE6] text-[#5B665F] hover:bg-gray-100"
                            title={isActive ? t.inactive : t.active}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(m.id)}
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center p-2 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50"
                            title={t.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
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
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-[#205B45]">
                {editingId ? t.editMediator : t.addNewMediator}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="p-1.5 rounded-lg text-[#5B665F] hover:bg-[#EEF5F0]"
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
                <label className="block text-sm font-bold text-[#303632] mb-1">{t.supplierName}</label>
                <input
                  type="text"
                  placeholder="e.g. Ganesh"
                  value={formData.name}
                  onChange={e => handleEnglishNameChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1">{t.kannadaNameLabel}</label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="ಉದಾ: ಗಣೇಶ್"
                    value={formData.kannadaName}
                    onChange={e => handleKannadaNameChange(e.target.value)}
                    className="w-full px-4 py-3 pr-10 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                  />
                  {isTransliterating && (
                    <Loader2 className="w-4 h-4 animate-spin text-[#205B45] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1">{t.phone}</label>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 9844012345"
                  value={formData.phone}
                  onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1">{t.address}</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={e => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1">{t.notes}</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="px-4 py-3 bg-gray-100 hover:bg-gray-200 text-[#303632] font-bold rounded-xl text-sm"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-3 bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white font-bold rounded-xl text-sm inline-flex items-center space-x-1.5"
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
