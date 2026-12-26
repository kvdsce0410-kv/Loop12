import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { translations } from '../locales/translations';

interface OfflineIndicatorProps {
  language: 'en' | 'kn';
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const t = translations[language];

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-xl bg-[#303632] text-[#FFF9F2] px-4 py-2.5 text-sm font-medium shadow-lg border border-[#E6C875]/30"
    >
      <WifiOff className="w-4 h-4 text-[#E6C875] flex-shrink-0" />
      <span>{t.offlineBanner}</span>
    </div>
  );
};
