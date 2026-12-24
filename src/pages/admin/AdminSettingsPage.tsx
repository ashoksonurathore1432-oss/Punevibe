import React, { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, Trash2, Upload, UserPlus } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { calculateBill, formatInr } from '../../shared/billing.ts';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import type { AdminUserDTO, RestaurantSettingsDTO } from '../../shared/types.ts';

export const SettingsContent: React.FC = () => {
  const { admin } = useAdminAuth();
  const { pushToast, refreshMenu } = useStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<RestaurantSettingsDTO | null>(null);
  const [team, setTeam] = useState<AdminUserDTO[]>([]);
  const [newAdmin, setNewAdmin] = useState({ email: '', displayName: '', role: 'manager' as 'manager' | 'staff' });

  const loadSettings = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/settings');
      if (res.ok) {
        const data = await res.json();
        setForm(data.settings);
        setTeam(data.admins || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          restaurantName: form.restaurantName,
          tagline: form.tagline,
          logoUrl: form.logoUrl,
          contactNumber: form.contactNumber,
          email: form.email,
          address: form.address,
          gstin: form.gstin,
          currency: form.currency || 'INR',
          gstEnabled: form.gstEnabled,
          gstRate: Number(form.gstRate) || 0,
          gstInclusive: form.gstInclusive,
          serviceChargeEnabled: form.serviceChargeEnabled,
          serviceChargeRate: Number(form.serviceChargeRate) || 0,
          otherChargeLabel: form.otherChargeLabel,
          otherChargeAmount: Number(form.otherChargeAmount) || 0,
          defaultPrepTimeMinutes: Number(form.defaultPrepTimeMinutes) || 20,
          notificationsEnabled: form.notificationsEnabled,
        }),
      });
      if (!res.ok) {
        pushToast({ text: 'Could not save settings.', tone: 'error' });
        return;
      }
      await refreshMenu();
      pushToast({
        text: 'Settings saved',
        subtext: 'GST and cafe billing rules updated live for customers.',
        tone: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !form) return;
    if (file.size > 1_800_000) {
      pushToast({ text: 'Logo must be under 1.8 MB.', tone: 'error' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm({ ...form, logoUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/team', {
      method: 'POST',
      body: JSON.stringify(newAdmin),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast({ text: data.error || 'Could not add admin.', tone: 'error' });
      return;
    }
    setNewAdmin({ email: '', displayName: '', role: 'manager' });
    await loadSettings();
    pushToast({ text: 'Authorized admin added', tone: 'success' });
  };

  const handleRemoveAdmin = async (id: number) => {
    const res = await authFetch(`/api/admin/team/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadSettings();
      pushToast({ text: 'Admin access revoked', tone: 'gold' });
    }
  };

  if (loading || !form) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E]" />
      </div>
    );
  }

  const previewBill = calculateBill(500, {
    gstEnabled: form.gstEnabled,
    gstRate: Number(form.gstRate) || 0,
    gstInclusive: form.gstInclusive,
    serviceChargeEnabled: form.serviceChargeEnabled,
    serviceChargeRate: Number(form.serviceChargeRate) || 0,
    otherChargeLabel: form.otherChargeLabel,
    otherChargeAmount: Number(form.otherChargeAmount) || 0,
  });

  return (
    <div className="space-y-8 max-w-4xl">
      <form onSubmit={handleSave} className="space-y-8">
        {/* Restaurant Profile */}
        <section className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-5">
          <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
            Restaurant Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Restaurant Name</label>
              <input
                type="text"
                required
                value={form.restaurantName}
                onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Contact Number</label>
              <input
                type="text"
                value={form.contactNumber}
                onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Cafe Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#C8B9A6] mb-1">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 text-sm text-[#F5EFE6]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">GSTIN (Optional)</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                placeholder="27ABCDE1234F1Z5"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2.5 font-mono text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Logo Upload</label>
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#C9A25E]/35 bg-[#120F0D] px-4 py-2.5 text-xs text-[#DFBF83] cursor-pointer hover:bg-white/5">
                <Upload className="w-3.5 h-3.5" />
                {form.logoUrl ? 'Replace Uploaded Logo' : 'Upload Cafe Logo'}
                <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
              </label>
            </div>
          </div>
        </section>

        {/* Dynamic GST & Billing Config */}
        <section className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-5">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
              Dynamic GST &amp; Billing Configuration
            </h2>
            <p className="text-xs text-[#A99A88] mt-1">
              Verify applicable tax rates before production use. All customer carts calculate totals dynamically from these settings.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-4">
              <label className="flex items-center gap-2.5 text-sm font-medium text-[#F5EFE6] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.gstEnabled}
                  onChange={(e) => setForm({ ...form, gstEnabled: e.target.checked })}
                />
                Enable GST Calculation
              </label>
              <div>
                <label className="block text-xs text-[#C8B9A6] mb-1">GST Percentage (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="28"
                  value={form.gstRate}
                  onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2 font-mono text-sm text-[#F5EFE6]"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs text-[#E8DEC8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.gstInclusive}
                  onChange={(e) => setForm({ ...form, gstInclusive: e.target.checked })}
                />
                Menu prices are GST-inclusive
              </label>

              <div className="pt-3 border-t border-[#C9A25E]/15 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-[#F5EFE6] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.serviceChargeEnabled}
                    onChange={(e) => setForm({ ...form, serviceChargeEnabled: e.target.checked })}
                  />
                  Enable Optional Service Charge
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={form.serviceChargeRate}
                  onChange={(e) => setForm({ ...form, serviceChargeRate: Number(e.target.value) })}
                  placeholder="Service Charge %"
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2 font-mono text-sm text-[#F5EFE6]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-xs text-[#C8B9A6] mb-1">Other Charge Label</label>
                  <input
                    type="text"
                    value={form.otherChargeLabel}
                    onChange={(e) => setForm({ ...form, otherChargeLabel: e.target.value })}
                    placeholder="Packaging"
                    className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A6] mb-1">Amount (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.otherChargeAmount}
                    onChange={(e) => setForm({ ...form, otherChargeAmount: Number(e.target.value) })}
                    className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 font-mono text-xs text-[#F5EFE6]"
                  />
                </div>
              </div>
            </div>

            {/* Live Bill Calculator Preview */}
            <div className="rounded-xl border border-[#C9A25E]/20 bg-[#120F0D] p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs tracking-[0.16em] text-[#C9A25E] font-medium mb-3">
                  LIVE BILL PREVIEW (₹500 ORDER)
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-[#C8B9A6]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatInr(previewBill.subtotalInr)}</span>
                  </div>
                  {previewBill.gstEnabled && (
                    <div className="flex justify-between text-[#C8B9A6]">
                      <span>
                        GST ({previewBill.gstRate}% {previewBill.gstInclusive ? 'incl.' : 'excl.'})
                      </span>
                      <span className="font-mono tabular-nums">{formatInr(previewBill.gstAmountInr)}</span>
                    </div>
                  )}
                  {previewBill.serviceChargeInr > 0 && (
                    <div className="flex justify-between text-[#C8B9A6]">
                      <span>Service Charge ({previewBill.serviceChargeRate}%)</span>
                      <span className="font-mono tabular-nums">{formatInr(previewBill.serviceChargeInr)}</span>
                    </div>
                  )}
                  {previewBill.otherChargeInr > 0 && (
                    <div className="flex justify-between text-[#C8B9A6]">
                      <span>{previewBill.otherChargeLabel}</span>
                      <span className="font-mono tabular-nums">{formatInr(previewBill.otherChargeInr)}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[#C9A25E]/15 flex justify-between font-semibold text-base text-[#F5EFE6]">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums text-[#DFBF83]">
                      {formatInr(previewBill.grandTotalInr)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#C9A25E]/12 space-y-3">
                <div>
                  <label className="block text-xs text-[#C8B9A6] mb-1">
                    Default Prep Time (minutes)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={form.defaultPrepTimeMinutes}
                    onChange={(e) =>
                      setForm({ ...form, defaultPrepTimeMinutes: Number(e.target.value) })
                    }
                    className="w-28 rounded-lg border border-[#C9A25E]/20 bg-[#191512] px-3 py-1.5 font-mono text-sm text-[#F5EFE6]"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#E8DEC8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.notificationsEnabled}
                    onChange={(e) =>
                      setForm({ ...form, notificationsEnabled: e.target.checked })
                    }
                  />
                  Enable live browser notification alerts
                </label>
              </div>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#C9A25E] px-6 py-3 text-sm font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving Settings...' : 'Save Restaurant Settings'}
          </button>
        </div>
      </form>

      {/* Authorized Admin Team */}
      <section className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-5">
        <div>
          <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
            Authorized Admin Team
          </h2>
          <p className="text-xs text-[#A99A88] mt-1">
            Only accounts listed below can sign in to manage Pune Vibes.
          </p>
        </div>

        <ul className="divide-y divide-[#C9A25E]/10 text-sm">
          {team.map((member) => (
            <li key={member.id} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-[#F5EFE6]">
                  {member.displayName}{' '}
                  <span className="text-xs text-[#C9A25E] capitalize ml-1">{member.role}</span>
                </p>
                <p className="text-xs text-[#A99A88]">{member.email}</p>
              </div>
              {admin?.role === 'owner' && member.id !== admin.id && (
                <button
                  type="button"
                  onClick={() => void handleRemoveAdmin(member.id)}
                  className="p-2 text-[#9C8B7A] hover:text-red-400"
                  aria-label={`Remove ${member.email}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </li>
          ))}
        </ul>

        {admin?.role === 'owner' && (
          <form onSubmit={handleAddAdmin} className="pt-4 border-t border-[#C9A25E]/15 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Display Name"
              value={newAdmin.displayName}
              onChange={(e) => setNewAdmin({ ...newAdmin, displayName: e.target.value })}
              className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <input
              type="email"
              required
              placeholder="manager@punevibes.cafe"
              value={newAdmin.email}
              onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
              className="sm:col-span-2 rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Authorize
            </button>
          </form>
        )}
      </section>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => (
  <AdminLayout
    title="GST & Restaurant Settings"
    subtitle="Configure tax rules, service charges, branding, and authorized admin accounts"
  >
    {() => <SettingsContent />}
  </AdminLayout>
);
