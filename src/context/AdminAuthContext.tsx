import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type { AdminUserDTO } from '../shared/types.ts';

interface AdminAuthContextValue {
  firebaseUser: User | null;
  admin: AdminUserDTO | null;
  loading: boolean;
  authError: string;
  signIn: () => Promise<boolean>;
  signOutAdmin: () => Promise<void>;
  getToken: () => Promise<string | null>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState<AdminUserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const verifyWithServer = useCallback(async (user: User | null) => {
    if (!user) {
      setAdmin(null);
      setLoading(false);
      return false;
    }
    try {
      setAuthError('');
      const res = await authFetch('/api/admin/me');
      const data = await res.json();
      if (!res.ok) {
        setAdmin(null);
        setAuthError(
          data.error || 'This account is not authorized to access the Pune Vibes Admin Dashboard.',
        );
        return false;
      }
      setAdmin(data.admin);
      return true;
    } catch {
      setAdmin(null);
      setAuthError('Unable to verify your admin session. Please try again.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void verifyWithServer(user);
    });
    return () => unsub();
  }, [verifyWithServer]);

  const signIn = async (): Promise<boolean> => {
    setAuthError('');
    setLoading(true);
    try {
      const cred = await signInWithGoogle();
      setFirebaseUser(cred.user);
      return await verifyWithServer(cred.user);
    } catch (err) {
      setLoading(false);
      const message =
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in cancelled. Please try again.'
          : 'Unable to sign in right now. Please allow popups and try again.';
      setAuthError(message);
      return false;
    }
  };

  const signOutAdmin = async () => {
    await logOut();
    setFirebaseUser(null);
    setAdmin(null);
    setAuthError('');
  };

  const getToken = async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  return (
    <AdminAuthContext.Provider
      value={{
        firebaseUser,
        admin,
        loading,
        authError,
        signIn,
        signOutAdmin,
        getToken,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
}
