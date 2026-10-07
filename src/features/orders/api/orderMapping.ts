import type {
  BackendOrderDto,
  BackendOrdersResponseDto,
  Order,
  OrdersResponse,
  OrderStatus,
} from '../types';

export function mapBackendStatusToDomain(status: BackendOrderDto['status']): OrderStatus {
  switch (status) {
    case 'PENDING':
      return 'pending';
    case 'PROCESSING':
      return 'processing';
    case 'COMPLETED':
      return 'completed';
    case 'CANCELLED':
      return 'cancelled';
    default:
      return 'pending';
  }
}

export function mapBackendOrderToOrder(dto: BackendOrderDto): Order {
  return {
    id: dto.id,
    orderNumber: dto.order_number,
    customerName: dto.customer_name,
    customerEmail: dto.customer_email,
    phone: dto.phone,
    totalAmount: dto.total_amount,
    depositAmount: dto.deposit_amount,
    remainingAmount: dto.remaining_amount,
    status: mapBackendStatusToDomain(dto.status),
    createdAt: dto.created_at,
    itemsCount: dto.items_count,
    notes: dto.notes ?? undefined,
    productName: dto.product_name,
    batchAllocated: dto.batch_allocated,
    deliveryPhases: dto.delivery_phases,
    driverName: dto.driver_name,
    truckPlate: dto.truck_plate,
  };
}

export function mapBackendOrdersResponseToOrdersResponse(
  response: BackendOrdersResponseDto,
): OrdersResponse {
  return {
    data: response.items.map(mapBackendOrderToOrder),
    total: response.total,
    page: response.page,
    pageSize: response.page_size,
  };
}
