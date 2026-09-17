import { describe, expect, it } from 'vitest';

import { COLORS } from './colors';

describe('COLORS', () => {
  it('defines the a2 brand teal as primary', () => {
    expect(COLORS.brand.primary).toBe('#06a897');
  });

  it('defines the sidebar width used by AppSidebar', () => {
    expect(COLORS.sidebar.width).toBe(274);
  });

  it('defines the status danger color used by form validation', () => {
    expect(COLORS.status.danger.text).toBe('#cf1322');
  });

  it('keeps every chart color a 6-digit hex drawn from the brand ramp', () => {
    for (const value of Object.values(COLORS.chart)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
    // The donut segments must stay on-brand: each one is a rung of the brand
    // ramp, darkest stage first. Asserting the identity here is what stops the
    // chart palette drifting away from the rest of the design system.
    expect(COLORS.chart.donutInspection).toBe(COLORS.brand.ramp[900]);
    expect(COLORS.chart.donutClaim).toBe(COLORS.brand.ramp[600]);
    expect(COLORS.chart.donutApproval).toBe(COLORS.brand.ramp[400]);
    expect(COLORS.chart.donutAccounting).toBe(COLORS.brand.ramp[200]);
  });

  it('defines the neutral badge trio used by table status badges', () => {
    expect(COLORS.neutral).toEqual({
      bg: '#f3f4f6',
      text: '#4b5563',
      border: '#e5e7eb',
    });
  });

  it('defines the pill group palette used by sub-tab switchers', () => {
    expect(COLORS.pill).toEqual({
      bg: '#f1f5f9',
      text: '#64748b',
      activeText: '#0f172a',
      activeBg: '#ffffff',
    });
  });

  it('keeps the soft input and active-row backgrounds on the shared bg group', () => {
    expect(COLORS.bg.inputSoft).toBe('#f9fafb');
    expect(COLORS.bg.rowActive).toBe(COLORS.brand.ramp[50]);
  });
});
