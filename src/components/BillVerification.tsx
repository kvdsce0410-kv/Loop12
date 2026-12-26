import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  Edit2,
  Check,
  X,
  Bell,
  CreditCard,
  Loader2,
  RefreshCw
} from 'lucide-react';

interface BillVerificationProps {
  language: 'en' | 'kn';
  onDataChange?: () => void;
}

const fmtINR = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const round2 = (val: number) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;

export const BillVerification: React.FC<BillVerificationProps> = ({ language, onDataChange }) => {
  const t = translations[language];

  const [bills, setBills] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Not Paid' | 'Partly Paid' | 'Paid'>('all');
  const [isLoading, setIsLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    mediatorWeight: '',
    mediatorRate: '',
    notes: ''
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [payBill, setPayBill] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    date: new Date().toLocaleDateString('en-CA'),
    method: 'Cash',
    notes: ''
  });
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    fetchBills();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && payBill && !isPaying) {
        setPayBill(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payBill, isPaying]);

  const fetchBills = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/api/bills');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setBills(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to fetch bills', e);
      setErrorMsg(
        language === 'kn' ? 'ಬಿಲ್‌ಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not load bills. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getBillTarget = (b: any) => Number(b.acceptedAmount ?? b.mediatorBillAmount ?? 0);
  const getBillDue = (b: any) => {
    if (b.balanceDue !== undefined) return Number(b.balanceDue);
    const paid = Number(b.paidAmount || 0);
    return Math.max(0, round2(getBillTarget(b) - paid));
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4500);
  };

  const handleStartEdit = (b: any) => {
    setEditingId(b.id);
    setEditForm({
      mediatorWeight: String(b.mediatorWeight ?? ''),
      mediatorRate: String(b.mediatorRate ?? ''),
      notes: b.notes || ''
    });
  };

  const handleSaveEdit = async (id: string) => {
    const w = Number(editForm.mediatorWeight);
    const r = Number(editForm.mediatorRate);
    if (isNaN(w) || w <= 0 || isNaN(r) || r <= 0) {
      setErrorMsg(
        language === 'kn'
          ? 'ಸರಿಯಾದ ತೂಕ ಮತ್ತು ದರ ನಮೂದಿಸಿ.'
          : 'Please enter valid positive weight and rate.'
      );
      return;
    }

    setErrorMsg('');
    setIsSavingEdit(true);
    try {
      const res = await authFetch(`/api/bills/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediatorWeight: w,
          mediatorRate: r,
          notes: editForm.notes
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setEditingId(null);
      showSuccess(language === 'kn' ? 'ಮಧ್ಯವರ್ತಿ ಬಿಲ್ ಉಳಿಸಲಾಗಿದೆ.' : 'Mediator bill updated.');
      await fetchBills();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to update bill', e);
      setErrorMsg(
        e?.message || (language === 'kn' ? 'ಬಿಲ್ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not update bill.')
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleAcceptBill = async (b: any) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/bills/${b.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Matched',
          acceptedAmount: b.mediatorBillAmount
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      showSuccess(
        language === 'kn' ? 'ಬಿಲ್ ಒಪ್ಪಿಕೊಳ್ಳಲಾಗಿದೆ.' : 'Bill marked as matched & accepted.'
      );
      await fetchBills();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to accept bill', e);
      setErrorMsg(
        e?.message || (language === 'kn' ? 'ಬಿಲ್ ಒಪ್ಪಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not accept bill.')
      );
    }
  };

  const openPayModal = (b: any) => {
    const due = getBillDue(b);
    setPayBill(b);
    setPayError('');
    setPayForm({
      amount: String(due > 0 ? due : ''),
      date: new Date().toLocaleDateString('en-CA'),
      method: 'Cash',
      notes: ''
    });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payBill || isPaying) return;
    const amt = Number(payForm.amount);
    const dueBefore = getBillDue(payBill);
    if (isNaN(amt) || amt <= 0) {
      setPayError(
        language === 'kn' ? 'ಸರಿಯಾದ ಪಾವತಿ ಮೊತ್ತ ನಮೂದಿಸಿ.' : 'Please enter a valid payment amount.'
      );
      return;
    }
    if (amt > dueBefore + 0.01) {
      setPayError(
        language === 'kn'
          ? `ಈ ಬಿಲ್‌ಗೆ ಕೇವಲ ${fmtINR(dueBefore)} ಬಾಕಿ ಇದೆ.`
          : `Only ${fmtINR(dueBefore)} is remaining on this bill.`
      );
      return;
    }

    setIsPaying(true);
    setPayError('');
    try {
      const res = await authFetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediatorId: payBill.mediatorId,
          billId: payBill.id,
          amount: amt,
          date: payForm.date,
          method: payForm.method,
          notes: payForm.notes
        })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);

      const dueBefore = getBillDue(payBill);
      const isNowPaid = amt >= dueBefore - 0.01;
      const billShort = `#${payBill.id.slice(-5)}`;
      setPayBill(null);
      showSuccess(
        isNowPaid
          ? language === 'kn'
            ? `${fmtINR(amt)} ಪಾವತಿಯಾಗಿದೆ! ಬಿಲ್ ${billShort} ಪೂರ್ಣಗೊಂಡಿದೆ.`
            : `${fmtINR(amt)} paid! Bill ${billShort} is now Paid.`
          : language === 'kn'
          ? `${fmtINR(amt)} ಪಾವತಿಯಾಗಿದೆ. ಇನ್ನೂ ${fmtINR(round2(dueBefore - amt))} ಬಾಕಿ ಇದೆ.`
          : `${fmtINR(amt)} paid. ${fmtINR(round2(dueBefore - amt))} remaining on Bill ${billShort}.`
      );
      await fetchBills();
      onDataChange?.();
    } catch (e: any) {
      console.error('Failed to record bill payment', e);
      setPayError(
        e?.message || (language === 'kn' ? 'ಪಾವತಿ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not save payment.')
      );
    } finally {
      setIsPaying(false);
    }
  };

  const getBillStatusInfo = (status: string) => {
    if (status === 'Higher') return { label: t.higher, cls: 'bg-red-50 text-red-700 border-red-200' };
    if (status === 'Lower') return { label: t.lower, cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    if (status === 'Needs Review')
      return { label: t.needsReview, cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    return { label: t.matched, cls: 'bg-[#EEF5F0] text-[#205B45] border-[#E4EBE6]' };
  };

  const getPaymentStatusInfo = (status: string) => {
    if (status === 'Paid')
      return { label: t.fullyPaid, cls: 'bg-[#EEF5F0] text-[#205B45] border-[#E4EBE6]', icon: CheckCircle2 };
    if (status === 'Partly Paid')
      return { label: t.partlyPaid, cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: Clock };
    return { label: t.notPaid, cls: 'bg-red-50 text-red-700 border-red-200', icon: AlertCircle };
  };

  const unpaidBills = bills.filter(b => b.paymentStatus !== 'Paid');
  const paidBills = bills.filter(b => b.paymentStatus === 'Paid');
  const notPaidCount = bills.filter(b => b.paymentStatus === 'Not Paid').length;
  const partlyPaidCount = bills.filter(b => b.paymentStatus === 'Partly Paid').length;
  const totalPendingAmount = round2(unpaidBills.reduce((sum, b) => sum + getBillDue(b), 0));

  const visibleBills = bills.filter(b => statusFilter === 'all' || b.paymentStatus === statusFilter);

  const paymentMethods = [
    { value: 'Cash', label: t.cash },
    { value: 'UPI', label: t.upi },
    { value: 'Bank Transfer', label: t.bankTransfer }
  ];

  return (
    <>
      <div className="space-y-5">
        {/* Payment Notification Banner */}
        {!isLoading && bills.length > 0 && (
          unpaidBills.length > 0 ? (
            <div className="p-4 sm:p-5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl flex-shrink-0">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-base font-bold text-amber-900">
                    {language === 'kn'
                      ? `${unpaidBills.length} ಬಿಲ್ ಬಾಕಿ ಇದೆ — ಒಟ್ಟು ${fmtINR(totalPendingAmount)}`
                      : `${t.pendingBillsBanner}: ${unpaidBills.length} bill${unpaidBills.length === 1 ? '' : 's'} — ${fmtINR(totalPendingAmount)}`}
                  </p>
                  <p className="text-sm text-amber-800">
                    {language === 'kn'
                      ? 'ಪಾವತಿ ಮಾಡಲು ಕೆಳಗಿನ "ಪಾವತಿಸಿ" ಬಟನ್ ಒತ್ತಿ.'
                      : 'Tap "Pay Now" on any unpaid bill below to record payment.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'Not Paid' ? 'all' : 'Not Paid')}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl transition flex-shrink-0"
              >
                {statusFilter === 'Not Paid'
                  ? t.allTypes
                  : `${t.notPaid} (${notPaidCount})`}
              </button>
            </div>
          ) : (
            <div className="p-4 sm:p-5 bg-[#EEF5F0] border border-[#E4EBE6] rounded-2xl flex items-center gap-3">
              <div className="p-2.5 bg-white text-[#205B45] rounded-xl flex-shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-bold text-[#205B45]">{t.allPaidBanner}</p>
                <p className="text-sm text-[#496354]">
                  {language === 'kn'
                    ? `ಒಟ್ಟು ${paidBills.length} ಬಿಲ್‌ಗಳಿಗೆ ಹಣ ಕೊಟ್ಟಾಗಿದೆ.`
                    : `All ${paidBills.length} bill${paidBills.length === 1 ? '' : 's'} are paid in full.`}
                </p>
              </div>
            </div>
          )
        )}

        {/* Filters & Feedback */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', label: `${t.allTypes} (${bills.length})` },
                { id: 'Not Paid', label: `${t.notPaid} (${notPaidCount})` },
                { id: 'Partly Paid', label: `${t.partlyPaid} (${partlyPaidCount})` },
                { id: 'Paid', label: `${t.fullyPaid} (${paidBills.length})` }
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold transition border ${
                  statusFilter === item.id
                    ? 'bg-[#205B45] text-white border-[#205B45]'
                    : 'bg-white text-[#303632] border-[#E4EBE6] hover:bg-[#EEF5F0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchBills}
            className="self-start sm:self-auto px-3.5 py-2.5 rounded-xl border border-[#E4EBE6] bg-white text-[#205B45] hover:bg-[#EEF5F0] text-sm font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{t.retry}</span>
          </button>
        </div>

        {successMsg && (
          <div className="p-4 bg-[#EEF5F0] border border-[#205B45]/30 text-[#205B45] rounded-2xl flex items-center gap-2.5 text-base font-semibold">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-2.5 text-base font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Loading / Empty / Card List */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-10 text-center text-[#5B665F]">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-[#205B45]" />
            <p className="text-base font-medium">{t.loading}</p>
          </div>
        ) : visibleBills.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-10 text-center text-[#5B665F]">
            <p className="text-base font-medium">{t.noRecords}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleBills.map(b => {
              const isEditing = editingId === b.id;
              const diff = round2(Number(b.amountDifference || 0));
              const shopWeight = Number(b.shopNetWeight ?? b.mediatorWeight ?? 0);
              const medWeight = Number(b.mediatorWeight ?? 0);
              const weightDiff = round2(
                b.weightDifference !== undefined ? Number(b.weightDifference) : medWeight - shopWeight
              );
              const shopRate = Number(b.shopFinalRate ?? b.mediatorRate ?? 0);
              const medRate = Number(b.mediatorRate ?? 0);
              const rateDiff = round2(medRate - shopRate);

              const due = getBillDue(b);
              const paid = Number(b.paidAmount || 0);
              const isPaid = b.paymentStatus === 'Paid';

              const billStatus = getBillStatusInfo(b.status);
              const payStatus = getPaymentStatusInfo(b.paymentStatus);
              const PayIcon = payStatus.icon;

              const mediatorTitle =
                language === 'kn' ? b.mediatorKannadaName || b.mediatorName : b.mediatorName;

              return (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-5 space-y-4"
                >
                  {/* Card Header: Name, Date, Status Badges */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#EEF5F0]">
                    <div>
                      <h3 className="text-lg font-bold text-[#303632]">{mediatorTitle}</h3>
                      <p className="text-sm text-[#5B665F]">
                        {b.purchaseDate || '-'} • #{b.id.slice(-5)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <span
                        className={`px-3 py-1.5 rounded-xl text-sm font-bold border inline-flex items-center gap-1.5 ${billStatus.cls}`}
                      >
                        {b.status === 'Matched' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                        <span>{billStatus.label}</span>
                      </span>

                      <span
                        className={`px-3 py-1.5 rounded-xl text-sm font-bold border inline-flex items-center gap-1.5 ${payStatus.cls}`}
                      >
                        <PayIcon className="w-4 h-4" />
                        <span>{payStatus.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Side-by-side Amounts */}
                  {!isEditing ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="bg-[#FFF9F2] rounded-xl p-3.5 border border-[#E4EBE6]">
                          <p className="text-xs font-bold text-[#5B665F] uppercase">{t.shopCalcAmt}</p>
                          <p className="text-xl font-extrabold text-[#205B45] mt-0.5">
                            {fmtINR(b.shopCalculatedAmount)}
                          </p>
                          <p className="text-sm text-[#5B665F] mt-0.5">
                            {shopWeight} kg × {fmtINR(shopRate)}
                          </p>
                        </div>

                        <div className="bg-[#FFF9F2] rounded-xl p-3.5 border border-[#E4EBE6]">
                          <p className="text-xs font-bold text-[#5B665F] uppercase">{t.mediatorBillAmt}</p>
                          <p className="text-xl font-extrabold text-[#303632] mt-0.5">
                            {fmtINR(b.mediatorBillAmount)}
                          </p>
                          <p className="text-sm text-[#5B665F] mt-0.5">
                            {medWeight} kg × {fmtINR(medRate)}
                          </p>
                        </div>

                        <div
                          className={`rounded-xl p-3.5 border ${
                            diff > 0
                              ? 'bg-red-50 border-red-200'
                              : diff < 0
                              ? 'bg-blue-50 border-blue-200'
                              : 'bg-[#EEF5F0] border-[#E4EBE6]'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#5B665F] uppercase">{t.diffAmount}</p>
                          <p
                            className={`text-xl font-extrabold mt-0.5 ${
                              diff > 0
                                ? 'text-red-700'
                                : diff < 0
                                ? 'text-blue-700'
                                : 'text-[#205B45]'
                            }`}
                          >
                            {diff > 0 ? `+${fmtINR(diff)}` : diff < 0 ? `-${fmtINR(Math.abs(diff))}` : '₹0'}
                          </p>
                          <p className="text-sm text-[#5B665F] mt-0.5">
                            {diff === 0 ? t.matched : diff > 0 ? t.higher : t.lower}
                          </p>
                        </div>
                      </div>

                      {/* Clear Weight Diff & Rate Diff row */}
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF9F2] border border-[#E4EBE6] flex items-center justify-between gap-2">
                          <span className="text-[#5B665F] font-semibold">{t.weightDiff}</span>
                          <span
                            className={`font-bold ${
                              weightDiff === 0
                                ? 'text-[#205B45]'
                                : weightDiff > 0
                                ? 'text-red-700'
                                : 'text-blue-700'
                            }`}
                          >
                            {weightDiff > 0 ? `+${weightDiff} kg` : `${weightDiff} kg`}
                          </span>
                        </div>

                        <div className="px-3.5 py-2.5 rounded-xl bg-[#FFF9F2] border border-[#E4EBE6] flex items-center justify-between gap-2">
                          <span className="text-[#5B665F] font-semibold">{t.rateDiff}</span>
                          <span
                            className={`font-bold ${
                              rateDiff === 0
                                ? 'text-[#205B45]'
                                : rateDiff > 0
                                ? 'text-red-700'
                                : 'text-blue-700'
                            }`}
                          >
                            {rateDiff > 0 ? `+${fmtINR(rateDiff)}` : rateDiff < 0 ? `-${fmtINR(Math.abs(rateDiff))}` : '₹0'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Inline Edit Mediator Bill Form */
                    <div className="bg-[#FFF9F2] rounded-xl p-4 border border-[#E4EBE6] space-y-3">
                      <p className="text-sm font-bold text-[#205B45]">
                        {language === 'kn' ? 'ಮಧ್ಯವರ್ತಿ ಬಿಲ್ ವಿವರ ಬದಲಿಸಿ' : 'Edit Mediator Bill Details'}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-bold text-[#303632] mb-1">
                            {t.grossWeight}
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            value={editForm.mediatorWeight}
                            onChange={e => setEditForm({ ...editForm, mediatorWeight: e.target.value })}
                            className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-white text-base font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-bold text-[#303632] mb-1">
                            {t.baseRate}
                          </label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.5"
                            value={editForm.mediatorRate}
                            onChange={e => setEditForm({ ...editForm, mediatorRate: e.target.value })}
                            className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-white text-base font-bold"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#303632] mb-1">{t.notes}</label>
                        <input
                          type="text"
                          value={editForm.notes}
                          onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                          className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-white text-base"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-sm font-bold text-[#205B45]">
                          {t.mediatorBillAmt}:{' '}
                          {fmtINR(
                            (Number(editForm.mediatorWeight) || 0) * (Number(editForm.mediatorRate) || 0)
                          )}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={isSavingEdit}
                            className="px-4 py-2.5 bg-white border border-[#E4EBE6] text-[#303632] font-bold rounded-xl text-sm inline-flex items-center gap-1.5"
                          >
                            <X className="w-4 h-4" />
                            <span>{t.cancel}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(b.id)}
                            disabled={isSavingEdit}
                            className="px-5 py-2.5 bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white font-bold rounded-xl text-sm inline-flex items-center gap-1.5"
                          >
                            {isSavingEdit ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                            <span>{isSavingEdit ? t.saving : t.save}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Payment Summary & Action Buttons */}
                  {!isEditing && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EEF5F0]">
                      <div className="text-sm">
                        <span className="text-[#5B665F]">{t.totalPaid}: </span>
                        <span className="font-bold text-[#205B45]">{fmtINR(paid)}</span>
                        <span className="mx-2 text-[#E4EBE6]">|</span>
                        <span className="text-[#5B665F]">{t.balanceDue}: </span>
                        <span
                          className={`font-extrabold ${
                            due > 0 ? 'text-red-700' : 'text-[#205B45]'
                          }`}
                        >
                          {fmtINR(due)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(b)}
                          className="px-4 py-2.5 bg-[#FFF9F2] hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] font-bold rounded-xl text-sm inline-flex items-center gap-1.5"
                        >
                          <Edit2 className="w-4 h-4" />
                          <span>{t.edit}</span>
                        </button>

                        {b.status !== 'Matched' && (
                          <button
                            type="button"
                            onClick={() => handleAcceptBill(b)}
                            className="px-4 py-2.5 bg-[#EEF5F0] hover:bg-[#E4EBE6] text-[#205B45] font-bold rounded-xl text-sm inline-flex items-center gap-1.5"
                          >
                            <Check className="w-4 h-4" />
                            <span>{t.acceptBill}</span>
                          </button>
                        )}

                        {!isPaid && due > 0 && (
                          <button
                            type="button"
                            onClick={() => openPayModal(b)}
                            className="px-5 py-2.5 bg-[#205B45] hover:bg-[#287A58] text-white font-bold rounded-xl text-sm inline-flex items-center gap-1.5"
                          >
                            <CreditCard className="w-4 h-4 text-[#E6C875]" />
                            <span>{t.payNow}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {b.notes && !isEditing && (
                    <p className="text-sm text-[#5B665F] italic">{b.notes}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Pay Modal — rendered outside space-y container */}
      {payBill && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => !isPaying && setPayBill(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold text-[#205B45]">{t.payMediator}</h3>
                <p className="text-sm text-[#5B665F] mt-0.5">
                  {language === 'kn'
                    ? payBill.mediatorKannadaName || payBill.mediatorName
                    : payBill.mediatorName}{' '}
                  • #{payBill.id.slice(-5)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isPaying && setPayBill(null)}
                className="p-2 rounded-xl text-[#5B665F] hover:bg-[#EEF5F0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 p-3.5 bg-[#FFF9F2] rounded-xl border border-[#E4EBE6] grid grid-cols-3 gap-2 text-sm">
              <div>
                <span className="text-[#5B665F] block text-xs font-semibold">{t.totalBilled}</span>
                <span className="font-bold text-[#303632]">{fmtINR(getBillTarget(payBill))}</span>
              </div>
              <div>
                <span className="text-[#5B665F] block text-xs font-semibold">{t.totalPaid}</span>
                <span className="font-bold text-[#205B45]">{fmtINR(payBill.paidAmount || 0)}</span>
              </div>
              <div className="text-right">
                <span className="text-red-700 block text-xs font-semibold">{t.balanceDue}</span>
                <span className="font-extrabold text-red-700">{fmtINR(getBillDue(payBill))}</span>
              </div>
            </div>

            {payError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{payError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-bold text-[#303632]">{t.paymentAmount}</label>
                  <button
                    type="button"
                    onClick={() => setPayForm({ ...payForm, amount: String(getBillDue(payBill)) })}
                    className="text-sm font-bold text-[#205B45] hover:underline"
                  >
                    {language === 'kn' ? 'ಪೂರ್ಣ ಬಾಕಿ' : 'Full Due'}
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  max={getBillDue(payBill)}
                  value={payForm.amount}
                  onChange={e => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-lg font-extrabold focus:outline-none focus:ring-2 focus:ring-[#205B45]"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.paymentDate}</label>
                <input
                  type="date"
                  value={payForm.date}
                  onChange={e => setPayForm({ ...payForm, date: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#303632] mb-1.5">{t.paymentMethod}</label>
                <div className="grid grid-cols-1 gap-2">
                  {paymentMethods.map(m => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setPayForm({ ...payForm, method: m.value })}
                      className={`px-4 py-3 rounded-xl text-sm font-bold border text-left transition ${
                        payForm.method === m.value
                          ? 'bg-[#205B45] text-white border-[#205B45]'
                          : 'bg-white text-[#303632] border-[#E4EBE6] hover:bg-[#EEF5F0]'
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
                  value={payForm.notes}
                  onChange={e => setPayForm({ ...payForm, notes: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayBill(null)}
                  disabled={isPaying}
                  className="px-5 py-3 bg-[#FFF9F2] hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#303632] font-bold rounded-xl text-base"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPaying}
                  className="px-6 py-3 bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white font-bold rounded-xl text-base inline-flex items-center gap-2"
                >
                  {isPaying && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isPaying ? t.saving : t.recordPayment}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
