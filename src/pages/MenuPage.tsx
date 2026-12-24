import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, LayoutList, BellRing, Plus, Minus, AlertTriangle, Loader2, QrCode } from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader.tsx';
import { MenuBook3D } from '../components/MenuBook3D.tsx';
import { MenuErrorBoundary } from '../components/MenuErrorBoundary.tsx';
import { VegIndicator } from '../components/VegIndicator.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { QrScannerModal } from '../components/QrScannerModal.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../shared/billing.ts';

export const MenuPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    categories,
    loadingMenu,
    menuError,
    refreshMenu,
    tableSession,
    tableError,
    validatingTable,
    validateAndLockTable,
    cart,
    addToCart,
    updateQty,
    callStaffForCurrentTable,
  } = useStore();

  const [viewMode, setViewMode] = useState<'book' | 'list'>('book');
  const [activeListCategory, setActiveListCategory] = useState<string>('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const tableParam = searchParams.get('table');
  const tokenParam = searchParams.get('t') || '';

  useEffect(() => {
    if (tableParam) {
      void validateAndLockTable(tableParam, tokenParam);
    }
  }, [tableParam, tokenParam, validateAndLockTable]);

  const getCartQty = (menuItemId: number) =>
    cart.find((c) => c.menuItemId === menuItemId)?.quantity ?? 0;

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col">
      <CustomerHeader />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-6 sm:py-10 pb-28">
        {/* Verified Table Banner (Locked to QR Session) */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#C9A25E]/15 pb-5">
          <div>
            {validatingTable ? (
              <p className="inline-flex items-center gap-2 text-sm text-[#DFBF83]">
                <Loader2 className="w-4 h-4 animate-spin" />
                Verifying your table QR session...
              </p>
            ) : tableError ? (
              <div className="inline-flex items-center gap-2 text-sm text-red-300">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{tableError}</span>
              </div>
            ) : tableSession ? (
              <>
                <p className="text-xs font-medium tracking-[0.18em] text-[#C9A25E]">
                  VERIFIED TABLE SESSION
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F5EFE6] mt-1">
                  Welcome! You are ordering from {tableSession.tableName}
                </h1>
                <p className="text-xs text-[#A99A88] mt-1">
                  {tableSession.zone} · Locked to your scanned QR code
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium tracking-[0.18em] text-[#C9A25E]">
                  DIGITAL MENU EDITION
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#F5EFE6] mt-1">
                  The Pune Vibes Menu Book
                </h1>
                <p className="text-xs text-[#A99A88] mt-1">
                  Browsing mode —{' '}
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="underline text-[#DFBF83] hover:text-[#F5EFE6]"
                  >
                    scan your table QR code
                  </button>{' '}
                  to lock your table and order.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg border border-[#C9A25E]/25 bg-[#1B1714] p-1">
              <button
                type="button"
                onClick={() => setViewMode('book')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'book'
                    ? 'bg-[#C9A25E] text-[#141210]'
                    : 'text-[#C8B9A6] hover:text-[#F5EFE6]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                3D Book
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'list'
                    ? 'bg-[#C9A25E] text-[#141210]'
                    : 'text-[#C8B9A6] hover:text-[#F5EFE6]'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                Quick List
              </button>
            </div>

            {tableSession ? (
              <button
                type="button"
                onClick={() => void callStaffForCurrentTable()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A25E]/35 bg-[#1D1814] text-xs font-medium text-[#DFBF83] hover:bg-[#2A231D] transition-colors whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                Call Staff
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C9A25E]/35 bg-[#1D1814] text-xs font-medium text-[#DFBF83] hover:bg-[#2A231D] transition-colors whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5" />
                Scan QR
              </button>
            )}
          </div>
        </div>

        {/* Content State */}
        {loadingMenu ? (
          <div className="py-24 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-8 h-8 text-[#C9A25E] animate-spin mb-4" />
            <p className="font-serif text-xl text-[#E8DEC8]">Preparing your menu book...</p>
            <p className="text-xs text-[#A99A88] mt-1">Loading live selections from the kitchen.</p>
          </div>
        ) : menuError ? (
          <div className="py-16 max-w-md mx-auto text-center">
            <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-3" />
            <p className="text-base text-red-200">{menuError}</p>
            <button
              type="button"
              onClick={() => void refreshMenu()}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#C9A25E] text-[#141210] text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        ) : viewMode === 'book' ? (
          <MenuErrorBoundary onFallbackToList={() => setViewMode('list')}>
            <MenuBook3D />
          </MenuErrorBoundary>
        ) : (
          /* Quick List Browse View */
          <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveListCategory('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                    activeListCategory === 'all'
                      ? 'bg-[#C9A25E] text-[#141210]'
                      : 'bg-[#211C18] text-[#C8B9A6]'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveListCategory(cat.slug)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                      activeListCategory === cat.slug
                        ? 'bg-[#C9A25E] text-[#141210]'
                        : 'bg-[#211C18] text-[#C8B9A6]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
                  vegOnly
                    ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200'
                    : 'border-[#C9A25E]/25 bg-[#1B1714] text-[#C8B9A6]'
                }`}
              >
                <VegIndicator isVeg size="sm" />
                Veg Only
              </button>
            </div>

            {categories
              .filter((c) => activeListCategory === 'all' || c.slug === activeListCategory)
              .map((cat) => {
                const filteredItems = cat.items.filter((i) => (!vegOnly ? true : i.isVeg));
                if (filteredItems.length === 0) return null;
                return (
                  <section key={cat.id} className="space-y-4">
                    <div className="border-b border-[#C9A25E]/15 pb-2">
                      <h2 className="font-serif text-2xl font-semibold text-[#F5EFE6]">
                        {cat.name}
                      </h2>
                      {cat.subtitle && (
                        <p className="text-xs text-[#A99A88] mt-0.5">{cat.subtitle}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredItems.map((item) => {
                        const qty = getCartQty(item.id);
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl overflow-hidden border border-[#C9A25E]/15 bg-[#1B1714] flex flex-col"
                          >
                            <div className="aspect-[16/10] overflow-hidden relative">
                              <SafeImage
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                              {!item.isAvailable && (
                                <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                                  <span className="text-xs font-semibold tracking-wider text-red-200 border border-red-400/50 px-3 py-1 rounded">
                                    Sold Out
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="p-4 flex-1 flex flex-col">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <VegIndicator isVeg={item.isVeg} size="sm" />
                                  <h3 className="font-serif text-lg font-semibold text-[#F5EFE6] truncate">
                                    {item.name}
                                  </h3>
                                </div>
                                <span className="font-mono text-sm font-semibold tabular-nums text-[#DFBF83] shrink-0">
                                  {formatInr(item.priceInr)}
                                </span>
                              </div>
                              <p className="text-xs text-[#B5A594] leading-relaxed mt-1.5 flex-1">
                                {item.description}
                              </p>
                              <div className="mt-4 pt-3 border-t border-[#C9A25E]/10 flex justify-end">
                                {!item.isAvailable ? (
                                  <span className="text-xs text-red-300">Unavailable</span>
                                ) : qty === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, cat.name)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A25E] text-[#141210] text-xs font-semibold hover:bg-[#DFBF83] transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add to Cart
                                  </button>
                                ) : (
                                  <div className="inline-flex items-center rounded-lg border border-[#C9A25E]/40 bg-[#141210]">
                                    <button
                                      type="button"
                                      onClick={() => updateQty(item.id, -1)}
                                      className="px-3 py-1.5 text-[#F5EFE6] hover:bg-white/5"
                                    >
                                      <Minus className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="w-7 text-center font-mono text-xs font-semibold tabular-nums">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => updateQty(item.id, 1)}
                                      className="px-3 py-1.5 text-[#F5EFE6] hover:bg-white/5"
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
          </div>
        )}
      </main>

      <QrScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
