import React from 'react';
import { translations } from '../locales/translations';
import {
  Home,
  ShoppingCart,
  TrendingUp,
  CreditCard,
  Menu
} from 'lucide-react';

interface MobileBottomNavProps {
  language: 'en' | 'kn';
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenMore: () => void;
  pendingBillsCount?: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  language,
  activeTab,
  setActiveTab,
  onOpenMore,
  pendingBillsCount = 0
}) => {
  const t = translations[language];

  const items = [
    { id: 'home', label: t.home, icon: Home },
    { id: 'purchases', label: t.purchasesLabel, icon: ShoppingCart },
    { id: 'sales', label: t.salesLabel, icon: TrendingUp },
    { id: 'payments', label: t.payments, icon: CreditCard }
  ];

  const isSecondaryActive = ['mediators', 'expenses', 'history', 'settings'].includes(activeTab);

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E4EBE6] pb-safe"
    >
      <div className="grid grid-cols-5 h-15 items-center px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${
                isActive ? 'text-[#205B45]' : 'text-[#5B665F] hover:text-[#205B45]'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 2} />
                {item.id === 'payments' && pendingBillsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {pendingBillsCount > 9 ? '9+' : pendingBillsCount}
                  </span>
                )}
              </div>
              <span className={`text-[10px] leading-tight truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${
            isSecondaryActive ? 'text-[#205B45]' : 'text-[#5B665F] hover:text-[#205B45]'
          }`}
        >
          <Menu className="w-5 h-5" strokeWidth={isSecondaryActive ? 2.4 : 2} />
          <span className={`text-[10px] leading-tight truncate max-w-full ${isSecondaryActive ? 'font-bold' : 'font-medium'}`}>
            {t.moreMenu}
          </span>
        </button>
      </div>
    </nav>
  );
};
