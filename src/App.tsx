import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Dashboard } from './components/Dashboard';
import { PurchasesManager } from './components/PurchasesManager';
import { MediatorsManager } from './components/MediatorsManager';
import { SalesManager } from './components/SalesManager';
import { ExpensesManager } from './components/ExpensesManager';
import { PaymentsManager } from './components/PaymentsManager';
import { SettingsManager } from './components/SettingsManager';
import { TransactionHistory } from './components/TransactionHistory';
import { LoginModal } from './components/LoginModal';
import {
  setAuthToken,
  getAuthToken,
  setOnUnauthorized,
  authFetch
} from './utils/authSession';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [language, setLanguage] = useState<'en' | 'kn'>(() => {
    return (localStorage.getItem('ravi_lang') as 'en' | 'kn') || 'en';
  });
  const [activeTab, setActiveTab] = useState<string>('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);

  const [shopProfile, setShopProfile] = useState<any>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);

  useEffect(() => {
    setOnUnauthorized(() => {
      setAuthToken(null);
      setIsLoggedIn(false);
      setDashboardData(null);
      setActiveTab('home');
    });
    return () => {
      setOnUnauthorized(null);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('ravi_lang', language);
    document.documentElement.lang = language === 'kn' ? 'kn' : 'en';
  }, [language]);

  useEffect(() => {
    if (isLoggedIn) {
      fetchAppData();
    }
  }, [isLoggedIn, activeTab]);

  const fetchAppData = async () => {
    if (!isLoggedIn) return;
    try {
      const [profileRes, dashRes] = await Promise.all([
        authFetch('/api/profile'),
        authFetch('/api/dashboard')
      ]);
      if (profileRes.ok) {
        const profileJson = await profileRes.json();
        if (profileJson.shopProfile) setShopProfile(profileJson.shopProfile);
      }
      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        if (dashJson) setDashboardData(dashJson);
      }
    } catch (e) {
      console.error('Failed to fetch app data', e);
    }
  };

  const handleLoginSuccess = (token: string) => {
    setAuthToken(token);
    setIsLoggedIn(true);
  };

  const handleLogout = async () => {
    const token = getAuthToken();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined
      });
    } catch {
      // Clear local session regardless of network errors
    }
    setAuthToken(null);
    setIsLoggedIn(false);
    setDashboardData(null);
    setActiveTab('home');
    setIsSidebarOpen(false);
  };

  if (!isLoggedIn) {
    return (
      <>
        <LoginModal
          language={language}
          setLanguage={setLanguage}
          onLoginSuccess={handleLoginSuccess}
        />
        <OfflineIndicator language={language} />
      </>
    );
  }

  const pendingBillsCount = dashboardData?.pendingBills?.length || 0;

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-[#303632] flex flex-col overflow-x-clip">
      <Header
        language={language}
        setLanguage={setLanguage}
        shopProfile={shopProfile}
        onLogout={handleLogout}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onOpenSettings={() => {
          setActiveTab('settings');
          setIsSidebarOpen(false);
        }}
      />

      <div className="flex-1 flex w-full max-w-7xl mx-auto">
        <Sidebar
          language={language}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          pendingBillsCount={pendingBillsCount}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <div className="max-w-5xl mx-auto w-full">
            {activeTab === 'home' && (
              <Dashboard
                language={language}
                dashboardData={dashboardData}
                setActiveTab={setActiveTab}
              />
            )}
            {activeTab === 'purchases' && (
              <PurchasesManager language={language} onDataChange={fetchAppData} />
            )}
            {activeTab === 'mediators' && (
              <MediatorsManager
                language={language}
                onDataChange={fetchAppData}
                onGoToPayments={() => setActiveTab('payments')}
              />
            )}
            {activeTab === 'sales' && (
              <SalesManager language={language} onDataChange={fetchAppData} />
            )}
            {activeTab === 'expenses' && (
              <ExpensesManager language={language} onDataChange={fetchAppData} />
            )}
            {activeTab === 'payments' && (
              <PaymentsManager language={language} onDataChange={fetchAppData} />
            )}
            {activeTab === 'history' && <TransactionHistory language={language} />}
            {activeTab === 'settings' && (
              <SettingsManager language={language} onDataChange={fetchAppData} />
            )}
          </div>
        </main>
      </div>

      <MobileBottomNav
        language={language}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenMore={() => setIsSidebarOpen(true)}
        pendingBillsCount={pendingBillsCount}
      />

      <OfflineIndicator language={language} />
    </div>
  );
}
