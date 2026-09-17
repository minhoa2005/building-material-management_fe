import { http, HttpResponse } from 'msw';
import type {
  BackendOrderDto,
  BackendOrdersResponseDto,
  OrderFilter,
  OrderStatus,
} from '../src/features/orders/types';

let mockOrders: BackendOrderDto[] = [
  {
    id: 'ord-101',
    order_number: 'ORD-2026-001',
    customer_name: 'Nguyen Van A',
    customer_email: 'nguyenvana@example.com',
    total_amount: 1500000,
    status: 'PENDING',
    created_at: '2026-09-15T08:30:00.000Z',
    items_count: 3,
    notes: 'Urgent delivery requested',
  },
  {
    id: 'ord-102',
    order_number: 'ORD-2026-002',
    customer_name: 'Tran Thi B',
    customer_email: 'tranthib@example.com',
    total_amount: 850000,
    status: 'PROCESSING',
    created_at: '2026-09-16T10:15:00.000Z',
    items_count: 2,
    notes: null,
  },
  {
    id: 'ord-103',
    order_number: 'ORD-2026-003',
    customer_name: 'Le Van C',
    customer_email: 'levanc@example.com',
    total_amount: 3200000,
    status: 'COMPLETED',
    created_at: '2026-09-14T14:45:00.000Z',
    items_count: 5,
    notes: 'Gift wrapped',
  },
];

export const handlers = [
  // Search / List orders
  http.post('*/api/orders/search', async ({ request }) => {
    const filter = ((await request.json().catch(() => ({}))) || {}) as OrderFilter;
    let filtered = [...mockOrders];

    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      filtered = filtered.filter(
        (o) =>
          o.order_number.toLowerCase().includes(searchLower) ||
          o.customer_name.toLowerCase().includes(searchLower),
      );
    }

    if (filter.status) {
      filtered = filtered.filter(
        (o) => o.status.toLowerCase() === filter.status?.toLowerCase(),
      );
    }

    const response: BackendOrdersResponseDto = {
      items: filtered,
      total: filtered.length,
      page: filter.page ?? 1,
      page_size: filter.pageSize ?? 10,
    };

    return HttpResponse.json(response);
  }),

  // Get order by id
  http.get('*/api/orders/:id', ({ params }) => {
    const { id } = params;
    const order = mockOrders.find((o) => o.id === id);

    if (!order) {
      return new HttpResponse(
        JSON.stringify({ message: `Order ${id} not found` }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return HttpResponse.json(order);
  }),

  // Update order status
  http.patch('*/api/orders/:id/status', async ({ params, request }) => {
    const { id } = params;
    const body = (await request.json()) as { status: OrderStatus };
    const order = mockOrders.find((o) => o.id === id);

    if (!order) {
      return new HttpResponse(
        JSON.stringify({ message: `Order ${id} not found` }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }

    order.status = body.status.toUpperCase() as BackendOrderDto['status'];
    return HttpResponse.json(order);
  }),
];

export function resetMockOrders() {
  mockOrders = [
    {
      id: 'ord-101',
      order_number: 'ORD-2026-001',
      customer_name: 'Nguyen Van A',
      customer_email: 'nguyenvana@example.com',
      total_amount: 1500000,
      status: 'PENDING',
      created_at: '2026-09-15T08:30:00.000Z',
      items_count: 3,
      notes: 'Urgent delivery requested',
    },
    {
      id: 'ord-102',
      order_number: 'ORD-2026-002',
      customer_name: 'Tran Thi B',
      customer_email: 'tranthib@example.com',
      total_amount: 850000,
      status: 'PROCESSING',
      created_at: '2026-09-16T10:15:00.000Z',
      items_count: 2,
      notes: null,
    },
    {
      id: 'ord-103',
      order_number: 'ORD-2026-003',
      customer_name: 'Le Van C',
      customer_email: 'levanc@example.com',
      total_amount: 3200000,
      status: 'COMPLETED',
      created_at: '2026-09-14T14:45:00.000Z',
      items_count: 5,
      notes: 'Gift wrapped',
    },
  ];
}
