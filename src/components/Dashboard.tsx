import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import {
  ShoppingCart,
  TrendingUp,
  Receipt,
  CreditCard,
  Users,
  CheckSquare,
  Bell,
  ArrowRight,
  FileSpreadsheet,
  Loader2,
  AlertCircle,
  BarChart3
} from 'lucide-react';

interface DashboardProps {
  language: 'en' | 'kn';
  dashboardData: any;
  setActiveTab: (tab: string) => void;
}

const getDefaultWeekRange = () => {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = new Date(today);
  start.setDate(today.getDate() + diffToMon);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const toIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  return { from: toIso(start), to: toIso(end) };
};

const fmtCompactINR = (val: number) => {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
  return `₹${val}`;
};

export const Dashboard: React.FC<DashboardProps> = ({
  language,
  dashboardData,
  setActiveTab
}) => {
  const t = translations[language];
  const initialRange = getDefaultWeekRange();
  const [fromDate, setFromDate] = useState(initialRange.from);
  const [toDate, setToDate] = useState(initialRange.to);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const today = dashboardData?.today || {
    purchaseAmount: 0,
    purchaseWeight: 0,
    salesAmount: 0,
    expenseAmount: 0,
    estimatedProfit: 0
  };
  const overall = dashboardData?.overall || {
    pendingMediatorPayments: 0
  };
  const pendingBillsCount = dashboardData?.pendingBills?.length || 0;
  const pendingAmount = Math.max(0, Number(overall.pendingMediatorPayments || 0));

  const recent7Days = useMemo(() => {
    const raw: Array<{ date: string; sales: number; purchases: number; expenses: number }> =
      Array.isArray(dashboardData?.recent7Days) ? dashboardData.recent7Days : [];
    return raw.map(item => {
      const d = new Date(`${item.date}T00:00:00`);
      const label = isNaN(d.getTime())
        ? item.date.slice(5)
        : d.toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
            weekday: 'short'
          });
      return {
        ...item,
        label
      };
    });
  }, [dashboardData?.recent7Days, language]);

  const hasChartActivity = useMemo(
    () => recent7Days.some(d => d.sales > 0 || d.purchases > 0 || d.expenses > 0),
    [recent7Days]
  );

  const expenseBreakdown: Array<{ category: string; amount: number }> = useMemo(
    () => (Array.isArray(dashboardData?.expenseBreakdown) ? dashboardData.expenseBreakdown : []),
    [dashboardData?.expenseBreakdown]
  );

  const totalExpenseSum = useMemo(
    () => expenseBreakdown.reduce((sum, e) => sum + Number(e.amount || 0), 0),
    [expenseBreakdown]
  );

  const getExpenseLabel = (category: string) => {
    switch (category) {
      case 'Worker Payments':
        return t.workerPayments;
      case 'Transportation':
        return t.transportation;
      case 'Electricity':
        return t.electricity;
      case 'Shop Rent':
        return t.shopRent;
      case 'Packaging':
        return t.packaging;
      case 'Other':
        return t.other;
      default:
        return category;
    }
  };

  const formattedDate = new Date().toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const isProfit = Number(today.estimatedProfit || 0) >= 0;

  const handleExportWeeklyReport = async () => {
    if (isExporting) return;
    setExportError('');
    if (!fromDate || !toDate) {
      setExportError(
        language === 'kn'
          ? 'ದಯವಿಟ್ಟು ಪ್ರಾರಂಭ ಮತ್ತು ಅಂತಿಮ ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ.'
          : 'Please select both start and end dates.'
      );
      return;
    }
    if (fromDate > toDate) {
      setExportError(
        language === 'kn'
          ? 'ಪ್ರಾರಂಭ ದಿನಾಂಕವು ಅಂತಿಮ ದಿನಾಂಕಕ್ಕಿಂತ ಮುಂಚೆ ಇರಬೇಕು.'
          : 'Start date must be on or before end date.'
      );
      return;
    }

    setIsExporting(true);
    try {
      const url = `/api/reports/weekly-excel?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`;
      const res = await authFetch(url);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const dlUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `Ravi-Chicken-Center-Report-${fromDate}-to-${toDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(dlUrl);
    } catch (e: any) {
      setExportError(
        e?.message ||
          (language === 'kn' ? 'ವರದಿ ಡೌನ್‌ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not export report.')
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#205B45] tracking-[-0.02em] text-balance">
          {t.todayHeading}
        </h1>
        <p className="text-sm sm:text-base text-[#5B665F] mt-1">{formattedDate}</p>
      </div>

      {/* Pending Payment Reminder (shown only when unpaid bills exist) */}
      {pendingBillsCount > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className="w-full text-left bg-[#FFF6E5] hover:bg-[#FEECC8] border border-[#E6C875] rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)]"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2.5 bg-[#E6C875]/35 text-[#7A5200] rounded-xl flex-shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold text-[#5C3D00] truncate">
                {language === 'kn'
                  ? `${pendingBillsCount} ಬಿಲ್‌ಗೆ ಪಾವತಿ ಬಾಕಿ ಇದೆ`
                  : `${pendingBillsCount} bill${pendingBillsCount === 1 ? '' : 's'} not yet paid`}
              </p>
              <p className="text-sm text-[#7A5200] tabular-nums">
                {language === 'kn'
                  ? `ಕೊಡಬೇಕಾದ ಒಟ್ಟು ಹಣ: ₹${pendingAmount.toLocaleString('en-IN')}`
                  : `Total pending: ₹${pendingAmount.toLocaleString('en-IN')}`}
              </p>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-[#7A5200] flex-shrink-0" />
        </button>
      )}

      {/* 4 Essential Summary Cards (2 x 2 Grid) */}
      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3.5 sm:gap-4">
        <div className="bg-white rounded-2xl border border-[#E4EBE6] p-4 sm:p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] h-full flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#5B665F] leading-snug">{t.todayPurchase}</span>
            <div className="p-2 bg-[#EEF5F0] rounded-xl text-[#205B45] flex-shrink-0">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl sm:text-[26px] font-extrabold text-[#303632] tabular-nums leading-tight break-words">
              ₹{Number(today.purchaseAmount || 0).toLocaleString('en-IN')}
            </p>
            {Number(today.purchaseWeight || 0) > 0 && (
              <p className="text-xs font-medium text-[#5B665F] mt-1 tabular-nums">
                {today.purchaseWeight} kg
              </p>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4EBE6] p-4 sm:p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] h-full flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#5B665F] leading-snug">{t.todaySales}</span>
            <div className="p-2 bg-[#EEF5F0] rounded-xl text-[#287A58] flex-shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl sm:text-[26px] font-extrabold text-[#303632] tabular-nums leading-tight break-words">
              ₹{Number(today.salesAmount || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4EBE6] p-4 sm:p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] h-full flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#5B665F] leading-snug">{t.todayExpenses}</span>
            <div className="p-2 bg-[#FFF6E5] rounded-xl text-[#9A6700] flex-shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl sm:text-[26px] font-extrabold text-[#303632] tabular-nums leading-tight break-words">
              ₹{Number(today.expenseAmount || 0).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E4EBE6] p-4 sm:p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] h-full flex flex-col justify-between min-w-0">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs sm:text-sm font-semibold text-[#5B665F] leading-snug">{t.estimatedProfit}</span>
            <div className={`p-2 rounded-xl flex-shrink-0 ${isProfit ? 'bg-[#EEF5F0] text-[#205B45]' : 'bg-red-50 text-red-700'}`}>
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className={`text-xl sm:text-[26px] font-extrabold tabular-nums leading-tight break-words ${isProfit ? 'text-[#205B45]' : 'text-red-600'}`}>
              {isProfit ? '' : '-'}₹{Math.abs(Number(today.estimatedProfit || 0)).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] sm:text-xs text-[#5B665F] mt-1 leading-snug">{t.estimateNote}</p>
          </div>
        </div>
      </div>

      {/* Pending Mediator Payments Highlight */}
      <button
        type="button"
        onClick={() => setActiveTab('payments')}
        className="w-full text-left bg-white hover:bg-[#F7FBF8] rounded-2xl border border-[#E4EBE6] p-5 flex items-center justify-between gap-4 transition shadow-[0_1px_3px_rgba(32,91,69,0.04)] group"
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#5B665F]">{t.pendingPayments}</p>
          <p className={`text-3xl font-extrabold mt-1 tabular-nums ${pendingAmount > 0 ? 'text-[#9A6700]' : 'text-[#205B45]'}`}>
            ₹{pendingAmount.toLocaleString('en-IN')}
          </p>
          <p className="text-sm text-[#287A58] font-semibold mt-1 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>{t.tapToView}</span>
            <ArrowRight className="w-4 h-4" />
          </p>
        </div>
        <div className="p-3.5 bg-[#EEF5F0] rounded-2xl text-[#205B45] flex-shrink-0">
          <CreditCard className="w-7 h-7" />
        </div>
      </button>

      {/* Lightweight Real-Data 7-Day Trend + Expense Breakdown */}
      {(hasChartActivity || expenseBreakdown.length > 0) && (
        <div className={`grid grid-cols-1 ${expenseBreakdown.length > 0 ? 'lg:grid-cols-3' : ''} gap-4`}>
          <div className={`bg-white rounded-2xl border border-[#E4EBE6] p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] ${expenseBreakdown.length > 0 ? 'lg:col-span-2' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-base sm:text-lg font-bold text-[#205B45]">{t.last7DaysTrend}</h3>
              <div className="flex items-center gap-3 text-xs font-medium text-[#5B665F]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#205B45]" />
                  {t.salesLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#E6C875]" />
                  {t.purchasesLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#C97B63]" />
                  {t.expensesLabel}
                </span>
              </div>
            </div>
            {hasChartActivity ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={recent7Days} margin={{ top: 4, right: 6, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4EBE6" vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#5B665F', fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={fmtCompactINR}
                      tick={{ fill: '#5B665F', fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(value: any, name: any) => [
                        `₹${Number(value || 0).toLocaleString('en-IN')}`,
                        name === 'sales'
                          ? t.salesLabel
                          : name === 'purchases'
                          ? t.purchasesLabel
                          : t.expensesLabel
                      ]}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E4EBE6',
                        borderRadius: '12px',
                        fontSize: '13px',
                        color: '#303632'
                      }}
                    />
                    <Bar dataKey="sales" fill="#205B45" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="purchases" fill="#E6C875" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    <Bar dataKey="expenses" fill="#C97B63" radius={[6, 6, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-[#5B665F] py-8 text-center">{t.noChartDataYet}</p>
            )}
          </div>

          {expenseBreakdown.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E4EBE6] p-5 shadow-[0_1px_3px_rgba(32,91,69,0.04)] flex flex-col">
              <h3 className="text-base sm:text-lg font-bold text-[#205B45] mb-4">
                {t.expenseBreakdown}
              </h3>
              <div className="space-y-3.5 flex-1">
                {expenseBreakdown.slice(0, 5).map(item => {
                  const pct = totalExpenseSum > 0 ? Math.round((item.amount / totalExpenseSum) * 100) : 0;
                  return (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-[#303632] truncate">
                          {getExpenseLabel(item.category)}
                        </span>
                        <span className="font-bold text-[#205B45] tabular-nums whitespace-nowrap">
                          ₹{Number(item.amount).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EEF5F0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#287A58] transition-all duration-300"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Big Friendly Touch Buttons */}
      <div className="space-y-3">
        <h3 className="text-lg font-bold text-[#303632]">{t.quickActions}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('purchases')}
            className="min-h-[104px] bg-[#205B45] hover:bg-[#287A58] text-white p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_2px_6px_rgba(32,91,69,0.16)] active:scale-[0.98]"
          >
            <ShoppingCart className="w-7 h-7 text-[#E6C875]" />
            <span className="text-center leading-snug">{t.addPurchase}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className="min-h-[104px] bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)] active:scale-[0.98]"
          >
            <TrendingUp className="w-7 h-7 text-[#287A58]" />
            <span className="text-center leading-snug">{t.addSales}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className="min-h-[104px] bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)] active:scale-[0.98]"
          >
            <Receipt className="w-7 h-7 text-[#287A58]" />
            <span className="text-center leading-snug">{t.addExpense}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className="min-h-[104px] bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)] active:scale-[0.98]"
          >
            <CheckSquare className="w-7 h-7 text-[#287A58]" />
            <span className="text-center leading-snug">{t.checkBills}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mediators')}
            className="min-h-[104px] bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)] active:scale-[0.98]"
          >
            <Users className="w-7 h-7 text-[#287A58]" />
            <span className="text-center leading-snug">{t.mediators}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="min-h-[104px] bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] p-5 rounded-2xl font-bold text-sm sm:text-base flex flex-col items-center justify-center gap-2 transition shadow-[0_1px_2px_rgba(32,91,69,0.04)] active:scale-[0.98]"
          >
            <CreditCard className="w-7 h-7 text-[#287A58]" />
            <span className="text-center leading-snug">{t.history}</span>
          </button>
        </div>
      </div>

      {/* Simple Business Report Download Interface */}
      <div className="bg-white rounded-2xl border border-[#E4EBE6] p-5 sm:p-6 space-y-4 shadow-[0_1px_3px_rgba(32,91,69,0.04)]">
        <h3 className="text-lg font-bold text-[#205B45]">{t.weeklyReport}</h3>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 min-w-0">
            <label className="block text-sm font-semibold text-[#303632] mb-1.5">{t.fromDate}</label>
            <input
              type="date"
              value={fromDate}
              onChange={e => {
                setExportError('');
                setFromDate(e.target.value);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base text-[#303632] focus:outline-none focus:border-[#205B45]"
            />
          </div>

          <div className="flex-1 min-w-0">
            <label className="block text-sm font-semibold text-[#303632] mb-1.5">{t.toDate}</label>
            <input
              type="date"
              value={toDate}
              onChange={e => {
                setExportError('');
                setToDate(e.target.value);
              }}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base text-[#303632] focus:outline-none focus:border-[#205B45]"
            />
          </div>

          <button
            type="button"
            onClick={handleExportWeeklyReport}
            disabled={isExporting}
            className="sm:w-auto w-full min-h-[48px] bg-[#205B45] hover:bg-[#287A58] disabled:opacity-60 text-white px-6 py-3 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition flex-shrink-0 whitespace-nowrap"
          >
            {isExporting ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#E6C875]" />
            ) : (
              <FileSpreadsheet className="w-5 h-5 text-[#E6C875]" />
            )}
            <span>{isExporting ? t.exporting : t.exportWeeklyReport}</span>
          </button>
        </div>

        {exportError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{exportError}</span>
          </div>
        )}
      </div>
    </div>
  );
};
