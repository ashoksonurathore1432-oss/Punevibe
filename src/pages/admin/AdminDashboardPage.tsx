import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  Pause,
  Play,
  Plus,
  Minus,
  Loader2,
  ChefHat,
  X,
  Search,
  ChevronLeft,
  ChevronRight,
  UserCheck,
} from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { formatInr } from '../../shared/billing.ts';
import {
  ORDER_STATUS_LABEL,
  type OrderDTO,
  type OrderStatus,
  type StaffNotificationDTO,
} from '../../shared/types.ts';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';

interface OverviewCounts {
  totalToday: number;
  pending: number;
  accepted: number;
  preparing: number;
  ready: number;
  completed: number;
  rejected: number;
  revenueToday: number;
}

interface TeamOption {
  id: number;
  displayName: string;
  email: string;
  role: string;
  isActive: boolean;
}

const PAGE_LIMIT = 10;

const FILTERS: { key: 'all' | 'active' | OrderStatus; label: string }[] = [
  { key: 'all', label: 'All Orders' },
  { key: 'active', label: 'Active' },
  { key: 'placed', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Completed' },
  { key: 'rejected', label: 'Rejected' },
];

const DashboardContent: React.FC<{
  latestOrderEvent: OrderDTO | null;
  notifications: StaffNotificationDTO[];
  refreshNotifications: () => Promise<void>;
}> = ({ latestOrderEvent, notifications, refreshNotifications }) => {
  const { admin } = useAdminAuth();
  const { pushToast } = useStore();
  const [counts, setCounts] = useState<OverviewCounts | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [team, setTeam] = useState<TeamOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<'all' | 'active' | OrderStatus>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [querySearch, setQuerySearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [tick, setTick] = useState(Date.now());
  const [prepDraftMinutes, setPrepDraftMinutes] = useState<Record<number, number>>({});

  const loadOrders = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_LIMIT),
        status: filter,
      });
      if (tableSearch.trim()) params.set('table', tableSearch.trim());
      if (querySearch.trim()) params.set('search', querySearch.trim());

      const ordRes = await authFetch(`/api/admin/orders?${params.toString()}`);
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(ordData.orders || []);
        setTotal(Number(ordData.total) || 0);
        setTotalPages(Math.max(1, Number(ordData.totalPages) || 1));
      }
    } finally {
      setLoading(false);
    }
  }, [page, filter, tableSearch, querySearch]);

  const loadOverviewAndTeam = useCallback(async () => {
    const [ovRes, tmRes] = await Promise.all([
      authFetch('/api/admin/overview'),
      authFetch('/api/admin/team'),
    ]);
    if (ovRes.ok) {
      const ovData = await ovRes.json();
      setCounts(ovData.counts);
    }
    if (tmRes.ok) {
      const tmData = await tmRes.json();
      setTeam((tmData.team || []).filter((m: TeamOption) => m.isActive));
    }
  }, []);

  useEffect(() => {
    void loadOverviewAndTeam();
  }, [loadOverviewAndTeam]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadOrders();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loadOrders]);

  // Live SSE sync without page refresh
  useEffect(() => {
    if (!latestOrderEvent) return;
    void loadOrders();
    void loadOverviewAndTeam();
  }, [latestOrderEvent, loadOrders, loadOverviewAndTeam]);

  // 1-second timer tick for countdown display
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const runAction = async (
    orderId: number,
    payload: {
      action:
        | 'accept'
        | 'reject'
        | 'start_preparation'
        | 'mark_ready'
        | 'complete'
        | 'update_timer'
        | 'assign';
      estimatedPrepMinutes?: number;
      addMinutes?: number;
      pauseTimer?: boolean;
      rejectionReason?: string;
      assignedToAdminId?: number | null;
    },
  ) => {
    setBusyId(orderId);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/action`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ text: data.error || 'Could not update order.', tone: 'error' });
        return;
      }
      const updated = data.order as OrderDTO;
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      void loadOverviewAndTeam();

      if (payload.action === 'accept') {
        pushToast({ text: `${updated.orderCode} accepted`, subtext: 'Preparation timer started.', tone: 'success' });
      } else if (payload.action === 'mark_ready') {
        pushToast({ text: `${updated.orderCode} marked ready`, subtext: 'Customer notified live.', tone: 'success' });
      } else if (payload.action === 'assign') {
        pushToast({
          text: updated.assignedToName
            ? `Assigned to ${updated.assignedToName}`
            : 'Order unassigned',
          subtext: updated.orderCode,
          tone: 'gold',
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const resolveNotification = async (id: number) => {
    await authFetch(`/api/admin/notifications/${id}/resolve`, { method: 'POST' });
    await refreshNotifications();
  };

  const formatCountdown = (order: OrderDTO) => {
    if (order.prepTimerPaused) {
      const secs = order.prepRemainingSeconds ?? order.estimatedPrepMinutes * 60;
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} (Paused)`;
    }
    if (order.prepExpectedReadyAt) {
      const secs = Math.max(
        0,
        Math.round((new Date(order.prepExpectedReadyAt).getTime() - tick) / 1000),
      );
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    return `${order.estimatedPrepMinutes}:00`;
  };

  const callStaffAlerts = notifications.filter((n) => n.type === 'call_staff' && !n.isResolved);

  const statusTone = (status: OrderStatus) => {
    switch (status) {
      case 'placed':
        return 'text-amber-300 border-amber-500/35 bg-amber-950/35';
      case 'accepted':
        return 'text-sky-300 border-sky-500/35 bg-sky-950/35';
      case 'preparing':
        return 'text-[#DFBF83] border-[#C9A25E]/40 bg-[#C9A25E]/15';
      case 'ready':
        return 'text-emerald-300 border-emerald-500/40 bg-emerald-950/40';
      case 'completed':
        return 'text-[#A99A88] border-white/10 bg-white/5';
      case 'rejected':
        return 'text-red-300 border-red-500/35 bg-red-950/35';
    }
  };

  const canAssign = admin?.role === 'owner' || admin?.role === 'manager';

  return (
    <div className="space-y-6">
      {/* Active Call Staff Alerts */}
      {callStaffAlerts.length > 0 && (
        <section className="rounded-2xl border border-red-500/40 bg-red-950/25 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-200">
            <BellRing className="w-4 h-4" />
            Active Customer Assistance Requests
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {callStaffAlerts.map((alert) => (
              <div
                key={alert.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-[#1B1212] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-[#F5EFE6]">
                    Table {alert.tableCode} — Customer Needs Assistance
                  </p>
                  <p className="text-xs text-red-200/75 mt-0.5">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void resolveNotification(alert.id)}
                  className="px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-400/40 text-xs font-medium text-red-100 hover:bg-red-500/30 whitespace-nowrap"
                >
                  Mark Attended
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: 'Total Today', value: counts?.totalToday ?? 0 },
          { label: 'Pending', value: counts?.pending ?? 0 },
          { label: 'Accepted', value: counts?.accepted ?? 0 },
          { label: 'Preparing', value: counts?.preparing ?? 0 },
          { label: 'Ready', value: counts?.ready ?? 0 },
          { label: 'Completed', value: counts?.completed ?? 0 },
          { label: 'Revenue Today', value: formatInr(counts?.revenueToday ?? 0) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[#C9A25E]/15 bg-[#191512] p-3.5">
            <p className="text-[11px] text-[#A99A88] whitespace-nowrap truncate">{kpi.label}</p>
            <p className="font-mono text-xl font-semibold tabular-nums text-[#F5EFE6] mt-1">
              {kpi.value}
            </p>
          </div>
        ))}
      </section>

      {/* Search & Filter Toolbar */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div className="relative sm:w-44">
              <Search className="w-4 h-4 text-[#A99A88] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => {
                  setTableSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Table No. (e.g. 01)"
                className="w-full rounded-lg border border-[#C9A25E]/25 bg-[#191512] pl-9 pr-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#7F7162] focus:border-[#C9A25E] focus:outline-none"
              />
            </div>
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#A99A88] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={querySearch}
                onChange={(e) => {
                  setQuerySearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search order ID, guest, or staff..."
                className="w-full rounded-lg border border-[#C9A25E]/25 bg-[#191512] pl-9 pr-3 py-2 text-xs text-[#F5EFE6] placeholder:text-[#7F7162] focus:border-[#C9A25E] focus:outline-none"
              />
            </div>
          </div>

          <p className="text-xs text-[#A99A88] font-mono tabular-nums whitespace-nowrap">
            {total} order{total !== 1 ? 's' : ''} found · 10 per page
          </p>
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                filter === f.key
                  ? 'bg-[#C9A25E] text-[#141210]'
                  : 'bg-[#1D1814] text-[#C8B9A6] hover:text-[#F5EFE6]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E]" />
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#191512] py-20 text-center px-6">
            <ChefHat className="w-10 h-10 text-[#C9A25E]/60 mx-auto mb-3" strokeWidth={1.5} />
            <p className="font-serif text-2xl text-[#F5EFE6]">No Orders Yet</p>
            <p className="text-xs text-[#A99A88] mt-1.5 max-w-sm mx-auto">
              {tableSearch || querySearch || filter !== 'all'
                ? 'No orders match your current table search or status filter.'
                : 'Real customer orders scanned from cafe tables will appear here instantly.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {orders.map((order) => {
              const busy = busyId === order.id;
              const draftMins = prepDraftMinutes[order.id] ?? order.estimatedPrepMinutes ?? 20;
              return (
                <article
                  key={order.id}
                  className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-5 sm:p-6 flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#C9A25E]/12">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-mono text-lg font-semibold text-[#DFBF83]">
                          {order.orderCode}
                        </h3>
                        <span className="text-sm font-semibold text-[#F5EFE6]">
                          Table {order.tableCode}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded border ${statusTone(
                            order.status,
                          )}`}
                        >
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                      </div>
                      <p className="text-xs text-[#A99A88] mt-1">
                        {order.customerName ? `${order.customerName} · ` : ''}
                        {new Date(order.createdAt).toLocaleString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: 'numeric',
                          month: 'short',
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-mono text-lg font-semibold tabular-nums text-[#F5EFE6]">
                        {formatInr(order.grandTotalInr)}
                      </p>
                      <p className="text-[11px] text-[#A99A88]">
                        Sub {formatInr(order.subtotalInr)}
                        {order.gstEnabled ? ` + GST ${formatInr(order.gstAmountInr)}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Items */}
                  <ul className="space-y-1.5 text-sm">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2">
                        <span className="text-[#E8DEC8]">
                          <span className="font-mono text-xs text-[#C9A25E] mr-2">
                            {item.quantity}×
                          </span>
                          {item.itemName}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#A99A88]">
                          {formatInr(item.lineTotalInr)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.specialNotes && (
                    <p className="text-xs text-[#DFBF83] bg-[#241E19] rounded-lg px-3 py-2 border border-[#C9A25E]/15">
                      Note: {order.specialNotes}
                    </p>
                  )}

                  {/* Assign Staff Member */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#C9A25E]/10 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#A99A88]">
                      <UserCheck className="w-3.5 h-3.5 text-[#C9A25E]" />
                      Assigned Staff:
                      <strong className="text-[#E8DEC8]">
                        {order.assignedToName || 'Unassigned'}
                      </strong>
                    </span>
                    {canAssign && (
                      <select
                        disabled={busy}
                        value={order.assignedToAdminId || ''}
                        onChange={(e) =>
                          void runAction(order.id, {
                            action: 'assign',
                            assignedToAdminId: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="rounded-lg border border-[#C9A25E]/25 bg-[#120F0D] px-2.5 py-1 text-xs text-[#F5EFE6]"
                      >
                        <option value="">Unassigned</option>
                        {team.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.displayName} ({member.role})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Active Preparation Timer */}
                  {(order.status === 'accepted' || order.status === 'preparing') && (
                    <div className="rounded-xl border border-[#C9A25E]/20 bg-[#12100E] p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Clock className="w-4 h-4 text-[#C9A25E]" />
                        <span className="font-mono text-base font-semibold tabular-nums text-[#DFBF83]">
                          {formatCountdown(order)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(order.id, { action: 'update_timer', addMinutes: -5 })
                          }
                          className="p-1.5 rounded bg-[#211C18] text-[#C8B9A6] hover:text-[#F5EFE6]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(order.id, { action: 'update_timer', addMinutes: 5 })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#211C18] text-xs text-[#E8DEC8] hover:bg-[#2E2721]"
                        >
                          <Plus className="w-3 h-3" /> 5m
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(order.id, {
                              action: 'update_timer',
                              pauseTimer: !order.prepTimerPaused,
                            })
                          }
                          className="p-1.5 rounded bg-[#211C18] text-[#DFBF83] hover:bg-[#2E2721]"
                        >
                          {order.prepTimerPaused ? (
                            <Play className="w-3.5 h-3.5" />
                          ) : (
                            <Pause className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Workflow Buttons */}
                  <div className="pt-1 flex flex-wrap items-center gap-2 mt-auto">
                    {order.status === 'placed' && (
                      <>
                        <div className="flex items-center gap-1.5 mr-1">
                          <label className="text-[11px] text-[#A99A88]">Est.</label>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            value={draftMins}
                            onChange={(e) =>
                              setPrepDraftMinutes((p) => ({
                                ...p,
                                [order.id]: Number(e.target.value) || 20,
                              }))
                            }
                            className="w-14 rounded-lg border border-[#C9A25E]/25 bg-[#120F0D] px-2 py-1.5 font-mono text-xs text-[#F5EFE6]"
                          />
                          <span className="text-[11px] text-[#A99A88]">min</span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(order.id, {
                              action: 'accept',
                              estimatedPrepMinutes: draftMins,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept Order
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(order.id, {
                              action: 'reject',
                              rejectionReason: 'Kitchen is temporarily unable to fulfill this order.',
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/30 px-3.5 py-2 text-xs font-medium text-red-200 hover:bg-red-950/50 disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject Order
                        </button>
                      </>
                    )}

                    {order.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction(order.id, { action: 'start_preparation' })}
                        className="rounded-lg border border-[#C9A25E]/40 bg-[#C9A25E]/15 px-4 py-2 text-xs font-semibold text-[#DFBF83] hover:bg-[#C9A25E]/25 disabled:opacity-50"
                      >
                        Start Preparation
                      </button>
                    )}

                    {(order.status === 'accepted' || order.status === 'preparing') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction(order.id, { action: 'mark_ready' })}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        Mark as Ready
                      </button>
                    )}

                    {order.status === 'ready' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runAction(order.id, { action: 'complete' })}
                        className="rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50"
                      >
                        Complete Order
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination (10 orders per page) */}
        {total > 0 && (
          <div className="pt-4 flex items-center justify-between gap-4 border-t border-[#C9A25E]/15">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/30 bg-[#191512] px-4 py-2 text-xs font-medium text-[#E8DEC8] disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4 text-[#C9A25E]" />
              Previous
            </button>

            <span className="font-mono text-xs text-[#C8B9A6] tabular-nums">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] disabled:opacity-35"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => (
  <AdminLayout
    title="HOME — Live Orders"
    subtitle="Real customer orders with table search, filters, staff assignment & 10-per-page pagination"
  >
    {(live) => <DashboardContent {...live} />}
  </AdminLayout>
);
