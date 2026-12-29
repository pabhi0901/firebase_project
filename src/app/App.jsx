import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppProvider, useApp } from './AppContext';
import AppShell from './AppShell';
import LoginScreen from '../features/auth/LoginScreen';
import TodayPage from '../features/today/TodayPage';
import GoalsPage from '../features/goals/GoalsPage';
import GoalDetailPage from '../features/goals/GoalDetailPage';
import InsightsPage from '../features/insights/InsightsPage';
import DiaryPage from '../features/diary/DiaryPage';
import MoneyPage from '../features/money/MoneyPage';
import KnowledgePage from '../features/knowledge/KnowledgePage';
import CodingPage from '../features/coding/CodingPage';
import SettingsPage from '../features/settings/SettingsPage';
import FocusTimer from '../components/FocusTimer';
import CommandPalette from '../components/CommandPalette';
import QuickAddModal from '../components/QuickAddModal';
import OnboardingGuide from '../components/OnboardingGuide';

function ProtectedRoutes() {
  const { user, authLoading, dataLoading } = useApp();

  if (authLoading || (user && dataLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-base)] text-[var(--text-secondary)] text-sm">
        Loading Bloom...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<TodayPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/:goalId" element={<GoalDetailPage />} />
          <Route path="/insights" element={<InsightsPage />} />
          <Route path="/diary" element={<DiaryPage />} />
          <Route path="/money" element={<MoneyPage />} />
          <Route path="/knowledge" element={<KnowledgePage />} />
          <Route path="/coding" element={<CodingPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <FocusTimer />
      <CommandPalette />
      <QuickAddModal />
      <OnboardingGuide />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <ProtectedRoutes />
        <Toaster position="bottom-right" richColors closeButton />
      </AppProvider>
    </BrowserRouter>
  );
}
