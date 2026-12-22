import React, { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Bookmark,
  BookOpen,
  CalendarRange,
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { auth } from '../firebase';
import { getPaperByCode } from '../data/papers';
import { useAppStore } from '../store/useAppStore';
import type { NavRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator } from './OfflineIndicator';
import { PWAInstallButton } from './PWAInstallButton';
import firestoreRulesText from '../../firestore.rules?raw';

const NAV_ITEMS: { id: NavRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'roadmap', label: 'My Roadmap', icon: CalendarRange },
  { id: 'subjects', label: 'Learn Subjects', icon: BookOpen },
  { id: 'topic-tests', label: 'Topic-wise Tests', icon: ClipboardCheck },
  { id: 'mock-exams', label: 'Mock Exams', icon: GraduationCap },
  { id: 'pyqs', label: 'Previous Year Questions', icon: FileText },
  { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const SidebarLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const navigateToPath = useAppStore((s) => s.navigateToPath);
  const setRoute = useAppStore((s) => s.setRoute);
  const profile = useAppStore((s) => s.profile);
  const isAdmin = useAppStore((s) => s.isAdmin);
  const toasts = useAppStore((s) => s.toasts);
  const workspaceRulesError = useAppStore((s) => s.workspaceRulesError);
  const loadingData = useAppStore((s) => s.loadingData);
  const refreshUserData = useAppStore((s) => s.refreshUserData);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const pushToast = useAppStore((s) => s.pushToast);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const projectId = auth.app.options.projectId || 'gatez-ec39b';
  const rulesConsoleUrl = `https://console.firebase.google.com/project/${projectId}/firestore/rules`;

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(firestoreRulesText);
      setCopiedRules(true);
      pushToast('success', 'Copied firestore.rules. Paste and publish it in Firebase Console.');
      setTimeout(() => setCopiedRules(false), 2500);
    } catch {
      pushToast('error', 'Could not copy automatically. Please copy firestore.rules from the project files.');
    }
  };

  const paper = getPaperByCode(profile?.paperCode);
  const activeLabel =
    activeRoute === 'admin'
      ? 'Admin Dashboard'
      : NAV_ITEMS.find((i) => i.id === activeRoute)?.label || 'Dashboard';

  const handleNav = (route: NavRoute) => {
    setRoute(route);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigateToPath('/', true);
      pushToast('info', 'Signed out successfully.');
    } catch {
      pushToast('error', 'Could not sign out. Please try again.');
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E6E1F2]">
      <div className="px-5 py-4 border-b border-[#F0EDF8] flex items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#777486] hover:bg-[#F8F7FC]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors text-left whitespace-nowrap ${
                active
                  ? 'bg-[#EDE7FA] text-[#242234]'
                  : 'text-[#777486] hover:bg-[#F8F7FC] hover:text-[#242234]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#9275D8]' : 'text-[#8D899C]'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-colors text-left whitespace-nowrap mt-3 border-t border-[#F0EDF8] pt-4 ${
              activeRoute === 'admin'
                ? 'bg-[#EDE7FA] text-[#242234]'
                : 'text-[#9275D8] hover:bg-[#F8F7FC]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">Admin Dashboard</span>
          </button>
        )}
      </nav>

      <div className="p-3 border-t border-[#F0EDF8] space-y-1.5 safe-bottom">
        <PWAInstallButton />
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium text-[#777486] hover:bg-[#FDECEC] hover:text-[#C03E3E] transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer with slide transition */}
      <div
        className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-200 ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="fixed inset-0 bg-[#242234]/25 backdrop-blur-[1px]"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`relative z-10 w-[280px] max-w-[85vw] h-full shadow-xl transition-transform duration-200 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {SidebarContent}
        </aside>
      </div>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E6E1F2] px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-xl text-[#242234] hover:bg-[#F8F7FC] shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#777486] hidden sm:inline">GateZ</span>
              <span className="text-[#CFC9E2] hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-[#242234] truncate">{activeLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="sm:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => handleNav('paper-selection')}
              className="hidden sm:flex items-center gap-2 text-xs text-[#777486] hover:text-[#242234] hover:bg-[#F8F7FC] px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              title="Open Paper Selection"
            >
              <span className="font-mono font-medium text-[#242234]">GATE {paper.code}</span>
              <span aria-hidden="true">·</span>
              <span>Target {profile?.examYear || new Date().getFullYear() + 1}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="w-9 h-9 sm:w-8 sm:h-8 rounded-full bg-[#EDE7FA] text-[#6E4FBC] font-display font-semibold text-xs flex items-center justify-center shrink-0 hover:ring-2 hover:ring-[#9275D8]/40 transition-all"
              title={profile?.fullName || 'Profile'}
              aria-label="Open profile"
            >
              {(profile?.fullName || 'G').trim().charAt(0).toUpperCase()}
            </button>
          </div>
        </header>

        <OfflineIndicator />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto safe-bottom">
          {workspaceRulesError && (
            <div className="mb-6 rounded-2xl border border-[#F5D0D0] bg-[#FEF6F6] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
              <div className="flex items-start gap-3 min-w-0">
                <AlertTriangle className="w-5 h-5 text-[#C03E3E] shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-[#8F2424]">
                    Publish Firestore rules on {projectId} to enable study data sync
                  </p>
                  <p className="text-xs text-[#7A3535] leading-relaxed">{workspaceRulesError}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyRules()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white border border-[#E6C5C5] text-[#8F2424] hover:bg-[#FDECEC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedRules ? 'Copied!' : 'Copy firestore.rules'}
                </button>
                <a
                  href={rulesConsoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#C03E3E] text-white hover:bg-[#A63333] transition-colors whitespace-nowrap"
                >
                  Open Rules Console
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  disabled={loadingData}
                  onClick={() => void refreshUserData()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white border border-[#E6E1F2] text-[#242234] hover:bg-[#F8F7FC] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                  Retry Sync
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Subtle Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 flex flex-col gap-2 no-print safe-bottom">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              onClick={() => dismissToast(toast.id)}
              className={`cursor-pointer px-4 py-3 rounded-xl border text-sm shadow-sm transition-all ${
                toast.tone === 'success'
                  ? 'bg-[#EAF6F0] border-[#C6E8D8] text-[#1E8259]'
                  : toast.tone === 'error'
                  ? 'bg-[#FDECEC] border-[#F5D0D0] text-[#C03E3E]'
                  : 'bg-white border-[#E6E1F2] text-[#242234]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
