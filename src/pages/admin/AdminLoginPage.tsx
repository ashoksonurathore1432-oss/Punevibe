import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Loader2, AlertTriangle } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';

export const AdminLoginPage: React.FC = () => {
  const { admin, loading, authError, signIn } = useAdminAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (admin) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [admin, navigate]);

  const handleLogin = async () => {
    const ok = await signIn();
    if (ok) {
      navigate('/admin/dashboard', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#141210] text-[#F5EFE6] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-[#C9A25E]/25 bg-[#1B1714] p-8 sm:p-10 shadow-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#DFBF83] hover:text-[#F5EFE6] mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Pune Vibes
        </Link>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg border border-[#C9A25E]/35 bg-[#241E19] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#C9A25E]" strokeWidth={1.7} />
          </div>
          <div>
            <p className="font-serif text-xl font-bold tracking-[0.06em] text-[#F5EFE6]">
              PUNE VIBES
            </p>
            <p className="text-xs text-[#A99A88]">Owner &amp; Kitchen Portal</p>
          </div>
        </div>

        <h1 className="font-serif text-2xl font-semibold text-[#F5EFE6] mt-6">
          Secure Admin Sign In
        </h1>
        <p className="text-sm text-[#BFB09E] mt-2 leading-relaxed">
          Access to live orders, QR code generation, menu editing, and GST settings is restricted to verified cafe owner and manager accounts.
        </p>

        {authError && (
          <div className="mt-5 rounded-xl border border-red-500/35 bg-red-950/40 p-4 flex items-start gap-2.5 text-sm text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleLogin()}
          className="mt-7 w-full inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#C9A25E] px-6 py-3.5 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-60 transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Verifying Credentials...
            </>
          ) : (
            <span>Sign In with Authorized Google Account</span>
          )}
        </button>

        <p className="mt-6 text-[11px] text-[#8E7F70] leading-relaxed text-center">
          Access is granted exclusively through verified Google authentication checked against the authorized Admin &amp; Staff roster. Entering an email address alone never grants access.
        </p>
      </div>
    </div>
  );
};
