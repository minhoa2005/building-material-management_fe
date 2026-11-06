import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { baseApi } from '@shared/lib';
import { ProductCreatePage } from './ProductCreatePage';

const createMockProductMutation = vi.fn();
const mockUoms = [
  { id: 'uom-01', code: 'VIEN', name: 'Viên' },
  { id: 'uom-02', code: 'M2', name: 'Mét vuông' },
];

vi.mock('@features/products/api/productsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@features/products/api/productsApi')>();
  return {
    ...actual,
    useGetProductOptionsQuery: vi.fn(() => ({
      data: { data: { uoms: mockUoms } },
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

describe('ProductCreatePage validation and submission', () => {
  beforeEach(() => {
    localStorage.clear();
    createMockProductMutation.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows validation errors directly beneath required fields when empty', async () => {
    renderComponent();

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Vui lòng nhập mã SKU sản phẩm.')).toBeInTheDocument();
    expect(await screen.findByText('Vui lòng nhập tên sản phẩm.')).toBeInTheDocument();
    expect(await screen.findByText('Vui lòng chọn đơn vị tính gốc.')).toBeInTheDocument();
    expect(createMockProductMutation).not.toHaveBeenCalled();
  });

  it('validates dimensions as positive numbers and displays error under the field', async () => {
    const { container } = renderComponent();

    const lengthInput = container.querySelector('#lengthMm') as HTMLInputElement;
    const thicknessInput = container.querySelector('#thicknessMm') as HTMLInputElement;

    fireEvent.change(lengthInput, { target: { value: '-10' } });
    fireEvent.change(thicknessInput, { target: { value: '0' } });

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(await screen.findByText('Chiều dài phải là số dương lớn hơn 0.')).toBeInTheDocument();
    expect(await screen.findByText('Độ dày phải là số dương lớn hơn 0.')).toBeInTheDocument();
  });

  it('validates paired dimensions between length and width', async () => {
    const { container } = renderComponent();

    const lengthInput = container.querySelector('#lengthMm') as HTMLInputElement;
    fireEvent.change(lengthInput, { target: { value: '600' } });

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText('Vui lòng nhập chiều rộng khi đã nhập chiều dài.')
    ).toBeInTheDocument();
  });

  it('sends dimension values as strings in the API payload', async () => {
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

    const select = container.querySelector('#baseUomId') as HTMLElement;
    fireEvent.mouseDown(select);
    const option = await screen.findByText('Viên (VIEN)');
    fireEvent.click(option);

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createMockProductMutation).toHaveBeenCalledWith({
        sku: 'GAC-TEST-01',
        name: 'Gạch Test 60x60',
        baseUomId: 'uom-01',
        wholeBaseUnits: true,
        lengthMm: '600',
        widthMm: '600',
        thicknessMm: '9.5',
        category: undefined,
        brand: undefined,
        material: undefined,
        surface: undefined,
        origin: undefined,
        description: undefined,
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

    const select = container.querySelector('#baseUomId') as HTMLElement;
    fireEvent.mouseDown(select);
    const option = await screen.findByText('Viên (VIEN)');
    fireEvent.click(option);

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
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
            { path: 'body.thicknessMm', message: 'Kích thước phải là chuỗi số thập phân không âm' },
          ],
        },
      }),
    });

    const { container } = renderComponent();

    const skuInput = container.querySelector('#sku') as HTMLInputElement;
    const nameInput = container.querySelector('#name') as HTMLInputElement;

    fireEvent.change(skuInput, { target: { value: 'GAC-NEW-01' } });
    fireEvent.change(nameInput, { target: { value: 'Gạch Men' } });

    const select = container.querySelector('#baseUomId') as HTMLElement;
    fireEvent.mouseDown(select);
    const option = await screen.findByText('Viên (VIEN)');
    fireEvent.click(option);

    const submitBtn = screen.getByRole('button', { name: /Lưu sản phẩm/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText('Kích thước phải là chuỗi số thập phân không âm')
    ).toBeInTheDocument();
  });
});
