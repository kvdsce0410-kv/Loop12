import React from 'react';
import { translations } from '../locales/translations';
import { LogOut, Menu, Settings } from 'lucide-react';
import { HenIcon } from './HenIcon';

interface HeaderProps {
  language: 'en' | 'kn';
  setLanguage: (lang: 'en' | 'kn') => void;
  shopProfile: any;
  onLogout: () => void;
  onToggleSidebar?: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  language,
  setLanguage,
  shopProfile,
  onLogout,
  onToggleSidebar,
  onOpenSettings
}) => {
  const t = translations[language];

  return (
    <header className="bg-[#205B45] text-white sticky top-0 z-30 border-b border-[#194A38] pt-safe">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 text-white transition flex-shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="bg-[#E6C875] w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-[#205B45] flex items-center justify-center flex-shrink-0 shadow-xs">
            <HenIcon className="w-6 h-6" />
          </div>

          <div className="min-w-0">
            <h1 className="text-[15px] sm:text-lg font-bold leading-tight truncate tracking-[-0.01em]">
              {language === 'kn'
                ? (shopProfile?.kannadaName || 'ರವಿ ಚಿಕನ್ ಸೆಂಟರ್')
                : (shopProfile?.name || 'Ravi Chicken Center')}
            </h1>
            <p className="text-xs text-[#DCECE2] hidden sm:block truncate">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <div className="bg-white/12 rounded-xl p-1 flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`min-h-[32px] px-2.5 sm:px-3 text-xs sm:text-sm font-bold rounded-lg transition whitespace-nowrap ${
                language === 'en'
                  ? 'bg-[#FFF9F2] text-[#205B45] shadow-xs'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`min-h-[32px] px-2.5 sm:px-3 text-xs sm:text-sm font-bold rounded-lg transition whitespace-nowrap ${
                language === 'kn'
                  ? 'bg-[#FFF9F2] text-[#205B45] shadow-xs'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            title={t.settings}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 text-white transition"
            aria-label={t.settings}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            title={t.logout}
            aria-label={t.logout}
            className="min-h-[40px] flex items-center gap-1.5 bg-white/12 hover:bg-red-600 text-white px-2.5 sm:px-3.5 rounded-xl text-sm font-semibold transition whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">{t.logout}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
