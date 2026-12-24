import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, QrCode, BellRing, Clock } from 'lucide-react';
import { CustomerHeader } from '../components/CustomerHeader.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { resolveAssetUrl } from '../shared/assetUrl.ts';

const HERO_IMG = resolveAssetUrl('/src/assets/images/cafe_hero_banner_1798120798060.jpg');
const PIZZA_IMG = resolveAssetUrl('/src/assets/images/artisan_pizza_spread_1798120796933.jpg');
const BURGER_IMG = resolveAssetUrl('/src/assets/images/gourmet_burger_sandwich_1798120799224.jpg');
const COFFEE_IMG = resolveAssetUrl('/src/assets/images/cold_coffee_shakes_1798120799092.jpg');

export const HomePage: React.FC = () => {
  const { settings } = useStore();

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col">
      <CustomerHeader />

      {/* Section 1: Dramatic Full-Bleed Cafe Hero */}
      <section className="relative overflow-hidden border-b border-[#C9A25E]/15">
        <div className="absolute inset-0">
          <SafeImage
            src={HERO_IMG}
            alt="Pune Vibes specialty cafe lounge with warm golden lighting"
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#100E0C]/95 via-[#141210]/78 to-[#141210]/35" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141210] via-transparent to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.22em] text-[#DFBF83] mb-4">
              {settings?.address?.split(',')[1]?.trim() || 'KOREGAON PARK'} · PUNE
            </p>
            <h1 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] font-bold leading-[1.08] tracking-[0.01em] text-[#FAF7F2]">
              Good Food. Great Vibes.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#D6C7B5] leading-relaxed max-w-xl">
              Step into Pune’s signature lounge cafe. Flip through our tactile 3D digital menu book, order directly from your table, and watch every dish crafted fresh in real time.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/menu"
                className="inline-flex items-center gap-2.5 rounded-lg bg-[#C9A25E] px-6 py-3.5 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                Explore Our Menu
              </Link>
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 rounded-lg border border-[#C9A25E]/40 bg-[#1A1613]/70 backdrop-blur-sm px-6 py-3.5 text-sm font-medium text-[#F5EFE6] hover:border-[#C9A25E] transition-colors whitespace-nowrap"
              >
                View Menu
                <ArrowRight className="w-4 h-4 text-[#C9A25E]" />
              </Link>
            </div>

            <div className="mt-10 pt-6 border-t border-[#C9A25E]/20 flex flex-wrap items-center gap-6 text-xs text-[#C8B9A6]">
              <span>Scan. Order. Enjoy the Vibes.</span>
              <span aria-hidden="true">·</span>
              <span>Interactive 3D Menu Book</span>
              <span aria-hidden="true">·</span>
              <span>Real-Time Kitchen Tracking</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: How Smart QR Ordering Works */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-[#C9A25E] mb-2">
              HOW IT WORKS
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
              Dine Without Waiting
            </h2>
          </div>
          <p className="text-sm text-[#A99A88] max-w-sm">
            Every table at {settings?.restaurantName || 'Pune Vibes'} carries its own encrypted QR code connected live to our kitchen.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#C9A25E]/15 pt-8">
          {[
            {
              icon: QrCode,
              step: '01',
              title: 'Scan Your Table QR',
              body: 'Open your camera on the table tent to lock your verified table number directly into your ordering session.',
            },
            {
              icon: BookOpen,
              step: '02',
              title: 'Flip the 3D Menu Book',
              body: 'Turn pages through wood-fired pizzas, brioche burgers, creamy pastas, cold coffee, and molten desserts.',
            },
            {
              icon: Clock,
              step: '03',
              title: 'Track Every Minute Live',
              body: 'Receive instant approval, preparation countdown updates, and an alert the moment your order is ready.',
            },
          ].map((card) => (
            <div
              key={card.step}
              className="rounded-xl border border-[#C9A25E]/15 bg-[#1B1714] p-6 flex flex-col"
            >
              <div className="flex items-center justify-between mb-5">
                <card.icon className="w-5 h-5 text-[#C9A25E]" strokeWidth={1.6} />
                <span className="font-mono text-xs text-[#A99A88]">{card.step}</span>
              </div>
              <h3 className="font-serif text-xl font-semibold text-[#F5EFE6] mb-2">
                {card.title}
              </h3>
              <p className="text-sm text-[#BFB09E] leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Signature Culinary Highlights */}
      <section className="border-y border-[#C9A25E]/12 bg-[#100E0C]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
          <div className="flex items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] text-[#C9A25E] mb-2">
                SIGNATURE SPREAD
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#F5EFE6]">
                Crafted Inside Our Kitchen
              </h2>
            </div>
            <Link
              to="/menu"
              className="text-sm font-medium text-[#DFBF83] hover:text-[#F5EFE6] transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
            >
              Open Full Book <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Wood-Fired Pizzas',
                caption: 'Paneer Tikka, Cheese Burst & Classic Margherita',
                img: PIZZA_IMG,
              },
              {
                title: 'Brioche Burgers & Fries',
                caption: 'Double Cheese, Crispy Paneer & Peri Peri',
                img: BURGER_IMG,
              },
              {
                title: 'House Cold Coffee & Shakes',
                caption: 'Thick Espresso Crema & Oreo Gelato Shakes',
                img: COFFEE_IMG,
              },
            ].map((item) => (
              <Link
                key={item.title}
                to="/menu"
                className="group rounded-xl overflow-hidden border border-[#C9A25E]/15 bg-[#1B1714] transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={item.img}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#A99A88] mt-1">{item.caption}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet dine-in QR note — QR codes are strictly private to Admin Account Center */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 w-full">
        <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#1B1714] px-6 py-8 sm:px-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-[#C9A25E] mb-1.5">
              DINE-IN ORDERING
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#F5EFE6]">
              Ready to Order at Your Table?
            </h2>
            <p className="text-sm text-[#A99A88] mt-1">
              Scan the private QR card placed on your cafe table to automatically lock your table number and send orders live to our kitchen.
            </p>
          </div>
          <Link
            to="/menu"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-4 h-4" />
            Browse 3D Menu
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#C9A25E]/15 bg-[#100E0C] py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-serif text-lg font-bold tracking-[0.06em] text-[#F5EFE6]">
              {settings?.restaurantName || 'PUNE VIBES'}
            </p>
            <p className="text-xs text-[#A99A88] mt-1">
              {settings?.address || 'Lane 6, Koregaon Park, Pune'} · {settings?.contactNumber}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#C8B9A6]">
            <Link to="/menu" className="hover:text-[#DFBF83] transition-colors">
              3D Digital Menu
            </Link>
            <Link to="/cart" className="hover:text-[#DFBF83] transition-colors">
              Order Bag
            </Link>
            <Link to="/admin/login" className="hover:text-[#DFBF83] transition-colors">
              Admin Dashboard
            </Link>
            <span className="inline-flex items-center gap-1.5 text-[#A99A88]">
              <BellRing className="w-3.5 h-3.5 text-[#C9A25E]" />
              {settings?.tagline || 'Scan. Order. Enjoy the Vibes.'}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
