import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Loader2 } from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader.tsx';
import { formatInr } from '../shared/billing.ts';
import { ORDER_STATUS_LABEL, type OrderDTO } from '../shared/types.ts';

export const OrderConfirmationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const orderParam = searchParams.get('order') || '';
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        if (orderParam) {
          const res = await fetch(`/api/public/orders/${encodeURIComponent(orderParam)}`);
          if (res.ok) {
            const data = await res.json();
            setOrder(data.order);
            return;
          }
        }
        const cached = sessionStorage.getItem('pune_vibes_last_order');
        if (cached) {
          setOrder(JSON.parse(cached) as OrderDTO);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [orderParam]);

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col">
      <CustomerHeader />

      <main className="flex-1 max-w-2xl mx-auto w-full px-5 py-12 sm:py-16">
        {loading ? (
          <div className="py-20 flex flex-col items-center">
            <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E] mb-3" />
            <p className="text-sm text-[#C8B9A6]">Loading your receipt...</p>
          </div>
        ) : !order ? (
          <div className="rounded-2xl border border-[#C9A25E]/20 bg-[#1B1714] p-10 text-center">
            <h1 className="font-serif text-2xl">No recent order found</h1>
            <Link
              to="/menu"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210]"
            >
              Return to 3D Menu
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#C9A25E]/30 bg-[#1B1714] p-7 sm:p-10 shadow-2xl">
            <div className="text-center pb-6 border-b border-[#C9A25E]/15">
              <CheckCircle2 className="w-12 h-12 text-[#C9A25E] mx-auto mb-4" strokeWidth={1.6} />
              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Your order has been successfully placed!
              </h1>
              <p className="text-sm text-[#C8B9A6] mt-2">
                {ORDER_STATUS_LABEL[order.status]}
              </p>
            </div>

            <div className="py-5 grid grid-cols-2 sm:grid-cols-3 gap-4 border-b border-[#C9A25E]/15 text-sm">
              <div>
                <p className="text-xs text-[#A99A88]">Order ID</p>
                <p className="font-mono font-semibold text-[#DFBF83] mt-0.5">{order.orderCode}</p>
              </div>
              <div>
                <p className="text-xs text-[#A99A88]">Table</p>
                <p className="font-semibold text-[#F5EFE6] mt-0.5">Table {order.tableCode}</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs text-[#A99A88]">Placed At</p>
                <p className="font-mono text-xs text-[#F5EFE6] mt-1">
                  {new Date(order.createdAt).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>

            <ul className="py-4 divide-y divide-[#C9A25E]/10 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="py-2 flex items-center justify-between gap-3">
                  <span className="text-[#E8DEC8]">
                    {item.itemName}{' '}
                    <span className="text-[#A99A88] font-mono text-xs">× {item.quantity}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[#F5EFE6]">
                    {formatInr(item.lineTotalInr)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-[#C9A25E]/15 space-y-1.5 text-sm">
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
              {order.serviceChargeInr > 0 && (
                <div className="flex justify-between text-[#A99A88]">
                  <span>Service Charge</span>
                  <span className="font-mono tabular-nums">{formatInr(order.serviceChargeInr)}</span>
                </div>
              )}
              <div className="pt-2 flex justify-between text-base font-semibold text-[#F5EFE6]">
                <span>Total Amount</span>
                <span className="font-mono tabular-nums text-[#DFBF83]">
                  {formatInr(order.grandTotalInr)}
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                to={`/order-tracking/${encodeURIComponent(order.orderCode)}`}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3.5 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors"
              >
                Track Order Live
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/menu"
                className="inline-flex items-center justify-center rounded-lg border border-[#C9A25E]/30 px-5 py-3.5 text-sm font-medium text-[#E8DEC8] hover:bg-white/5 transition-colors"
              >
                Order More Items
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
