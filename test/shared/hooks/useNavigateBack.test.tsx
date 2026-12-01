import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { useNavigateBack } from '@shared/hooks/useNavigateBack';

function TestHarness({ fallbackPath }: { fallbackPath: string }) {
  const goBack = useNavigateBack(fallbackPath);
  const location = useLocation();

  return (
    <div>
      <span data-testid="current-path">{`${location.pathname}${location.search}`}</span>
      <button type="button" onClick={goBack}>
        Back
      </button>
    </div>
  );
}

describe('useNavigateBack', () => {
  const originalHistoryState = window.history.state;

  afterEach(() => {
    window.history.replaceState(originalHistoryState, '', window.location.href);
  });

  it('navigates back to the previous page when history exists', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/purchase-orders/po-1?tab=items', '/inspections/insp-1']}>
        <Routes>
          <Route path="/purchase-orders/:id" element={<TestHarness fallbackPath="/inspections" />} />
          <Route path="/inspections/:id" element={<TestHarness fallbackPath="/inspections" />} />
          <Route path="/inspections" element={<TestHarness fallbackPath="/inspections" />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByTestId('current-path')).toHaveTextContent('/inspections/insp-1');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/purchase-orders/po-1?tab=items');
  });

  it('falls back to fallbackPath when opened directly with no prior history', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/inspections/insp-1']}>
        <Routes>
          <Route path="/inspections/:id" element={<TestHarness fallbackPath="/inspections" />} />
          <Route path="/inspections" element={<TestHarness fallbackPath="/inspections" />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/inspections');
  });

  it('falls back when browser history.state matches location.key with idx === 0', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[{ pathname: '/inspections/insp-1', key: 'replaced-root' }]}>
        <Routes>
          <Route
            path="/inspections/:id"
            element={
              <>
                <HistorySync idx={0} locationKey="replaced-root" />
                <TestHarness fallbackPath="/inspections" />
              </>
            }
          />
          <Route path="/inspections" element={<TestHarness fallbackPath="/inspections" />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('current-path')).toHaveTextContent('/inspections');
  });
});

function HistorySync({ idx, locationKey }: { idx: number; locationKey: string }) {
  window.history.replaceState({ idx, key: locationKey }, '');
  return null;
}
