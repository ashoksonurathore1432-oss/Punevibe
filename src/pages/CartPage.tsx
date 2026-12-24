import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader.tsx';
import { VegIndicator } from '../components/VegIndicator.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { QrScannerModal } from '../components/QrScannerModal.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../shared/billing.ts';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    billBreakdown,
    tableSession,
    clearTableSession,
    updateQty,
    removeFromCart,
    clearCart,
    pushToast,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!tableSession) {
      setError('Please scan your table QR code in the billing section before ordering.');
      setScannerOpen(true);
      return;
    }
    if (placing) return;

    setPlacing(true);
    setError('');
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `pv-${tableSession.tableCode}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 10)}`;
    }

    try {
      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idempotencyKey: idempotencyKeyRef.current,
          tableCode: tableSession.tableCode,
          qrToken: tableSession.qrToken || '',
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          specialNotes: specialNotes.trim(),
          items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) {
          clearTableSession();
        }
        setError(data.error || 'Could not place your order.');
        idempotencyKeyRef.current = null;
        return;
      }
      idempotencyKeyRef.current = null;
      clearCart();
      sessionStorage.setItem('pune_vibes_last_order', JSON.stringify(data.order));
      pushToast({
        text: `Order ${data.order.orderCode} confirmed`,
        tone: 'success',
      });
      navigate(`/order-confirmation?order=${encodeURIComponent(data.order.orderCode)}`);
    } catch {
      setError('Unable to submit order. Please check your connection and try again.');
      idempotencyKeyRef.current = null;
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col">
      <CustomerHeader />

      <main className="flex-1 max-w-5xl mx-auto w-full px-5 sm:px-8 py-10 pb-28">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 text-xs text-[#DFBF83] hover:text-[#F5EFE6] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to 3D Menu
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Order Review &amp; Bill
            </h1>
          </div>
          {tableSession ? (
            <div className="text-right">
              <p className="text-xs text-emerald-300 font-medium inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified Table
              </p>
              <p className="font-serif text-lg font-semibold text-[#DFBF83]">
                Your Table: {tableSession.tableName}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setScannerOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C9A25E]/40 bg-[#1B1714] px-4 py-2.5 text-xs font-semibold text-[#DFBF83] hover:bg-[#28211B] transition-colors whitespace-nowrap"
            >
              <QrCode className="w-4 h-4" />
              SCAN QR CODE
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#1B1714] py-20 px-6 text-center">
            <UtensilsCrossed className="w-10 h-10 text-[#C9A25E]/70 mx-auto mb-4" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl text-[#F5EFE6]">Your bag is empty</h2>
            <p className="text-sm text-[#A99A88] mt-2 max-w-sm mx-auto">
              Return to the 3D digital menu book to choose handcrafted dishes and beverages, or scan your table QR code now.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!tableSession && (
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#C9A25E]/40 bg-[#231D17] px-6 py-3 text-sm font-semibold text-[#DFBF83] hover:bg-[#2E261E]"
                >
                  <QrCode className="w-4 h-4" />
                  SCAN QR CODE
                </button>
              )}
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83]"
              >
                Explore 3D Menu
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Items & Details */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#1B1714] divide-y divide-[#C9A25E]/12">
                {cart.map((item) => (
                  <div key={item.menuItemId} className="p-4 sm:p-5 flex items-center gap-4">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[#C9A25E]/15"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <VegIndicator isVeg={item.isVeg} size="sm" />
                        <h3 className="font-serif text-base font-semibold text-[#F5EFE6] truncate">
                          {item.name}
                        </h3>
                      </div>
                      <p className="font-mono text-xs text-[#A99A88] tabular-nums mt-0.5">
                        {formatInr(item.priceInr)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex items-center rounded-lg border border-[#C9A25E]/25 bg-[#141210]">
                        <button
                          type="button"
                          onClick={() => updateQty(item.menuItemId, -1)}
                          className="p-2 text-[#C8B9A6] hover:text-[#F5EFE6]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.menuItemId, 1)}
                          className="p-2 text-[#C8B9A6] hover:text-[#F5EFE6]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="w-16 text-right font-mono text-sm font-medium tabular-nums">
                        {formatInr(item.priceInr * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.menuItemId)}
                        className="p-1.5 text-[#9C8B7A] hover:text-red-400"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#1B1714] p-5 sm:p-6 space-y-4">
                <h2 className="font-serif text-lg font-semibold text-[#F5EFE6]">
                  Guest Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#C8B9A6] mb-1.5">
                      Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C9A25E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8B9A6] mb-1.5">
                      Mobile Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C9A25E] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A6] mb-1.5">
                    Special Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={specialNotes}
                    onChange={(e) => setSpecialNotes(e.target.value)}
                    placeholder="Spice preference, allergies, or serving order..."
                    className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6] focus:border-[#C9A25E] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Bill Summary */}
            <aside className="lg:col-span-5 rounded-2xl border border-[#C9A25E]/25 bg-[#1B1714] p-6 space-y-4 lg:sticky lg:top-24">
              <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                Bill Breakdown
              </h2>
              {/* Inline Table Verification / QR Scanner Card */}
              {tableSession ? (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F5EFE6] truncate">
                        Your Table: {tableSession.tableName}
                      </p>
                      <p className="text-[11px] text-emerald-200/80 truncate">
                        {tableSession.zone} · Verified via QR
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setScannerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-[#141210]/70 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-900/40 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Rescan
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-[#C9A25E]/35 bg-[#221B15] p-4 space-y-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F5EFE6]">
                      Table QR Verification Required
                    </p>
                    <p className="text-xs text-[#C8B9A6] mt-0.5 leading-relaxed">
                      Tap below to open your camera and scan the QR code on your table. Your table number will be locked automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setScannerOpen(true);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-4 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors"
                  >
                    <QrCode className="w-4 h-4" />
                    SCAN QR CODE
                  </button>
                </div>
              )}

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-[#C8B9A6]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(billBreakdown.subtotalInr)}</span>
                </div>
                {billBreakdown.gstEnabled && (
                  <div className="flex justify-between text-[#C8B9A6]">
                    <span>
                      GST ({billBreakdown.gstRate}% {billBreakdown.gstInclusive ? 'inclusive' : 'demo rate'})
                    </span>
                    <span className="font-mono tabular-nums">{formatInr(billBreakdown.gstAmountInr)}</span>
                  </div>
                )}
                {billBreakdown.serviceChargeInr > 0 && (
                  <div className="flex justify-between text-[#C8B9A6]">
                    <span>Service Charge ({billBreakdown.serviceChargeRate}%)</span>
                    <span className="font-mono tabular-nums">{formatInr(billBreakdown.serviceChargeInr)}</span>
                  </div>
                )}
                {billBreakdown.otherChargeInr > 0 && (
                  <div className="flex justify-between text-[#C8B9A6]">
                    <span>{billBreakdown.otherChargeLabel}</span>
                    <span className="font-mono tabular-nums">{formatInr(billBreakdown.otherChargeInr)}</span>
                  </div>
                )}
                <div className="pt-3 mt-2 border-t border-[#C9A25E]/20 flex justify-between text-lg font-semibold text-[#F5EFE6]">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums text-[#DFBF83]">
                    {formatInr(billBreakdown.grandTotalInr)}
                  </span>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-xs text-red-200">
                  {error}
                </div>
              )}

              {tableSession ? (
                <button
                  type="submit"
                  disabled={placing}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3.5 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {placing ? 'Placing Order...' : 'ORDER NOW'}
                  {!placing && <ArrowRight className="w-4 h-4" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setScannerOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#C9A25E]/40 bg-[#231D17] px-6 py-3.5 text-sm font-semibold text-[#DFBF83] hover:bg-[#2E261E] transition-colors"
                >
                  <QrCode className="w-4 h-4" />
                  SCAN QR CODE TO ORDER
                </button>
              )}
            </aside>
          </form>
        )}
      </main>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onVerified={() => setError('')}
      />
    </div>
  );
};
