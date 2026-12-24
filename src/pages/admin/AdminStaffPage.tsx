import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Users,
  ClipboardList,
  Check,
  Loader2,
  Trash2,
  ChefHat,
  Plus,
} from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout.tsx';
import { useAdminAuth } from '../../context/AdminAuthContext.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { formatInr } from '../../shared/billing.ts';
import {
  ORDER_STATUS_LABEL,
  type AdminUserDTO,
  type OrderDTO,
  type StaffTaskDTO,
} from '../../shared/types.ts';

interface StaffRow extends AdminUserDTO {
  activeOrderCount: number;
}

const StaffWorkspaceContent: React.FC<{ latestOrderEvent: OrderDTO | null }> = ({
  latestOrderEvent,
}) => {
  const { admin } = useAdminAuth();
  const { pushToast } = useStore();
  const isManagerOrOwner = admin?.role === 'owner' || admin?.role === 'manager';

  const [team, setTeam] = useState<StaffRow[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [tasks, setTasks] = useState<StaffTaskDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [newStaff, setNewStaff] = useState({ displayName: '', email: '' });
  const [addingStaff, setAddingStaff] = useState(false);

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedToAdminId: '',
    tableCode: '',
    orderCode: '',
  });
  const [addingTask, setAddingTask] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const ordUrl = isManagerOrOwner
        ? '/api/admin/orders?status=active&limit=50'
        : '/api/admin/orders?assignedToMe=true&status=active&limit=50';

      const [tmRes, ordRes, tskRes] = await Promise.all([
        authFetch('/api/admin/team'),
        authFetch(ordUrl),
        authFetch('/api/admin/tasks'),
      ]);

      if (tmRes.ok) {
        const tmData = await tmRes.json();
        setTeam(tmData.team || []);
      }
      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(ordData.orders || []);
      }
      if (tskRes.ok) {
        const tskData = await tskRes.json();
        setTasks(tskData.tasks || []);
      }
    } finally {
      setLoading(false);
    }
  }, [isManagerOrOwner]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!latestOrderEvent) return;
    void loadAll();
  }, [latestOrderEvent, loadAll]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingStaff(true);
    try {
      const res = await authFetch('/api/admin/team', {
        method: 'POST',
        body: JSON.stringify({
          displayName: newStaff.displayName.trim(),
          email: newStaff.email.trim(),
          role: 'staff',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ text: data.error || 'Could not add staff account.', tone: 'error' });
        return;
      }
      setNewStaff({ displayName: '', email: '' });
      await loadAll();
      pushToast({
        text: 'Staff account created',
        subtext: `${data.admin.displayName} can sign in with Google.`,
        tone: 'success',
      });
    } finally {
      setAddingStaff(false);
    }
  };

  const handleToggleStaffActive = async (member: StaffRow) => {
    const res = await authFetch(`/api/admin/team/${member.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !member.isActive }),
    });
    if (res.ok) {
      await loadAll();
      pushToast({
        text: `${member.displayName} ${member.isActive ? 'deactivated' : 'activated'}`,
        tone: 'gold',
      });
    }
  };

  const handleDeleteStaff = async (member: StaffRow) => {
    const res = await authFetch(`/api/admin/team/${member.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAll();
      pushToast({ text: `Removed ${member.displayName}`, tone: 'gold' });
    }
  };

  const handleAssignOrder = async (orderId: number, staffIdStr: string) => {
    setBusyOrderId(orderId);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/action`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'assign',
          assignedToAdminId: staffIdStr ? Number(staffIdStr) : null,
        }),
      });
      if (res.ok) {
        await loadAll();
        pushToast({ text: 'Order assignment updated', tone: 'success' });
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleUpdateOrderStatus = async (
    orderId: number,
    action: 'start_preparation' | 'mark_ready' | 'complete',
  ) => {
    setBusyOrderId(orderId);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/action`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        await loadAll();
        pushToast({ text: 'Order status updated live', tone: 'success' });
      }
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.assignedToAdminId) return;
    setAddingTask(true);
    try {
      const res = await authFetch('/api/admin/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: newTask.title.trim(),
          description: newTask.description.trim(),
          assignedToAdminId: Number(newTask.assignedToAdminId),
          tableCode: newTask.tableCode.trim(),
          orderCode: newTask.orderCode.trim(),
        }),
      });
      if (res.ok) {
        setNewTask({
          title: '',
          description: '',
          assignedToAdminId: '',
          tableCode: '',
          orderCode: '',
        });
        await loadAll();
        pushToast({ text: 'Task assigned to staff', tone: 'success' });
      }
    } finally {
      setAddingTask(false);
    }
  };

  const handleUpdateTaskStatus = async (
    taskId: number,
    status: 'pending' | 'in_progress' | 'completed',
  ) => {
    const res = await authFetch(`/api/admin/tasks/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadAll();
      pushToast({ text: 'Task status updated', tone: 'gold' });
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    const res = await authFetch(`/api/admin/tasks/${taskId}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAll();
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#C9A25E]" />
      </div>
    );
  }

  const staffOnly = team.filter((m) => m.role === 'staff');

  return (
    <div className="space-y-8">
      {/* Manager/Owner: Staff Roster & Create Staff Account */}
      {isManagerOrOwner && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#C9A25E]" />
              <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                Staff Members ({staffOnly.length})
              </h2>
            </div>

            {staffOnly.length === 0 ? (
              <p className="text-sm text-[#A99A88] py-4">
                No staff accounts yet. Add your kitchen and floor team on the right to start assigning orders and tasks.
              </p>
            ) : (
              <ul className="divide-y divide-[#C9A25E]/12">
                {staffOnly.map((member) => (
                  <li key={member.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F5EFE6]">{member.displayName}</p>
                      <p className="text-xs text-[#A99A88] truncate">{member.email}</p>
                      <p className="text-[11px] text-[#C9A25E] font-mono mt-0.5">
                        {member.activeOrderCount} active assigned order
                        {member.activeOrderCount !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleStaffActive(member)}
                        className={`px-2.5 py-1 rounded border text-xs font-medium ${
                          member.isActive
                            ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200'
                            : 'border-red-500/35 bg-red-950/35 text-red-200'
                        }`}
                      >
                        {member.isActive ? 'Active' : 'Inactive'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteStaff(member)}
                        className="p-1.5 text-[#9C8B7A] hover:text-red-400"
                        aria-label={`Remove ${member.displayName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={handleAddStaff}
            className="lg:col-span-5 rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#C9A25E]" />
              <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
                Add Staff Account
              </h2>
            </div>
            <p className="text-xs text-[#A99A88]">
              Staff sign in securely with Google and only see their assigned orders and tasks.
            </p>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Staff Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Rohan Deshmukh"
                value={newStaff.displayName}
                onChange={(e) => setNewStaff({ ...newStaff, displayName: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A6] mb-1">Google Email Address</label>
              <input
                type="email"
                required
                placeholder="staff@email.com"
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                className="w-full rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3.5 py-2 text-sm text-[#F5EFE6]"
              />
            </div>
            <button
              type="submit"
              disabled={addingStaff}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C9A25E] px-4 py-2.5 text-xs font-semibold text-[#141210] hover:bg-[#DFBF83] disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              {addingStaff ? 'Adding Staff...' : 'Create Staff Account'}
            </button>
          </form>
        </section>
      )}

      {/* Assigned Orders Section (Live Status Updates) */}
      <section className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ChefHat className="w-5 h-5 text-[#C9A25E]" />
          <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
            {isManagerOrOwner ? 'Active Orders & Staff Assignment' : 'My Assigned Orders'}
          </h2>
        </div>

        {orders.length === 0 ? (
          <p className="text-sm text-[#A99A88] py-4">
            {isManagerOrOwner
              ? 'No active orders waiting to be assigned right now.'
              : 'You have no assigned orders right now.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-[#C9A25E]/15 bg-[#12100E] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-[#DFBF83] mr-2">
                      {order.orderCode}
                    </span>
                    <span className="text-sm font-medium text-[#F5EFE6]">
                      Table {order.tableCode}
                    </span>
                  </div>
                  <span className="font-mono text-sm tabular-nums text-[#E8DEC8]">
                    {formatInr(order.grandTotalInr)}
                  </span>
                </div>

                <p className="text-xs text-[#C8B9A6]">
                  Status: <strong>{ORDER_STATUS_LABEL[order.status]}</strong>
                  {order.assignedToName ? ` · Assigned to ${order.assignedToName}` : ' · Unassigned'}
                </p>

                <ul className="text-xs text-[#BFB09E] space-y-0.5">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      {item.quantity}× {item.itemName}
                    </li>
                  ))}
                </ul>

                {isManagerOrOwner && (
                  <select
                    disabled={busyOrderId === order.id}
                    value={order.assignedToAdminId || ''}
                    onChange={(e) => void handleAssignOrder(order.id, e.target.value)}
                    className="w-full rounded-lg border border-[#C9A25E]/25 bg-[#191512] px-3 py-1.5 text-xs text-[#F5EFE6]"
                  >
                    <option value="">Assign to staff member...</option>
                    {team
                      .filter((m) => m.isActive)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName} ({m.role})
                        </option>
                      ))}
                  </select>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {order.status === 'accepted' && (
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleUpdateOrderStatus(order.id, 'start_preparation')}
                      className="rounded-lg bg-[#C9A25E]/20 border border-[#C9A25E]/40 px-3 py-1.5 text-xs font-medium text-[#DFBF83]"
                    >
                      Start Preparation
                    </button>
                  )}
                  {(order.status === 'accepted' || order.status === 'preparing') && (
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleUpdateOrderStatus(order.id, 'mark_ready')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Ready
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button
                      type="button"
                      disabled={busyOrderId === order.id}
                      onClick={() => void handleUpdateOrderStatus(order.id, 'complete')}
                      className="rounded-lg bg-[#C9A25E] px-3 py-1.5 text-xs font-semibold text-[#141210]"
                    >
                      Complete Order
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Staff Tasks Section */}
      <section className="rounded-2xl border border-[#C9A25E]/20 bg-[#191512] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#C9A25E]" />
          <h2 className="font-serif text-xl font-semibold text-[#F5EFE6]">
            {isManagerOrOwner ? 'Staff Tasks' : 'My Tasks'}
          </h2>
        </div>

        {isManagerOrOwner && (
          <form onSubmit={handleCreateTask} className="grid grid-cols-1 sm:grid-cols-5 gap-3 pb-4 border-b border-[#C9A25E]/15">
            <input
              type="text"
              required
              placeholder="Task title (e.g. Wipe Table 04)"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              className="sm:col-span-2 rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <select
              required
              value={newTask.assignedToAdminId}
              onChange={(e) => setNewTask({ ...newTask, assignedToAdminId: e.target.value })}
              className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
            >
              <option value="">Assign to...</option>
              {team
                .filter((m) => m.isActive)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} ({m.role})
                  </option>
                ))}
            </select>
            <input
              type="text"
              placeholder="Table No. (opt)"
              value={newTask.tableCode}
              onChange={(e) => setNewTask({ ...newTask, tableCode: e.target.value })}
              className="rounded-lg border border-[#C9A25E]/20 bg-[#120F0D] px-3 py-2 text-xs text-[#F5EFE6]"
            />
            <button
              type="submit"
              disabled={addingTask}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C9A25E] px-4 py-2 text-xs font-semibold text-[#141210]"
            >
              <Plus className="w-3.5 h-3.5" />
              Assign Task
            </button>
          </form>
        )}

        {tasks.length === 0 ? (
          <p className="text-sm text-[#A99A88] py-3">No tasks assigned yet.</p>
        ) : (
          <ul className="divide-y divide-[#C9A25E]/12">
            {tasks.map((task) => (
              <li key={task.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p
                    className={`text-sm font-medium ${
                      task.status === 'completed' ? 'line-through text-[#8C7D6E]' : 'text-[#F5EFE6]'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-[#A99A88] mt-0.5">
                    Assigned to {task.assignedToName}
                    {task.tableCode ? ` · Table ${task.tableCode}` : ''}
                    {task.orderCode ? ` · ${task.orderCode}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={task.status}
                    onChange={(e) =>
                      void handleUpdateTaskStatus(
                        task.id,
                        e.target.value as 'pending' | 'in_progress' | 'completed',
                      )
                    }
                    className="rounded-lg border border-[#C9A25E]/25 bg-[#120F0D] px-2.5 py-1.5 text-xs text-[#F5EFE6]"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                  {task.status === 'completed' && (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                  {isManagerOrOwner && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteTask(task.id)}
                      className="p-1.5 text-[#9C8B7A] hover:text-red-400"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export const AdminStaffPage: React.FC = () => (
  <AdminLayout
    title="STAFF"
    subtitle="Manage staff accounts, assign live orders, and track tasks"
  >
    {({ latestOrderEvent }) => <StaffWorkspaceContent latestOrderEvent={latestOrderEvent} />}
  </AdminLayout>
);
