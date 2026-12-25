import React from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext.tsx';
import { AdminAuthProvider } from './context/AdminAuthContext.tsx';
import { FloatingCartAndSheet } from './components/CartBottomSheet.tsx';
import { ToastStack } from './components/ToastStack.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import { CartPage } from './pages/CartPage.tsx';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage.tsx';
import { OrderTrackingPage } from './pages/OrderTrackingPage.tsx';
import { AdminLoginPage } from './pages/admin/AdminLoginPage.tsx';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage.tsx';
import { AdminAccountCenterPage } from './pages/admin/AdminAccountCenterPage.tsx';
import { AdminStaffPage } from './pages/admin/AdminStaffPage.tsx';

const CustomerFloatingLayer: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin') || pathname.startsWith('/order-tracking')) {
    return null;
  }
  return <FloatingCartAndSheet />;
};

export default function App() {
  return (
    <HashRouter>
      <StoreProvider>
        <AdminAuthProvider>
          <Routes>
            {/* Customer Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
            <Route path="/order-tracking/:orderId" element={<OrderTrackingPage />} />

            {/* Admin & Staff Routes (Fixed 3-Tab Bottom Nav: HOME | ACCOUNT CENTER | STAFF) */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
            <Route path="/admin/home" element={<AdminDashboardPage />} />
            <Route path="/admin/orders" element={<AdminDashboardPage />} />

            {/* ACCOUNT CENTER */}
            <Route path="/admin/account" element={<AdminAccountCenterPage initialTab="qr" />} />
            <Route path="/admin/qr-management" element={<AdminAccountCenterPage initialTab="qr" />} />
            <Route path="/admin/tables" element={<AdminAccountCenterPage initialTab="qr" />} />
            <Route path="/admin/menu" element={<AdminAccountCenterPage initialTab="menu" />} />
            <Route path="/admin/settings" element={<AdminAccountCenterPage initialTab="settings" />} />

            {/* STAFF */}
            <Route path="/admin/staff" element={<AdminStaffPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <CustomerFloatingLayer />
          <OfflineIndicator />
          <ToastStack />
        </AdminAuthProvider>
      </StoreProvider>
    </HashRouter>
  );
}
