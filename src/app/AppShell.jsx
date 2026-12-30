import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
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
  Calendar,
  Download,
  Wallet,
  GraduationCap,
  Code2,
  LayoutGrid,
  X,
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
    selectedDate,
    setSelectedDate,
  } = useApp();
  const location = useLocation();
  const features = profile?.preferences?.features || {};
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      Boolean(window.navigator?.standalone)
    );
  });

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      toast.success('Bloom installed!');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') setInstallPrompt(null);
    } else {
      toast.info(
        'To install: use your browser menu → "Install app" / "Add to Home Screen".',
        { duration: 6000 }
      );
    }
  };

  const navItems = [
    { to: '/', label: 'Today', icon: CheckCircle2, show: true },
    { to: '/goals', label: 'Goals', icon: Target, show: features.goals !== false },
    { to: '/insights', label: 'Insights', icon: BarChart3, show: features.insights !== false },
    { to: '/diary', label: 'Diary', icon: BookOpen, show: features.diary !== false },
    { to: '/money', label: 'Money', icon: Wallet, show: features.money !== false },
    { to: '/knowledge', label: 'Knowledge', icon: GraduationCap, show: features.knowledge !== false },
    { to: '/coding', label: 'Coding', icon: Code2, show: features.coding !== false },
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
    <div className="min-h-screen flex bg-[var(--bg-base)] text-[var(--text-primary)] relative overflow-x-hidden">
      {/* Subtle warm coral ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-20 w-[480px] h-[340px] rounded-full opacity-20 dark:opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ea7b58 0%, transparent 70%)' }}
      />

      {/* Desktop Floating Sidebar */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:fixed md:inset-y-3 md:left-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-3.5 py-5 justify-between z-30 shadow-[var(--card-shadow)]">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ea7b58]/25 to-[#8a5a8c]/20 flex items-center justify-center shadow-sm">
              <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
                <path
                  d="M16 5c2.2 4 6 6.5 6 11a6 6 0 1 1-12 0c0-4.5 3.8-7 6-11z"
                  fill="#ea7b58"
                  opacity="0.9"
                />
                <path
                  d="M16 12c-3.5-1.5-7 0-8.5 3.5 3.5 1.5 6.5.5 8.5-3.5zM16 12c3.5-1.5 7 0 8.5 3.5-3.5 1.5-6.5.5-8.5-3.5z"
                  fill="#f3a678"
                  opacity="0.8"
                />
              </svg>
            </div>
            <span className="font-serif-display text-xl font-semibold leading-none">
              Bloom
            </span>
          </div>

          <nav className="space-y-1.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={reducedMotion ? undefined : 'sidebar-active-pill'}
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[var(--accent-soft)] shadow-xs"
                    />
                  )}
                  <Icon className="w-4 h-4 relative z-10" />
                  <span className="relative z-10">{item.label}</span>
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
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-gradient-to-r from-[#ea7b58] to-[#d96745] text-white text-sm font-semibold shadow-md shadow-[#ea7b58]/25 hover:opacity-95 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Quick Add
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-62 flex flex-col min-h-screen min-w-0 overflow-x-hidden pb-20 md:pb-6">
        <header className="sticky top-0 z-20 bg-transparent px-3 sm:px-6 pt-3 pb-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {location.pathname !== '/' && (
              <h1 className="text-lg sm:text-xl font-serif-display font-semibold capitalize">
                {location.pathname.replace('/', '') || 'Today'}
              </h1>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallApp}
                title="Install Bloom app"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}
            {location.pathname === '/' && (
              <label
                title="View date"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] cursor-pointer hover:border-[var(--accent)]"
              >
                <Calendar className="w-3.5 h-3.5" />
                <input
                  type="date"
                  value={selectedDate}
                  min={profile?.startDate || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    if (profile?.startDate && val < profile.startDate) setSelectedDate(profile.startDate);
                    else setSelectedDate(val);
                  }}
                  aria-label="Select date"
                  className="bg-transparent focus:outline-none text-xs font-medium w-[104px]"
                />
                {selectedDate !== todayKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayKey)}
                    className="text-[#ea7b58] font-semibold hover:underline"
                  >
                    Today
                  </button>
                )}
              </label>
            )}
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

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Dock (Clean 4 primary tabs + More sheet) */}
      {(() => {
        const primaryIds = ['/', '/goals', '/diary', '/coding'];
        const primaryItems = navItems.filter((i) => primaryIds.includes(i.to)).slice(0, 4);
        const overflowItems = navItems.filter((i) => !primaryItems.some((p) => p.to === i.to));
        const isOverflowActive = overflowItems.some((i) =>
          i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)
        );

        return (
          <>
            <AnimatePresence>
              {mobileMoreOpen && (
                <>
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reducedMotion ? {} : { opacity: 0 }}
                    onClick={() => setMobileMoreOpen(false)}
                    className="md:hidden fixed inset-0 z-30 bg-black/45 backdrop-blur-xs"
                  />
                  <motion.div
                    initial={reducedMotion ? false : { opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? {} : { opacity: 0, y: 24 }}
                    transition={{ duration: 0.2 }}
                    className="md:hidden fixed bottom-20 inset-x-3 z-40 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        More Modules
                      </span>
                      <button
                        type="button"
                        onClick={() => setMobileMoreOpen(false)}
                        aria-label="Close menu"
                        className="p-1 rounded-full hover:bg-[var(--bg-muted)]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {overflowItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileMoreOpen(false)}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 p-3 rounded-2xl border text-xs font-medium transition-colors ${
                                isActive
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-base)]/60 text-[var(--text-primary)]'
                              }`
                            }
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            <nav
              aria-label="Mobile navigation"
              className="md:hidden fixed bottom-2.5 inset-x-3 z-30 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-xl flex items-center justify-around py-1.5 px-1"
            >
              {primaryItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]/60'
                          : 'text-[var(--text-secondary)]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}

              {overflowItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMobileMoreOpen((o) => !o)}
                  className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                    mobileMoreOpen || isOverflowActive
                      ? 'text-[var(--accent)] bg-[var(--accent-soft)]/60'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>More</span>
                </button>
              )}
            </nav>
          </>
        );
      })()}
    </div>
  );
}
