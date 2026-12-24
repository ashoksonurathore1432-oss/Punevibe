export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'rejected';

export interface RestaurantSettingsDTO {
  id: number;
  restaurantName: string;
  tagline: string;
  logoUrl: string;
  contactNumber: string;
  email: string;
  address: string;
  gstin: string;
  currency: string;
  gstEnabled: boolean;
  gstRate: number;
  gstInclusive: boolean;
  serviceChargeEnabled: boolean;
  serviceChargeRate: number;
  otherChargeLabel: string;
  otherChargeAmount: number;
  defaultPrepTimeMinutes: number;
  notificationsEnabled: boolean;
  updatedAt: string;
}

export interface MenuItemDTO {
  id: number;
  categoryId: number;
  name: string;
  description: string;
  priceInr: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  isEnabled: boolean;
  sortOrder: number;
}

export interface MenuCategoryDTO {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  pageNumber: number;
  heroImageUrl: string;
  sortOrder: number;
  isActive: boolean;
  items: MenuItemDTO[];
}

export interface RestaurantTableDTO {
  id: number;
  tableCode: string;
  tableName: string;
  seatingCapacity: number;
  zone: string;
  isActive: boolean;
  createdAt: string;
  qrCode?: {
    id: number;
    tableId: number;
    targetUrl: string;
    qrToken: string;
    qrDataUrl: string;
    updatedAt: string;
  } | null;
}

export interface OrderItemDTO {
  id: number;
  orderId: number;
  menuItemId: number | null;
  itemName: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  isVeg: boolean;
}

export interface OrderStatusHistoryDTO {
  id: number;
  orderId: number;
  status: OrderStatus;
  note: string;
  changedBy: string;
  createdAt: string;
}

export interface OrderDTO {
  id: number;
  orderCode: string;
  tableId: number | null;
  tableCode: string;
  customerName: string;
  customerPhone: string;
  specialNotes: string;
  status: OrderStatus;
  subtotalInr: number;
  gstEnabled: boolean;
  gstRate: number;
  gstInclusive: boolean;
  gstAmountInr: number;
  serviceChargeRate: number;
  serviceChargeInr: number;
  otherChargeLabel: string;
  otherChargeInr: number;
  grandTotalInr: number;
  estimatedPrepMinutes: number;
  acceptedAt: string | null;
  prepStartedAt: string | null;
  prepTimerPaused: boolean;
  prepRemainingSeconds: number | null;
  prepExpectedReadyAt: string | null;
  readyAt: string | null;
  completedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string;
  assignedToAdminId: number | null;
  assignedToName: string;
  assignedToEmail: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
  history?: OrderStatusHistoryDTO[];
}

export interface StaffTaskDTO {
  id: number;
  title: string;
  description: string;
  assignedToAdminId: number;
  assignedToName: string;
  orderCode: string;
  tableCode: string;
  status: 'pending' | 'in_progress' | 'completed';
  createdBy: string;
  createdAt: string;
  completedAt: string | null;
}

export interface StaffNotificationDTO {
  id: number;
  tableId: number | null;
  tableCode: string;
  type: 'call_staff' | 'new_order' | 'system';
  message: string;
  isResolved: boolean;
  resolvedBy: string;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminUserDTO {
  id: number;
  uid: string | null;
  email: string;
  displayName: string;
  role: 'owner' | 'manager' | 'staff';
  isActive: boolean;
  createdAt: string;
}

export interface CartItem {
  menuItemId: number;
  name: string;
  priceInr: number;
  quantity: number;
  isVeg: boolean;
  imageUrl: string;
  categoryName?: string;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Waiting for Approval',
  accepted: 'Order Accepted',
  preparing: 'Preparing Your Food',
  ready: 'Order Ready',
  completed: 'Completed',
  rejected: 'Rejected',
};
