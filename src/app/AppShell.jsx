import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Sun,
  Moon,
  Target,
  BarChart3,
  BookOpen,
  Settings,
  CheckCircle2,
  Search,
  Plus,
  Timer,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { useApp } from './AppContext';
import { AvatarFanOut, TextDecode } from '../components/effects/Effects';

export default function AppShell() {
  const {
    user,
    profile,
    theme,
    toggleTheme,
    logout,
    setCommandOpen,
    setQuickAddOpen,
    setFocusHabit,
    reducedMotion,
    todayKey,
  } = useApp();
  const location = useLocation();
  const features = profile?.preferences?.features || {};

  const navItems = [
    { to: '/', label: 'Today', icon: CheckCircle2, show: true },
    { to: '/goals', label: 'Goals', icon: Target, show: features.goals !== false },
    { to: '/insights', label: 'Insights', icon: BarChart3, show: features.insights !== false },
    { to: '/diary', label: 'Diary', icon: BookOpen, show: features.diary !== false },
    { to: '/settings', label: 'Settings', icon: Settings, show: true },
  ].filter((item) => item.show);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.displayName?.split(' ')[0] || 'Friend';

  const avatarActions = [
    {
      label: theme === 'dark' ? 'Light mode' : 'Dark mode',
      icon: theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />,
      onClick: toggleTheme,
    },
    ...(features.focusTimer !== false
      ? [
          {
            label: 'Focus timer',
            icon: <Timer className="w-3.5 h-3.5" />,
            onClick: () => setFocusHabit({ id: 'general', title: 'Deep Focus' }),
          },
        ]
      : []),
    {
      label: 'Sign out',
      icon: <LogOut className="w-3.5 h-3.5" />,
      onClick: logout,
    },
  ];

  return (
    <div className="min-h-screen flex bg-[var(--bg-base)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6 justify-between z-30">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="font-serif-display text-lg font-semibold block leading-none">
                Bloom
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">{todayKey}</span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              Search
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[10px]">Ctrl K</kbd>
          </button>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-sm font-medium hover:opacity-95 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Quick Add
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-60 flex flex-col min-h-screen pb-20 md:pb-8">
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--bg-base)]/85 border-b border-[var(--border-subtle)] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {location.pathname === '/' ? (
              <h1 className="text-lg sm:text-xl font-serif-display font-semibold truncate">
                <TextDecode
                  text={`${greeting}, ${firstName}`}
                  reducedMotion={reducedMotion}
                />
              </h1>
            ) : (
              <h1 className="text-lg sm:text-xl font-serif-display font-semibold capitalize">
                {location.pathname.replace('/', '') || 'Today'}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search or command palette"
              className="md:hidden p-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick add"
              className="md:hidden p-2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)]"
            >
              <Plus className="w-4 h-4" />
            </button>
            <AvatarFanOut
              user={user}
              actions={avatarActions}
              reducedMotion={reducedMotion}
            />
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md flex items-center justify-around py-1.5 px-2"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
