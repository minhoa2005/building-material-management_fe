// Types for the legacy /orders MSW mock used by the shared test setup (moved here 23/11/2026 when the unused orders feature was removed).
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface BackendOrderDto {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  phone?: string;
  total_amount: number;
  deposit_amount?: number;
  remaining_amount?: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  created_at: string;
  items_count: number;
  notes?: string | null;
  product_name?: string;
  batch_allocated?: string;
  delivery_phases?: string;
  driver_name?: string;
  truck_plate?: string;
}

export interface BackendOrdersResponseDto {
  items: BackendOrderDto[];
  total: number;
  page: number;
  page_size: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  phone?: string;
  totalAmount: number;
  depositAmount?: number;
  remainingAmount?: number;
  status: OrderStatus;
  createdAt: string;
  itemsCount: number;
  notes?: string;
  productName?: string;
  batchAllocated?: string;
  deliveryPhases?: string;
  driverName?: string;
  truckPlate?: string;
}

export interface OrderFilter {
  search?: string;
  status?: OrderStatus;
  page?: number;
  pageSize?: number;
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  pageSize: number;
}

export interface UpdateOrderStatusDto {
  id: string;
  status: OrderStatus;
}
