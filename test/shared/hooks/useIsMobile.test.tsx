import { act, cleanup, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { useIsMobile } from '@shared/hooks';
import { ReplenishmentProductTable } from '@features/replenishments/components/ReplenishmentProductTable';

const originalMatchMedia = window.matchMedia;

function createMatchMediaMock(initialWidth: number) {
  let width = initialWidth;
  const listeners = new Map<string, Set<(e: MediaQueryListEvent) => void>>();

  const matchesQuery = (query: string) => {
    const match = /\(max-width:\s*(\d+)px\)/.exec(query);
    if (!match) return false;
    return width <= Number(match[1]);
  };

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => {
      if (!listeners.has(query)) listeners.set(query, new Set());
      const queryListeners = listeners.get(query)!;
      return {
        get matches() {
          return matchesQuery(query);
        },
        media: query,
        onchange: null,
        addListener: (fn) => queryListeners.add(fn as (e: MediaQueryListEvent) => void),
        removeListener: (fn) => queryListeners.delete(fn as (e: MediaQueryListEvent) => void),
        addEventListener: (_type, fn) => queryListeners.add(fn as (e: MediaQueryListEvent) => void),
        removeEventListener: (_type, fn) => queryListeners.delete(fn as (e: MediaQueryListEvent) => void),
        dispatchEvent: () => false,
      };
    },
  });

  return {
    setWidth(nextWidth: number) {
      width = nextWidth;
      for (const [query, set] of listeners.entries()) {
        const event = { matches: matchesQuery(query), media: query } as MediaQueryListEvent;
        set.forEach((fn) => fn(event));
      }
    },
  };
}

function Probe({ maxWidth }: { maxWidth?: number }) {
  const mobile = useIsMobile(maxWidth);
  return <div data-testid="probe">{mobile ? 'mobile' : 'desktop'}</div>;
}

afterEach(() => {
  cleanup();
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: originalMatchMedia,
  });
});

describe('useIsMobile', () => {
  it('detects mobile vs desktop breakpoints and reacts to viewport changes', () => {
    const media = createMatchMediaMock(390);
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('mobile');

    act(() => {
      media.setWidth(1280);
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('desktop');
  });

  it('supports custom maxWidth breakpoint (1023px for wide editable grids)', () => {
    const media = createMatchMediaMock(900);
    render(<Probe maxWidth={1023} />);
    expect(screen.getByTestId('probe')).toHaveTextContent('mobile');

    act(() => {
      media.setWidth(1024);
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('desktop');
  });

  it('switches ReplenishmentProductTable to mobile cards without duplicating form controls', () => {
    createMatchMediaMock(390);
    render(
      <Provider store={store}>
        <ReplenishmentProductTable
          lines={[
            {
              _rowKey: 'line-1',
              productId: 'p1',
              enteredUnit: 'PIECE',
              sourceChoice: 'MANUAL_OTHER',
              enteredQty: '10',
              reasonNote: 'Kiểm tra mobile',
            },
          ]}
          products={[
            {
              id: 'p1',
              sku: 'GAC-001',
              name: 'Gạch lát Prime 60x60',
              baseUnit: 'PIECE',
              lengthMm: '600',
              widthMm: '600',
            },
          ]}
          sources={[]}
          warehouseId="w1"
          authorized
          onChange={vi.fn()}
        />
      </Provider>,
    );

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Số lượng yêu cầu')).toHaveLength(1);
    expect(screen.getByText('GAC-001')).toBeInTheDocument();
  });
});
