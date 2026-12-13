import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Settings,
  Sliders,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useVolterraStore } from '../hooks/useVolterraStore';

export type AdminRoute =
  | 'dashboard'
  | 'consumers'
  | 'readings'
  | 'bills'
  | 'tariffs'
  | 'payments'
  | 'reports'
  | 'complaints'
  | 'settings';

export type ConsumerRoute =
  | 'dashboard'
  | 'profile'
  | 'current-bill'
  | 'previous-bills'
  | 'readings'
  | 'payments'
  | 'pay-bill'
  | 'receipts'
  | 'complaints';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'consumers', label: 'Consumers', icon: Users },
  { id: 'readings', label: 'Meter Readings', icon: Gauge },
  { id: 'bills', label: 'Bill Generation', icon: FileText },
  { id: 'tariffs', label: 'Tariff Management', icon: Sliders },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'complaints', label: 'Complaints', icon: MessageSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const CONSUMER_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'current-bill', label: 'Current Bill', icon: FileText },
  { id: 'previous-bills', label: 'Previous Bills', icon: FileSpreadsheet },
  { id: 'readings', label: 'Meter Readings', icon: Gauge },
  { id: 'payments', label: 'Payment History', icon: CreditCard },
  { id: 'pay-bill', label: 'Pay Bill', icon: Zap },
  { id: 'receipts', label: 'Download Receipt', icon: Receipt },
  { id: 'complaints', label: 'Complaints', icon: MessageSquare },
];

interface PortalLayoutProps {
  activeRoute: string;
  onNavigate: (route: string) => void;
  children: React.ReactNode;
}

export function PortalLayout({ activeRoute, onNavigate, children }: PortalLayoutProps) {
  const { session, logout, settings, unreadNotificationCount } = useVolterraStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!session) return null;

  const isAdmin = session.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : CONSUMER_NAV;
  const currentNavItem = navItems.find((item) => item.id === activeRoute) || navItems[0];

  const handleSelectNav = (id: string) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101C2C] text-white w-64 select-none">
      {/* Brand Header */}
      <div className="px-6 py-5 border-b border-[#1B2A3B] flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1B2A3B] border border-white/10 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-[#A3E635]" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight text-white truncate">
              {settings.boardName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {isAdmin ? 'Board Admin Portal' : 'Consumer Portal'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Portal Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#1B2A3B] text-[#A3E635]'
                  : 'text-slate-300 hover:bg-[#1B2A3B]/60 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#A3E635]' : 'text-slate-400'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-[#1B2A3B] space-y-3">
        <div className="px-2">
          <p className="text-xs font-medium text-white truncate">{session.displayName}</p>
          <p className="text-[11px] text-slate-400 truncate">{session.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-[#1B2A3B] hover:bg-white/10 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F7F8] text-[#172B3A]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#101C2C]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb / Title on left, account info + sign out on right */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white border-b border-[#E5EAF0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#172B3A] hover:bg-[#F4F7F8] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#718096] hidden sm:inline whitespace-nowrap">
                {isAdmin ? 'Admin Portal' : 'Consumer Portal'}
              </span>
              <span className="text-[#718096] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#172B3A] truncate">
                {currentNavItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNavigate('dashboard');
                window.setTimeout(() => {
                  document
                    .getElementById('notifications-panel')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 60);
              }}
              aria-label={`View notifications (${unreadNotificationCount} unread)`}
              title="Notifications & Alerts"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E5EAF0] bg-white text-[#172B3A] hover:bg-[#F4F7F8] transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#101C2C] text-[#A3E635] text-[10px] font-bold font-mono-tabular flex items-center justify-center border border-white">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
            <div className="hidden md:block text-right">
              <p className="text-xs font-medium text-[#172B3A] whitespace-nowrap">
                {session.displayName}
              </p>
              <p className="text-[11px] text-[#718096] whitespace-nowrap">
                {session.authSource === 'supabase'
                  ? 'Supabase Mode · Live Auth'
                  : 'Demo Mode · Browser Storage'}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#172B3A] bg-white border border-[#E5EAF0] rounded-lg hover:bg-[#F4F7F8] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-[#718096]" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
