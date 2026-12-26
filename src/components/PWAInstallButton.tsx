import React, { useState, useEffect } from 'react';
import { Download, Share, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { translations } from '../locales/translations';

interface PWAInstallButtonProps {
  language: 'en' | 'kn';
  variant?: 'sidebar' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  variant = 'sidebar'
}) => {
  const t = translations[language];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-[#E4EBE6] shadow-[0_1px_2px_rgba(32,91,69,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 bg-[#EEF5F0] text-[#205B45] rounded-xl flex-shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#205B45]">{t.installAppTitle}</h3>
              <p className="text-sm text-[#5B665F] mt-0.5">{t.installAppDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[44px] bg-[#205B45] hover:bg-[#287A58] text-white px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition whitespace-nowrap flex-shrink-0"
          >
            {isInstallable ? <Download className="w-4 h-4 text-[#E6C875]" /> : <Share className="w-4 h-4 text-[#E6C875]" />}
            <span>{isInstallable ? t.installApp : t.installOnIos}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#205B45] bg-[#EEF5F0] hover:bg-[#E1ECE5] border border-[#E4EBE6] transition"
        >
          {isInstallable ? <Download className="w-4 h-4 flex-shrink-0" /> : <Share className="w-4 h-4 flex-shrink-0" />}
          <span className="truncate">{isInstallable ? t.installApp : t.installOnIos}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 border border-[#E4EBE6] shadow-xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-[#205B45]">{t.iosInstallTitle}</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5B665F] hover:bg-[#EEF5F0]"
                aria-label={t.close}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-[#303632] leading-relaxed">
              <li className="flex gap-2.5">
                <span className="font-bold text-[#205B45]">1.</span>
                <span>{t.iosInstallStep1}</span>
              </li>
              <li className="flex gap-2.5">
                <span className="font-bold text-[#205B45]">2.</span>
                <span>{t.iosInstallStep2}</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#205B45] hover:bg-[#287A58] text-white font-semibold text-sm transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
