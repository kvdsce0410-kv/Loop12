import React, { useState, useEffect } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import { BarChart3, Download, Printer, DollarSign, TrendingUp, ShoppingCart, Receipt } from 'lucide-react';

interface ReportsManagerProps {
  language: 'en' | 'kn';
}

export const ReportsManager: React.FC<ReportsManagerProps> = ({ language }) => {
  const t = translations[language];

  const [dashboardData, setDashboardData] = useState<any>(null);

  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setErrorMsg('');
    try {
      const res = await authFetch('/api/dashboard');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setDashboardData(data);
    } catch (e) {
      console.error('Failed to load report analytics', e);
      setErrorMsg(language === 'kn' ? 'ವರದಿಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Failed to load financial reports.');
    }
  };

  const overall = dashboardData?.overall || {
    totalPurchasesAmount: 0,
    totalSalesAmount: 0,
    totalExpenseAmount: 0,
    pendingMediatorPayments: 0,
    netProfit: 0
  };

  const handleExportCSV = async () => {
    setErrorMsg('');
    try {
      const res = await authFetch('/api/backup/export');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rows: string[][] = [
        ['Section', 'Date', 'Party / Category', 'Weight (kg)', 'Rate (INR)', 'Amount (INR)', 'Notes']
      ];
      (data.purchases || []).forEach((p: any) => {
        rows.push(['Purchase', p.date, `${p.mediatorName} (${p.categoryName})`, String(p.netWeight ?? ''), String(p.finalRate ?? ''), String(p.totalAmount ?? ''), p.notes || '']);
      });
      (data.sales || []).forEach((s: any) => {
        rows.push(['Sale', s.date, 'Daily Sales', '', '', String(s.amount ?? ''), s.notes || '']);
      });
      (data.expenses || []).forEach((e: any) => {
        rows.push(['Expense', e.date, e.category || '', '', '', String(e.amount ?? ''), e.notes || '']);
      });
      (data.payments || []).forEach((pay: any) => {
        rows.push(['Payment', pay.date, pay.method || '', '', '', String(pay.amount ?? ''), pay.notes || '']);
      });
      rows.push([]);
      rows.push(['Summary', '', 'Total Sales', '', '', String(overall.totalSalesAmount), '']);
      rows.push(['Summary', '', 'Total Purchases', '', '', String(overall.totalPurchasesAmount), '']);
      rows.push(['Summary', '', 'Total Expenses', '', '', String(overall.totalExpenseAmount), '']);
      rows.push(['Summary', '', 'Net Profit / Loss', '', '', String(overall.netProfit), '']);

      const csv = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ravi-chicken-center-report-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed', e);
      setErrorMsg(language === 'kn' ? 'ವರದಿ ರಫ್ತು ವಿಫಲವಾಗಿದೆ.' : 'Failed to export CSV report.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="bg-white p-6 rounded-2xl border border-[#E9F4EC] shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#174C35] flex items-center space-x-2">
            <BarChart3 className="w-6 h-6 text-[#287A58]" />
            <span>{language === 'kn' ? 'ಲಾಭ ಹಾಗೂ ನಷ್ಟ ವರದಿ (Profit & Loss Statement)' : 'Profit & Loss Statement & Financial Reports'}</span>
          </h2>
          <p className="text-xs text-[#68766D] mt-1">
            {language === 'kn' 
              ? 'ಒಟ್ಟು ಆದಾಯ, ಖರೀದಿ ವೆಚ್ಚ ಹಾಗೂ ಕಾರ್ಯಾಚರಣೆ ಖರ್ಚಿನ ಅಂತಿಮ ಲೆಕ್ಕಾಚಾರ.' 
              : 'Complete financial summary of revenues, purchase costs, operating expenses, and net profit.'}
          </p>
        </div>

        <div className="flex space-x-3">
          <button
            onClick={handleExportCSV}
            className="bg-[#FFF9EF] hover:bg-[#E9F4EC] text-[#174C35] border border-[#E9F4EC] px-4 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 shadow-sm transition"
          >
            <Download className="w-4 h-4 text-[#287A58]" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            onClick={handlePrint}
            className="bg-[#174C35] hover:bg-[#287A58] text-white px-4 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 shadow transition"
          >
            <Printer className="w-4 h-4 text-[#F0B85A]" />
            <span>{t.print}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* P&L Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <div className="bg-white p-5 rounded-2xl border border-[#E9F4EC] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#68766D] uppercase">{t.salesLabel}</span>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-black text-[#303632]">₹{overall.totalSalesAmount.toLocaleString('en-IN')}</h3>
            <p className="text-xs text-emerald-600 mt-1">{language === 'kn' ? 'ಎಲ್ಲಾ ಮಾರಾಟಗಳು' : 'Total accumulated sales'}</p>
          </div>
        </div>

        {/* Total Purchase Cost */}
        <div className="bg-white p-5 rounded-2xl border border-[#E9F4EC] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#68766D] uppercase">{t.purchasesLabel}</span>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-700">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-black text-[#303632]">₹{overall.totalPurchasesAmount.toLocaleString('en-IN')}</h3>
            <p className="text-xs text-amber-600 mt-1">{language === 'kn' ? 'ಕೋಳಿ ಖರೀದಿ ವೆಚ್ಚ' : 'Total chicken purchases'}</p>
          </div>
        </div>

        {/* Operating Expenses */}
        <div className="bg-white p-5 rounded-2xl border border-[#E9F4EC] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#68766D] uppercase">{t.expensesLabel}</span>
            <div className="p-2.5 rounded-xl bg-red-50 text-red-700">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-2xl font-black text-[#303632]">₹{overall.totalExpenseAmount.toLocaleString('en-IN')}</h3>
            <p className="text-xs text-red-600 mt-1">{language === 'kn' ? 'ಕೂಲಿ, ಬಾಡಿಗೆ, ಇತರೆ' : 'Worker pay, rent, transport'}</p>
          </div>
        </div>

        {/* Net Profit / Loss */}
        <div className="bg-white p-5 rounded-2xl border border-[#E9F4EC] shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#68766D] uppercase">{t.estimatedProfit}</span>
            <div className={`p-2.5 rounded-xl ${overall.netProfit >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className={`text-2xl font-black ${overall.netProfit >= 0 ? 'text-[#174C35]' : 'text-red-600'}`}>
              ₹{overall.netProfit.toLocaleString('en-IN')}
            </h3>
            <p className="text-xs text-[#68766D] mt-1">{language === 'kn' ? 'ಆದಾಯ - ಖರೀದಿ - ಖರ್ಚು' : 'Revenue - Purchases - Expenses'}</p>
          </div>
        </div>
      </div>

      {/* Detailed P&L Breakdown Table */}
      <div className="bg-white p-6 rounded-2xl border border-[#E9F4EC] shadow-sm">
        <h3 className="text-lg font-bold text-[#303632] mb-4">
          {language === 'kn' ? 'ಹಣಕಾಸಿನ ಸಾರಾಂಶ ಕೋಷ್ಟಕ' : 'Financial Statement Breakdown'}
        </h3>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between p-3.5 bg-[#FFF9EF] rounded-xl border border-[#E9F4EC]">
            <span className="font-semibold text-[#303632]">{language === 'kn' ? 'ಒಟ್ಟು ಮಾರಾಟ ಆದಾಯ (Total Sales)' : 'Total Sales Revenue'}</span>
            <span className="font-bold text-[#174C35]">₹{overall.totalSalesAmount.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between p-3.5 bg-red-50/50 rounded-xl border border-red-100">
            <span className="font-semibold text-[#303632]">{language === 'kn' ? 'ಮೈನಸ್: ಒಟ್ಟು ಖರೀದಿ ವೆಚ್ಚ (Total Purchases)' : 'Less: Total Purchase Costs'}</span>
            <span className="font-bold text-red-700">- ₹{overall.totalPurchasesAmount.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between p-3.5 bg-amber-50/50 rounded-xl border border-amber-100">
            <span className="font-semibold text-[#303632]">{language === 'kn' ? 'ಮೈನಸ್: ಅಂಗಡಿ ಖರ್ಚುಗಳು (Operating Expenses)' : 'Less: Operating Expenses'}</span>
            <span className="font-bold text-amber-800">- ₹{overall.totalExpenseAmount.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between p-4 bg-[#174C35] text-white rounded-xl font-extrabold text-base">
            <span>{language === 'kn' ? 'ಅಂತಿಮ ನಿವ್ವಳ ಲಾಭ / ನಷ್ಟ (Net Profit)' : 'Final Net Business Profit / Loss'}</span>
            <span className="text-[#F0B85A]">₹{overall.netProfit.toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
