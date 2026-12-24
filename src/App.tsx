import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { PurchasesManager } from './components/PurchasesManager';
import { MediatorsManager } from './components/MediatorsManager';
import { SalesManager } from './components/SalesManager';
import { ExpensesManager } from './components/ExpensesManager';
import { PaymentsManager } from './components/PaymentsManager';
import { SettingsManager } from './components/SettingsManager';
import { TransactionHistory } from './components/TransactionHistory';
import { LoginModal } from './components/LoginModal';

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('ravi_auth') === 'true';
  });
  const [language, setLanguage] = useState<'en' | 'kn'>(() => {
    return (localStorage.getItem('ravi_lang') as 'en' | 'kn') || 'en';
  });
  const [activeTab, setActiveTab] = useState<string>('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);

  const [shopProfile, setShopProfile] = useState<any>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);

  useEffect(() => {
    localStorage.setItem('ravi_lang', language);
  }, [language]);

  useEffect(() => {
    if (isLoggedIn) {
      localStorage.setItem('ravi_auth', 'true');
      fetchAppData();
    }
  }, [isLoggedIn, activeTab]);

  const fetchAppData = async () => {
    try {
      const [profileRes, dashRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/dashboard')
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

  const handleLogout = () => {
    localStorage.removeItem('ravi_auth');
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) {
    return (
      <LoginModal
        language={language}
        setLanguage={setLanguage}
        onLoginSuccess={() => setIsLoggedIn(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#26352B] flex flex-col font-sans">
      <Header
        language={language}
        setLanguage={setLanguage}
        shopProfile={shopProfile}
        onLogout={handleLogout}
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        onOpenSettings={() => setActiveTab('settings')}
      />

      <div className="flex-1 flex">
        <Sidebar
          language={language}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          pendingBillsCount={dashboardData?.pendingBills?.length || 0}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-5xl mx-auto w-full">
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
        </main>
      </div>
    </div>
  );
}
