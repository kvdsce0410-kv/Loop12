import React from 'react';
import { translations } from '../locales/translations';
import {
  ShoppingCart,
  TrendingUp,
  Receipt,
  CreditCard,
  Users,
  CheckSquare,
  Bell,
  ArrowRight
} from 'lucide-react';

interface DashboardProps {
  language: 'en' | 'kn';
  dashboardData: any;
  setActiveTab: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  language,
  dashboardData,
  setActiveTab
}) => {
  const t = translations[language];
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

  const formattedDate = new Date().toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const isProfit = Number(today.estimatedProfit || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Simple Date Heading */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold text-[#235D42]">{t.todayHeading}</h2>
        <p className="text-base text-[#5E6D63] mt-0.5">{formattedDate}</p>
      </div>

      {/* Pending Payment Reminder (only shown when bills need payment) */}
      {pendingBillsCount > 0 && (
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          className="w-full text-left bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-200 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 transition"
        >
          <div className="flex items-center space-x-3.5">
            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl flex-shrink-0">
              <Bell className="w-6 h-6" />
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold text-amber-900">
                {language === 'kn'
                  ? `${pendingBillsCount} ಬಿಲ್‌ಗೆ ಪಾವತಿ ಬಾಕಿ ಇದೆ`
                  : `${pendingBillsCount} bill${pendingBillsCount === 1 ? '' : 's'} not yet paid`}
              </p>
              <p className="text-sm text-amber-800">
                {language === 'kn'
                  ? `ಕೊಡಬೇಕಾದ ಒಟ್ಟು ಹಣ: ₹${pendingAmount.toLocaleString('en-IN')}`
                  : `Total pending: ₹${pendingAmount.toLocaleString('en-IN')}`}
              </p>
            </div>
          </div>
          <ArrowRight className="w-6 h-6 text-amber-800 flex-shrink-0" />
        </button>
      )}

      {/* 5 Essential Summary Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="flex items-center space-x-2 text-[#5E6D63] text-base font-semibold">
            <ShoppingCart className="w-5 h-5 text-[#235D42]" />
            <span>{t.todayPurchase}</span>
          </div>
          <p className="text-3xl font-extrabold text-[#26352B] mt-2">
            ₹{Number(today.purchaseAmount || 0).toLocaleString('en-IN')}
          </p>
          {Number(today.purchaseWeight || 0) > 0 && (
            <p className="text-sm text-[#5E6D63] mt-1">{today.purchaseWeight} kg</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="flex items-center space-x-2 text-[#5E6D63] text-base font-semibold">
            <TrendingUp className="w-5 h-5 text-emerald-700" />
            <span>{t.todaySales}</span>
          </div>
          <p className="text-3xl font-extrabold text-[#26352B] mt-2">
            ₹{Number(today.salesAmount || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="flex items-center space-x-2 text-[#5E6D63] text-base font-semibold">
            <Receipt className="w-5 h-5 text-amber-700" />
            <span>{t.todayExpenses}</span>
          </div>
          <p className="text-3xl font-extrabold text-[#26352B] mt-2">
            ₹{Number(today.expenseAmount || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5">
          <div className="flex items-center space-x-2 text-[#5E6D63] text-base font-semibold">
            <span>{t.estimatedProfit}</span>
          </div>
          <p className={`text-3xl font-extrabold mt-2 ${isProfit ? 'text-[#235D42]' : 'text-red-600'}`}>
            {isProfit ? '' : '-'}₹{Math.abs(Number(today.estimatedProfit || 0)).toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-[#5E6D63] mt-1">{t.estimateNote}</p>
        </div>
      </div>

      {/* Pending Mediator Payments Highlight Box */}
      <button
        type="button"
        onClick={() => setActiveTab('payments')}
        className="w-full text-left bg-white hover:bg-[#F5F9F6] rounded-2xl border-2 border-[#DCE6DF] p-5 flex items-center justify-between gap-4 transition"
      >
        <div>
          <p className="text-base font-semibold text-[#5E6D63]">{t.pendingPayments}</p>
          <p className={`text-3xl font-extrabold mt-1 ${pendingAmount > 0 ? 'text-amber-700' : 'text-[#235D42]'}`}>
            ₹{pendingAmount.toLocaleString('en-IN')}
          </p>
          <p className="text-sm text-[#3F8059] font-semibold mt-1">{t.tapToView} →</p>
        </div>
        <div className="p-3 bg-[#EDF4EF] rounded-2xl text-[#235D42]">
          <CreditCard className="w-8 h-8" />
        </div>
      </button>

      {/* Big Friendly Touch Buttons */}
      <div className="space-y-3">
        <h3 className="text-lg font-bold text-[#26352B]">{t.quickActions}</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('purchases')}
            className="bg-[#235D42] hover:bg-[#1b4a34] text-white p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <ShoppingCart className="w-7 h-7 text-[#F6D38A]" />
            <span>{t.addPurchase}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className="bg-white hover:bg-[#EDF4EF] border-2 border-[#DCE6DF] text-[#235D42] p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <TrendingUp className="w-7 h-7 text-[#3F8059]" />
            <span>{t.addSales}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className="bg-white hover:bg-[#EDF4EF] border-2 border-[#DCE6DF] text-[#235D42] p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <Receipt className="w-7 h-7 text-[#3F8059]" />
            <span>{t.addExpense}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className="bg-white hover:bg-[#EDF4EF] border-2 border-[#DCE6DF] text-[#235D42] p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <CheckSquare className="w-7 h-7 text-[#3F8059]" />
            <span>{t.checkBills}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mediators')}
            className="bg-white hover:bg-[#EDF4EF] border-2 border-[#DCE6DF] text-[#235D42] p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <Users className="w-7 h-7 text-[#3F8059]" />
            <span>{t.mediators}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className="bg-white hover:bg-[#EDF4EF] border-2 border-[#DCE6DF] text-[#235D42] p-5 rounded-2xl font-bold text-base flex flex-col items-center justify-center gap-2 transition"
          >
            <CreditCard className="w-7 h-7 text-[#3F8059]" />
            <span>{t.history}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
