import { baseApi } from '@shared/lib';
import type {
  BackendOrderDto,
  BackendOrdersResponseDto,
  Order,
  OrderFilter,
  OrdersResponse,
  UpdateOrderStatusDto,
} from '../types';
import {
  mapBackendOrderToOrder,
  mapBackendOrdersResponseToOrdersResponse,
} from './orderMapping';

const STORAGE_KEY = 'wmsd_orders_data_v1';

const DEFAULT_ORDERS: BackendOrderDto[] = [
  {
    id: 'ord-101',
    order_number: 'DH-2026-001',
    customer_name: 'Công ty CP Xây Dựng Hòa Bình',
    customer_email: 'hoabinh.corp@ceratile.vn',
    phone: '0912 345 678',
    total_amount: 68600000,
    deposit_amount: 30000000,
    remaining_amount: 38600000,
    status: 'PROCESSING',
    created_at: '2026-09-15T08:30:00.000Z',
    items_count: 280,
    notes: 'Giao đợt 1 tại Biệt thự Gamuda. Lái xe nộp tiền mặt vào két.',
    product_name: 'Gạch lát Prime Khắc Kim 80x80',
    batch_allocated: 'Lô B08 (200m²) + Lô B09 (80m²)',
    delivery_phases: 'Đợt 1 / 2',
    driver_name: 'Nguyễn Văn Dũng',
    truck_plate: '29C-882.14',
  },
  {
    id: 'ord-102',
    order_number: 'DH-2026-002',
    customer_name: 'Nguyễn Văn An (Biệt thự Gamuda)',
    customer_email: 'nguyenvanan.kientruc@gmail.com',
    phone: '0988 123 456',
    total_amount: 42500000,
    deposit_amount: 15000000,
    remaining_amount: 27500000,
    status: 'PENDING',
    created_at: '2026-09-16T10:15:00.000Z',
    items_count: 150,
    notes: 'Khách cần xem mẫu thực tế trước khi xuất kho Tây Mỗ.',
    product_name: 'Gạch Viglacera Calacatta Marble 60x60',
    batch_allocated: 'Lô V12 (Kho Tây Mỗ)',
    delivery_phases: 'Đợt 1 / 1',
    driver_name: 'Trần Đình Trọng',
    truck_plate: '29H-512.80',
  },
  {
    id: 'ord-103',
    order_number: 'DH-2026-003',
    customer_name: 'Trần Thị Bích (Vinhomes Ocean Park)',
    customer_email: 'tranthibich.design@yahoo.com',
    phone: '0904 567 890',
    total_amount: 19800000,
    deposit_amount: 19800000,
    remaining_amount: 0,
    status: 'COMPLETED',
    created_at: '2026-09-14T14:45:00.000Z',
    items_count: 80,
    notes: 'Đã thanh toán 100% qua chuyển khoản Vietcombank.',
    product_name: 'Gạch ốp tường Taicera Men Matt 30x60',
    batch_allocated: 'Lô T04 (Kho Phụ 2)',
    delivery_phases: 'Đợt 1 / 1 (Hoàn tất)',
    driver_name: 'Lê Văn Cường',
    truck_plate: '29C-339.42',
  },
  {
    id: 'ord-104',
    order_number: 'DH-2026-004',
    customer_name: 'Đại lý VLXD Tuấn Hưng',
    customer_email: 'gachmentuanhung@gmail.com',
    phone: '0977 889 900',
    total_amount: 125000000,
    deposit_amount: 50000000,
    remaining_amount: 75000000,
    status: 'PROCESSING',
    created_at: '2026-09-17T09:00:00.000Z',
    items_count: 500,
    notes: 'Xuất kho tổng Long Biên. Đơn vị mua sỉ công trình lớn.',
    product_name: 'Gạch Granite Đồng Tâm 80x80 Cát Vàng',
    batch_allocated: 'Lô DT-09 (Kho Tổng)',
    delivery_phases: 'Đợt 2 / 3',
    driver_name: 'Phạm Đức Thắng',
    truck_plate: '29C-991.68',
  },
  {
    id: 'ord-105',
    order_number: 'DH-2026-005',
    customer_name: 'Lê Hoàng Minh (Nhà phố Hà Đông)',
    customer_email: 'hoangminh.lh@gmail.com',
    phone: '0936 221 144',
    total_amount: 8500000,
    deposit_amount: 0,
    remaining_amount: 8500000,
    status: 'CANCELLED',
    created_at: '2026-09-13T11:20:00.000Z',
    items_count: 40,
    notes: 'Khách hủy đơn do đổi mẫu sang gạch sân vườn Cotto đỏ.',
    product_name: 'Gạch bông trang trí cổ điển 20x20',
    batch_allocated: 'Chưa phân bổ',
    delivery_phases: 'Đã hủy',
    driver_name: 'Chưa điều xe',
    truck_plate: '-',
  },
  {
    id: 'ord-106',
    order_number: 'DH-2026-006',
    customer_name: 'Công ty TNHH Nội Thất Sang Trọng',
    customer_email: 'sangtrong.decor@gmail.com',
    phone: '0915 678 123',
    total_amount: 54200000,
    deposit_amount: 25000000,
    remaining_amount: 29200000,
    status: 'PENDING',
    created_at: '2026-09-18T08:15:00.000Z',
    items_count: 220,
    notes: 'Chờ đối tác chuyển tiền cọc đợt 1 rồi mới bốc gạch lên xe.',
    product_name: 'Gạch thanh giả gỗ Prime 15x80 Teak',
    batch_allocated: 'Lô B01 (Kệ K1-B08)',
    delivery_phases: 'Đợt 1 / 2',
    driver_name: 'Đang xếp tài xế',
    truck_plate: '-',
  },
];

function getStoredOrders(): BackendOrderDto[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }
  return DEFAULT_ORDERS;
}

function saveStoredOrders(orders: BackendOrderDto[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

function filterMockOrders(filter?: OrderFilter | void): BackendOrdersResponseDto {
  let list = getStoredOrders();
  if (filter?.search) {
    const s = filter.search.toLowerCase();
    list = list.filter(
      (o) =>
        o.order_number.toLowerCase().includes(s) ||
        o.customer_name.toLowerCase().includes(s) ||
        o.customer_email.toLowerCase().includes(s),
    );
  }
  if (filter?.status) {
    list = list.filter((o) => o.status.toLowerCase() === filter.status?.toLowerCase());
  }
  const page = filter?.page ?? 1;
  const pageSize = filter?.pageSize ?? 10;
  const start = (page - 1) * pageSize;
  const pagedItems = list.slice(start, start + pageSize);
  return {
    items: pagedItems,
    total: list.length,
    page,
    page_size: pageSize,
  };
}

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getOrders: build.query<OrdersResponse, OrderFilter | void>({
      async queryFn(filter) {
        return {
          data: mapBackendOrdersResponseToOrdersResponse(filterMockOrders(filter)),
        };
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Orders' as const, id })),
              { type: 'Orders', id: 'LIST' },
            ]
          : [{ type: 'Orders', id: 'LIST' }],
    }),

    getOrderById: build.query<Order, string>({
      async queryFn(id) {
        const order = getStoredOrders().find((o) => o.id === id);
        if (order) {
          return { data: mapBackendOrderToOrder(order) };
        }
        return {
          error: {
            status: 404,
            data: { message: `Order ${id} not found` },
          },
        };
      },
      providesTags: (_result, _error, id) => [{ type: 'Orders', id }],
    }),

    updateOrderStatus: build.mutation<Order, UpdateOrderStatusDto>({
      async queryFn({ id, status }) {
        const list = getStoredOrders();
        const order = list.find((o) => o.id === id);
        if (order) {
          order.status = status.toUpperCase() as BackendOrderDto['status'];
          saveStoredOrders(list);
          return { data: mapBackendOrderToOrder(order) };
        }
        return {
          error: {
            status: 404,
            data: { message: `Order ${id} not found` },
          },
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Orders', id },
        { type: 'Orders', id: 'LIST' },
      ],
    }),
    createOrder: build.mutation<Order, Partial<Order>>({
      async queryFn(newOrder) {
        const list = getStoredOrders();
        const nextId = `ord-${Date.now().toString().slice(-4)}`;
        const orderNumber = newOrder.orderNumber || `DH-2026-${String(list.length + 1).padStart(3, '0')}`;
        const dto: BackendOrderDto = {
          id: nextId,
          order_number: orderNumber,
          customer_name: newOrder.customerName || 'Khách hàng Tân Thương',
          customer_email: newOrder.customerEmail || '',
          phone: newOrder.phone || '',
          total_amount: newOrder.totalAmount || 0,
          deposit_amount: newOrder.depositAmount || 0,
          remaining_amount: (newOrder.totalAmount || 0) - (newOrder.depositAmount || 0),
          status: ((newOrder.status?.toUpperCase() as BackendOrderDto['status']) || 'PENDING'),
          created_at: new Date().toISOString(),
          items_count: newOrder.itemsCount || 100,
          notes: newOrder.notes || null,
          product_name: newOrder.productName || 'Gạch lát cao cấp Tân Thương',
          batch_allocated: newOrder.batchAllocated || 'Lô kho chính',
          delivery_phases: newOrder.deliveryPhases || 'Đợt 1 / 1',
          driver_name: newOrder.driverName || 'Chưa điều xe',
          truck_plate: newOrder.truckPlate || '-',
        };
        list.unshift(dto);
        saveStoredOrders(list);
        return { data: mapBackendOrderToOrder(dto) };
      },
      invalidatesTags: [{ type: 'Orders', id: 'LIST' }],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useUpdateOrderStatusMutation,
  useCreateOrderMutation,
} = ordersApi;
