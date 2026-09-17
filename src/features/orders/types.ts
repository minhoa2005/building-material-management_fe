export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface BackendOrderDto {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  total_amount: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  created_at: string;
  items_count: number;
  notes?: string | null;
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
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  itemsCount: number;
  notes?: string;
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
