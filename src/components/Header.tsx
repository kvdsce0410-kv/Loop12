import React from 'react';
import { translations } from '../locales/translations';
import { LogOut, Menu, Settings, BookOpen } from 'lucide-react';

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
    <header className="bg-[#235D42] text-white sticky top-0 z-30 border-b border-[#1b4a34]">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-2">
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="md:hidden p-2 rounded-xl hover:bg-white/15 text-white"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>

          <div className="bg-[#FFF9EF] p-2 rounded-xl text-[#235D42] flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-bold leading-tight truncate">
              {language === 'kn'
                ? (shopProfile?.kannadaName || 'ರವಿ ಚಿಕನ್ ಸೆಂಟರ್')
                : (shopProfile?.name || 'Ravi Chicken Center')}
            </h1>
            <p className="text-xs text-[#E9F4EC] hidden sm:block">
              {t.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 flex-shrink-0">
          {/* Simple Big Language Toggle */}
          <div className="bg-white/15 rounded-xl p-1 flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'en'
                  ? 'bg-[#FFF9EF] text-[#235D42]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-3 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'kn'
                  ? 'bg-[#FFF9EF] text-[#235D42]'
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
            className="p-2 rounded-xl hover:bg-white/15 text-white transition"
            aria-label={t.settings}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onLogout}
            title={t.logout}
            className="flex items-center space-x-1.5 bg-white/15 hover:bg-red-600 text-white px-3 py-2 rounded-xl text-sm font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">{t.logout}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
