import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { calculateBill, type BillBreakdown } from '../shared/billing.ts';
import { DEFAULT_MENU_CATEGORIES } from '../shared/defaultMenu.ts';
import type {
  CartItem,
  MenuCategoryDTO,
  MenuItemDTO,
  RestaurantSettingsDTO,
} from '../shared/types.ts';

interface TableSession {
  id: number;
  tableCode: string;
  tableName: string;
  zone: string;
  seatingCapacity: number;
  qrToken: string;
}

interface ToastMessage {
  id: string;
  text: string;
  subtext?: string;
  tone?: 'gold' | 'error' | 'success';
}

interface StoreContextValue {
  settings: RestaurantSettingsDTO | null;
  categories: MenuCategoryDTO[];
  loadingMenu: boolean;
  menuError: string;
  refreshMenu: () => Promise<void>;
  tableSession: TableSession | null;
  tableError: string;
  validatingTable: boolean;
  validateAndLockTable: (tableCode: string, token?: string) => Promise<boolean>;
  verifyQrPayload: (
    rawQr: string,
  ) => Promise<{ ok: boolean; error?: string; tableName?: string; tableCode?: string }>;
  clearTableSession: () => void;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  billBreakdown: BillBreakdown;
  cartSheetOpen: boolean;
  setCartSheetOpen: (open: boolean) => void;
  cartPulse: boolean;
  addToCart: (item: MenuItemDTO, categoryName?: string) => void;
  updateQty: (menuItemId: number, delta: number) => void;
  removeFromCart: (menuItemId: number) => void;
  clearCart: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  callStaffForCurrentTable: (customMessage?: string) => Promise<boolean>;
}

const DEFAULT_SETTINGS: RestaurantSettingsDTO = {
  id: 1,
  restaurantName: 'PUNE VIBES',
  tagline: 'Scan. Order. Enjoy the Vibes.',
  logoUrl: '',
  contactNumber: '+91 98220 45102',
  email: 'hello@punevibes.cafe',
  address: 'Lane 6, Koregaon Park, Pune, Maharashtra 411001',
  gstin: '',
  currency: 'INR',
  gstEnabled: true,
  gstRate: 5,
  gstInclusive: false,
  serviceChargeEnabled: false,
  serviceChargeRate: 5,
  otherChargeLabel: '',
  otherChargeAmount: 0,
  defaultPrepTimeMinutes: 20,
  notificationsEnabled: true,
  updatedAt: new Date().toISOString(),
};

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_SESSION_KEY = 'pune_vibes_cart_v1';
const TABLE_SESSION_KEY = 'pune_vibes_table_session_v1';
const MENU_CACHE_KEY = 'pune_vibes_cached_menu_v1';

function readCachedMenu(): {
  categories: MenuCategoryDTO[];
  settings: RestaurantSettingsDTO | null;
} | null {
  try {
    const raw = localStorage.getItem(MENU_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      categories?: MenuCategoryDTO[];
      settings?: RestaurantSettingsDTO | null;
    };
    if (Array.isArray(parsed.categories) && parsed.categories.length > 0) {
      return { categories: parsed.categories, settings: parsed.settings ?? null };
    }
    return null;
  } catch {
    return null;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<RestaurantSettingsDTO | null>(null);
  const [categories, setCategories] = useState<MenuCategoryDTO[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuError, setMenuError] = useState('');

  const [tableSession, setTableSession] = useState<TableSession | null>(() => {
    try {
      const raw = sessionStorage.getItem(TABLE_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<TableSession>;
      if (!parsed.tableCode || !parsed.qrToken || !parsed.tableName) return null;
      return parsed as TableSession;
    } catch {
      return null;
    }
  });
  const [tableError, setTableError] = useState('');
  const [validatingTable, setValidatingTable] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = sessionStorage.getItem(CART_SESSION_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pulseTimer = useRef<number | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_SESSION_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (tableSession) {
        sessionStorage.setItem(TABLE_SESSION_KEY, JSON.stringify(tableSession));
      } else {
        sessionStorage.removeItem(TABLE_SESSION_KEY);
      }
    } catch {
      // ignore storage quota
    }
  }, [tableSession]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshMenu = useCallback(async () => {
    try {
      setMenuError('');
      const res = await fetch('/api/public/menu');
      if (!res.ok) {
        throw new Error('Menu API unavailable');
      }
      const data = await res.json();
      const nextCategories = Array.isArray(data.categories) ? data.categories : [];
      if (nextCategories.length === 0) {
        throw new Error('Empty menu response');
      }
      setCategories(nextCategories);
      if (data.settings) {
        setSettings(data.settings);
      }
      try {
        localStorage.setItem(
          MENU_CACHE_KEY,
          JSON.stringify({ categories: nextCategories, settings: data.settings ?? null }),
        );
      } catch {
        // ignore storage quota
      }
    } catch {
      const cached = readCachedMenu();
      if (cached) {
        setCategories(cached.categories);
        if (cached.settings) {
          setSettings(cached.settings);
        }
      } else {
        setCategories(DEFAULT_MENU_CATEGORIES);
      }
      setMenuError('');
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  useEffect(() => {
    void refreshMenu();
  }, [refreshMenu]);

  // Listen to live menu & settings updates via SSE (close quietly if backend unavailable)
  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource('/api/events?channel=public');
      source.addEventListener('menu:updated', () => {
        void refreshMenu();
      });
      source.addEventListener('settings:updated', (evt) => {
        try {
          const nextSettings = JSON.parse((evt as MessageEvent).data) as RestaurantSettingsDTO;
          setSettings(nextSettings);
        } catch {
          void refreshMenu();
        }
      });
      source.onerror = () => {
        source?.close();
      };
    } catch {
      source?.close();
    }
    return () => source?.close();
  }, [refreshMenu]);

  const validateAndLockTable = useCallback(
    async (tableCode: string, token = ''): Promise<boolean> => {
      const cleaned = tableCode.trim().toUpperCase();
      const cleanedToken = token.trim();
      if (!cleaned || !cleanedToken) {
        setTableError('Please scan your table QR code to verify your table.');
        return false;
      }
      setValidatingTable(true);
      setTableError('');
      try {
        const params = new URLSearchParams({ table: cleaned, t: cleanedToken });
        const res = await fetch(`/api/public/tables/validate?${params.toString()}`);
        const data = await res.json();
        if (!res.ok || !data.valid) {
          setTableError(data.error || 'Could not verify this table QR code.');
          return false;
        }
        setTableSession(data.table);
        return true;
      } catch {
        setTableError('Unable to verify table right now. Please retry.');
        return false;
      } finally {
        setValidatingTable(false);
      }
    },
    [],
  );

  const verifyQrPayload = useCallback(
    async (
      rawQr: string,
    ): Promise<{ ok: boolean; error?: string; tableName?: string; tableCode?: string }> => {
      const cleaned = rawQr.trim();
      if (!cleaned) {
        return { ok: false, error: 'Please scan a valid PUNE VIBES table QR code.' };
      }
      setValidatingTable(true);
      setTableError('');
      try {
        const res = await fetch('/api/public/tables/verify-qr', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawQr: cleaned }),
        });
        const data = await res.json();
        if (!res.ok || !data.valid || !data.table) {
          const errMsg =
            data.error || 'Invalid QR code. Please scan an official PUNE VIBES table QR code.';
          setTableError(errMsg);
          return { ok: false, error: errMsg };
        }
        setTableSession(data.table);
        setTableError('');
        pushToast({
          text: `Your Table: ${data.table.tableName}`,
          subtext: `${data.table.zone} · Verified via QR`,
          tone: 'success',
        });
        return {
          ok: true,
          tableName: data.table.tableName,
          tableCode: data.table.tableCode,
        };
      } catch {
        const errMsg = 'Unable to verify QR code right now. Please check your connection.';
        setTableError(errMsg);
        return { ok: false, error: errMsg };
      } finally {
        setValidatingTable(false);
      }
    },
    [pushToast],
  );

  const clearTableSession = useCallback(() => {
    setTableSession(null);
    setTableError('');
    try {
      sessionStorage.removeItem(TABLE_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (item: MenuItemDTO, categoryName?: string) => {
      if (!item.isAvailable) {
        pushToast({ text: `${item.name} is sold out`, tone: 'error' });
        return;
      }
      setCart((prev) => {
        const existing = prev.find((c) => c.menuItemId === item.id);
        if (existing) {
          return prev.map((c) =>
            c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1, priceInr: item.priceInr } : c,
          );
        }
        return [
          ...prev,
          {
            menuItemId: item.id,
            name: item.name,
            priceInr: item.priceInr,
            quantity: 1,
            isVeg: item.isVeg,
            imageUrl: item.imageUrl,
            categoryName,
          },
        ];
      });

      setCartPulse(true);
      if (pulseTimer.current) window.clearTimeout(pulseTimer.current);
      pulseTimer.current = window.setTimeout(() => setCartPulse(false), 360);

      pushToast({
        text: `Added ${item.name}`,
        subtext: `₹${item.priceInr} · Tap cart to review`,
        tone: 'gold',
      });
    },
    [pushToast],
  );

  const updateQty = useCallback((menuItemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  }, []);

  const removeFromCart = useCallback((menuItemId: number) => {
    setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    try {
      sessionStorage.removeItem(CART_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const callStaffForCurrentTable = useCallback(
    async (customMessage?: string): Promise<boolean> => {
      if (!tableSession) {
        pushToast({
          text: 'Please scan your table QR code first',
          subtext: 'Staff alerts need your table number.',
          tone: 'error',
        });
        return false;
      }
      try {
        const res = await fetch('/api/public/call-staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tableCode: tableSession.tableCode,
            message: customMessage,
          }),
        });
        if (!res.ok) throw new Error('Could not send staff request.');
        pushToast({
          text: 'Staff has been notified',
          subtext: `Assistance is on the way to ${tableSession.tableName}.`,
          tone: 'success',
        });
        return true;
      } catch {
        pushToast({ text: 'Unable to reach staff right now.', tone: 'error' });
        return false;
      }
    },
    [tableSession, pushToast],
  );

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.priceInr * c.quantity, 0),
    [cart],
  );

  const activeSettings = settings || DEFAULT_SETTINGS;
  const billBreakdown = useMemo(
    () =>
      calculateBill(cartSubtotal, {
        gstEnabled: activeSettings.gstEnabled,
        gstRate: activeSettings.gstRate,
        gstInclusive: activeSettings.gstInclusive,
        serviceChargeEnabled: activeSettings.serviceChargeEnabled,
        serviceChargeRate: activeSettings.serviceChargeRate,
        otherChargeLabel: activeSettings.otherChargeLabel,
        otherChargeAmount: activeSettings.otherChargeAmount,
      }),
    [cartSubtotal, activeSettings],
  );

  return (
    <StoreContext.Provider
      value={{
        settings,
        categories,
        loadingMenu,
        menuError,
        refreshMenu,
        tableSession,
        tableError,
        validatingTable,
        validateAndLockTable,
        verifyQrPayload,
        clearTableSession,
        cart,
        cartCount,
        cartSubtotal,
        billBreakdown,
        cartSheetOpen,
        setCartSheetOpen,
        cartPulse,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        toasts,
        pushToast,
        dismissToast,
        callStaffForCurrentTable,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
