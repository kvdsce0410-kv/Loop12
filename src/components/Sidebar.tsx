import React from 'react';
import { translations } from '../locales/translations';
import {
  Home,
  ShoppingCart,
  Users,
  TrendingUp,
  Receipt,
  CreditCard,
  History,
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

  // Exactly 7 simple notebook sections
  const menuItems = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'purchases', label: t.addPurchase, icon: ShoppingCart },
    { id: 'mediators', label: t.mediators, icon: Users },
    { id: 'sales', label: t.sales, icon: TrendingUp },
    { id: 'expenses', label: t.expenses, icon: Receipt },
    { id: 'payments', label: t.payments, icon: CreditCard },
    { id: 'history', label: t.history, icon: History },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed md:sticky top-16 left-0 h-[calc(100vh-4rem)] w-64 bg-white border-r border-[#E6ECE8] z-40 transform transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        } flex flex-col`}
      >
        <div className="p-4 border-b border-[#E6ECE8] flex items-center justify-between md:hidden">
          <span className="font-bold text-lg text-[#235D42]">{t.title}</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#5E6D63] hover:bg-[#F2F6F3]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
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
                className={`w-full flex items-center space-x-3 px-4 py-3.5 rounded-xl font-bold text-base transition ${
                  isActive
                    ? 'bg-[#235D42] text-white'
                    : 'text-[#26352B] hover:bg-[#EDF4EF] hover:text-[#235D42]'
                }`}
              >
                <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-[#F6D38A]' : 'text-[#3F8059]'}`} />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === 'payments' && pendingBillsCount > 0 && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold flex-shrink-0 ${
                      isActive ? 'bg-[#F6D38A] text-[#26352B]' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {pendingBillsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
