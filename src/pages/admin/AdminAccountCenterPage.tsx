import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, UtensilsCrossed, UserPlus, Settings, ShieldAlert, Trash2, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { TablesQrContent } from './AdminTablesPage.tsx';
import { MenuManagementContent } from './AdminMenuPage.tsx';
import { SettingsContent } from './AdminSettingsPage.tsx';
import type { AdminUserDTO } from '../../shared/types.ts';

type AccountTab = 'qr' | 'menu' | 'accounts' | 'settings';

const AccountsManagerContent: React.FC = () => {
  const { admin } = useAdminAuth();
  const { pushToast } = useStore();
  const [team, setTeam] = useState<(AdminUserDTO & { activeOrderCount?: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    displayName: '',
    email: '',
    role: 'staff' as 'staff' | 'manager',
  });
  const [submitting, setSubmitting] = useState(false);

  const loadTeam = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/team');
      if (res.ok) {
        const data = await res.json();
        setTeam(data.team || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authFetch('/api/admin/team', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ text: data.error || 'Could not create account.', tone: 'error' });
        return;
      }
      setForm({ displayName: '', email: '', role: 'staff' });
      await loadTeam();
      pushToast({
        text: 'Account authorized',
        subtext: `${data.admin.email} can now sign in securely with Google.`,
        tone: 'success',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (member: AdminUserDTO) => {
    const res = await authFetch(`/api/admin/team/${member.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !member.isActive }),
    });
    if (res.ok) {
      await loadTeam();
      pushToast({
        text: `${member.displayName} ${member.isActive ? 'deactivated' : 'activated'}`,
        tone: 'gold',
      });
    }
  };

  const handleDelete = async (member: AdminUserDTO) => {
    const res = await authFetch(`/api/admin/team/${member.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ text: data.error || 'Could not remove account.', tone: 'error' });
      return;
    }
    await loadTeam();
    pushToast({ text: `Removed ${member.displayName}`, tone: 'gold' });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <form
        onSubmit={handleCreateAccount}
        className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-4"
      >
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
            Create New Authorized Account
          </h2>
          <p className="text-xs text-[#A99A88] mt-1">
            Only accounts added here can access Pune Vibes after secure Google authentication.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={form.displayName}
            onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
          />
          <input
            type="email"
            required
            placeholder="account@email.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as 'staff' | 'manager' })}
            className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
          >
            <option value="staff">Staff Member</option>
            {admin?.role === 'owner' && <option value="manager">Manager</option>}
          </select>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-[#C9A25E] px-5 py-2.5 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50"
        >
          <UserPlus className="w-4 h-4" />
          {submitting ? 'Creating...' : 'Create Account'}
        </button>
      </form>

      <div className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6">
        <h3 className="font-serif text-lg font-semibold text-[#F5EFE6] mb-4">
          Authorized Accounts ({team.length})
        </h3>
        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#C9A25E]" />
          </div>
        ) : (
          <ul className="divide-y divide-[#C9A25E]/12">
            {team.map((member) => (
              <li key={member.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5EFE6] flex items-center gap-2 flex-wrap">
                    <span>{member.displayName}</span>
                    <span className="text-xs text-[#C9A25E] capitalize">{member.role}</span>
                  </p>
                  <p className="text-xs text-[#A99A88] truncate">{member.email}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {member.role !== 'owner' && (
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(member)}
                      className={`px-2.5 py-1 rounded border text-xs font-medium ${
                        member.isActive
                          ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200'
                          : 'border-red-500/35 bg-red-950/35 text-red-200'
                      }`}
                    >
                      {member.isActive ? 'Active' : 'Disabled'}
                    </button>
                  )}
                  {member.role !== 'owner' &&
                    (admin?.role === 'owner' || member.role === 'staff') && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(member)}
                        className="p-1.5 rounded text-[#9C8B7A] hover:text-red-400"
                        aria-label={`Delete ${member.displayName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

interface AdminAccountCenterPageProps {
  initialTab?: AccountTab;
}

export const AdminAccountCenterPage: React.FC<AdminAccountCenterPageProps> = ({
  initialTab = 'qr',
}) => {
  const { admin } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const tabList: { key: AccountTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'qr', label: 'Table & QR Codes', icon: QrCode },
    { key: 'menu', label: 'Menu & Prices', icon: UtensilsCrossed },
    { key: 'accounts', label: 'Accounts', icon: UserPlus },
    { key: 'settings', label: 'GST & Settings', icon: Settings },
  ];

  return (
    <AdminLayout
      title="ACCOUNT CENTER"
      subtitle="Private QR generator, live menu & price manager, authorized accounts, and GST settings"
    >
      {() =>
        admin?.role === 'staff' ? (
          <div className="max-w-lg mx-auto rounded-2xl border border-[#C9A25E]/25 bg-[#191512] p-8 text-center my-8">
            <ShieldAlert className="w-10 h-10 text-[#C9A25E] mx-auto mb-3" />
            <h2 className="font-serif text-2xl font-semibold text-[#F5EFE6]">
              Admin Access Required
            </h2>
            <p className="text-sm text-[#A99A88] mt-2">
              QR generation, menu editing, account management, and GST settings are reserved for Owner and Manager accounts.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to="/admin/dashboard"
                className="rounded-lg bg-[#C9A25E] px-5 py-2.5 text-xs font-semibold text-[#141210]"
              >
                Go to HOME
              </Link>
              <Link
                to="/admin/staff"
                className="rounded-lg border border-[#C9A25E]/30 px-5 py-2.5 text-xs font-medium text-[#DFBF83]"
              >
                View My Tasks
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Inner Account Center Segmented Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#C9A25E]/15 no-print">
              {tabList.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs sm:text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
                      active
                        ? 'border-[#C9A25E] text-[#DFBF83] bg-[#1D1814]'
                        : 'border-transparent text-[#A99A88] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <tab.icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === 'qr' && <TablesQrContent />}
            {activeTab === 'menu' && <MenuManagementContent />}
            {activeTab === 'accounts' && <AccountsManagerContent />}
            {activeTab === 'settings' && <SettingsContent />}
          </div>
        )
      }
    </AdminLayout>
  );
};
