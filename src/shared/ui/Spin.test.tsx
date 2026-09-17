import { render, screen } from '@testing-library/react';
import { Spin as AntSpin } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Spin } from './Spin';

describe('Spin Component - Empirical Compatibility & Edge Cases', () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  const expectNoDeprecationWarnings = () => {
    const allCalls = [
      ...warnSpy.mock.calls.map((c: unknown[]) => c.join(' ')),
      ...errorSpy.mock.calls.map((c: unknown[]) => c.join(' ')),
    ];
    const deprecationWarnings = allCalls.filter(
      (msg) => msg.includes('deprecated') || msg.includes('[antd: Spin]'),
    );
    expect(deprecationWarnings).toEqual([]);
  };

  describe('Ant Design Oracle Verification', () => {
    it('confirms raw AntSpin emits deprecation warning when passed tip', () => {
      render(<AntSpin tip="raw tip" />);
      const allCalls = [
        ...warnSpy.mock.calls.map((c: unknown[]) => c.join(' ')),
        ...errorSpy.mock.calls.map((c: unknown[]) => c.join(' ')),
      ];
      const hasWarning = allCalls.some(
        (msg) => msg.includes('[antd: Spin]') && msg.includes('`tip` is deprecated'),
      );
      expect(hasWarning).toBe(true);
    });
  });

  describe('Prop Combinations: tip and description', () => {
    it('1. Only `tip` is passed: renders tip as description without antd deprecation warning', () => {
      render(
        <Spin tip="Legacy loading tip...">
          <div>Nội dung con</div>
        </Spin>,
      );

      expect(screen.getByText('Legacy loading tip...')).toBeInTheDocument();
      expect(screen.getByText('Nội dung con')).toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('2. Only `description` is passed: renders description without warning', () => {
      render(
        <Spin description="Modern loading description...">
          <div>Nội dung con</div>
        </Spin>,
      );

      expect(screen.getByText('Modern loading description...')).toBeInTheDocument();
      expect(screen.getByText('Nội dung con')).toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('3. Both `tip` and `description` are passed: `description` takes precedence', () => {
      render(
        <Spin tip="Legacy tip to be ignored" description="Priority modern description">
          <div>Nội dung con</div>
        </Spin>,
      );

      expect(screen.getByText('Priority modern description')).toBeInTheDocument();
      expect(screen.queryByText('Legacy tip to be ignored')).not.toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('4. Neither `tip` nor `description` is passed: renders cleanly without text', () => {
      const { container } = render(
        <Spin>
          <div>Nội dung con</div>
        </Spin>,
      );

      expect(screen.getByText('Nội dung con')).toBeInTheDocument();
      expect(container.querySelector('.ant-spin')).toBeInTheDocument();
      expect(container.querySelector('.ant-spin-text')).not.toBeInTheDocument();
      expectNoDeprecationWarnings();
    });
  });

  describe('Corner and Edge Cases', () => {
    it('Empty string description `""` with legacy `tip`: preserves empty string via nullish coalescing', () => {
      const { container } = render(
        <Spin tip="Fallback legacy tip" description="">
          <div>Nội dung con</div>
        </Spin>,
      );

      // Nullish coalescing (??) treats "" as non-nullish, so "Fallback legacy tip" must NOT override ""
      expect(screen.queryByText('Fallback legacy tip')).not.toBeInTheDocument();
      expect(container.querySelector('.ant-spin')).toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('Null description `null` with legacy `tip`: falls back to `tip`', () => {
      render(
        <Spin tip="Fallback from null" description={null as unknown as ReactNode}>
          <div>Nội dung con</div>
        </Spin>,
      );

      expect(screen.getByText('Fallback from null')).toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('Complex ReactNode as description: renders nested React elements', () => {
      render(
        <Spin
          description={
            <span data-testid="custom-spinner-desc">
              <strong>Đang tải</strong> hồ sơ xe...
            </span>
          }
        >
          <div>Nội dung con</div>
        </Spin>,
      );

      const customNode = screen.getByTestId('custom-spinner-desc');
      expect(customNode).toBeInTheDocument();
      expect(customNode).toHaveTextContent('Đang tải hồ sơ xe...');
      expectNoDeprecationWarnings();
    });

    it('Complex ReactNode as legacy tip: renders nested React elements', () => {
      render(
        <Spin
          tip={
            <span data-testid="custom-legacy-tip">
              <strong>Tip:</strong> Đang kết nối server...
            </span>
          }
        >
          <div>Nội dung con</div>
        </Spin>,
      );

      const customNode = screen.getByTestId('custom-legacy-tip');
      expect(customNode).toBeInTheDocument();
      expect(customNode).toHaveTextContent('Tip: Đang kết nối server...');
      expectNoDeprecationWarnings();
    });

    it('Passes through className and other AntSpin props', () => {
      const { container } = render(
        <Spin
          className="custom-claim-spin"
          size="large"
          spinning={true}
          data-testid="claim-spin"
        />,
      );

      const spinElement = container.querySelector('.ant-spin');
      expect(spinElement).toBeInTheDocument();
      expect(spinElement).toHaveClass('custom-claim-spin');
      expect(spinElement).toHaveClass('ant-spin-lg');
      expectNoDeprecationWarnings();
    });

    it('Respects spinning={false}', () => {
      const { container } = render(
        <Spin spinning={false}>
          <div>Nội dung không tải</div>
        </Spin>,
      );

      expect(screen.getByText('Nội dung không tải')).toBeInTheDocument();
      const spinElement = container.querySelector('.ant-spin-spinning');
      expect(spinElement).not.toBeInTheDocument();
      expectNoDeprecationWarnings();
    });

    it('Standalone Spin without children: renders description and spinner', () => {
      render(<Spin tip="Standalone loading tip" />);
      expect(screen.getByText('Standalone loading tip')).toBeInTheDocument();
      expectNoDeprecationWarnings();
    });
  });
});
