import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  Home,
  UserCog,
  Users,
  LogOut,
  ExternalLink,
  Loader2,
  BellRing,
} from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { OrderDTO, StaffNotificationDTO } from '../shared/types.ts';

interface AdminLayoutProps {
  children: (live: {
    latestOrderEvent: OrderDTO | null;
    notifications: StaffNotificationDTO[];
    refreshNotifications: () => Promise<void>;
  }) => React.ReactNode;
  title: string;
  subtitle?: string;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children, title, subtitle }) => {
  const { admin, loading, signOutAdmin, getToken } = useAdminAuth();
  const { pushToast } = useStore();
  const { pathname } = useLocation();
  const [latestOrderEvent, setLatestOrderEvent] = useState<OrderDTO | null>(null);
  const [notifications, setNotifications] = useState<StaffNotificationDTO[]>([]);

  const refreshNotifications = async () => {
    try {
      const res = await authFetch('/api/admin/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(
          (data.notifications || []).filter((n: StaffNotificationDTO) => !n.isResolved),
        );
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    if (!admin) return;
    void refreshNotifications();

    let source: EventSource | null = null;
    let active = true;

    getToken().then((token) => {
      if (!active || !token) return;
      source = new EventSource(`/api/events?channel=admin&token=${encodeURIComponent(token)}`);

      source.addEventListener('order:created', (evt) => {
        try {
          const created = JSON.parse((evt as MessageEvent).data) as OrderDTO;
          setLatestOrderEvent(created);
          pushToast({
            text: `New Order ${created.orderCode}`,
            subtext: `Table ${created.tableCode} · ₹${created.grandTotalInr}`,
            tone: 'gold',
          });
        } catch {
          // ignore
        }
      });

      source.addEventListener('order:updated', (evt) => {
        try {
          const updated = JSON.parse((evt as MessageEvent).data) as OrderDTO;
          setLatestOrderEvent(updated);
        } catch {
          // ignore
        }
      });

      source.addEventListener('staff:alert', (evt) => {
        try {
          const alert = JSON.parse((evt as MessageEvent).data) as StaffNotificationDTO;
          setNotifications((prev) =>
            prev.some((n) => n.id === alert.id) ? prev : [alert, ...prev],
          );
          if (alert.type === 'call_staff') {
            pushToast({
              text: `Table ${alert.tableCode} Needs Assistance`,
              subtext: alert.message,
              tone: 'error',
            });
          }
        } catch {
          // ignore
        }
      });
    });

    return () => {
      active = false;
      source?.close();
    };
  }, [admin, getToken, pushToast]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141210] flex flex-col items-center justify-center text-[#F5EFE6]">
        <Loader2 className="w-8 h-8 animate-spin text-[#C9A25E] mb-3" />
        <p className="font-serif text-lg">Verifying admin session...</p>
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  const unreadCallStaff = notifications.filter(
    (n) => n.type === 'call_staff' && !n.isResolved,
  ).length;

  const isHomeActive =
    pathname === '/admin' ||
    pathname === '/admin/dashboard' ||
    pathname === '/admin/orders' ||
    pathname === '/admin/home';
  const isAccountActive =
    pathname.startsWith('/admin/account') ||
    pathname.startsWith('/admin/menu') ||
    pathname.startsWith('/admin/tables') ||
    pathname.startsWith('/admin/qr-management') ||
    pathname.startsWith('/admin/settings');
  const isStaffActive = pathname.startsWith('/admin/staff');

  const tabs = [
    { to: '/admin/dashboard', label: 'HOME', icon: Home, active: isHomeActive },
    { to: '/admin/account', label: 'ACCOUNT CENTER', icon: UserCog, active: isAccountActive },
    { to: '/admin/staff', label: 'STAFF', icon: Users, active: isStaffActive },
  ];

  return (
    <div className="min-h-screen bg-[#12100E] text-[#F5EFE6] flex flex-col">
      {/* Clean Top Bar */}
      <header className="sticky top-0 z-20 h-16 px-4 sm:px-8 border-b border-[#C9A25E]/15 bg-[#141210]/95 backdrop-blur-md flex items-center justify-between gap-4 no-print">
        <div className="min-w-0 flex items-center gap-4">
          <Link
            to="/admin/dashboard"
            className="font-serif text-lg font-bold tracking-[0.06em] text-[#F5EFE6] whitespace-nowrap shrink-0"
          >
            PUNE VIBES
          </Link>
          <span className="hidden sm:inline text-[#C9A25E]/30">|</span>
          <div className="hidden sm:block min-w-0">
            <h1 className="text-sm font-semibold text-[#E8DEC8] truncate">{title}</h1>
            {subtitle && <p className="text-[11px] text-[#A99A88] truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {unreadCallStaff > 0 && (
            <Link
              to="/admin/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-xs font-medium text-red-200 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5" />
              {unreadCallStaff}
            </Link>
          )}
          <Link
            to="/menu"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C9A25E]/25 text-xs text-[#DFBF83] hover:bg-white/5 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            3D Menu
          </Link>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            title={`Sign out (${admin.email})`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#C8B9A6] hover:text-red-300 hover:bg-red-950/30 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content (padded above fixed bottom nav bar) */}
      <main className="flex-1 p-4 sm:p-8 pb-28 max-w-[1440px] w-full mx-auto">
        <div className="sm:hidden mb-5">
          <h1 className="font-serif text-2xl font-semibold text-[#F5EFE6]">{title}</h1>
          {subtitle && <p className="text-xs text-[#A99A88] mt-0.5">{subtitle}</p>}
        </div>
        {children({ latestOrderEvent, notifications, refreshNotifications })}
      </main>

      {/* Fixed Bottom Navigation Bar — Strictly 3 Tabs: HOME, ACCOUNT CENTER, STAFF */}
      <nav
        aria-label="Admin navigation"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[#C9A25E]/20 bg-[#161310]/95 backdrop-blur-lg no-print"
      >
        <div className="max-w-3xl mx-auto grid grid-cols-3 h-[68px]">
          {tabs.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className={`flex flex-col items-center justify-center gap-1 transition-colors px-2 ${
                tab.active
                  ? 'text-[#DFBF83]'
                  : 'text-[#9C8B7A] hover:text-[#E8DEC8]'
              }`}
            >
              <tab.icon
                className={`w-5 h-5 ${tab.active ? 'text-[#C9A25E]' : ''}`}
                strokeWidth={tab.active ? 2.1 : 1.7}
              />
              <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap">
                {tab.label}
              </span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
};
