import { describe, it, expect } from 'vitest';
import {
  canTransitionOrder,
  getOrderStatusColor,
  getOrderStatusLabel,
} from './orderStatus';

describe('orderStatus lib', () => {
  describe('canTransitionOrder', () => {
    it('allows pending to transition to processing or cancelled', () => {
      expect(canTransitionOrder('pending', 'processing')).toBe(true);
      expect(canTransitionOrder('pending', 'cancelled')).toBe(true);
      expect(canTransitionOrder('pending', 'completed')).toBe(false);
    });

    it('allows processing to transition to completed or cancelled', () => {
      expect(canTransitionOrder('processing', 'completed')).toBe(true);
      expect(canTransitionOrder('processing', 'cancelled')).toBe(true);
      expect(canTransitionOrder('processing', 'pending')).toBe(false);
    });

    it('does not allow completed or cancelled orders to transition', () => {
      expect(canTransitionOrder('completed', 'pending')).toBe(false);
      expect(canTransitionOrder('completed', 'cancelled')).toBe(false);
      expect(canTransitionOrder('cancelled', 'pending')).toBe(false);
      expect(canTransitionOrder('cancelled', 'processing')).toBe(false);
    });
  });

  describe('getOrderStatusLabel', () => {
    it('returns human-readable status labels', () => {
      expect(getOrderStatusLabel('pending')).toBe('Pending');
      expect(getOrderStatusLabel('processing')).toBe('Processing');
      expect(getOrderStatusLabel('completed')).toBe('Completed');
      expect(getOrderStatusLabel('cancelled')).toBe('Cancelled');
    });
  });

  describe('getOrderStatusColor', () => {
    it('returns theme status colors for Antd tags', () => {
      expect(getOrderStatusColor('pending')).toBe('gold');
      expect(getOrderStatusColor('processing')).toBe('blue');
      expect(getOrderStatusColor('completed')).toBe('green');
      expect(getOrderStatusColor('cancelled')).toBe('red');
    });
  });
});
