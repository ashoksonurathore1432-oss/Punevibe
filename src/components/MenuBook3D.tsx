import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  BellRing,
  ShoppingBag,
  BookOpen,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../shared/billing.ts';
import type { MenuCategoryDTO, MenuItemDTO } from '../shared/types.ts';
import { VegIndicator } from './VegIndicator.tsx';
import { SafeImage } from './SafeImage.tsx';
import { resolveAssetUrl } from '../shared/assetUrl.ts';

interface BookPage {
  key: string;
  pageNumber: number;
  kind: 'welcome' | 'category' | 'closing';
  title: string;
  subtitle?: string;
  heroImageUrl?: string;
  category?: MenuCategoryDTO;
}

const COVER_IMAGE = resolveAssetUrl('/src/assets/images/cafe_hero_banner_1798120798060.jpg');

const CoffeeCrestSvg: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <circle cx="32" cy="32" r="29" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.65" />
    <circle cx="32" cy="32" r="24" stroke="currentColor" strokeWidth="0.7" strokeDasharray="2 3" strokeOpacity="0.5" />
    <path
      d="M21 30h18v10a9 9 0 0 1-9 9h0a9 9 0 0 1-9-9V30Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path d="M39 33h3a4 4 0 0 1 0 8h-3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M18 49h24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path
      d="M26 24c0-2.5 2-2.5 2-5M31 23c0-2.5 2-2.5 2-5M36 24c0-2.5 2-2.5 2-5"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

export const MenuBook3D: React.FC = () => {
  const {
    settings,
    categories,
    cart,
    addToCart,
    updateQty,
    setCartSheetOpen,
    tableSession,
    callStaffForCurrentTable,
  } = useStore();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(true);
  // Desktop spread leaf index: 0 means showing Pages 1 & 2, 1 means Pages 3 & 4, etc.
  const [flippedLeaves, setFlippedLeaves] = useState(0);
  // Mobile single-page index: 0 means Cover, 1 means Page 1, 2 means Page 2, etc.
  const [mobilePageIdx, setMobilePageIdx] = useState(1);
  const [mobileFlipDir, setMobileFlipDir] = useState<'next' | 'prev'>('next');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const pages = useMemo<BookPage[]>(() => {
    const list: BookPage[] = [
      {
        key: 'welcome',
        pageNumber: 1,
        kind: 'welcome',
        title: settings?.restaurantName || 'PUNE VIBES',
        subtitle: settings?.tagline || 'Good Food. Great Vibes.',
        heroImageUrl: COVER_IMAGE,
      },
    ];

    categories.forEach((cat, idx) => {
      list.push({
        key: cat.slug,
        pageNumber: idx + 2,
        kind: 'category',
        title: cat.name,
        subtitle: cat.subtitle,
        heroImageUrl: cat.heroImageUrl,
        category: cat,
      });
    });

    list.push({
      key: 'closing',
      pageNumber: list.length + 1,
      kind: 'closing',
      title: 'Thank You',
      subtitle: 'Crafted fresh to order for your table.',
      heroImageUrl: COVER_IMAGE,
    });

    // Ensure even number of interior pages so every desktop leaf has a front and back face
    if (list.length % 2 !== 0) {
      list.push({
        key: 'colophon',
        pageNumber: list.length + 1,
        kind: 'closing',
        title: 'Chef’s Note',
        subtitle: 'Scan. Order. Enjoy the Vibes.',
        heroImageUrl: COVER_IMAGE,
      });
    }

    return list;
  }, [categories, settings]);

  // Build physical 2-sided leaves for desktop spread flipping
  // Each leaf holds [frontPage (right side when unflipped), backPage (left side when flipped)]
  // Wait: the left-most static page is Page 1, Leaf 0 front = Page 2, Leaf 0 back = Page 3, Leaf 1 front = Page 4, Leaf 1 back = Page 5...
  const leafPairs = useMemo(() => {
    const pairs: Array<{ front: BookPage; back: BookPage }> = [];
    // Index 0 (Page 1) sits permanently on inside-left base; final page sits on inside-right base
    for (let i = 1; i < pages.length - 1; i += 2) {
      pairs.push({
        front: pages[i],
        back: pages[i + 1],
      });
    }
    return pairs;
  }, [pages]);

  const maxLeaves = leafPairs.length;

  const goNext = () => {
    if (isDesktop) {
      if (!coverOpen) {
        setCoverOpen(true);
        return;
      }
      setFlippedLeaves((prev) => Math.min(maxLeaves, prev + 1));
    } else {
      setMobileFlipDir('next');
      setMobilePageIdx((prev) => Math.min(pages.length, prev + 1));
    }
  };

  const goPrev = () => {
    if (isDesktop) {
      if (flippedLeaves > 0) {
        setFlippedLeaves((prev) => prev - 1);
      } else {
        setCoverOpen(false);
      }
    } else {
      setMobileFlipDir('prev');
      setMobilePageIdx((prev) => Math.max(0, prev - 1));
    }
  };

  const jumpToPage = (pageNumber: number) => {
    if (pageNumber <= 0) {
      setCoverOpen(false);
      setFlippedLeaves(0);
      setMobilePageIdx(0);
      return;
    }
    setCoverOpen(true);
    setMobileFlipDir(pageNumber >= mobilePageIdx ? 'next' : 'prev');
    setMobilePageIdx(pageNumber);

    // On desktop: Page 1 & 2 => flippedLeaves 0; Page 3 & 4 => flippedLeaves 1; Page 5 & 6 => flippedLeaves 2; Page 7 & 8 => flippedLeaves 3
    const targetLeaf = Math.floor((pageNumber - 1) / 2);
    setFlippedLeaves(Math.max(0, Math.min(maxLeaves, targetLeaf)));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  const getCartQty = (menuItemId: number) =>
    cart.find((c) => c.menuItemId === menuItemId)?.quantity ?? 0;

  const renderMenuItemRow = (item: MenuItemDTO, categoryName: string) => {
    const qty = getCartQty(item.id);
    return (
      <div
        key={item.id}
        className="group flex items-start gap-3 py-2.5 border-b border-[#5C4033]/14 last:border-b-0"
      >
        <SafeImage
          src={item.imageUrl}
          alt={item.name}
          fallbackTitle={item.name}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover shrink-0 border border-[#5C4033]/20 shadow-sm"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <VegIndicator isVeg={item.isVeg} size="sm" lightSurface />
              <h4 className="font-serif text-[15px] font-semibold text-[#1C1714] leading-snug truncate">
                {item.name}
              </h4>
            </div>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#5C4033] shrink-0">
              {formatInr(item.priceInr)}
            </span>
          </div>
          <p className="text-[12px] text-[#5C4033]/85 leading-relaxed mt-0.5 line-clamp-2">
            {item.description}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            {!item.isAvailable ? (
              <span className="text-[11px] font-semibold text-red-800 tracking-wide">
                Currently Sold Out
              </span>
            ) : (
              <span className="text-[11px] text-[#755342]/80">
                Freshly prepared
              </span>
            )}

            {item.isAvailable && (
              qty === 0 ? (
                <button
                  type="button"
                  onClick={() => addToCart(item, categoryName)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#1C1714] text-[#F5EFE6] text-[11px] font-semibold hover:bg-[#5C4033] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add to Cart
                </button>
              ) : (
                <div className="inline-flex items-center rounded-md border border-[#5C4033]/35 bg-[#FAF7F2] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => updateQty(item.id, -1)}
                    aria-label={`Remove one ${item.name}`}
                    className="px-2 py-1 text-[#1C1714] hover:bg-[#E8DEC8] transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-6 text-center font-mono text-[11px] font-semibold tabular-nums text-[#1C1714]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(item.id, 1)}
                    aria-label={`Add one more ${item.name}`}
                    className="px-2 py-1 text-[#1C1714] hover:bg-[#E8DEC8] transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPageContent = (page: BookPage, side: 'left' | 'right' | 'single') => {
    const paddingClass =
      side === 'left'
        ? 'pl-6 pr-8 sm:pl-8 sm:pr-9'
        : side === 'right'
          ? 'pl-8 pr-6 sm:pl-9 sm:pr-8'
          : 'px-5 sm:px-7';

    if (page.kind === 'welcome') {
      return (
        <div
          className={`paper-texture relative h-full w-full flex flex-col justify-between py-6 sm:py-8 ${paddingClass} text-[#1C1714] overflow-y-auto menu-scroll`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.14em] text-[#755342]">
            <span>EST. KOREGAON PARK</span>
            <span className="font-mono">0{page.pageNumber}</span>
          </div>

          <div className="my-auto flex flex-col items-center text-center py-4">
            <CoffeeCrestSvg className="w-12 h-12 text-[#5C4033] mb-3" />
            <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-[0.04em] text-[#1C1714]">
              {settings?.restaurantName || 'PUNE VIBES'}
            </h2>
            <p className="mt-2 font-serif italic text-base sm:text-lg text-[#5C4033]">
              Good Food. Great Vibes.
            </p>

            <div className="w-16 h-px bg-[#C9A25E] my-5" />

            <div className="w-full max-w-xs aspect-[16/10] rounded-lg overflow-hidden border border-[#5C4033]/20 shadow-md mb-5">
              <SafeImage
                src={COVER_IMAGE}
                alt="Pune Vibes specialty cafe lounge"
                className="w-full h-full object-cover"
              />
            </div>

            {tableSession ? (
              <div className="text-xs font-medium text-[#1C1714] border-y border-[#5C4033]/20 py-2 px-4">
                Welcome! Ordering from <strong>{tableSession.tableName}</strong> · {tableSession.zone}
              </div>
            ) : (
              <div className="text-xs text-[#5C4033] max-w-xs leading-relaxed">
                Flip through our handcrafted cafe menu. Tap any item to add it straight to your table tray.
              </div>
            )}

            <ol className="mt-5 grid grid-cols-3 gap-2 w-full max-w-xs text-center text-[11px] text-[#5C4033]">
              <li>
                <span className="block font-serif text-sm font-semibold text-[#1C1714]">01</span>
                Flip Pages
              </li>
              <li>
                <span className="block font-serif text-sm font-semibold text-[#1C1714]">02</span>
                Add Dishes
              </li>
              <li>
                <span className="block font-serif text-sm font-semibold text-[#1C1714]">03</span>
                Live Track
              </li>
            </ol>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#755342] border-t border-[#5C4033]/15 pt-3">
            <span>{settings?.tagline || 'Scan. Order. Enjoy the Vibes.'}</span>
            <button
              type="button"
              onClick={goNext}
              className="font-semibold text-[#1C1714] hover:text-[#5C4033] inline-flex items-center gap-0.5"
            >
              Turn Page <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      );
    }

    if (page.kind === 'closing') {
      return (
        <div
          className={`paper-texture relative h-full w-full flex flex-col justify-between py-6 sm:py-8 ${paddingClass} text-[#1C1714] overflow-y-auto menu-scroll`}
        >
          <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.14em] text-[#755342]">
            <span>PUNE VIBES CAFE</span>
            <span className="font-mono">{String(page.pageNumber).padStart(2, '0')}</span>
          </div>

          <div className="my-auto text-center max-w-xs mx-auto space-y-4">
            <CoffeeCrestSvg className="w-11 h-11 text-[#5C4033] mx-auto" />
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#1C1714]">
              {page.title}
            </h3>
            <p className="text-sm text-[#5C4033] leading-relaxed">
              Every dish is prepared fresh when your order reaches our kitchen. Need water, cutlery, or a recommendation?
            </p>
            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setCartSheetOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1714] px-4 py-2.5 text-sm font-semibold text-[#F5EFE6] hover:bg-[#5C4033] transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#DFBF83]" />
                Review Your Cart
              </button>
              <button
                type="button"
                onClick={() => void callStaffForCurrentTable()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#5C4033]/35 px-4 py-2.5 text-sm font-medium text-[#1C1714] hover:bg-[#E8DEC8] transition-colors"
              >
                <BellRing className="w-4 h-4 text-[#5C4033]" />
                Call Staff to Table
              </button>
            </div>
            <div className="pt-4 border-t border-[#5C4033]/15 text-xs text-[#755342] space-y-1">
              <p>{settings?.address}</p>
              <p>{settings?.contactNumber}</p>
            </div>
          </div>

          <div className="text-center text-[11px] text-[#755342]">
            {settings?.gstEnabled
              ? `Note: ${settings.gstRate}% GST (${settings.gstInclusive ? 'inclusive' : 'demo rate'}) applied at checkout.`
              : 'Prices shown in Indian Rupees (INR).'}
          </div>
        </div>
      );
    }

    const cat = page.category!;
    return (
      <div
        className={`paper-texture relative h-full w-full flex flex-col py-5 sm:py-6 ${paddingClass} text-[#1C1714]`}
      >
        {/* Page Header */}
        <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.12em] text-[#755342] pb-2 shrink-0">
          <span className="truncate">
            CHAPTER {String(page.pageNumber - 1).padStart(2, '0')}
          </span>
          <span className="font-mono">{String(page.pageNumber).padStart(2, '0')}</span>
        </div>

        {/* Category Hero Strip */}
        <div className="relative h-24 sm:h-28 rounded-lg overflow-hidden border border-[#5C4033]/20 mb-3 shrink-0 shadow-sm">
          <SafeImage
            src={page.heroImageUrl}
            alt={page.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end p-3">
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FAF7F2] leading-tight">
              {page.title}
            </h3>
            {page.subtitle && (
              <p className="text-[11px] text-[#E8DEC8]/90 truncate mt-0.5">{page.subtitle}</p>
            )}
          </div>
        </div>

        {/* Menu Items List */}
        <div className="flex-1 overflow-y-auto menu-scroll pr-1">
          {cat.items.length === 0 ? (
            <p className="text-sm text-[#755342] py-8 text-center">
              Items for this chapter are being updated by the kitchen.
            </p>
          ) : (
            cat.items.map((item) => renderMenuItemRow(item, cat.name))
          )}
        </div>

        {/* Page Footer */}
        <div className="pt-2.5 mt-2 border-t border-[#5C4033]/15 flex items-center justify-between text-[11px] text-[#755342] shrink-0">
          <span>{cat.items.length} curated selections</span>
          <span className="font-mono">{settings?.currency || 'INR'}</span>
        </div>
      </div>
    );
  };

  const activeCategoryNumber = isDesktop
    ? coverOpen
      ? flippedLeaves * 2 + 1
      : 0
    : mobilePageIdx;

  const containerClass = isFullscreen
    ? 'fixed inset-0 z-50 bg-[#100E0C] flex flex-col p-3 sm:p-6 overflow-y-auto'
    : 'relative w-full';

  return (
    <div className={containerClass}>
      {/* Category Navigation Bar & Fullscreen Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          <button
            type="button"
            onClick={() => jumpToPage(0)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeCategoryNumber === 0
                ? 'bg-[#C9A25E] text-[#141210]'
                : 'bg-[#211C18] text-[#C8B9A6] hover:text-[#F5EFE6]'
            }`}
          >
            Cover
          </button>
          <button
            type="button"
            onClick={() => jumpToPage(1)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeCategoryNumber === 1
                ? 'bg-[#C9A25E] text-[#141210]'
                : 'bg-[#211C18] text-[#C8B9A6] hover:text-[#F5EFE6]'
            }`}
          >
            Welcome
          </button>
          {categories.map((cat, idx) => {
            const targetPg = idx + 2;
            const isSelected = isDesktop
              ? coverOpen &&
                (flippedLeaves * 2 + 1 === targetPg || flippedLeaves * 2 + 2 === targetPg)
              : mobilePageIdx === targetPg;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => jumpToPage(targetPg)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-[#C9A25E] text-[#141210]'
                    : 'bg-[#211C18] text-[#C8B9A6] hover:text-[#F5EFE6]'
                }`}
              >
                {cat.name.replace(' Collection', '')}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#C9A25E]/30 bg-[#1D1814] text-xs font-medium text-[#E8DEC8] hover:border-[#C9A25E] transition-colors whitespace-nowrap shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 text-[#C9A25E]" />
              Exit Full Screen
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 text-[#C9A25E]" />
              Full Screen
            </>
          )}
        </button>
      </div>

      {/* ======================================================== */}
      {/* DESKTOP 3D HARDCOVER TWO-PAGE SPREAD FLIPBOOK            */}
      {/* ======================================================== */}
      {isDesktop ? (
        <div className="flex flex-col items-center justify-center flex-1">
          <div className="book-stage relative w-full max-w-[1140px] h-[640px] flex items-center justify-center mx-auto">
            {!coverOpen ? (
              /* Closed Realistic Hardcover Book */
              <div
                onClick={() => setCoverOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setCoverOpen(true);
                }}
                className="leather-cover relative w-[520px] h-[620px] rounded-r-2xl rounded-l-sm border border-[#C9A25E]/35 shadow-[0_32px_90px_rgba(0,0,0,0.75),inset_12px_0_24px_rgba(0,0,0,0.6)] flex flex-col items-center justify-between p-12 text-center cursor-pointer transition-transform duration-500 hover:-translate-y-1 hover:rotate-y-2"
              >
                {/* Stitched spine ridge */}
                <div className="absolute left-5 top-0 bottom-0 w-px bg-[#C9A25E]/25" />
                <div className="absolute left-6 top-0 bottom-0 w-px bg-black/40" />
                {/* Stacked cream page block on right edge */}
                <div
                  className="absolute -right-2.5 top-2 bottom-2 w-2.5 rounded-r-sm border-y border-r border-[#C9A25E]/25"
                  style={{
                    background:
                      'repeating-linear-gradient(to right, #EFE6D6 0px, #DFD1BA 1.5px, #F5EFE6 3px)',
                  }}
                />
                {/* Embossed brass frame */}
                <div className="w-full h-full border border-[#C9A25E]/30 rounded-lg flex flex-col items-center justify-between p-8">
                  <span className="text-[11px] tracking-[0.28em] text-[#C9A25E]/85 font-medium">
                    KOREGAON PARK · PUNE
                  </span>

                  <div className="flex flex-col items-center">
                    <CoffeeCrestSvg className="w-16 h-16 text-[#C9A25E] mb-5" />
                    <h2 className="font-serif text-5xl font-bold tracking-[0.06em] text-[#F5EFE6]">
                      {settings?.restaurantName || 'PUNE VIBES'}
                    </h2>
                    <p className="mt-3 font-serif italic text-lg text-[#DFBF83]">
                      Good Food. Great Vibes.
                    </p>
                    <div className="w-16 h-px bg-[#C9A25E]/60 my-6" />
                    <p className="text-xs tracking-[0.16em] text-[#C8B9A6]">
                      DIGITAL MENU EDITION
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C9A25E] text-[#141210] text-sm font-semibold hover:bg-[#DFBF83] transition-colors">
                    <BookOpen className="w-4 h-4" />
                    Open Menu Book
                  </span>
                </div>
              </div>
            ) : (
              /* Open 2-Page Physical Book Spread */
              <div className="relative w-full h-[630px] rounded-xl shadow-[0_36px_100px_rgba(0,0,0,0.75)] flex">
                {/* Hardcover backing rim */}
                <div className="absolute -inset-2.5 leather-cover rounded-2xl border border-[#C9A25E]/30 shadow-2xl pointer-events-none" />
                {/* Left stacked paper thickness */}
                <div
                  className="absolute -left-1.5 top-2 bottom-2 w-2 rounded-l-sm pointer-events-none"
                  style={{
                    background:
                      'repeating-linear-gradient(to right, #DFD1BA 0px, #F5EFE6 2px)',
                  }}
                />
                {/* Right stacked paper thickness */}
                <div
                  className="absolute -right-1.5 top-2 bottom-2 w-2 rounded-r-sm pointer-events-none"
                  style={{
                    background:
                      'repeating-linear-gradient(to right, #F5EFE6 0px, #DFD1BA 2px)',
                  }}
                />

                {/* Static Base Left Page (Page 1: Welcome) */}
                <div className="relative w-1/2 h-full rounded-l-lg overflow-hidden z-0">
                  {renderPageContent(pages[0], 'left')}
                  <div className="absolute inset-y-0 right-0 w-10 pointer-events-none bg-gradient-to-l from-black/22 to-transparent" />
                </div>

                {/* Static Base Right Page (Final Closing Page) */}
                <div className="relative w-1/2 h-full rounded-r-lg overflow-hidden z-0">
                  {renderPageContent(pages[pages.length - 1], 'right')}
                  <div className="absolute inset-y-0 left-0 w-10 pointer-events-none bg-gradient-to-r from-black/22 to-transparent" />
                </div>

                {/* Flippable 3D Double-Sided Paper Leaves */}
                {leafPairs.map((leaf, idx) => {
                  const isFlipped = idx < flippedLeaves;
                  // Natural z-index layering: unflipped stack counts down from right, flipped stack counts up from left
                  const zIndex = isFlipped ? 10 + idx : 10 + (leafPairs.length - idx);
                  return (
                    <div
                      key={`${leaf.front.key}-${leaf.back.key}`}
                      style={{
                        zIndex,
                        transform: isFlipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                      }}
                      className="book-sheet absolute top-0 right-0 w-1/2 h-full"
                    >
                      {/* Front face (Right side page when unflipped) */}
                      <div className="book-sheet-face absolute inset-0 rounded-r-lg overflow-hidden shadow-[-2px_0_14px_rgba(0,0,0,0.18)]">
                        {renderPageContent(leaf.front, 'right')}
                        <div className="absolute inset-y-0 left-0 w-9 pointer-events-none bg-gradient-to-r from-black/20 via-black/5 to-transparent" />
                      </div>

                      {/* Back face (Left side page when flipped) */}
                      <div className="book-sheet-face book-sheet-back absolute inset-0 rounded-l-lg overflow-hidden shadow-[2px_0_14px_rgba(0,0,0,0.18)]">
                        {renderPageContent(leaf.back, 'left')}
                        <div className="absolute inset-y-0 right-0 w-9 pointer-events-none bg-gradient-to-l from-black/20 via-black/5 to-transparent" />
                      </div>
                    </div>
                  );
                })}

                {/* Center Spine Crease Shadow */}
                <div className="book-spine-shadow absolute inset-y-0 left-1/2 -translate-x-1/2 w-12 pointer-events-none z-40" />
              </div>
            )}
          </div>

          {/* Desktop Page Turn Controls */}
          <div className="mt-6 flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={goPrev}
              disabled={!coverOpen}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#C9A25E]/35 bg-[#1D1814] text-sm font-medium text-[#F5EFE6] hover:border-[#C9A25E] hover:bg-[#29221C] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-[#C9A25E]" />
              Previous Page
            </button>

            <span className="font-mono text-xs text-[#C8B9A6] tabular-nums min-w-[140px] text-center">
              {!coverOpen
                ? 'Closed Cover'
                : `Pages ${Math.min(pages.length, flippedLeaves * 2 + 1)}–${Math.min(
                    pages.length,
                    flippedLeaves * 2 + 2,
                  )} of ${pages.length}`}
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={coverOpen && flippedLeaves >= maxLeaves}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A25E] text-[#141210] text-sm font-semibold hover:bg-[#DFBF83] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
            >
              {coverOpen ? 'Next Page' : 'Open Book'}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* ======================================================== */
        /* MOBILE & TABLET TOUCH-SWIPEABLE 3D SINGLE-PAGE BOOK      */
        /* ======================================================== */
        <div
          className="flex flex-col flex-1"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="relative rounded-2xl overflow-hidden border border-[#C9A25E]/30 shadow-[0_24px_60px_rgba(0,0,0,0.65)] min-h-[540px] max-h-[76vh] flex flex-col">
            {mobilePageIdx === 0 ? (
              <div
                key="mobile-cover"
                onClick={goNext}
                className="leather-cover flex-1 flex flex-col items-center justify-between p-8 text-center animate-page-prev"
              >
                <span className="text-[11px] tracking-[0.25em] text-[#C9A25E]">
                  KOREGAON PARK · PUNE
                </span>
                <div className="flex flex-col items-center">
                  <CoffeeCrestSvg className="w-14 h-14 text-[#C9A25E] mb-4" />
                  <h2 className="font-serif text-4xl font-bold text-[#F5EFE6]">
                    {settings?.restaurantName || 'PUNE VIBES'}
                  </h2>
                  <p className="mt-2 font-serif italic text-base text-[#DFBF83]">
                    Good Food. Great Vibes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNext();
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#C9A25E] text-[#141210] text-sm font-semibold"
                >
                  <BookOpen className="w-4 h-4" />
                  Tap or Swipe to Open
                </button>
              </div>
            ) : (
              <div
                key={pages[mobilePageIdx - 1]?.key || mobilePageIdx}
                className={`flex-1 flex flex-col overflow-hidden ${
                  mobileFlipDir === 'next' ? 'animate-page-next' : 'animate-page-prev'
                }`}
              >
                {renderPageContent(
                  pages[Math.min(pages.length - 1, Math.max(0, mobilePageIdx - 1))],
                  'single',
                )}
              </div>
            )}
          </div>

          {/* Mobile Page Controls */}
          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              disabled={mobilePageIdx <= 0}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-[#C9A25E]/30 bg-[#1D1814] text-xs font-medium text-[#F5EFE6] disabled:opacity-35"
            >
              <ChevronLeft className="w-4 h-4 text-[#C9A25E]" />
              Prev
            </button>
            <span className="font-mono text-xs text-[#C8B9A6] tabular-nums shrink-0 px-2">
              {mobilePageIdx === 0 ? 'Cover' : `${mobilePageIdx} / ${pages.length}`}
            </span>
            <button
              type="button"
              onClick={goNext}
              disabled={mobilePageIdx >= pages.length}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#C9A25E] text-[#141210] text-xs font-semibold disabled:opacity-35"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
