import React from 'react';
import { translations } from '../locales/translations';
import { PWAInstallButton } from './PWAInstallButton';
import {
  Home,
  ShoppingCart,
  Users,
  TrendingUp,
  Receipt,
  CreditCard,
  History,
  Settings,
  X
} from 'lucide-react';

interface SidebarProps {
  language: 'en' | 'kn';
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
  pendingBillsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  language,
  activeTab,
  setActiveTab,
  isOpen,
  onClose,
  pendingBillsCount = 0
}) => {
  const t = translations[language];

  const menuItems = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'purchases', label: t.addPurchase, icon: ShoppingCart },
    { id: 'mediators', label: t.mediators, icon: Users },
    { id: 'sales', label: t.sales, icon: TrendingUp },
    { id: 'expenses', label: t.expenses, icon: Receipt },
    { id: 'payments', label: t.payments, icon: CreditCard },
    { id: 'history', label: t.history, icon: History }
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed md:sticky top-0 md:top-16 left-0 h-full md:h-[calc(100vh-4rem)] w-72 md:w-60 lg:w-64 bg-white border-r border-[#E4EBE6] z-50 md:z-20 transform transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } flex flex-col shadow-xl md:shadow-none`}
      >
        <div className="px-4 py-3.5 border-b border-[#E4EBE6] flex items-center justify-between md:hidden pt-safe">
          <span className="font-bold text-base text-[#205B45] truncate">{t.title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5B665F] hover:bg-[#EEF5F0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  onClose();
                }}
                className={`w-full min-h-[46px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-[15px] transition ${
                  isActive
                    ? 'bg-[#205B45] text-white shadow-[0_2px_6px_rgba(32,91,69,0.18)]'
                    : 'text-[#303632] hover:bg-[#EEF5F0] hover:text-[#205B45]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 flex-shrink-0 ${
                    isActive ? 'text-[#E6C875]' : 'text-[#287A58]'
                  }`}
                />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {item.id === 'payments' && pendingBillsCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-lg text-xs font-bold tabular-nums flex-shrink-0 ${
                      isActive ? 'bg-[#E6C875] text-[#205B45]' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {pendingBillsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E4EBE6] space-y-2 pb-safe">
          <PWAInstallButton language={language} variant="sidebar" />
          <button
            type="button"
            onClick={() => {
              setActiveTab('settings');
              onClose();
            }}
            className={`md:hidden w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition ${
              activeTab === 'settings'
                ? 'bg-[#205B45] text-white'
                : 'text-[#303632] hover:bg-[#EEF5F0] hover:text-[#205B45]'
            }`}
          >
            <Settings className={`w-4 h-4 flex-shrink-0 ${activeTab === 'settings' ? 'text-[#E6C875]' : 'text-[#287A58]'}`} />
            <span className="truncate">{t.settings}</span>
          </button>
        </div>
      </aside>
    </>
  );
};
