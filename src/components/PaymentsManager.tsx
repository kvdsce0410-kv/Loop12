import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import { BillVerification } from './BillVerification';
import { CreditCard, CheckCircle2, AlertCircle, Loader2, Trash2, CheckSquare } from 'lucide-react';

interface PaymentsManagerProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

export const PaymentsManager: React.FC<PaymentsManagerProps> = ({ language, onDataChange }) => {
  const t = translations[language];
  const [subTab, setSubTab] = useState<'bills' | 'pay'>('bills');

  const [mediators, setMediators] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    mediatorId: '',
    billId: '',
    amount: '',
    date: new Date().toLocaleDateString('en-CA'),
    method: 'Cash',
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
      const [medRes, billRes, payRes] = await Promise.all([
        authFetch('/api/mediators'),
        authFetch('/api/bills'),
        authFetch('/api/payments')
      ]);
      if (!medRes.ok || !billRes.ok || !payRes.ok) throw new Error('Failed to load');
      const [medData, billData, payData] = await Promise.all([
        medRes.json(),
        billRes.json(),
        payRes.json()
      ]);
      const list = Array.isArray(medData) ? medData : [];
      setMediators(list);
      setBills(Array.isArray(billData) ? billData : []);
      setPayments(Array.isArray(payData) ? payData : []);

      setFormData(prev => {
        const stillExists = list.some((m: any) => m.id === prev.mediatorId);
        if (stillExists) return prev;
        return { ...prev, mediatorId: list[0]?.id || '', billId: '' };
      });
    } catch (e) {
      console.error('Failed to load payment data', e);
      setErrorMsg(language === 'kn' ? 'ಪಾವತಿ ಮಾಹಿತಿ ಲೋಡ್ ಆಗಲಿಲ್ಲ.' : 'Could not load payments.');
    }
  };

  const unpaidFilteredBills = bills.filter(
    b => (!formData.mediatorId || b.mediatorId === formData.mediatorId) && Number(b.balanceDue ?? 0) > 0.01
  );
  const selectedBill = formData.billId
    ? unpaidFilteredBills.find(b => b.id === formData.billId) || bills.find(b => b.id === formData.billId)
    : null;
  const selectedBillDue = selectedBill ? Math.max(0, Number(selectedBill.balanceDue ?? 0)) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setErrorMsg('');
    const amt = Number(formData.amount);
    if (!formData.mediatorId || isNaN(amt) || amt <= 0) {
      setErrorMsg(language === 'kn' ? 'ದಯವಿಟ್ಟು ಮಧ್ಯವರ್ತಿ ಮತ್ತು ಮೊತ್ತ ನಮೂದಿಸಿ.' : 'Please select a mediator and enter amount.');
      return;
    }

    if (formData.billId && selectedBill) {
      const due = Math.max(0, Number(selectedBill.balanceDue ?? 0));
      if (due <= 0.01) {
        setErrorMsg(
          language === 'kn'
            ? 'ಈ ಬಿಲ್ ಈಗಾಗಲೇ ಪೂರ್ಣ ಪಾವತಿಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಬಾಕಿ ಇರುವ ಬಿಲ್ ಅಥವಾ "ಸಾಮಾನ್ಯ ಪಾವತಿ" ಆಯ್ಕೆಮಾಡಿ.'
            : 'This bill is already fully paid. Please select an unpaid bill or choose General payment.'
        );
        setFormData(prev => ({ ...prev, billId: '' }));
        return;
      }
      if (amt > due + 0.01) {
        setErrorMsg(
          language === 'kn'
            ? `ಈ ಬಿಲ್‌ಗೆ ಕೇವಲ ₹${due.toLocaleString('en-IN')} ಬಾಕಿ ಇದೆ. ದಯವಿಟ್ಟು ₹${due.toLocaleString('en-IN')} ಅಥವಾ ಕಡಿಮೆ ಮೊತ್ತ ನಮೂದಿಸಿ.`
            : `Only ₹${due.toLocaleString('en-IN')} is due on this bill. Please enter ₹${due.toLocaleString('en-IN')} or less.`
        );
        return;
      }
    }

    setIsSaving(true);
    try {
      const res = await authFetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          amount: amt
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(body?.error || (language === 'kn' ? 'ಪಾವತಿ ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save payment.'));
        return;
      }

      setSuccessMsg(language === 'kn' ? 'ಪಾವತಿ ಉಳಿಸಲಾಗಿದೆ!' : 'Payment saved!');
      setTimeout(() => setSuccessMsg(''), 4000);
      setFormData(prev => ({
        ...prev,
        billId: '',
        amount: '',
        date: new Date().toLocaleDateString('en-CA'),
        notes: ''
      }));
      await fetchData();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to record payment', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಪಾವತಿ ಉಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Failed to save payment.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/payments/${id}`, { method: 'DELETE' });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setConfirmDeleteId(null);
      await fetchData();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to delete payment', e);
      setErrorMsg(e?.message || (language === 'kn' ? 'ಅಳಿಸಲು ವಿಫಲವಾಗಿದೆ.' : 'Could not delete payment.'));
      setConfirmDeleteId(null);
    }
  };

  const unpaidCount = bills.filter(b => b.paymentStatus !== 'Paid').length;

  return (
    <div className="space-y-5">
      {/* Two Simple Tabs */}
      <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <button
          type="button"
          onClick={() => setSubTab('bills')}
          className={`py-3 rounded-xl font-bold text-base inline-flex items-center justify-center space-x-2 transition ${
            subTab === 'bills'
              ? 'bg-[#205B45] text-white'
              : 'text-[#303632] hover:bg-[#EEF5F0]'
          }`}
        >
          <CheckSquare className="w-5 h-5" />
          <span>{t.billsTab}</span>
          {unpaidCount > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${subTab === 'bills' ? 'bg-[#E6C875] text-[#303632]' : 'bg-red-100 text-red-700'}`}>
              {unpaidCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('pay')}
          className={`py-3 rounded-xl font-bold text-base inline-flex items-center justify-center space-x-2 transition ${
            subTab === 'pay'
              ? 'bg-[#205B45] text-white'
              : 'text-[#303632] hover:bg-[#EEF5F0]'
          }`}
        >
          <CreditCard className="w-5 h-5" />
          <span>{t.recordPaymentTab}</span>
        </button>
      </div>

      {subTab === 'bills' ? (
        <BillVerification
          language={language}
          onDataChange={() => {
            fetchData();
            onDataChange?.();
          }}
        />
      ) : (
        <div className="space-y-6">
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
            <h2 className="text-xl font-bold text-[#205B45] mb-5">{t.recordPaymentTab}</h2>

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
                  <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.mediator}</label>
                  <select
                    value={formData.mediatorId}
                    onChange={e => {
                      setErrorMsg('');
                      setFormData({ ...formData, mediatorId: e.target.value, billId: '' });
                    }}
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                    required
                  >
                    {mediators.length === 0 ? (
                      <option value="">
                        {language === 'kn' ? '-- ಮೊದಲು ಮಧ್ಯವರ್ತಿ ಸೇರಿಸಿ --' : '-- Add a mediator first --'}
                      </option>
                    ) : (
                      mediators.map(m => (
                        <option key={m.id} value={m.id}>
                          {language === 'kn' ? (m.kannadaName || m.name) : m.name}
                        </option>
                      ))
                    )}
                  </select>
                  {mediators.length === 0 && (
                    <p className="text-xs font-medium text-amber-800 mt-1">
                      {language === 'kn'
                        ? 'ಪಾವತಿ ಬರೆಯುವ ಮೊದಲು ದಯವಿಟ್ಟು "ಮಧ್ಯವರ್ತಿಗಳು" ವಿಭಾಗದಲ್ಲಿ ಮಧ್ಯವರ್ತಿಯನ್ನು ಸೇರಿಸಿ.'
                        : 'Please add a mediator in the Mediators section before recording a payment.'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.billVerification} ({t.optional})</label>
                  <select
                    value={formData.billId}
                    onChange={e => {
                      setErrorMsg('');
                      const bill = unpaidFilteredBills.find(b => b.id === e.target.value);
                      setFormData({
                        ...formData,
                        billId: e.target.value,
                        amount: bill ? String(bill.balanceDue) : formData.amount
                      });
                    }}
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                  >
                    <option value="">-- {language === 'kn' ? 'ಸಾಮಾನ್ಯ ಪಾವತಿ' : 'General payment'} --</option>
                    {unpaidFilteredBills.map(b => (
                      <option key={b.id} value={b.id}>
                        #{b.id.slice(-5)} • {b.purchaseDate || ''} • {t.balanceDue} ₹{Number(b.balanceDue ?? 0).toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                  {unpaidFilteredBills.length === 0 && (
                    <p className="text-xs font-medium text-[#205B45] mt-1">
                      {language === 'kn'
                        ? 'ಈ ಮಧ್ಯವರ್ತಿಯ ಎಲ್ಲಾ ಬಿಲ್‌ಗಳು ಪಾವತಿಯಾಗಿವೆ.'
                        : 'All bills for this mediator are already paid.'}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-bold text-[#303632]">{t.paymentAmount}</label>
                    {selectedBillDue !== null && selectedBillDue > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg('');
                          setFormData(prev => ({ ...prev, amount: String(selectedBillDue) }));
                        }}
                        className="text-xs font-bold text-[#205B45] hover:underline"
                      >
                        {language === 'kn'
                          ? `ಪೂರ್ಣ ಬಾಕಿ ₹${selectedBillDue.toLocaleString('en-IN')}`
                          : `Full Due: ₹${selectedBillDue.toLocaleString('en-IN')}`}
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    max={selectedBillDue !== null && selectedBillDue > 0 ? selectedBillDue : undefined}
                    placeholder="e.g. 5000"
                    value={formData.amount}
                    onChange={e => {
                      setErrorMsg('');
                      setFormData({ ...formData, amount: e.target.value });
                    }}
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-xl font-bold focus:outline-none focus:border-[#205B45]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.paymentDate}</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-2">{t.paymentMethod}</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Cash', label: t.cash },
                    { id: 'UPI', label: 'UPI' },
                    { id: 'Bank Transfer', label: t.bankTransfer }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, method: m.id })}
                      className={`py-3 rounded-xl text-sm font-bold border-2 transition ${
                        formData.method === m.id
                          ? 'bg-[#205B45] text-white border-[#205B45]'
                          : 'bg-[#FFF9F2] text-[#303632] border-[#E4EBE6]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.notes}</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:border-[#205B45]"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white py-4 rounded-xl font-bold text-lg transition flex items-center justify-center space-x-2"
              >
                {isSaving && <Loader2 className="w-5 h-5 animate-spin" />}
                <span>{isSaving ? t.saving : t.recordPayment}</span>
              </button>
            </form>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
            <h3 className="text-lg font-bold text-[#303632] mb-4">{t.payments}</h3>
            {payments.length === 0 ? (
              <p className="text-base text-[#5B665F] text-center py-6">{t.noRecords}</p>
            ) : (
              <div className="space-y-3">
                {payments.map(p => {
                  const med = mediators.find(m => m.id === p.mediatorId);
                  return (
                    <div key={p.id} className="p-4 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-base font-bold text-[#303632]">
                          {med ? (language === 'kn' ? (med.kannadaName || med.name) : med.name) : 'Mediator'}
                        </p>
                        <p className="text-sm text-[#5B665F]">
                          {p.date} • {p.method}{p.notes ? ` • ${p.notes}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span className="text-xl font-extrabold text-[#205B45]">₹{Number(p.amount || 0).toLocaleString('en-IN')}</span>
                        {confirmDeleteId === p.id ? (
                          <div className="flex items-center space-x-1.5">
                            <button type="button" onClick={() => handleDelete(p.id)} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-bold">{t.confirmYes}</button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="px-3 py-1.5 bg-gray-200 text-[#303632] rounded-lg text-sm font-bold">{t.cancel}</button>
                          </div>
                        ) : (
                          <button type="button" onClick={() => setConfirmDeleteId(p.id)} className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50" title={t.delete}>
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
