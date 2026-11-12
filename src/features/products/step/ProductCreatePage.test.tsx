import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@shared/lib';
import { ProductCreatePage } from './ProductCreatePage';

const createMockProductMutation = vi.fn();
const mockUoms = [
  { id: 'uom-01', code: 'Viên', name: 'Viên' },
  { id: 'uom-02', code: 'M2', name: 'Mét vuông' },
  { id: 'uom-03', code: 'Thùng', name: 'Thùng', isCarton: true },
];
const categoryId = '67ad50400123456789abcdef';
const mockCategories = [{ id: categoryId, code: 'GACH-LAT-NEN', name: 'Gạch lát nền' }];
const mockWarehouses = [{ id: 'wh-01', code: 'KHO-CHINH', name: 'Kho Tổng Hà Nội' }];

vi.mock('@features/products/api/productsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@features/products/api/productsApi')>();
  return {
    ...actual,
    useGetProductOptionsQuery: vi.fn(() => ({
      data: {
        data: {
          uoms: mockUoms,
          categories: mockCategories,
          warehouses: mockWarehouses,
        },
      },
      isLoading: false,
    })),
    useCreateProductMutation: vi.fn(() => [
      createMockProductMutation,
      { isLoading: false },
    ]),
  };
});

const createTestStore = () =>
  configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });

const renderComponent = () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
  const store = createTestStore();
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ProductCreatePage />
      </MemoryRouter>
    </Provider>
  );
};

const selectCatalogueOptions = async (container: HTMLElement) => {
  fireEvent.mouseDown(container.querySelector('#baseUnit') as HTMLElement);
  const pieceOptions = await screen.findAllByText('Viên', { exact: true });
  fireEvent.click(pieceOptions[pieceOptions.length - 1]);
  fireEvent.mouseDown(container.querySelector('#categoryId') as HTMLElement);
  fireEvent.click(await screen.findByText('Gạch lát nền'));
};

describe('ProductCreatePage validation and submission', () => {
  beforeEach(() => {
    localStorage.clear();
    createMockProductMutation.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders all four sections according to wireframe', () => {
    renderComponent();

    expect(screen.getByText('Thông tin chung')).toBeInTheDocument();
    expect(screen.getByText('Thuộc tính')).toBeInTheDocument();
    expect(screen.getByText('Đơn vị tính')).toBeInTheDocument();
    expect(screen.getByText('Định mức tồn kho (tùy chọn)')).toBeInTheDocument();
    expect(screen.getByText('Thêm ảnh chính')).toBeInTheDocument();
  });

  it('shows validation errors directly beneath required fields when empty', async () => {
    renderComponent();

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Vui lòng nhập mã SKU sản phẩm.')).toBeInTheDocument();
    expect(await screen.findByText('Vui lòng nhập tên sản phẩm.')).toBeInTheDocument();
    expect(await screen.findByText('Vui lòng chọn đơn vị tính cơ bản.')).toBeInTheDocument();
    expect(await screen.findByText('Vui lòng chọn danh mục sản phẩm.')).toBeInTheDocument();
    expect(createMockProductMutation).not.toHaveBeenCalled();
  });

  it('validates dimensions as positive numbers and displays error under the field', async () => {
    const { container } = renderComponent();

    const lengthInput = container.querySelector('#lengthMm') as HTMLInputElement;
    const thicknessInput = container.querySelector('#thicknessMm') as HTMLInputElement;

    fireEvent.change(lengthInput, { target: { value: '-10' } });
    fireEvent.change(thicknessInput, { target: { value: '0' } });

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Dài phải là số dương lớn hơn 0.')).toBeInTheDocument();
    expect(await screen.findByText('Cao / Dày phải là số dương lớn hơn 0.')).toBeInTheDocument();
  });

  it('validates paired dimensions between length and width', async () => {
    const { container } = renderComponent();

    const lengthInput = container.querySelector('#lengthMm') as HTMLInputElement;
    fireEvent.change(lengthInput, { target: { value: '600' } });

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText('Vui lòng nhập rộng khi đã nhập dài.')
    ).toBeInTheDocument();
  });

  it('sends the selected category ID, UOM code and decimal strings', async () => {
    createMockProductMutation.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ data: { id: 'prod-new-123' } }),
    });

    const { container } = renderComponent();

    const skuInput = container.querySelector('#sku') as HTMLInputElement;
    const nameInput = container.querySelector('#name') as HTMLInputElement;
    const lengthInput = container.querySelector('#lengthMm') as HTMLInputElement;
    const widthInput = container.querySelector('#widthMm') as HTMLInputElement;
    const thicknessInput = container.querySelector('#thicknessMm') as HTMLInputElement;

    fireEvent.change(skuInput, { target: { value: 'gac-test-01' } });
    fireEvent.change(nameInput, { target: { value: 'Gạch Test 60x60' } });
    fireEvent.change(lengthInput, { target: { value: '600' } });
    fireEvent.change(widthInput, { target: { value: '600' } });
    fireEvent.change(thicknessInput, { target: { value: '9.5' } });

    await selectCatalogueOptions(container);

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createMockProductMutation).toHaveBeenCalledWith({
        sku: 'GAC-TEST-01',
        name: 'Gạch Test 60x60',
        baseUnit: 'Viên',
        wholeBaseUnits: true,
        lengthMm: '600',
        widthMm: '600',
        thicknessMm: '9.5',
        categoryId,
        brand: undefined,
        material: undefined,
        surface: undefined,
        color: '',
        origin: undefined,
        description: undefined,
        conversions: undefined,
        stockThresholds: undefined,
        images: undefined,
      });
    });
  });

  it('displays duplicate SKU error directly under the SKU field', async () => {
    createMockProductMutation.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: {
          code: 'ERR-CORE-409-002',
          message: 'SKU đã tồn tại',
        },
      }),
    });

    const { container } = renderComponent();

    const skuInput = container.querySelector('#sku') as HTMLInputElement;
    const nameInput = container.querySelector('#name') as HTMLInputElement;

    fireEvent.change(skuInput, { target: { value: 'GAC-DUP-01' } });
    fireEvent.change(nameInput, { target: { value: 'Gạch Men' } });

    await selectCatalogueOptions(container);

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText('Mã SKU này đã tồn tại trong hệ thống. Vui lòng chọn SKU khác.')
    ).toBeInTheDocument();
  });

  it('displays backend fieldErrors directly under the corresponding invalid field', async () => {
    createMockProductMutation.mockReturnValue({
      unwrap: vi.fn().mockRejectedValue({
        data: {
          code: 'ERR-CORE-400-001',
          fieldErrors: [
            { path: 'body.categoryId', message: 'ObjectId không hợp lệ' },
          ],
        },
      }),
    });

    const { container } = renderComponent();

    const skuInput = container.querySelector('#sku') as HTMLInputElement;
    const nameInput = container.querySelector('#name') as HTMLInputElement;

    fireEvent.change(skuInput, { target: { value: 'GAC-NEW-01' } });
    fireEvent.change(nameInput, { target: { value: 'Gạch Men' } });

    await selectCatalogueOptions(container);

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText('ObjectId không hợp lệ')
    ).toBeInTheDocument();
  });

  it('submits with conversions, stock thresholds and images if provided', async () => {
    createMockProductMutation.mockReturnValue({
      unwrap: vi.fn().mockResolvedValue({ data: { id: 'prod-new-456' } }),
    });

    const { container } = renderComponent();

    const skuInput = container.querySelector('#sku') as HTMLInputElement;
    const nameInput = container.querySelector('#name') as HTMLInputElement;

    fireEvent.change(skuInput, { target: { value: 'GAC-CONV-01' } });
    fireEvent.change(nameInput, { target: { value: 'Gạch Thùng 60x60' } });

    await selectCatalogueOptions(container);

    // Add conversion unit
    const addConvBtn = screen.getByRole('button', { name: /Thêm đơn vị chuyển đổi/i });
    fireEvent.click(addConvBtn);

    const convFactorInput = await screen.findByPlaceholderText('Hệ số');
    expect(convFactorInput).toBeInTheDocument();

    const convPlaceholder = await screen.findByText('Đơn vị');
    fireEvent.mouseDown(convPlaceholder);
    const boxOptions = await screen.findAllByText('Thùng', { exact: true });
    fireEvent.click(boxOptions[boxOptions.length - 1]);

    fireEvent.change(convFactorInput, { target: { value: '4' } });

    // Fill stock threshold
    const minQtyInput = container.querySelector('#thresholdMinQty') as HTMLInputElement;
    const targetQtyInput = container.querySelector('#thresholdTargetQty') as HTMLInputElement;
    fireEvent.change(minQtyInput, { target: { value: '20' } });
    fireEvent.change(targetQtyInput, { target: { value: '100' } });

    const submitBtn = screen.getByRole('button', { name: /Tạo sản phẩm/i });
    fireEvent.change(convFactorInput, { target: { value: '4.5' } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText('Đơn vị thùng yêu cầu hệ số quy đổi là số nguyên.')).toBeInTheDocument();
    expect(createMockProductMutation).not.toHaveBeenCalled();

    fireEvent.change(convFactorInput, { target: { value: '4' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createMockProductMutation).toHaveBeenCalledWith(
        expect.objectContaining({
          sku: 'GAC-CONV-01',
          name: 'Gạch Thùng 60x60',
          baseUnit: 'Viên',
          conversions: [
            {
              uomId: 'uom-03',
              basePerUnit: '4',
            },
          ],
          stockThresholds: [
            {
              warehouseId: 'wh-01',
              minimumQty: '20',
              targetQty: '100',
            },
          ],
        })
      );
    });
  });
});
