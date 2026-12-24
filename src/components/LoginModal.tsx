import React, { useState } from 'react';
import { translations } from '../locales/translations';
import { BookOpen, Lock } from 'lucide-react';

interface LoginModalProps {
  language: 'en' | 'kn';
  onLoginSuccess: () => void;
  setLanguage: (lang: 'en' | 'kn') => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  language,
  onLoginSuccess,
  setLanguage
}) => {
  const t = translations[language];
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === '1234' || pin === '7777') {
      onLoginSuccess();
    } else {
      setError(true);
      setPin('');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-sm w-full p-8 border border-[#DCE6DF] shadow-sm text-center">
        <div className="flex justify-center mb-5">
          <div className="bg-[#EDF4EF] rounded-xl p-1 flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-4 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'en' ? 'bg-[#235D42] text-white' : 'text-[#26352B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('kn')}
              className={`px-4 py-1.5 text-sm font-bold rounded-lg transition ${
                language === 'kn' ? 'bg-[#235D42] text-white' : 'text-[#26352B]'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>

        <div className="w-16 h-16 bg-[#235D42] text-[#F6D38A] rounded-2xl mx-auto flex items-center justify-center mb-4">
          <BookOpen className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-[#235D42]">
          {language === 'kn' ? 'ರವಿ ಚಿಕನ್ ಸೆಂಟರ್' : 'Ravi Chicken Center'}
        </h1>
        <p className="text-sm text-[#5E6D63] mt-1">{t.subtitle}</p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#5E6D63]">
              <Lock className="w-5 h-5" />
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="• • • •"
              value={pin}
              onChange={e => {
                setPin(e.target.value);
                setError(false);
              }}
              className="w-full pl-12 pr-4 py-4 text-center text-2xl font-bold tracking-[0.4em] rounded-xl border-2 border-[#DCE6DF] bg-[#FAF7F2] focus:outline-none focus:border-[#235D42]"
              autoFocus
              required
            />
          </div>

          <p className="text-sm text-[#5E6D63]">{t.enterPin}</p>

          {error && (
            <p className="text-sm text-red-600 font-bold">{t.invalidPin}</p>
          )}

          <button
            type="submit"
            className="w-full bg-[#235D42] hover:bg-[#1b4a34] text-white py-4 rounded-xl font-bold text-lg transition"
          >
            {t.loginButton}
          </button>
        </form>
      </div>
    </div>
  );
};
