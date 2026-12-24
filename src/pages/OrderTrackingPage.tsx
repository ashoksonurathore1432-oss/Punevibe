import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Bell,
  BellRing,
  Check,
  ChefHat,
  Clock,
  Loader2,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
} from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader.tsx';
import { formatInr } from '../shared/billing.ts';
import { resolveAssetUrl } from '../shared/assetUrl.ts';
import type { OrderDTO, OrderStatus } from '../shared/types.ts';
import { useStore } from '../context/StoreContext.tsx';

const STEPS: { key: OrderStatus; label: string; desc: string }[] = [
  { key: 'placed', label: 'Order Placed', desc: 'Waiting for restaurant approval' },
  { key: 'accepted', label: 'Order Accepted', desc: 'Kitchen confirmed your order' },
  { key: 'preparing', label: 'Preparing Your Food', desc: 'Crafted fresh right now' },
  { key: 'ready', label: 'Order Ready', desc: 'Ready to serve or collect' },
  { key: 'completed', label: 'Order Completed', desc: 'Enjoy your Pune Vibes!' },
];

export const OrderTrackingPage: React.FC = () => {
  const { orderId = '' } = useParams();
  const { pushToast } = useStore();
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [callingStaff, setCallingStaff] = useState(false);

  const fireBrowserNotification = (title: string, body: string) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => {
          void reg.showNotification(title, {
            body,
            tag: `pv-${orderId}`,
            data: { url: window.location.href },
          });
        })
        .catch(() => {
          new Notification(title, { body });
        });
    } else {
      new Notification(title, { body });
    }
  };

  useEffect(() => {
    const loadOrder = async () => {
      try {
        const res = await fetch(`/api/public/orders/${encodeURIComponent(orderId)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Order not found.');
        setOrder(data.order);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to track order.');
      } finally {
        setLoading(false);
      }
    };
    void loadOrder();
  }, [orderId]);

  // Real-time SSE updates for this specific order
  useEffect(() => {
    if (!orderId) return;
    const code = orderId.toUpperCase();
    const source = new EventSource(`/api/events?channel=customer&orderCode=${encodeURIComponent(code)}`);

    source.addEventListener('order:updated', (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent).data) as OrderDTO;
        setOrder((prev) => {
          if (prev && prev.status !== updated.status) {
            if (updated.status === 'accepted') {
              pushToast({ text: 'Order Accepted!', subtext: 'Kitchen has accepted your order.', tone: 'success' });
              fireBrowserNotification(
                `PUNE VIBES · ${updated.orderCode}`,
                `Your order has been accepted! Est. prep time: ${updated.estimatedPrepMinutes} mins.`,
              );
            } else if (updated.status === 'preparing') {
              pushToast({ text: 'Preparing Your Food', tone: 'gold' });
            } else if (updated.status === 'ready') {
              pushToast({
                text: 'Your order is ready!',
                subtext: 'Please collect or wait for our staff.',
                tone: 'success',
              });
              fireBrowserNotification(
                `PUNE VIBES · Order Ready!`,
                'Great News! Your Pune Vibes order is ready. Please collect your order or wait for restaurant staff.',
              );
            }
          }
          return updated;
        });
      } catch {
        // ignore malformed event
      }
    });

    return () => source.close();
  }, [orderId, pushToast]);

  // Live countdown ticker derived from server prepExpectedReadyAt
  useEffect(() => {
    const compute = () => {
      if (!order) return setRemainingSeconds(null);
      if (order.status === 'ready' || order.status === 'completed' || order.status === 'rejected') {
        return setRemainingSeconds(0);
      }
      if (order.prepTimerPaused) {
        return setRemainingSeconds(order.prepRemainingSeconds ?? order.estimatedPrepMinutes * 60);
      }
      if (order.prepExpectedReadyAt) {
        const diff = Math.max(
          0,
          Math.round((new Date(order.prepExpectedReadyAt).getTime() - Date.now()) / 1000),
        );
        return setRemainingSeconds(diff);
      }
      return setRemainingSeconds(null);
    };
    compute();
    const timer = window.setInterval(compute, 1000);
    return () => window.clearInterval(timer);
  }, [order]);

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined') {
      pushToast({ text: 'Browser notifications are not supported here. Live updates remain active.', tone: 'gold' });
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        if ('serviceWorker' in navigator) {
          await navigator.serviceWorker.register(resolveAssetUrl('/sw.js'));
        }
        await fetch('/api/public/push-subscriptions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderCode: orderId.toUpperCase(),
            endpoint: `browser:${window.location.origin}:${orderId}`,
            permissionState: perm,
          }),
        });
        pushToast({
          text: 'Live alerts enabled',
          subtext: 'We will notify you when your food is ready.',
          tone: 'success',
        });
      }
    } catch {
      pushToast({ text: 'Live in-page updates are still active.', tone: 'gold' });
    }
  };

  const handleCallStaff = async () => {
    if (!order || callingStaff) return;
    setCallingStaff(true);
    try {
      const res = await fetch('/api/public/call-staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableCode: order.tableCode,
          message: `Table ${order.tableCode} (Order ${order.orderCode}) — Customer Needs Assistance`,
        }),
      });
      if (!res.ok) throw new Error();
      pushToast({
        text: 'Staff has been notified',
        subtext: `Our host is heading to Table ${order.tableCode}.`,
        tone: 'success',
      });
    } catch {
      pushToast({ text: 'Unable to send staff alert.', tone: 'error' });
    } finally {
      setCallingStaff(false);
    }
  };

  const activeIdx = order ? STEPS.findIndex((s) => s.key === order.status) : -1;
  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col">
      <CustomerHeader />

      <main className="flex-1 max-w-3xl mx-auto w-full px-5 py-10 pb-24">
        <Link
          to="/menu"
          className="inline-flex items-center gap-1.5 text-xs text-[#DFBF83] hover:text-[#F5EFE6] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to 3D Menu
        </Link>

        {loading ? (
          <div className="py-20 flex flex-col items-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#C9A25E] mb-3" />
            <p className="text-sm text-[#C8B9A6]">Connecting to live kitchen updates...</p>
          </div>
        ) : error || !order ? (
          <div className="rounded-2xl border border-red-500/30 bg-[#1B1714] p-10 text-center">
            <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-3" />
            <h1 className="font-serif text-2xl">{error || 'Order not found'}</h1>
            <Link
              to="/menu"
              className="mt-6 inline-flex rounded-lg bg-[#C9A25E] px-6 py-2.5 text-sm font-semibold text-[#141210]"
            >
              Return to Menu
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Summary */}
            <div className="rounded-2xl border border-[#C9A25E]/25 bg-[#1B1714] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#C9A25E]/15">
                <div>
                  <p className="text-xs tracking-[0.18em] text-[#C9A25E] font-medium">
                    LIVE ORDER TRACKING
                  </p>
                  <h1 className="font-serif text-3xl font-bold text-[#F5EFE6] mt-1">
                    {order.orderCode}
                  </h1>
                  <p className="text-sm text-[#C8B9A6] mt-0.5">
                    Table {order.tableCode} · Placed at{' '}
                    {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={() => void handleEnableNotifications()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/30 px-3.5 py-2 text-xs font-medium text-[#DFBF83] hover:bg-white/5"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      Enable Alerts
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={callingStaff}
                    onClick={() => void handleCallStaff()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-60"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {callingStaff ? 'Calling...' : 'Call Staff'}
                  </button>
                </div>
              </div>

              {/* Ready Celebration Banner */}
              {order.status === 'ready' && (
                <div className="mt-5 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-5 flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-serif text-lg font-semibold text-emerald-100">
                      Great News! Your Pune Vibes order is ready.
                    </p>
                    <p className="text-sm text-emerald-200/85 mt-0.5">
                      Please collect your order at the counter or wait for restaurant staff.
                    </p>
                  </div>
                </div>
              )}

              {/* Rejected Banner */}
              {order.status === 'rejected' && (
                <div className="mt-5 rounded-xl border border-red-500/40 bg-red-950/40 p-5">
                  <p className="font-serif text-lg font-semibold text-red-100">
                    Order could not be accepted
                  </p>
                  <p className="text-sm text-red-200/85 mt-1">
                    {order.rejectionReason || 'Please ask our staff for assistance.'}
                  </p>
                </div>
              )}

              {/* Live Prep Countdown */}
              {(order.status === 'accepted' || order.status === 'preparing') &&
                remainingSeconds !== null && (
                  <div className="mt-5 rounded-xl border border-[#C9A25E]/25 bg-[#13100E] p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <ChefHat className="w-6 h-6 text-[#C9A25E]" />
                      <div>
                        <p className="text-xs text-[#A99A88]">
                          {order.prepTimerPaused
                            ? 'Timer paused by kitchen'
                            : 'Estimated time remaining'}
                        </p>
                        <p className="text-sm font-medium text-[#F5EFE6]">
                          Target prep time: {order.estimatedPrepMinutes} minutes
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#DFBF83]">
                      {formatClock(remainingSeconds)}
                    </span>
                  </div>
                )}

              {/* 5-Step Progress Timeline */}
              {order.status !== 'rejected' && (
                <ol className="mt-8 space-y-5">
                  {STEPS.map((step, idx) => {
                    const done = idx < activeIdx || order.status === 'completed';
                    const current = idx === activeIdx && order.status !== 'completed';
                    return (
                      <li key={step.key} className="flex items-start gap-4">
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-mono font-semibold border ${
                            done
                              ? 'bg-[#C9A25E] border-[#C9A25E] text-[#141210]'
                              : current
                                ? 'bg-[#C9A25E]/20 border-[#C9A25E] text-[#DFBF83]'
                                : 'bg-[#141210] border-[#C9A25E]/20 text-[#786A5C]'
                          }`}
                        >
                          {done ? <Check className="w-4 h-4" /> : idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-semibold ${
                              done || current ? 'text-[#F5EFE6]' : 'text-[#786A5C]'
                            }`}
                          >
                            {step.label}
                          </p>
                          <p className="text-xs text-[#A99A88] mt-0.5">{step.desc}</p>
                        </div>
                        {current && <Clock className="w-4 h-4 text-[#DFBF83] shrink-0 mt-1" />}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Order Items & Receipt */}
            <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#1B1714] p-6">
              <h2 className="font-serif text-lg font-semibold text-[#F5EFE6] mb-3">
                Order Summary
              </h2>
              <ul className="divide-y divide-[#C9A25E]/10 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="py-2 flex justify-between gap-2">
                    <span className="text-[#E8DEC8]">
                      {item.itemName}{' '}
                      <span className="text-[#A99A88] font-mono text-xs">× {item.quantity}</span>
                    </span>
                    <span className="font-mono tabular-nums">{formatInr(item.lineTotalInr)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-3 border-t border-[#C9A25E]/15 space-y-1 text-sm">
                <div className="flex justify-between text-[#A99A88]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(order.subtotalInr)}</span>
                </div>
                {order.gstEnabled && (
                  <div className="flex justify-between text-[#A99A88]">
                    <span>GST ({order.gstRate}%)</span>
                    <span className="font-mono tabular-nums">{formatInr(order.gstAmountInr)}</span>
                  </div>
                )}
                <div className="pt-2 flex justify-between font-semibold text-[#F5EFE6]">
                  <span>Total</span>
                  <span className="font-mono tabular-nums text-[#DFBF83]">
                    {formatInr(order.grandTotalInr)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
