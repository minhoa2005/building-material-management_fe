import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReplenishmentSourceSelectModal } from '@features/replenishments/components/ReplenishmentSourceSelectModal';

const mockStocktakes = [
  {
    id: 'st-1',
    documentNo: 'KK-202611-001',
    documentType: 'stocktakes' as const,
    version: 2,
    warehouseId: 'wh-1',
    items: [{ productId: 'p1', label: 'Gạch lát Prime 60x60' }],
  },
  {
    id: 'st-2',
    documentNo: 'KK-202610-002',
    documentType: 'stocktakes' as const,
    version: 1,
    warehouseId: 'wh-1',
    items: [{ productId: 'p1', label: 'Gạch lát Prime 60x60' }],
  },
];

const mockSaleorders = [
  {
    id: 'so-1',
    documentNo: 'SO-202611-005',
    documentType: 'sales_orders' as const,
    version: 3,
    items: [
      { id: 'item-1', productId: 'p1', label: 'Gạch lát Prime 60x60 - Dòng 1' },
      { id: 'item-2', productId: 'p1', label: 'Gạch lát Prime 60x60 - Dòng 2' },
    ],
  },
];

const mockSourceQuery = vi.fn();

vi.mock('@features/replenishments/api/replenishmentsApi', () => ({
  useGetReplenishmentSourceOptionsQuery: (args: unknown, options: unknown) => mockSourceQuery(args, options),
}));

describe('ReplenishmentSourceSelectModal', () => {
  const onSelectSource = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockSourceQuery.mockImplementation(({ type }) => {
      if (type === 'saleorders') {
        return {
          data: { data: { items: mockSaleorders, total: mockSaleorders.length, page: 1, limit: 100 } },
          isLoading: false,
          isFetching: false,
          refetch: vi.fn(),
        };
      }
      return {
        data: { data: { items: mockStocktakes, total: mockStocktakes.length, page: 1, limit: 100 } },
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
      };
    });
  });

  it('renders only 1 tab (Phiếu kiểm kê kho) for warehouse role by default', () => {
    render(
      <ReplenishmentSourceSelectModal
        open={true}
        onClose={onClose}
        productId="p1"
        productName="Gạch lát Prime 60x60"
        productSku="GAC-001"
        warehouseId="wh-1"
        warehouseName="Kho Tổng Hà Nội"
        role="warehouse"
        onSelectSource={onSelectSource}
      />,
    );

    expect(screen.getByText('Chọn chứng từ nguồn nhu cầu')).toBeInTheDocument();
    expect(screen.getAllByText('Gạch lát Prime 60x60').length).toBeGreaterThan(0);
    expect(screen.getByText('Mã hàng: GAC-001')).toBeInTheDocument();
    // Only 1 tab for stocktakes
    expect(screen.getByRole('tab', { name: /Phiếu kiểm kê kho/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Yêu cầu mua hàng của khách/i })).not.toBeInTheDocument();
    expect(screen.getByText(/KK-202611-001/)).toBeInTheDocument();
    expect(screen.getByText(/KK-202610-002/)).toBeInTheDocument();
  });

  it('filters documents when user types into the search box', async () => {
    const user = userEvent.setup();
    render(
      <ReplenishmentSourceSelectModal
        open={true}
        onClose={onClose}
        productId="p1"
        productName="Gạch lát Prime 60x60"
        productSku="GAC-001"
        warehouseId="wh-1"
        onSelectSource={onSelectSource}
      />,
    );

    const searchInput = screen.getByPlaceholderText(/Tìm theo mã phiếu kiểm kê/i);
    await user.type(searchInput, '001');

    expect(screen.getByText(/KK-202611-001/)).toBeInTheDocument();
    expect(screen.queryByText(/KK-202610-002/)).not.toBeInTheDocument();
  });

  it('selects a stocktake document immediately upon clicking and closes modal', async () => {
    const user = userEvent.setup();
    render(
      <ReplenishmentSourceSelectModal
        open={true}
        onClose={onClose}
        productId="p1"
        productName="Gạch lát Prime 60x60"
        productSku="GAC-001"
        warehouseId="wh-1"
        onSelectSource={onSelectSource}
      />,
    );

    // Clicking the document row immediately selects it and closes the modal
    await user.click(screen.getByText(/KK-202611-001/));

    expect(onSelectSource).toHaveBeenCalledWith({
      source: {
        triggerType: 'STOCKTAKE_LOW_STOCK',
        documentType: 'stocktakes',
        documentId: 'st-1',
        version: 2,
      },
      docInfo: {
        documentNo: 'KK-202611-001',
        documentType: 'stocktakes',
        itemLabel: 'Gạch lát Prime 60x60',
      },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders only 1 tab (Yêu cầu mua hàng của khách) for sales role, selects a line and confirms immediately', async () => {
    const user = userEvent.setup();
    render(
      <ReplenishmentSourceSelectModal
        open={true}
        onClose={onClose}
        productId="p1"
        productName="Gạch lát Prime 60x60"
        productSku="GAC-001"
        warehouseId="wh-1"
        role="sales"
        onSelectSource={onSelectSource}
      />,
    );

    // Only 1 tab for sales orders
    expect(screen.getByRole('tab', { name: /Yêu cầu mua hàng của khách/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Phiếu kiểm kê kho/i })).not.toBeInTheDocument();

    expect(await screen.findByText(/SO-202611-005/)).toBeInTheDocument();
    expect(screen.getByText(/Gạch lát Prime 60x60 - Dòng 1/)).toBeInTheDocument();
    expect(screen.getByText(/Gạch lát Prime 60x60 - Dòng 2/)).toBeInTheDocument();

    // Clicking line item immediately selects and closes
    await user.click(screen.getByText(/Gạch lát Prime 60x60 - Dòng 2/));

    expect(onSelectSource).toHaveBeenCalledWith({
      source: {
        triggerType: 'SALES_SHORTAGE',
        documentType: 'sales_orders',
        documentId: 'so-1',
        itemId: 'item-2',
        version: 3,
      },
      docInfo: {
        documentNo: 'SO-202611-005',
        documentType: 'sales_orders',
        itemLabel: 'Gạch lát Prime 60x60 - Dòng 2',
      },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('does not render any buttons in the footer', () => {
    render(
      <ReplenishmentSourceSelectModal
        open={true}
        onClose={onClose}
        productId="p1"
        productName="Gạch lát Prime 60x60"
        onSelectSource={onSelectSource}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Xác nhận chọn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bỏ liên kết/i })).not.toBeInTheDocument();
  });
});
