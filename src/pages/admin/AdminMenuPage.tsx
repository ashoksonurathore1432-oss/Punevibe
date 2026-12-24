import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, Loader2, X, Check } from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { SafeImage } from '../../components/SafeImage.tsx';
import { VegIndicator } from '../../components/VegIndicator.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { formatInr } from '../../shared/billing.ts';
import { useStore } from '../../context/StoreContext.tsx';
import type { MenuCategoryDTO, MenuItemDTO } from '../../shared/types.ts';

type RawCategory = Omit<MenuCategoryDTO, 'items'>;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const MenuManagementContent: React.FC = () => {
  const { pushToast, refreshMenu } = useStore();
  const [categories, setCategories] = useState<RawCategory[]>([]);
  const [items, setItems] = useState<MenuItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCatId, setSelectedCatId] = useState<number | 'all'>('all');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDTO | null>(null);
  const [itemForm, setItemForm] = useState({
    categoryId: 0,
    name: '',
    description: '',
    priceInr: '149',
    imageUrl: '',
    isVeg: true,
    isAvailable: true,
    isEnabled: true,
  });

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    name: '',
    subtitle: '',
    pageNumber: '8',
    heroImageUrl: './src/assets/images/artisan_pizza_spread_1798120796933.jpg',
  });

  const [saving, setSaving] = useState(false);

  const loadMenu = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/menu');
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const openNewItem = () => {
    setEditingItem(null);
    setItemForm({
      categoryId: categories[0]?.id || 0,
      name: '',
      description: '',
      priceInr: '149',
      imageUrl: categories[0]?.heroImageUrl || './src/assets/images/artisan_pizza_spread_1798120796933.jpg',
      isVeg: true,
      isAvailable: true,
      isEnabled: true,
    });
    setItemModalOpen(true);
  };

  const openEditItem = (item: MenuItemDTO) => {
    setEditingItem(item);
    setItemForm({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description,
      priceInr: String(item.priceInr),
      imageUrl: item.imageUrl,
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      isEnabled: item.isEnabled,
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: Number(itemForm.categoryId),
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        priceInr: Number(itemForm.priceInr),
        imageUrl: itemForm.imageUrl.trim(),
        isVeg: itemForm.isVeg,
        isAvailable: itemForm.isAvailable,
        isEnabled: itemForm.isEnabled,
      };
      const res = await authFetch(
        editingItem ? `/api/admin/menu-items/${editingItem.id}` : '/api/admin/menu-items',
        {
          method: editingItem ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const err = await res.json();
        pushToast({ text: err.error || 'Could not save menu item.', tone: 'error' });
        return;
      }
      setItemModalOpen(false);
      await loadMenu();
      await refreshMenu();
      pushToast({
        text: editingItem ? 'Menu item updated' : 'New menu item added',
        subtext: 'Live 3D menu book updated automatically.',
        tone: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (item: MenuItemDTO, patch: Partial<MenuItemDTO>) => {
    const res = await authFetch(`/api/admin/menu-items/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadMenu();
      await refreshMenu();
      pushToast({ text: `Updated ${item.name}`, tone: 'gold' });
    }
  };

  const handleDeleteItem = async (item: MenuItemDTO) => {
    const res = await authFetch(`/api/admin/menu-items/${item.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadMenu();
      await refreshMenu();
      pushToast({ text: `Deleted ${item.name}`, tone: 'gold' });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: catForm.name.trim(),
          subtitle: catForm.subtitle.trim(),
          pageNumber: Number(catForm.pageNumber) || categories.length + 2,
          heroImageUrl: catForm.heroImageUrl.trim(),
          sortOrder: categories.length + 1,
          isActive: true,
        }),
      });
      if (!res.ok) {
        pushToast({ text: 'Could not add category.', tone: 'error' });
        return;
      }
      setCatModalOpen(false);
      setCatForm({
        name: '',
        subtitle: '',
        pageNumber: String(categories.length + 3),
        heroImageUrl: './src/assets/images/artisan_pizza_spread_1798120796933.jpg',
      });
      await loadMenu();
      await refreshMenu();
      pushToast({ text: 'Category added to 3D menu book', tone: 'success' });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>, target: 'item' | 'cat') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      pushToast({ text: 'Please select an image under 1.8 MB.', tone: 'error' });
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (target === 'item') setItemForm((f) => ({ ...f, imageUrl: dataUrl }));
      else setCatForm((f) => ({ ...f, heroImageUrl: dataUrl }));
    } catch {
      pushToast({ text: 'Could not read selected image.', tone: 'error' });
    }
  };

  const visibleItems = items.filter(
    (item) => selectedCatId === 'all' || item.categoryId === selectedCatId,
  );
  const catName = (id: number) => categories.find((c) => c.id === id)?.name || 'Category';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
          <button
            type="button"
            onClick={() => setSelectedCatId('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              selectedCatId === 'all'
                ? 'bg-[#C9A25E] text-[#141210]'
                : 'bg-[#1D1814] text-[#C8B9A6]'
            }`}
          >
            All ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCatId(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                selectedCatId === cat.id
                  ? 'bg-[#C9A25E] text-[#141210]'
                  : 'bg-[#1D1814] text-[#C8B9A6]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/35 bg-[#1D1814] px-3.5 py-2 text-xs font-medium text-[#DFBF83] hover:bg-[#2A231D] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Category
          </button>
          <button
            type="button"
            onClick={openNewItem}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Food Item
          </button>
        </div>
      </div>

      {/* Items Table */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E]" />
        </div>
      ) : (
        <div className="rounded-2xl border border-[#C9A25E]/15 bg-[#191512] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#C9A25E]/15 text-xs text-[#A99A88] bg-[#14110E]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Item</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Price</th>
                  <th className="py-3.5 px-4 font-medium">Availability</th>
                  <th className="py-3.5 px-4 font-medium">Visibility</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C9A25E]/10">
                {visibleItems.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-11 h-11 rounded-lg object-cover shrink-0 border border-[#C9A25E]/15"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <VegIndicator isVeg={item.isVeg} size="sm" />
                            <span className="font-medium text-[#F5EFE6] truncate">
                              {item.name}
                            </span>
                          </div>
                          <p className="text-xs text-[#A99A88] truncate max-w-[260px]">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#C8B9A6] whitespace-nowrap">
                      {catName(item.categoryId)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold tabular-nums text-[#DFBF83] whitespace-nowrap">
                      {formatInr(item.priceInr)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickToggle(item, { isAvailable: !item.isAvailable })
                        }
                        className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
                          item.isAvailable
                            ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200'
                            : 'border-red-500/35 bg-red-950/35 text-red-200'
                        }`}
                      >
                        {item.isAvailable ? 'Available' : 'Sold Out'}
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => void handleQuickToggle(item, { isEnabled: !item.isEnabled })}
                        className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
                          item.isEnabled
                            ? 'border-[#C9A25E]/35 bg-[#C9A25E]/15 text-[#DFBF83]'
                            : 'border-white/15 bg-white/5 text-[#A99A88]'
                        }`}
                      >
                        {item.isEnabled ? 'Enabled' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          className="p-2 rounded-lg text-[#C8B9A6] hover:text-[#DFBF83] hover:bg-white/5"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item)}
                          className="p-2 rounded-lg text-[#9C8B7A] hover:text-red-400 hover:bg-red-950/30"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveItem}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#C9A25E]/30 bg-[#1B1714] p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#C9A25E]/15">
              <h2 className="font-serif text-xl font-semibold">
                {editingItem ? 'Edit Food Item' : 'Add New Food Item'}
              </h2>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-1 text-[#A99A88] hover:text-[#F5EFE6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#C8B9A6] mb-1">Category</label>
                <select
                  value={itemForm.categoryId}
                  onChange={(e) => setItemForm((f) => ({ ...f, categoryId: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
                  required
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A6] mb-1">Price (INR)</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={itemForm.priceInr}
                  onChange={(e) => setItemForm((f) => ({ ...f, priceInr: e.target.value }))}
                  className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 font-mono text-sm text-[#F5EFE6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Dish Name</label>
              <input
                type="text"
                required
                value={itemForm.name}
                onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Truffle Mushroom Pizza"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Description</label>
              <textarea
                rows={2}
                value={itemForm.description}
                onChange={(e) => setItemForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#C8B9A6]">Food Image (URL or Upload)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={itemForm.imageUrl}
                  onChange={(e) => setItemForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="./src/assets/images/..."
                  className="flex-1 rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
                />
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A25E]/35 px-3 py-2 text-xs font-medium text-[#DFBF83] cursor-pointer hover:bg-white/5 whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadImage(e, 'item')}
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-2 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemForm.isVeg}
                  onChange={(e) => setItemForm((f) => ({ ...f, isVeg: e.target.checked }))}
                />
                Vegetarian
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemForm.isAvailable}
                  onChange={(e) => setItemForm((f) => ({ ...f, isAvailable: e.target.checked }))}
                />
                In Stock (Available)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemForm.isEnabled}
                  onChange={(e) => setItemForm((f) => ({ ...f, isEnabled: e.target.checked }))}
                />
                Show on Customer Menu
              </label>
            </div>

            <div className="pt-4 border-t border-[#C9A25E]/15 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#C9A25E]/25 text-xs text-[#C8B9A6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A25E] px-5 py-2 text-xs font-semibold text-[#141210]"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateCategory}
            className="w-full max-w-md rounded-2xl border border-[#C9A25E]/30 bg-[#1B1714] p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#C9A25E]/15">
              <h2 className="font-serif text-xl font-semibold">Add Menu Category</h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 text-[#A99A88]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Category Name</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Signature Mocktails"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Subtitle</label>
              <input
                type="text"
                value={catForm.subtitle}
                onChange={(e) => setCatForm((f) => ({ ...f, subtitle: e.target.value }))}
                placeholder="Short line shown on the 3D menu page"
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-sm text-[#F5EFE6]"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={catForm.heroImageUrl}
                onChange={(e) => setCatForm((f) => ({ ...f, heroImageUrl: e.target.value }))}
                className="flex-1 rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
              />
              <label className="inline-flex items-center gap-1 rounded-lg border border-[#C9A25E]/35 px-3 py-2 text-xs text-[#DFBF83] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleUploadImage(e, 'cat')}
                />
              </label>
            </div>

            <div className="pt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#C9A25E]/25 text-xs text-[#C8B9A6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#C9A25E] px-5 py-2 text-xs font-semibold text-[#141210]"
              >
                {saving ? 'Adding...' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const AdminMenuPage: React.FC = () => (
  <AdminLayout
    title="Menu Management"
    subtitle="Edit dishes, prices, images, and availability — updates propagate live to the 3D menu book"
  >
    {() => <MenuManagementContent />}
  </AdminLayout>
);
