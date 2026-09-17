import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@shared/lib';
import { OrderPage } from './OrderPage';

function renderWithStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware),
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
}

describe('OrderPage Integration', () => {
  it('renders order management interface and loads orders from API', async () => {
    renderWithStore(<OrderPage />);

    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('Search by order # or customer'),
    ).toBeInTheDocument();

    // Wait for MSW to return data and table to render items
    await waitFor(() => {
      expect(screen.getByText('ORD-2026-001')).toBeInTheDocument();
      expect(screen.getByText('Nguyen Van A')).toBeInTheDocument();
      expect(screen.getByText('Tran Thi B')).toBeInTheDocument();
    });

    expect(screen.getByText(/Total 3 orders/i)).toBeInTheDocument();
  });

  it('opens order detail modal when clicking order number and closes on close button', async () => {
    renderWithStore(<OrderPage />);

    await waitFor(() => {
      expect(screen.getByText('ORD-2026-001')).toBeInTheDocument();
    });

    const orderButton = screen.getByRole('button', { name: 'ORD-2026-001' });
    fireEvent.click(orderButton);

    // Modal should be visible with details
    await waitFor(() => {
      expect(document.body.textContent).toContain('Order Details: ORD-2026-001');
      expect(document.body.textContent).toContain('nguyenvana@example.com');
      expect(document.body.textContent).toContain('Urgent delivery requested');
    });

    // Close the modal via close button
    const closeButtons = screen.getAllByRole('button', { name: /close/i });
    fireEvent.click(closeButtons[0]);

    await waitFor(() => {
      expect(document.body.textContent).not.toContain('Urgent delivery requested');
    });
  });

  it('updates order status when user clicks action button', async () => {
    renderWithStore(<OrderPage />);

    await waitFor(() => {
      expect(screen.getByText('ORD-2026-001')).toBeInTheDocument();
    });

    // ORD-2026-001 is pending, so it has a 'Process' button
    const processButton = screen.getByRole('button', { name: /process/i });
    expect(processButton).toBeInTheDocument();

    fireEvent.click(processButton);

    // After mutation completes and invalidates tags, order status transitions to processing
    await waitFor(() => {
      expect(screen.getByText('Processing')).toBeInTheDocument();
    });
  });
});
