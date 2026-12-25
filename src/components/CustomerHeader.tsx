import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../context/StoreContext.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const CustomerHeader: React.FC = () => {
  const { pathname } = useLocation();
  const { settings, cartCount, setCartSheetOpen } = useStore();
  const brandName = settings?.restaurantName || 'PUNE VIBES';

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors pb-0.5 ${
      active
        ? 'text-[#DFBF83] border-b border-[#C9A25E]'
        : 'text-[#D6C7B5] hover:text-[#F5EFE6]'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#C9A25E]/15 bg-[#141210]/90 backdrop-blur-md no-print">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-serif text-xl font-bold tracking-[0.06em] text-[#F5EFE6] whitespace-nowrap shrink-0"
        >
          {brandName}
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7">
          <Link to="/" className={navLinkClass(pathname === '/')}>
            Home
          </Link>
          <Link to="/menu" className={navLinkClass(pathname.startsWith('/menu'))}>
            3D Menu
          </Link>
          <Link to="/cart" className={navLinkClass(pathname.startsWith('/cart'))}>
            Order Bag
          </Link>
          <Link to="/admin/login" className={navLinkClass(pathname.startsWith('/admin'))}>
            Admin
          </Link>
        </nav>

        {/* Zone 3: Install App & View Cart actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setCartSheetOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#C9A25E] text-[#141210] text-xs font-semibold hover:bg-[#DFBF83] transition-colors whitespace-nowrap shrink-0"
          >
            {cartCount > 0 ? `View Cart (${cartCount})` : 'View Cart'}
          </button>
        </div>
      </div>
    </header>
  );
};
