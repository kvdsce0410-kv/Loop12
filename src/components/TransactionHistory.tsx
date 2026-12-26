import React, { useState, useEffect, useMemo } from 'react';
import { translations } from '../locales/translations';
import { authFetch } from '../utils/authSession';
import {
  History,
  AlertCircle,
  Loader2,
  RefreshCw,
  Download,
  Search,
  ShoppingCart,
  TrendingUp,
  Receipt,
  CreditCard
} from 'lucide-react';

interface TransactionHistoryProps {
  language: 'en' | 'kn';
}

interface UnifiedTx {
  id: string;
  date: string;
  type: 'purchase' | 'sale' | 'expense' | 'payment';
  title: string;
  subtitle: string;
  amount: number;
}

const fmtINR = (val: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({ language }) => {
  const t = translations[language];
  const [transactions, setTransactions] = useState<UnifiedTx[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [filterType, setFilterType] = useState<'all' | UnifiedTx['type']>('all');
  const [search, setSearch] = useState('');
  const [showAudit, setShowAudit] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    fetchHistory();
  }, [language]);

  const fetchHistory = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const [purRes, saleRes, expRes, payRes, medRes, auditRes] = await Promise.all([
        authFetch('/api/purchases'),
        authFetch('/api/sales'),
        authFetch('/api/expenses'),
        authFetch('/api/payments'),
        authFetch('/api/mediators'),
        authFetch('/api/audit')
      ]);
      if (!purRes.ok || !saleRes.ok || !expRes.ok || !payRes.ok || !medRes.ok) {
        throw new Error('Failed to load one or more record lists.');
      }
      const [purchases, sales, expenses, payments, mediators, logs] = await Promise.all([
        purRes.json(),
        saleRes.json(),
        expRes.json(),
        payRes.json(),
        medRes.json(),
        auditRes.ok ? auditRes.json() : []
      ]);

      const medMap = new Map<string, string>();
      (mediators || []).forEach((m: any) =>
        medMap.set(m.id, language === 'kn' ? m.kannadaName || m.name : m.name)
      );

      const merged: UnifiedTx[] = [
        ...(purchases || []).map((p: any) => ({
          id: p.id,
          date: p.date || '',
          type: 'purchase' as const,
          title: medMap.get(p.mediatorId) || p.mediatorName || t.purchasesLabel,
          subtitle: `${p.categoryName || ''} • ${p.netWeight} kg × ₹${p.finalRate}${
            p.notes ? ` • ${p.notes}` : ''
          }`,
          amount: Number(p.totalAmount || 0)
        })),
        ...(sales || []).map((s: any) => ({
          id: s.id,
          date: s.date || '',
          type: 'sale' as const,
          title: t.salesLabel,
          subtitle:
            s.notes ||
            `${t.cash}: ${fmtINR(s.cashReceived || 0)} • UPI: ${fmtINR(s.digitalReceived || 0)}`,
          amount: Number(s.amount || 0)
        })),
        ...(expenses || []).map((e: any) => ({
          id: e.id,
          date: e.date || '',
          type: 'expense' as const,
          title: e.category || t.expensesLabel,
          subtitle: e.notes || '',
          amount: Number(e.amount || 0)
        })),
        ...(payments || []).map((pay: any) => ({
          id: pay.id,
          date: pay.date || '',
          type: 'payment' as const,
          title: medMap.get(pay.mediatorId) || t.paymentsLabel,
          subtitle: `${pay.method || 'Cash'}${pay.notes ? ` • ${pay.notes}` : ''}`,
          amount: Number(pay.amount || 0)
        }))
      ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      setTransactions(merged);
      setAuditLogs(Array.isArray(logs) ? logs : []);
    } catch (e) {
      console.error('Failed to load history', e);
      setErrorMsg(
        language === 'kn' ? 'ಹಳೆಯ ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not load records.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter(tx => {
      const matchType = filterType === 'all' || tx.type === filterType;
      const matchSearch =
        !q ||
        tx.title.toLowerCase().includes(q) ||
        tx.subtitle.toLowerCase().includes(q) ||
        tx.date.includes(q);
      return matchType && matchSearch;
    });
  }, [transactions, filterType, search]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: UnifiedTx[] }[] = [];
    const map = new Map<string, UnifiedTx[]>();
    filtered.forEach(tx => {
      const key = tx.date || (language === 'kn' ? 'ದಿನಾಂಕ ಇಲ್ಲ' : 'No Date');
      if (!map.has(key)) {
        const list: UnifiedTx[] = [];
        map.set(key, list);
        groups.push({ date: key, items: list });
      }
      map.get(key)!.push(tx);
    });
    return groups;
  }, [filtered, language]);

  const totalFiltered = useMemo(
    () => filtered.reduce((sum, tx) => sum + tx.amount, 0),
    [filtered]
  );

  const handleExportCsv = () => {
    const rows = [
      ['Date', 'Type', 'Title', 'Details', 'Amount (INR)'],
      ...filtered.map(tx => [tx.date, tx.type, tx.title, tx.subtitle, String(tx.amount)])
    ];
    const csv = rows
      .map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ravi-chicken-history-${new Date().toLocaleDateString('en-CA')}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const getTypeStyle = (type: UnifiedTx['type']) => {
    switch (type) {
      case 'purchase':
        return {
          label: t.purchasesLabel,
          cls: 'bg-amber-50 text-amber-800 border-amber-200',
          icon: ShoppingCart
        };
      case 'sale':
        return {
          label: t.salesLabel,
          cls: 'bg-[#EEF5F0] text-[#205B45] border-[#E4EBE6]',
          icon: TrendingUp
        };
      case 'expense':
        return {
          label: t.expensesLabel,
          cls: 'bg-red-50 text-red-700 border-red-200',
          icon: Receipt
        };
      case 'payment':
        return {
          label: t.paymentsLabel,
          cls: 'bg-blue-50 text-blue-700 border-blue-200',
          icon: CreditCard
        };
    }
  };

  const formatHeadingDate = (isoDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
    const d = new Date(`${isoDate}T00:00:00`);
    return d.toLocaleDateString(language === 'kn' ? 'kn-IN' : 'en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Quick Tools */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-[#EEF5F0] rounded-xl text-[#205B45]">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-[#205B45]">{t.history}</h2>
            <p className="text-sm text-[#5B665F]">
              {language === 'kn'
                ? 'ದಿನಾಂಕ ಪ್ರಕಾರ ಎಲ್ಲಾ ದಾಖಲೆಗಳು'
                : 'All entries grouped by date'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="px-4 py-2.5 bg-white hover:bg-[#EEF5F0] disabled:opacity-50 border border-[#E4EBE6] text-[#205B45] rounded-xl text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={fetchHistory}
            className="px-3.5 py-2.5 bg-white hover:bg-[#EEF5F0] border border-[#E4EBE6] text-[#205B45] rounded-xl text-sm font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-2xl flex items-center gap-2 text-base font-semibold">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!showAudit ? (
        <>
          {/* Search & Simple Filter Buttons */}
          <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-4 space-y-3">
            <div className="relative">
              <Search className="w-5 h-5 text-[#5B665F] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t.searchPlaceholder}
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-11 pr-4 py-3 rounded-xl border border-[#E4EBE6] bg-[#FFF9F2] text-base focus:outline-none focus:ring-2 focus:ring-[#205B45]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'all', label: t.allTypes },
                    { id: 'purchase', label: t.purchasesLabel },
                    { id: 'sale', label: t.salesLabel },
                    { id: 'expense', label: t.expensesLabel },
                    { id: 'payment', label: t.paymentsLabel }
                  ] as const
                ).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilterType(item.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold border transition ${
                      filterType === item.id
                        ? 'bg-[#205B45] text-white border-[#205B45]'
                        : 'bg-[#FFF9F2] text-[#303632] border-[#E4EBE6] hover:bg-[#EEF5F0]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {filtered.length > 0 && (
                <p className="text-sm font-bold text-[#205B45]">
                  {filtered.length} {language === 'kn' ? 'ದಾಖಲೆಗಳು' : 'entries'} • {fmtINR(totalFiltered)}
                </p>
              )}
            </div>
          </div>

          {/* Date-wise Grouped Notebook Entries */}
          {isLoading ? (
            <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-10 text-center text-[#5B665F]">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-[#205B45]" />
              <p className="text-base font-medium">{t.loading}</p>
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] p-10 text-center text-[#5B665F]">
              <p className="text-base font-medium">{t.noRecords}</p>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedByDate.map(group => (
                <div key={group.date} className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-base font-bold text-[#205B45]">
                      {formatHeadingDate(group.date)}
                    </h3>
                    <span className="text-xs font-semibold text-[#5B665F]">{group.date}</span>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] divide-y divide-[#EEF5F0] overflow-hidden">
                    {group.items.map(tx => {
                      const style = getTypeStyle(tx.type);
                      const Icon = style.icon;
                      return (
                        <div
                          key={`${tx.type}-${tx.id}`}
                          className="p-4 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`p-2.5 rounded-xl border flex-shrink-0 ${style.cls}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-base font-bold text-[#303632] truncate">
                                  {tx.title}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-lg text-xs font-bold border ${style.cls}`}
                                >
                                  {style.label}
                                </span>
                              </div>
                              {tx.subtitle && (
                                <p className="text-sm text-[#5B665F] truncate mt-0.5">
                                  {tx.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="text-lg font-extrabold text-[#303632] whitespace-nowrap">
                            {fmtINR(tx.amount)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Optional Quiet Activity Log */
        <div className="bg-white rounded-2xl border border-[#E4EBE6] shadow-[0_1px_3px_rgba(32,91,69,0.04)] divide-y divide-[#EEF5F0] overflow-hidden">
          {auditLogs.length === 0 ? (
            <div className="p-8 text-center text-[#5B665F] text-base">{t.noRecords}</div>
          ) : (
            auditLogs.map(log => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#303632]">{log.details}</p>
                  <p className="text-xs text-[#5B665F] mt-0.5">
                    {log.action} • {log.user}
                  </p>
                </div>
                <span className="text-xs text-[#5B665F] whitespace-nowrap">
                  {log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN') : '-'}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Subtle Toggle for Activity Log */}
      <div className="pt-2 text-center">
        <button
          type="button"
          onClick={() => setShowAudit(!showAudit)}
          className="text-sm font-semibold text-[#5B665F] hover:text-[#205B45] underline"
        >
          {showAudit
            ? language === 'kn'
              ? 'ದಾಖಲೆಗಳ ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ'
              : 'Back to Date-wise Records'
            : language === 'kn'
            ? 'ಬದಲಾವಣೆಗಳ ಲಾಗ್ ನೋಡಿ'
            : 'View Activity Log'}
        </button>
      </div>
    </div>
  );
};
