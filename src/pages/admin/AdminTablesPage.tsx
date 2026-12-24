import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  Printer,
  Plus,
  RefreshCw,
  Trash2,
  Pencil,
  ExternalLink,
  Loader2,
  X,
} from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { useStore } from '../../context/StoreContext.tsx';
import type { RestaurantTableDTO } from '../../shared/types.ts';

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function downloadPrintableTentCard(table: RestaurantTableDTO, brandName: string) {
  if (!table.qrCode?.qrDataUrl) return;
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep luxury charcoal card
  ctx.fillStyle = '#141210';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Brass border frame
  ctx.strokeStyle = '#C9A25E';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, canvas.width - 88, canvas.height - 88);

  // Brand title
  ctx.fillStyle = '#F5EFE6';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(brandName.toUpperCase(), canvas.width / 2, 165);

  ctx.fillStyle = '#DFBF83';
  ctx.font = 'italic 28px Georgia, serif';
  ctx.fillText('Good Food. Great Vibes.', canvas.width / 2, 220);

  // White/Cream QR container
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(190, 290, 520, 520);

  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('QR image failed to load'));
    img.src = table.qrCode!.qrDataUrl;
  });
  ctx.drawImage(img, 210, 310, 480, 480);

  // Table Name
  ctx.fillStyle = '#C9A25E';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(table.tableName.toUpperCase(), canvas.width / 2, 920);

  ctx.fillStyle = '#C8B9A6';
  ctx.font = '26px sans-serif';
  ctx.fillText(table.zone, canvas.width / 2, 975);

  ctx.fillStyle = '#F5EFE6';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('SCAN. ORDER. ENJOY THE VIBES.', canvas.width / 2, 1085);

  ctx.fillStyle = '#A99A88';
  ctx.font = '20px sans-serif';
  ctx.fillText('Point your phone camera to open our 3D digital menu book', canvas.width / 2, 1135);

  downloadDataUrl(canvas.toDataURL('image/png'), `pune-vibes-${table.tableCode}-printable-qr.png`);
}

export const TablesQrContent: React.FC = () => {
  const { pushToast, settings } = useStore();
  const [tables, setTables] = useState<RestaurantTableDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RestaurantTableDTO | null>(null);
  const [form, setForm] = useState({
    tableCode: '',
    tableName: '',
    seatingCapacity: '4',
    zone: 'Main Lounge',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  const loadTables = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/tables');
      if (res.ok) {
        const data = await res.json();
        setTables(data.tables || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  const openNew = () => {
    setEditing(null);
    const nextNum = String(tables.length + 1).padStart(2, '0');
    setForm({
      tableCode: nextNum,
      tableName: `Table ${nextNum}`,
      seatingCapacity: '4',
      zone: 'Main Lounge',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (t: RestaurantTableDTO) => {
    setEditing(t);
    setForm({
      tableCode: t.tableCode,
      tableName: t.tableName,
      seatingCapacity: String(t.seatingCapacity),
      zone: t.zone,
      isActive: t.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        tableCode: form.tableCode.trim(),
        tableName: form.tableName.trim(),
        seatingCapacity: Number(form.seatingCapacity) || 4,
        zone: form.zone.trim(),
        isActive: form.isActive,
      };
      const res = await authFetch(
        editing ? `/api/admin/tables/${editing.id}` : '/api/admin/tables',
        { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      );
      const data = await res.json();
      if (!res.ok) {
        pushToast({ text: data.error || 'Could not save table.', tone: 'error' });
        return;
      }
      setModalOpen(false);
      await loadTables();
      pushToast({
        text: editing ? 'Table updated' : `${payload.tableName} created with QR`,
        tone: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (t: RestaurantTableDTO) => {
    const res = await authFetch(`/api/admin/tables/${t.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !t.isActive }),
    });
    if (res.ok) {
      await loadTables();
      pushToast({
        text: `${t.tableName} ${t.isActive ? 'deactivated' : 'activated'}`,
        tone: 'gold',
      });
    }
  };

  const handleRegenerate = async (t: RestaurantTableDTO) => {
    const res = await authFetch(`/api/admin/tables/${t.id}/regenerate-qr`, {
      method: 'POST',
    });
    if (res.ok) {
      await loadTables();
      pushToast({
        text: `Regenerated QR for ${t.tableName}`,
        subtext: 'Previous QR token is now revoked.',
        tone: 'success',
      });
    }
  };

  const handleDelete = async (t: RestaurantTableDTO) => {
    const res = await authFetch(`/api/admin/tables/${t.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadTables();
      pushToast({ text: `Deleted ${t.tableName}`, tone: 'gold' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#C9A25E] font-medium">
            TABLE &amp; QR MANAGEMENT
          </p>
          <p className="text-sm text-[#A99A88] mt-1">
            Each cafe table generates a unique verified QR code linked to its live menu session.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/35 bg-[#1D1814] px-4 py-2 text-xs font-medium text-[#DFBF83] hover:bg-[#2A231D] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print All QR Codes
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add New Table
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {tables.map((t) => {
            const localPath = t.qrCode?.qrToken
              ? `/menu?table=${encodeURIComponent(t.tableCode)}&t=${encodeURIComponent(t.qrCode.qrToken)}`
              : `/menu?table=${encodeURIComponent(t.tableCode)}`;
            return (
              <div
                key={t.id}
                className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 flex flex-col items-center text-center break-inside-avoid print:border-black print:bg-white print:text-black"
              >
                <div className="w-full flex items-center justify-between mb-4 no-print">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(t)}
                    className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                      t.isActive
                        ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200'
                        : 'border-red-500/35 bg-red-950/35 text-red-200'
                    }`}
                  >
                    {t.isActive ? 'Active' : 'Inactive'}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="p-1.5 rounded text-[#C8B9A6] hover:text-[#DFBF83]"
                      aria-label={`Edit ${t.tableName}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRegenerate(t)}
                      className="p-1.5 rounded text-[#C8B9A6] hover:text-[#DFBF83]"
                      title="Regenerate QR Token"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(t)}
                      className="p-1.5 rounded text-[#9C8B7A] hover:text-red-400"
                      aria-label={`Delete ${t.tableName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {t.qrCode?.qrDataUrl && (
                  <img
                    src={t.qrCode.qrDataUrl}
                    alt={`Unique QR code for ${t.tableName}`}
                    className="w-44 h-44 rounded-xl bg-[#FAF7F2] p-2 border border-[#C9A25E]/25 mb-4"
                  />
                )}

                <h3 className="font-serif text-xl font-bold text-[#F5EFE6] print:text-black">
                  {t.tableName}
                </h3>
                <p className="text-xs text-[#A99A88] mt-0.5 print:text-neutral-700">
                  {t.zone} · {t.seatingCapacity} Seats
                </p>
                <p className="font-mono text-[10px] text-[#C9A25E]/80 mt-2 truncate max-w-full print:text-black">
                  /menu?table={t.tableCode}
                </p>

                <div className="mt-5 w-full flex flex-col gap-2 no-print">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        t.qrCode?.qrDataUrl &&
                        downloadDataUrl(
                          t.qrCode.qrDataUrl,
                          `pune-vibes-table-${t.tableCode}-qr.png`,
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C9A25E]/30 py-2 px-2 text-[11px] font-medium text-[#E8DEC8] hover:bg-white/5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C9A25E]" />
                      QR PNG
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void downloadPrintableTentCard(
                          t,
                          settings?.restaurantName || 'PUNE VIBES',
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#C9A25E]/30 py-2 px-2 text-[11px] font-medium text-[#E8DEC8] hover:bg-white/5"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#C9A25E]" />
                      Tent Card
                    </button>
                  </div>
                  <Link
                    to={localPath}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C9A25E] py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Test Table Menu
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 no-print">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl border border-[#C9A25E]/30 bg-[#1B1714] p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#C9A25E]/15">
              <h2 className="font-serif text-xl font-semibold">
                {editing ? 'Edit Table' : 'Add New Table'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-[#A99A88]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#C8B9A6] mb-1">Table Code</label>
                <input
                  type="text"
                  required
                  value={form.tableCode}
                  onChange={(e) => setForm((f) => ({ ...f, tableCode: e.target.value }))}
                  placeholder="07"
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 font-mono text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A6] mb-1">Seats</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={form.seatingCapacity}
                  onChange={(e) => setForm((f) => ({ ...f, seatingCapacity: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 font-mono text-sm text-[#F5EFE6]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Display Name</label>
              <input
                type="text"
                required
                value={form.tableName}
                onChange={(e) => setForm((f) => ({ ...f, tableName: e.target.value }))}
                placeholder="Table 07"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Lounge Zone</label>
              <input
                type="text"
                value={form.zone}
                onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
                placeholder="Garden Deck / Main Lounge"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#E8DEC8]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
              />
              Table is Active for Ordering
            </label>
            <div className="pt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#C9A25E]/25 text-xs text-[#C8B9A6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#C9A25E] px-5 py-2 text-xs font-semibold text-[#141210]"
              >
                {saving ? 'Generating...' : editing ? 'Save Changes' : 'Create Table & QR'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminTablesPage: React.FC = () => (
  <AdminLayout
    title="Table & QR Management"
    subtitle="Create cafe tables, generate unique QR tokens, download PNGs, and print branded table tents"
  >
    {() => <TablesQrContent />}
  </AdminLayout>
);
