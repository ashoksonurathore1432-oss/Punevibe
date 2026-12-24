import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
  ArrowRight,
  UtensilsCrossed,
  QrCode,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../shared/billing.ts';
import { VegIndicator } from './VegIndicator.tsx';
import { SafeImage } from './SafeImage.tsx';
import { QrScannerModal } from './QrScannerModal.tsx';

export const FloatingCartAndSheet: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    cartCount,
    billBreakdown,
    cartSheetOpen,
    setCartSheetOpen,
    cartPulse,
    updateQty,
    removeFromCart,
    clearCart,
    tableSession,
    clearTableSession,
    pushToast,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (!tableSession) {
      setOrderError('Please tap SCAN QR CODE to verify your table before placing an order.');
      setScannerOpen(true);
      return;
    }
    if (placing) return;

    setPlacing(true);
    setOrderError('');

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
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) {
          clearTableSession();
        }
        setOrderError(data.error || 'Could not place your order.');
        idempotencyKeyRef.current = null;
        return;
      }

      const placedOrder = data.order;
      idempotencyKeyRef.current = null;
      clearCart();
      setCartSheetOpen(false);
      setCustomerName('');
      setCustomerPhone('');
      setSpecialNotes('');

      try {
        sessionStorage.setItem('pune_vibes_last_order', JSON.stringify(placedOrder));
      } catch {
        // ignore
      }

      pushToast({
        text: `Order ${placedOrder.orderCode} placed`,
        subtext: `Sent to the kitchen for ${tableSession.tableName}`,
        tone: 'success',
      });
      navigate(`/order-confirmation?order=${encodeURIComponent(placedOrder.orderCode)}`);
    } catch {
      setOrderError('Network error while placing your order. Please try again.');
      idempotencyKeyRef.current = null;
    } finally {
      setPlacing(false);
    }
  };

  return (
    <>
      {/* Floating Cart Button (Bottom-Right Glassmorphism) */}
      <button
        type="button"
        onClick={() => setCartSheetOpen(true)}
        aria-label={`Open shopping cart with ${cartCount} items`}
        className={`fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-[#C9A25E]/40 bg-[#1A1613]/85 backdrop-blur-md px-5 py-3.5 text-[#F5EFE6] shadow-[0_16px_40px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A25E] no-print ${
          cartPulse ? 'animate-cart-bounce' : ''
        }`}
      >
        <span className="relative flex items-center justify-center">
          <ShoppingBag className="w-5 h-5 text-[#C9A25E]" strokeWidth={1.8} />
          <span className="absolute -top-2 -right-2.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#C9A25E] text-[#141210] font-mono text-[11px] font-semibold tabular-nums flex items-center justify-center">
            {cartCount}
          </span>
        </span>
        <span className="text-sm font-medium whitespace-nowrap">
          {cartCount > 0 ? formatInr(billBreakdown.grandTotalInr) : 'Cart'}
        </span>
      </button>

      {/* Slide-Up Bottom Sheet */}
      {cartSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-black/65 backdrop-blur-sm no-print"
          onClick={() => setCartSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Your Pune Vibes Order"
        >
          <div
            className="animate-slide-up w-full max-w-2xl mx-auto max-h-[88vh] flex flex-col rounded-t-3xl border-t border-x border-[#C9A25E]/25 bg-[#191512]/96 backdrop-blur-xl text-[#F5EFE6] shadow-[0_-20px_60px_rgba(0,0,0,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet Handle & Header */}
            <div className="pt-3 pb-4 px-6 border-b border-[#C9A25E]/15 shrink-0">
              <div className="w-12 h-1 rounded-full bg-[#C9A25E]/30 mx-auto mb-3.5" />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                    Your Order
                  </h2>
                  <p className="text-xs text-[#C8B9A6] mt-0.5">
                    {tableSession
                      ? `Your Table: ${tableSession.tableName} · ${tableSession.zone}`
                      : 'Scan your table QR code below to unlock ordering'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCartSheetOpen(false)}
                  aria-label="Close cart"
                  className="p-2 rounded-full text-[#C8B9A6] hover:text-[#F5EFE6] hover:bg-white/5 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Sheet Body */}
            <div className="flex-1 overflow-y-auto dark-scroll px-6 py-5 space-y-5">
              {/* Inline Verified Table / Scan QR Card */}
              {tableSession ? (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-4 py-3 flex items-center justify-between gap-3">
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
                      setOrderError('');
                      setScannerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-[#141210]/70 px-3 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-900/40 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Rescan
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-[#C9A25E]/35 bg-[#221B15] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F5EFE6]">
                      Verify Your Table First
                    </p>
                    <p className="text-xs text-[#C8B9A6] mt-0.5">
                      Scan the QR code on your table to lock your table number automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderError('');
                      setScannerOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-4 py-2.5 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors whitespace-nowrap shrink-0"
                  >
                    <QrCode className="w-4 h-4" />
                    SCAN QR CODE
                  </button>
                </div>
              )}
              {cart.length === 0 ? (
                <div className="py-12 flex flex-col items-center text-center">
                  <div className="w-14 h-14 rounded-full border border-[#C9A25E]/25 bg-[#241E19] flex items-center justify-center mb-4">
                    <UtensilsCrossed className="w-6 h-6 text-[#C9A25E]/80" strokeWidth={1.5} />
                  </div>
                  <h3 className="font-serif text-lg text-[#F5EFE6]">Your tray is empty</h3>
                  <p className="text-sm text-[#A99A88] mt-1.5 max-w-xs">
                    Flip through our 3D menu book and add handcrafted pizzas, pastas, cold coffee, or warm desserts.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartSheetOpen(false);
                      navigate('/menu');
                    }}
                    className="mt-6 px-6 py-2.5 rounded-lg bg-[#C9A25E] text-[#141210] text-sm font-semibold hover:bg-[#DFBF83] transition-colors whitespace-nowrap"
                  >
                    Explore 3D Menu
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-[#C9A25E]/12">
                    {cart.map((item) => (
                      <li key={item.menuItemId} className="py-3.5 flex items-center gap-3.5">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-14 h-14 rounded-lg object-cover shrink-0 border border-[#C9A25E]/15"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <VegIndicator isVeg={item.isVeg} size="sm" />
                            <h4 className="text-sm font-medium text-[#F5EFE6] truncate">
                              {item.name}
                            </h4>
                          </div>
                          <p className="font-mono text-xs text-[#C8B9A6] tabular-nums mt-0.5">
                            {formatInr(item.priceInr)} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center rounded-lg border border-[#C9A25E]/25 bg-[#241E19]">
                            <button
                              type="button"
                              onClick={() => updateQty(item.menuItemId, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="p-1.5 text-[#C8B9A6] hover:text-[#F5EFE6] transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQty(item.menuItemId, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="p-1.5 text-[#C8B9A6] hover:text-[#F5EFE6] transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="w-16 text-right font-mono text-sm font-medium tabular-nums text-[#F5EFE6]">
                            {formatInr(item.priceInr * item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.menuItemId)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1.5 text-[#9C8B7A] hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Optional Guest Details */}
                  <div className="pt-2 space-y-3 border-t border-[#C9A25E]/15">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#C8B9A6] mb-1">
                          Your Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="e.g. Aarav Kulkarni"
                          className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6] placeholder:text-[#786A5C] focus:border-[#C9A25E] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#C8B9A6] mb-1">
                          Phone (Optional)
                        </label>
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="+91 98..."
                          className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6] placeholder:text-[#786A5C] focus:border-[#C9A25E] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#C8B9A6] mb-1">
                        Kitchen Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={specialNotes}
                        onChange={(e) => setSpecialNotes(e.target.value)}
                        placeholder="Less spicy, extra napkins, serve coffee together..."
                        className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6] placeholder:text-[#786A5C] focus:border-[#C9A25E] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bill Summary */}
                  <div className="rounded-xl border border-[#C9A25E]/15 bg-[#13100E] p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between text-[#C8B9A6]">
                      <span>Subtotal</span>
                      <span className="font-mono tabular-nums">{formatInr(billBreakdown.subtotalInr)}</span>
                    </div>
                    {billBreakdown.gstEnabled && (
                      <div className="flex items-center justify-between text-[#C8B9A6]">
                        <span>
                          GST ({billBreakdown.gstRate}%{' '}
                          {billBreakdown.gstInclusive ? 'included' : 'demo rate'})
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatInr(billBreakdown.gstAmountInr)}
                        </span>
                      </div>
                    )}
                    {billBreakdown.serviceChargeInr > 0 && (
                      <div className="flex items-center justify-between text-[#C8B9A6]">
                        <span>Service Charge ({billBreakdown.serviceChargeRate}%)</span>
                        <span className="font-mono tabular-nums">
                          {formatInr(billBreakdown.serviceChargeInr)}
                        </span>
                      </div>
                    )}
                    {billBreakdown.otherChargeInr > 0 && (
                      <div className="flex items-center justify-between text-[#C8B9A6]">
                        <span>{billBreakdown.otherChargeLabel}</span>
                        <span className="font-mono tabular-nums">
                          {formatInr(billBreakdown.otherChargeInr)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2.5 mt-2 border-t border-[#C9A25E]/15 flex items-center justify-between text-base font-semibold text-[#F5EFE6]">
                      <span>Grand Total</span>
                      <span className="font-mono tabular-nums text-[#DFBF83]">
                        {formatInr(billBreakdown.grandTotalInr)}
                      </span>
                    </div>
                  </div>

                  {orderError && (
                    <div className="rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-200">
                      {orderError}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer Action */}
            {cart.length > 0 && (
              <div className="px-6 py-4 border-t border-[#C9A25E]/15 bg-[#15120F] flex flex-col sm:flex-row gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setCartSheetOpen(false);
                    navigate('/cart');
                  }}
                  className="px-4 py-3 rounded-lg border border-[#C9A25E]/30 text-sm font-medium text-[#E8DEC8] hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  Full Bill Review
                </button>
                {!tableSession ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderError('');
                      setScannerOpen(true);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>SCAN QR CODE TO ORDER</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={placing}
                    onClick={() => void handlePlaceOrder()}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <span>
                      {placing
                        ? 'Placing Order...'
                        : `ORDER NOW · ${formatInr(billBreakdown.grandTotalInr)}`}
                    </span>
                    {!placing && <ArrowRight className="w-4 h-4" />}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onVerified={() => setOrderError('')}
      />
    </>
  );
};
