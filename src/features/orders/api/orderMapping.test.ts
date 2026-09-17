import { describe, it, expect } from 'vitest';
import {
  mapBackendOrderToOrder,
  mapBackendOrdersResponseToOrdersResponse,
  mapBackendStatusToDomain,
} from './orderMapping';
import type { BackendOrderDto, BackendOrdersResponseDto } from '../types';

describe('orderMapping', () => {
  describe('mapBackendStatusToDomain', () => {
    it('maps backend statuses to domain statuses correctly', () => {
      expect(mapBackendStatusToDomain('PENDING')).toBe('pending');
      expect(mapBackendStatusToDomain('PROCESSING')).toBe('processing');
      expect(mapBackendStatusToDomain('COMPLETED')).toBe('completed');
      expect(mapBackendStatusToDomain('CANCELLED')).toBe('cancelled');
    });

    it('defaults unknown status to pending', () => {
      // @ts-expect-error Testing runtime fallback
      expect(mapBackendStatusToDomain('UNKNOWN_STATUS')).toBe('pending');
    });
  });

  describe('mapBackendOrderToOrder', () => {
    it('transforms backend snake_case DTO into domain camelCase model', () => {
      const dto: BackendOrderDto = {
        id: 'ord-1',
        order_number: 'ORD-001',
        customer_name: 'John Doe',
        customer_email: 'john@example.com',
        total_amount: 150.5,
        status: 'PENDING',
        created_at: '2026-09-17T00:00:00.000Z',
        items_count: 2,
        notes: 'Special request',
      };

      const result = mapBackendOrderToOrder(dto);

      expect(result).toEqual({
        id: 'ord-1',
        orderNumber: 'ORD-001',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        totalAmount: 150.5,
        status: 'pending',
        createdAt: '2026-09-17T00:00:00.000Z',
        itemsCount: 2,
        notes: 'Special request',
      });
    });

    it('converts null notes to undefined', () => {
      const dto: BackendOrderDto = {
        id: 'ord-2',
        order_number: 'ORD-002',
        customer_name: 'Jane Smith',
        customer_email: 'jane@example.com',
        total_amount: 200,
        status: 'COMPLETED',
        created_at: '2026-09-17T00:00:00.000Z',
        items_count: 1,
        notes: null,
      };

      const result = mapBackendOrderToOrder(dto);
      expect(result.notes).toBeUndefined();
    });
  });

  describe('mapBackendOrdersResponseToOrdersResponse', () => {
    it('transforms paginated backend response', () => {
      const backendResponse: BackendOrdersResponseDto = {
        items: [
          {
            id: 'ord-1',
            order_number: 'ORD-001',
            customer_name: 'John Doe',
            customer_email: 'john@example.com',
            total_amount: 50,
            status: 'PROCESSING',
            created_at: '2026-09-17T00:00:00.000Z',
            items_count: 1,
          },
        ],
        total: 1,
        page: 1,
        page_size: 10,
      };

      const result = mapBackendOrdersResponseToOrdersResponse(backendResponse);

      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.pageSize).toBe(10);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].orderNumber).toBe('ORD-001');
      expect(result.data[0].status).toBe('processing');
    });
  });
});
