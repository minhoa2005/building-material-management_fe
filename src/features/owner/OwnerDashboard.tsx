import React, { useState } from 'react';
import {
  AlertOutlined,
  AppstoreOutlined,
  ArrowUpOutlined,
  BankOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FilePdfOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  Input,
  Select,
  Tag,
  message,
} from '@shared/ui';
import {
  MOCK_OWNER_KPI,
  MOCK_SALES_ORDERS,
  MOCK_SUPPLIER_ORDERS,
  MOCK_TILE_PRODUCTS,
} from './mockData';
import { CreateBatchModal } from './components/CreateBatchModal';
import type { SalesOrderDelivery, TileProduct } from './types';

export const OwnerDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'inventory' | 'sales' | 'suppliers' | 'reports'>('inventory');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [period, setPeriod] = useState<string>('month');

  // Products state with localStorage sync
  const [products, setProducts] = useState<TileProduct[]>(() => {
    try {
      const saved = localStorage.getItem('tile_erp_products');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return MOCK_TILE_PRODUCTS;
  });

  // Modal states
  const [selectedBatchOrder, setSelectedBatchOrder] = useState<SalesOrderDelivery | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<TileProduct | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [isInventoryAdjModalOpen, setIsInventoryAdjModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isCreateBatchModalOpen, setIsCreateBatchModalOpen] = useState(false);

  // Dynamic inventory metrics
  const totalInventoryM2 = products.reduce((acc, p) => acc + p.stockQty, 0);
  const totalAvailableM2 = products.reduce((acc, p) => acc + p.availableQty, 0);
  const totalReservedM2 = products.reduce((acc, p) => acc + p.reservedQty, 0);
  const inventoryValuation = products.reduce(
    (acc, p) => acc + p.stockQty * p.importPriceAvg,
    0,
  );

  // Filtered tile products
  const filteredProducts = products.filter((prod) => {
    const matchesBrand = brandFilter === 'all' || prod.brand === brandFilter;
    const matchesSearch =
      prod.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      prod.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      prod.batchNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      prod.colorTone.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesBrand && matchesSearch;
  });

  const formatVND = (value: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(value);
  };

  const handleApproveBatch = () => {
    message.success(
      `Chủ cửa hàng đã duyệt xuất đơn hàng ${selectedBatchOrder?.orderCode}! Cảnh báo lệch tone đã được ghi nhận vào biên bản giao nhận.`,
    );
    setIsBatchModalOpen(false);
  };

  return (
    <div className="space-y-6 p-6">
      {/* Top Header & Store Context */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand-dark">
              <span className="h-2 w-2 rounded-full bg-brand animate-pulse" />
              CERATILE ERP &bull; Phân Hệ Chủ Cửa Hàng
            </span>
            <span className="text-xs text-text-muted">Cập nhật lúc: 15:30 hôm nay</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Bảng Điều Hành Toàn Diện - Chủ Cửa Hàng
          </h1>
          <p className="text-xs text-text-secondary">
            Giám sát 25 phân hệ: Quản lý gạch theo số lô &amp; mã màu, tồn khả dụng đa kho,
            tiến độ giao hàng nhiều đợt và cân đối công nợ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={period}
            onChange={(val) => setPeriod(val as string)}
            options={[
              { value: 'today', label: 'Hôm nay' },
              { value: 'week', label: 'Tuần này' },
              { value: 'month', label: 'Tháng 9/2026' },
              { value: 'quarter', label: 'Quý 3/2026' },
            ]}
            className="w-32"
          />
          <Button
            variant="outline"
            onClick={() => setIsInventoryAdjModalOpen(true)}
          >
            Kiểm Kê Kho (CN 9)
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsReturnModalOpen(true)}
          >
            Hàng Trả Lại (CN 15)
          </Button>
          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={() => setIsNewOrderModalOpen(true)}
          >
            Tạo Đơn Bán (CN 11)
          </Button>
        </div>
      </div>

      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Revenue & Profit */}
        <Card className="relative overflow-hidden border-border-divider hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Doanh Thu &amp; Lợi Nhuận (Chức năng 23, 25)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <DollarOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              {formatVND(MOCK_OWNER_KPI.totalRevenue)}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="flex items-center font-semibold text-brand">
                <ArrowUpOutlined className="mr-0.5" /> +18.2%
              </span>
              <span className="text-text-muted">Lãi gộp:</span>
              <span className="font-bold text-brand-dark">
                {formatVND(MOCK_OWNER_KPI.grossProfit)} ({MOCK_OWNER_KPI.profitMarginPercent}%)
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border-divider pt-2 text-[11px] text-text-secondary">
            <span>Giá vốn BQ gia quyền:</span>
            <span className="font-medium text-text-main">642.100.000 đ</span>
          </div>
        </Card>

        {/* KPI 2: Inventory & Lot Control */}
        <Card className="relative overflow-hidden border-border-divider hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Tồn Kho Theo Lô (Chức năng 1, 7, 8)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <AppstoreOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              {formatVND(inventoryValuation)}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="font-bold text-brand">
                {totalInventoryM2.toLocaleString('vi-VN')} m²
              </span>
              <span className="text-text-muted">&bull;</span>
              <span className="text-text-secondary">Tồn khả dụng: {totalAvailableM2.toLocaleString('vi-VN')} m²</span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border-divider pt-2 text-[11px] text-text-secondary">
            <span>Đã giữ chỗ cho đơn khách:</span>
            <span className="font-semibold text-brand-dark">{totalReservedM2.toLocaleString('vi-VN')} m² (Chờ giao)</span>
          </div>
        </Card>

        {/* KPI 3: Receivables & Payables */}
        <Card className="relative overflow-hidden border-border-divider hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Cân Đối Công Nợ 2 Đầu (Chức năng 18, 19, 24)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <BankOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              +{formatVND(MOCK_OWNER_KPI.netCashflow)}
            </div>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-text-muted">Thu khách:</span>
              <span className="font-bold text-text-main">
                {formatVND(MOCK_OWNER_KPI.receivablesCustomer)}
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border-divider pt-2 text-[11px] text-text-secondary">
            <span>Phải trả nhà cung cấp:</span>
            <span className="font-semibold text-text-main">
              {formatVND(MOCK_OWNER_KPI.payablesSupplier)}
            </span>
          </div>
        </Card>

        {/* KPI 4: Orders & Multi-Phase Deliveries */}
        <Card className="relative overflow-hidden border-border-divider hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Đơn Hàng &amp; Giao Vận (Chức năng 11, 12, 14)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <TruckOutlined />
            </span>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-text-main">
              {MOCK_OWNER_KPI.activeOrdersCount} Đơn Bán
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="font-bold text-brand-dark">
                {MOCK_OWNER_KPI.splitDeliveryOrdersCount} đơn giao nhiều đợt
              </span>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-border-divider pt-2 text-[11px] text-text-secondary">
            <span>Cảnh báo xuất lệch lô màu:</span>
            <span className="inline-flex items-center gap-1 font-bold text-brand">
              <AlertOutlined /> {MOCK_OWNER_KPI.differentBatchAlertsCount} đơn cần duyệt
            </span>
          </div>
        </Card>
      </div>

      {/* Critical Ceramic Tile Industry Alert Banners */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="flex items-start justify-between rounded-xl border border-border-divider bg-bg-card p-4">
          <div className="flex items-start gap-3">
            <ExclamationCircleOutlined className="mt-0.5 text-lg text-brand" />
            <div>
              <h3 className="text-xs font-bold text-text-main">
                Cảnh Báo Lệch Tone Màu Khi Xuất Kho (Quy Tắc Xuất Khác Lô - Chức năng 13)
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Đơn hàng <strong>#DH-2026-088</strong> (Biệt thự Gamuda - 280 m²) đang phải gộp 2
                lô: <strong>Lô B08 (200m² Tone A2)</strong> và <strong>Lô B09 (80m² Tone A3)</strong>.
                Khách hàng yêu cầu kiểm tra kỹ chênh lệch màu trước khi bốc xe.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="primary"
            className="shrink-0"
            onClick={() => {
              setSelectedBatchOrder(MOCK_SALES_ORDERS[0]);
              setIsBatchModalOpen(true);
            }}
          >
            Xem &amp; Duyệt
          </Button>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-border-divider bg-bg-card p-4">
          <div className="flex items-start gap-3">
            <CheckCircleOutlined className="mt-0.5 text-lg text-brand" />
            <div>
              <h3 className="text-xs font-bold text-text-main">
                Lái Xe Hoàn Tất Giao Đợt 1 &amp; Nộp Tiền Mặt (Chức năng 14, 20)
              </h3>
              <p className="mt-1 text-xs text-text-secondary">
                Tài xế Nguyễn Văn Dũng (Xe 29C-882.14) vừa thu <strong>20.000.000 đ</strong> tiền mặt
                từ khách hàng. Đã đính kèm ảnh chụp chữ ký biên bản giao nhận thực tế.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            onClick={() => message.success('Đã xác nhận biên bản nộp tiền mặt của lái xe vào két an toàn!')}
          >
            Thu Tiền Két
          </Button>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="rounded-xl border border-border-divider bg-bg-card shadow-2xs">
        <div className="flex flex-wrap items-center justify-between border-b border-border-divider px-6 pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('inventory')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'inventory'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-text-main'
              }`}
            >
              <AppstoreOutlined className="mr-1.5" /> Quản Lý Kho &amp; Lô Gạch (Chức năng 1, 7, 8, 9)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sales')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'sales'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-text-main'
              }`}
            >
              <TruckOutlined className="mr-1.5" /> Đơn Bán &amp; Giao Nhiều Đợt (Chức năng 10, 11, 12, 13, 14)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('suppliers')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'suppliers'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-text-main'
              }`}
            >
              <BankOutlined className="mr-1.5" /> Đặt Hàng Nhà Máy &amp; NCC (Chức năng 2, 4, 5, 6, 16, 18)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'reports'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-text-main'
              }`}
            >
              <DollarOutlined className="mr-1.5" /> Báo Cáo Lãi Lỗ &amp; Công Nợ (Chức năng 21, 22, 23, 24, 25)
            </button>
          </div>
        </div>

        {/* Tab 1: Inventory & Lots */}
        {activeTab === 'inventory' && (
          <div className="p-6">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  prefix={<SearchOutlined className="text-text-muted" />}
                  placeholder="Tìm theo mã SKU, tên gạch, số lô..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-72"
                  allowClear
                />
                <Select
                  value={brandFilter}
                  onChange={(val) => setBrandFilter(val as string)}
                  options={[
                    { value: 'all', label: 'Tất cả Nhãn Hàng' },
                    { value: 'Prime', label: 'Prime' },
                    { value: 'Viglacera', label: 'Viglacera' },
                    { value: 'Taicera', label: 'Taicera' },
                    { value: 'Đồng Tâm', label: 'Đồng Tâm' },
                  ]}
                  className="w-44"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<ReloadOutlined />}
                  onClick={() => {
                    setSearchQuery('');
                    setBrandFilter('all');
                    message.success('Đã làm mới dữ liệu tồn kho theo lô');
                  }}
                >
                  Làm Mới
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<PlusOutlined />}
                  onClick={() => setIsCreateBatchModalOpen(true)}
                >
                  Nhập Kho Lô Mới (Chức năng 7)
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-text-secondary">
                <thead className="bg-bg-app font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Mã SKU &amp; Tên Gạch</th>
                    <th className="px-3 py-3">Nhãn Hàng</th>
                    <th className="px-3 py-3">Quy Cách &amp; Kích Thước</th>
                    <th className="px-3 py-3">Số Lô &amp; Mã Màu (Tone)</th>
                    <th className="px-3 py-3 text-right">Giá Vốn BQ</th>
                    <th className="px-3 py-3 text-right">Giá Bán</th>
                    <th className="px-3 py-3 text-center">Tồn Thực Tế</th>
                    <th className="px-3 py-3 text-center">Khả Dụng</th>
                    <th className="px-3 py-3">Vị Trí Kho</th>
                    <th className="px-3 py-3 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {filteredProducts.map((prod) => (
                    <tr key={prod.id} className="hover:bg-bg-app/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-text-main">{prod.name}</div>
                        <div className="font-mono text-[11px] text-text-muted">{prod.sku}</div>
                      </td>
                      <td className="px-3 py-3.5">
                        <Tag color="cyan">{prod.brand}</Tag>
                      </td>
                      <td className="px-3 py-3.5">
                        <div>{prod.dimensions}</div>
                        <div className="text-[11px] text-text-muted">{prod.packaging}</div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="font-semibold text-brand-dark">{prod.batchNumber}</div>
                        <div className="text-[11px] text-text-secondary">{prod.colorTone}</div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono">
                        {prod.importPriceAvg.toLocaleString('vi-VN')} đ/m²
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono font-bold text-text-main">
                        {prod.sellingPrice.toLocaleString('vi-VN')} đ/m²
                      </td>
                      <td className="px-3 py-3.5 text-center font-bold text-text-main">
                        {prod.stockQty.toLocaleString('vi-VN')} m²
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <span
                          className={`rounded-full px-2 py-0.5 font-bold ${
                            prod.availableQty > 0
                              ? 'bg-brand-light text-brand-dark'
                              : 'bg-bg-app text-text-muted font-normal'
                          }`}
                        >
                          {prod.availableQty.toLocaleString('vi-VN')} m²
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="text-[11px] font-medium text-text-secondary">
                          {prod.warehouseLocation}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<EyeOutlined />}
                          onClick={() => {
                            setSelectedProduct(prod);
                            setIsProductModalOpen(true);
                          }}
                        >
                          Chi Tiết
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Sales Orders & Multi-phase Deliveries */}
        {activeTab === 'sales' && (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-main">
                  Danh Sách Đơn Bán Hàng &amp; Tiến Độ Giao Nhiều Đợt (Chức năng 11, 12, 14)
                </h3>
                <p className="text-xs text-text-secondary">
                  Kiểm soát xuất cùng lô, theo dõi lượng m² đã giao, lái xe thu tiền mặt và hóa đơn MISA.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<PlusOutlined />}
                onClick={() => setIsNewOrderModalOpen(true)}
              >
                Tạo Đơn Mới (Chức năng 11)
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-text-secondary">
                <thead className="bg-bg-app font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Mã Đơn &amp; Khách Hàng</th>
                    <th className="px-3 py-3">Mặt Hàng &amp; Lô Phân Bổ</th>
                    <th className="px-3 py-3 text-center">Khối Lượng</th>
                    <th className="px-3 py-3 text-center">Tiến Độ Giao</th>
                    <th className="px-3 py-3 text-right">Tổng Tiền &amp; Cọc</th>
                    <th className="px-3 py-3">Lái Xe &amp; Thu Tiền</th>
                    <th className="px-3 py-3 text-center">Hóa Đơn MISA</th>
                    <th className="px-3 py-3 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {MOCK_SALES_ORDERS.map((ord) => (
                    <tr key={ord.id} className="hover:bg-bg-app/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-text-main">{ord.orderCode}</div>
                        <div className="text-[11px] font-medium text-text-secondary">
                          {ord.customerName}
                        </div>
                        <div className="text-[10px] text-text-muted">{ord.phone}</div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="font-medium text-text-main">{ord.productName}</div>
                        <div className="text-[11px] text-text-secondary">
                          Phân bổ: <span className="font-semibold text-brand">{ord.batchAllocated}</span>
                        </div>
                        {ord.isDifferentBatchWarning && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-brand-light px-1.5 py-0.5 text-[10px] font-bold text-brand-dark">
                            <AlertOutlined /> Xuất 2 lô khác màu
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center font-bold text-text-main">
                        {ord.totalQty} m²
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <div className="font-bold text-brand-dark">
                          {ord.deliveredQty} / {ord.totalQty} m²
                        </div>
                        <div className="text-[10px] text-text-muted">
                          (Đợt {ord.currentPhase}/{ord.deliveryPhases})
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono">
                        <div className="font-bold text-text-main">{formatVND(ord.totalAmount)}</div>
                        <div className="text-[11px] text-text-secondary">
                          Đã cọc: {formatVND(ord.depositAmount)}
                        </div>
                        <div className="text-[10px] text-text-main font-semibold">
                          Còn nợ: {formatVND(ord.remainingAmount)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        {ord.driverName ? (
                          <div>
                            <div className="font-medium text-text-main">{ord.driverName}</div>
                            <div className="text-[10px] text-text-muted">{ord.truckPlate}</div>
                            {ord.cashCollectedByDriver ? (
                              <div className="text-[11px] font-bold text-brand">
                                Đã thu: {formatVND(ord.cashCollectedByDriver)}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-text-muted">Chưa điều xe</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        {ord.misaInvoiceStatus === 'exported' ? (
                          <Tag color="success">Đã Xuất HĐĐT</Tag>
                        ) : ord.misaInvoiceStatus === 'draft' ? (
                          <Tag color="processing">Bản Nháp</Tag>
                        ) : (
                          <Tag color="default">Chưa Xuất</Tag>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedBatchOrder(ord);
                            setIsBatchModalOpen(true);
                          }}
                        >
                          Xem Đợt Giao
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Suppliers & Factory Orders */}
        {activeTab === 'suppliers' && (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-main">
                  Đơn Mua Hàng Nhà Máy &amp; Quản Lý Nhà Cung Cấp (Chức năng 2, 4, 5, 6, 16, 18)
                </h3>
                <p className="text-xs text-text-secondary">
                  Theo dõi xác nhận đơn, kiểm đếm thực nhận theo lô, hóa đơn VAT và công nợ phải trả.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<PlusOutlined />}
                onClick={() => message.info('Mở màn hình lập đơn đặt hàng nhà máy Prime/Viglacera')}
              >
                Đặt Hàng NCC Mới (Chức năng 4)
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-text-secondary">
                <thead className="bg-bg-app font-semibold uppercase text-text-muted">
                  <tr>
                    <th className="px-4 py-3">Mã PO &amp; Nhà Cung Cấp</th>
                    <th className="px-3 py-3">Mặt Hàng Đặt</th>
                    <th className="px-3 py-3 text-center">Đặt / Xác Nhận</th>
                    <th className="px-3 py-3">Lô Thực Nhận Kho</th>
                    <th className="px-3 py-3 text-right">Tổng Tiền &amp; Nợ</th>
                    <th className="px-3 py-3 text-center">Hóa Đơn VAT</th>
                    <th className="px-3 py-3 text-center">Trạng Thái</th>
                    <th className="px-3 py-3 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {MOCK_SUPPLIER_ORDERS.map((sup) => (
                    <tr key={sup.id} className="hover:bg-bg-app/50 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-text-main">{sup.poCode}</div>
                        <div className="font-medium text-text-secondary">{sup.supplierName}</div>
                        <div className="text-[10px] text-text-muted">Ngày nhận DK: {sup.expectedDate}</div>
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="font-medium text-text-main">{sup.productName}</div>
                      </td>
                      <td className="px-3 py-3.5 text-center font-mono">
                        <span className="font-bold text-text-main">{sup.orderQty}</span> /{' '}
                        <span className="font-bold text-brand">{sup.confirmedQty} m²</span>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="font-semibold text-brand-dark">{sup.batchReceived}</span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono">
                        <div className="font-bold text-text-main">{formatVND(sup.totalValue)}</div>
                        <div className="text-[11px] text-text-secondary">Đã trả: {formatVND(sup.paidAmount)}</div>
                        <div className="text-[10px] text-text-main font-bold">
                          Còn nợ: {formatVND(sup.debtRemaining)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        {sup.vatInvoicePdfAttached ? (
                          <span className="inline-flex items-center gap-1 text-xs text-brand font-medium">
                            <FilePdfOutlined /> {sup.vatInvoiceNumber}
                          </span>
                        ) : (
                          <span className="text-text-muted">Chưa đính kèm</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        {sup.status === 'imported' ? (
                          <Tag color="success">Đã Nhập Kho</Tag>
                        ) : sup.status === 'receiving' ? (
                          <Tag color="processing">Đang Kiểm Đếm</Tag>
                        ) : (
                          <Tag color="warning">NCC Đã Xác Nhận</Tag>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => message.info(`Mở biên bản đối chiếu công nợ với ${sup.supplierName}`)}
                        >
                          Đối Soát Nợ
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 4: Financial Reports & Debt Balances */}
        {activeTab === 'reports' && (
          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-text-main">
                Báo Cáo Hoạt Động &amp; Phân Tích Lợi Nhuận (Chức năng 21, 23, 24, 25)
              </h3>
              <p className="text-xs text-text-secondary">
                Tổng hợp doanh thu, giá vốn bình quân gia quyền và tỷ suất lợi nhuận theo từng thương hiệu gạch.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Product Category Profit Breakdown */}
              <Card title="Hiệu Quả Kinh Doanh Theo Nhãn Hàng Gạch" className="border-border-divider">
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span>Prime (Gạch 80x80 Khắc Kim &amp; Vân Đá)</span>
                      <span className="font-bold text-brand-dark">385.000.000 đ &bull; Lãi 28%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-bg-app overflow-hidden">
                      <div className="h-full bg-brand rounded-full" style={{ width: '45%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span>Viglacera (Gạch Granite 60x60 Men Bóng)</span>
                      <span className="font-bold text-brand-dark">260.000.000 đ &bull; Lãi 25%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-bg-app overflow-hidden">
                      <div className="h-full bg-brand rounded-full opacity-85" style={{ width: '30%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span>Taicera (Gạch Ốp Tường Men Matt)</span>
                      <span className="font-bold text-brand-dark">125.000.000 đ &bull; Lãi 22%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-bg-app overflow-hidden">
                      <div className="h-full bg-brand rounded-full opacity-70" style={{ width: '15%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span>Đồng Tâm (Gạch Lát Sân Vườn Cotto)</span>
                      <span className="font-bold text-brand-dark">95.400.000 đ &bull; Lãi 24%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-bg-app overflow-hidden">
                      <div className="h-full bg-brand rounded-full opacity-55" style={{ width: '10%' }} />
                    </div>
                  </div>
                </div>
              </Card>

              {/* Debt Aging & Top Customers */}
              <Card title="Top Khách Hàng Công Nợ Lớn Cần Đối Soát" className="border-border-divider">
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-border-divider pb-2">
                    <div>
                      <div className="font-bold text-text-main">Công ty CP Xây Dựng Hòa Bình</div>
                      <div className="text-[11px] text-text-muted">Hạn thanh toán: 30/09/2026</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-brand">125.000.000 đ</div>
                      <div className="text-[10px] text-text-muted">Đã đặt cọc: 50.000.000 đ</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-b border-border-divider pb-2">
                    <div>
                      <div className="font-bold text-text-main">Đại lý VLXD Tuấn Hưng (Đông Anh)</div>
                      <div className="text-[11px] text-text-muted">Hạn thanh toán: 25/09/2026</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-brand">85.000.000 đ</div>
                      <div className="text-[10px] text-text-muted">Hạn mức nợ: 80.000.000 đ</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-text-main">Kiến Trúc &amp; Nội Thất Không Gian Đẹp</div>
                      <div className="text-[11px] text-text-muted">Hạn thanh toán: 15/10/2026</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-text-main">42.500.000 đ</div>
                      <div className="text-[10px] text-text-muted">Trong hạn mức tín dụng</div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Comprehensive Nhap - Xuat - Ton Report (Chức năng 22) */}
            <Card title="Báo Cáo Tổng Hợp Nhập – Xuất – Tồn Kho Gạch (Chức năng 22)" className="border-border-divider">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-text-secondary">
                  <thead className="bg-bg-app font-semibold uppercase text-text-muted">
                    <tr>
                      <th className="px-4 py-3">Mã SKU &amp; Tên Sản Phẩm</th>
                      <th className="px-3 py-3">Số Lô &amp; Tone</th>
                      <th className="px-3 py-3 text-right">Tồn Đầu Kỳ</th>
                      <th className="px-3 py-3 text-right">Nhập Trong Kỳ</th>
                      <th className="px-3 py-3 text-right">Xuất Trong Kỳ</th>
                      <th className="px-3 py-3 text-right">Tồn Cuối Kỳ</th>
                      <th className="px-3 py-3 text-right">Giá Vốn BQ</th>
                      <th className="px-4 py-3 text-right">Thành Tiền Tồn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-divider">
                    {products.map((p) => {
                      const initialStock = p.stockQty + 200;
                      const importStock = p.stockQty > 1000 ? 1000 : 0;
                      const exportStock = initialStock + importStock - p.stockQty;
                      const valuation = p.stockQty * p.importPriceAvg;
                      return (
                        <tr key={p.id} className="hover:bg-bg-app/50 transition-colors">
                          <td className="px-4 py-3 font-medium text-text-main">
                            <div>{p.name}</div>
                            <div className="text-[10px] font-mono text-text-muted">{p.sku}</div>
                          </td>
                          <td className="px-3 py-3">
                            <span className="font-semibold text-brand-dark">{p.batchNumber}</span>{' '}
                            <span className="text-[11px] text-text-muted">({p.colorTone})</span>
                          </td>
                          <td className="px-3 py-3 text-right font-mono">{initialStock.toLocaleString('vi-VN')} m²</td>
                          <td className="px-3 py-3 text-right font-mono text-brand font-semibold">
                            +{importStock.toLocaleString('vi-VN')} m²
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-text-muted font-semibold">
                            -{exportStock.toLocaleString('vi-VN')} m²
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-text-main">
                            {p.stockQty.toLocaleString('vi-VN')} m²
                          </td>
                          <td className="px-3 py-3 text-right font-mono">
                            {p.importPriceAvg.toLocaleString('vi-VN')} đ
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-brand">
                            {formatVND(valuation)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Modal 1: Batch & Color Tone Inspection / Approval */}
      <Dialog
        open={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        title="Kiểm Soát Quy Tắc Xuất Khác Lô & Lệch Tone Màu (Chức năng 13)"
        width={600}
        footer={[
          <Button key="cancel" variant="outline" onClick={() => setIsBatchModalOpen(false)}>
            Hủy Bỏ
          </Button>,
          <Button key="approve" variant="primary" onClick={handleApproveBatch}>
            Chủ Cửa Hàng Phê Duyệt Xuất
          </Button>,
        ]}
      >
        {selectedBatchOrder && (
          <div className="space-y-4 text-xs text-text-secondary py-2">
            <Alert
              title="Cảnh báo kỹ thuật gạch ốp lát"
              description="Xuất gạch từ nhiều lô khác nhau có thể dẫn đến chênh lệch 1-2 sắc độ (shade) hoặc kích thước vi sai (calibre). Cần xác nhận của khách hàng trước khi bốc xe."
              type="warning"
              showIcon
            />

            <div className="rounded-lg border border-border-divider bg-bg-app p-3 space-y-2">
              <div className="flex justify-between">
                <span className="font-semibold text-text-main">Mã Đơn Bán:</span>
                <span className="font-mono font-bold text-brand">{selectedBatchOrder.orderCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-text-main">Khách Hàng:</span>
                <span>{selectedBatchOrder.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-text-main">Sản Phẩm &amp; Số Lượng:</span>
                <span className="font-bold text-text-main">
                  {selectedBatchOrder.productName} ({selectedBatchOrder.totalQty} m²)
                </span>
              </div>
              <div className="flex justify-between border-t border-border-divider pt-2">
                <span className="font-semibold text-brand">Phân Bổ Lô Kho:</span>
                <span className="font-bold text-brand-dark">{selectedBatchOrder.batchAllocated}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-text-main">Mã Màu Ghi Nhận:</span>
                <span className="font-medium text-text-main">{selectedBatchOrder.colorTone}</span>
              </div>
            </div>

            <div className="rounded-lg bg-brand-light p-3 border border-brand/30 text-brand-dark">
              <p className="font-bold mb-1">Ghi chú điều hành của Chủ cửa hàng:</p>
              <p>
                Đã gọi điện trao đổi với Giám sát công trình Hòa Bình: Đồng ý lát lô B08 ở tầng 1 và
                lô B09 ở tầng 2 để tránh mắt thường nhìn thấy ranh giới lệch tone.
              </p>
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal 2: Tile Product Details */}
      <Dialog
        open={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        title="Thông Tin Chi Tiết Sản Phẩm & Lô Gạch (Chức năng 1, 8)"
        width={550}
        footer={[
          <Button key="close" variant="primary" onClick={() => setIsProductModalOpen(false)}>
            Đóng
          </Button>,
        ]}
      >
        {selectedProduct && (
          <div className="space-y-3 text-xs text-text-secondary py-2">
            <div className="rounded-lg border border-border-divider bg-bg-app p-3 space-y-2">
              <div className="flex justify-between">
                <span className="text-text-muted">Mã Hàng (SKU):</span>
                <span className="font-mono font-bold text-brand">{selectedProduct.sku}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Tên Mặt Hàng:</span>
                <span className="font-bold text-text-main">{selectedProduct.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Nhãn Hàng &amp; Dòng:</span>
                <span>{selectedProduct.brand} &bull; {selectedProduct.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Kích Thước &amp; Đóng Gói:</span>
                <span>{selectedProduct.dimensions} ({selectedProduct.packaging})</span>
              </div>
              <div className="flex justify-between border-t border-border-divider pt-2">
                <span className="text-text-muted">Số Lô &amp; Mã Màu:</span>
                <span className="font-bold text-brand-dark">
                  {selectedProduct.batchNumber} - {selectedProduct.colorTone}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Vị Trí Lưu Kho:</span>
                <span className="font-semibold text-text-main">{selectedProduct.warehouseLocation}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Ngày Sản Xuất:</span>
                <span>{selectedProduct.manufactureDate}</span>
              </div>
              {selectedProduct.shadeVariation && (
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Độ Biến Thiên Sắc Độ:</span>
                  <Tag color="purple">{selectedProduct.shadeVariation}</Tag>
                </div>
              )}
              {selectedProduct.calibre && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Vi Sai Kích Thước:</span>
                  <span className="font-semibold text-text-main">{selectedProduct.calibre}</span>
                </div>
              )}
              {selectedProduct.qualityGrade && (
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Phẩm Cấp Kiểm Đếm:</span>
                  <Tag color="green">{selectedProduct.qualityGrade}</Tag>
                </div>
              )}
              {selectedProduct.supplierName && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Nhà Cung Cấp / Nhà Máy:</span>
                  <span className="text-text-main font-medium">{selectedProduct.supplierName}</span>
                </div>
              )}
              {selectedProduct.importDocNumber && (
                <div className="flex justify-between">
                  <span className="text-text-muted">Mã Phiếu Nhập Kho:</span>
                  <span className="font-mono text-brand font-semibold">{selectedProduct.importDocNumber}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border-divider pt-2 font-bold text-text-main">
                <span>Tồn Kho Thực Tế:</span>
                <span>{selectedProduct.stockQty.toLocaleString('vi-VN')} m²</span>
              </div>
              <div className="flex justify-between text-brand font-bold">
                <span>Tồn Khả Dụng Để Bán:</span>
                <span>{selectedProduct.availableQty.toLocaleString('vi-VN')} m²</span>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal 3: Fast Sales Order Creation */}
      <Dialog
        open={isNewOrderModalOpen}
        onClose={() => setIsNewOrderModalOpen(false)}
        title="Tạo Đơn Bán Hàng Gạch Mới (Chức năng 10, 11)"
        width={550}
        footer={[
          <Button key="cancel" variant="outline" onClick={() => setIsNewOrderModalOpen(false)}>
            Hủy
          </Button>,
          <Button
            key="submit"
            variant="primary"
            onClick={() => {
              message.success('Đã lập đơn bán hàng thành công! Tồn khả dụng đã được tự động giữ chỗ.');
              setIsNewOrderModalOpen(false);
            }}
          >
            Lưu &amp; Chốt Đơn
          </Button>,
        ]}
      >
        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">Khách Hàng</label>
            <Input placeholder="Vd: Công ty TNHH Kiến Trúc Xanh hoặc Anh Tuấn" />
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Mặt Hàng &amp; Số Lô Ưu Tiên</label>
            <Select
              className="w-full"
              defaultValue="prod-01"
              options={products.map((p) => ({
                value: p.id,
                label: `${p.name} - ${p.batchNumber} (Tồn khả dụng: ${p.availableQty} m²)`,
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-text-main mb-1">Số Lượng (m²)</label>
              <Input placeholder="Vd: 250" defaultValue="150" />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Số Đợt Giao Dự Kiến</label>
              <Select
                className="w-full"
                defaultValue="1"
                options={[
                  { value: '1', label: '1 Đợt (Giao hết)' },
                  { value: '2', label: '2 Đợt theo tiến độ' },
                  { value: '3', label: '3 Đợt' },
                ]}
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Tiền Đặt Cọc (Chức năng 19)</label>
            <Input placeholder="Vd: 20.000.000" defaultValue="20000000" />
          </div>
        </div>
      </Dialog>

      {/* Modal 4: Inventory Adjustment (Chức năng 9) */}
      <Dialog
        open={isInventoryAdjModalOpen}
        onClose={() => setIsInventoryAdjModalOpen(false)}
        title="Lập Phiếu Kiểm Kê & Điều Chỉnh Kho (Chức năng 9)"
        width={550}
        footer={[
          <Button key="cancel" variant="outline" onClick={() => setIsInventoryAdjModalOpen(false)}>
            Hủy
          </Button>,
          <Button
            key="submit"
            variant="primary"
            onClick={() => {
              message.success('Đã cập nhật biên bản kiểm kê và điều chỉnh số lượng tồn kho!');
              setIsInventoryAdjModalOpen(false);
            }}
          >
            Lưu &amp; Cân Đối Tồn Kho
          </Button>,
        ]}
      >
        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">Sản Phẩm Cần Kiểm Kê</label>
            <Select
              className="w-full"
              defaultValue="prod-01"
              options={products.map((p) => ({
                value: p.id,
                label: `${p.name} - ${p.batchNumber} (Sổ sách: ${p.stockQty} m²)`,
              }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-text-main mb-1">Số Lượng Thực Tế Đếm (m²)</label>
              <Input defaultValue="2390" placeholder="Nhập số m² thực tế" />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Chênh Lệch</label>
              <Input disabled defaultValue="-10 m² (Hao hụt)" className="bg-brand-light text-brand-dark font-bold border-brand/30" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Lý Do Điều Chỉnh</label>
            <Select
              className="w-full"
              defaultValue="breakage"
              options={[
                { value: 'breakage', label: 'Gạch vỡ góc trong quá trình bốc dỡ/vận chuyển' },
                { value: 'count_error', label: 'Sai số kiểm đếm lần nhập trước' },
                { value: 'sample', label: 'Xuất mẫu gạch cho khách công trình' },
              ]}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal 5: Goods Return Management (Chức năng 15) */}
      <Dialog
        open={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        title="Xử Lý Hàng Khách Trả Lại & Nhập Kho (Chức năng 15)"
        width={550}
        footer={[
          <Button key="cancel" variant="outline" onClick={() => setIsReturnModalOpen(false)}>
            Hủy
          </Button>,
          <Button
            key="submit"
            variant="primary"
            onClick={() => {
              message.success('Đã duyệt nhập lại kho 15 m² gạch và giảm trừ công nợ cho khách hàng!');
              setIsReturnModalOpen(false);
            }}
          >
            Duyệt Nhập Lại Kho &amp; Trừ Nợ
          </Button>,
        ]}
      >
        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">Mã Đơn Hàng Gốc</label>
            <Input defaultValue="DH-2026-088" placeholder="Nhập mã đơn bán" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-text-main mb-1">Số m² Trả Lại</label>
              <Input defaultValue="15" placeholder="Nhập số m²" />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Tình Trạng Hàng</label>
              <Select
                className="w-full"
                defaultValue="perfect"
                options={[
                  { value: 'perfect', label: 'Nguyên hộp, không vỡ, đúng lô (Đủ điều kiện)' },
                  { value: 'damaged', label: 'Vỏ hộp rách, sứt góc (Không nhập lại)' },
                ]}
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-text-main mb-1">Phương Án Hoàn Tiền / Trừ Nợ</label>
            <Select
              className="w-full"
              defaultValue="reduce_debt"
              options={[
                { value: 'reduce_debt', label: 'Giảm trừ vào công nợ còn lại của khách hàng' },
                { value: 'refund_cash', label: 'Hoàn lại tiền mặt từ két cửa hàng' },
              ]}
            />
          </div>
        </div>
      </Dialog>

      {/* Modal 6: Create & Import New Batch (Chức năng 7 - UC-07) */}
      <CreateBatchModal
        open={isCreateBatchModalOpen}
        onClose={() => setIsCreateBatchModalOpen(false)}
        onSuccess={(newProduct) => {
          const updated = [newProduct, ...products];
          setProducts(updated);
          try {
            localStorage.setItem('tile_erp_products', JSON.stringify(updated));
          } catch {
            // ignore
          }
          setIsCreateBatchModalOpen(false);
          message.success(
            `Đã tạo và nhập kho thành công Lô ${newProduct.batchNumber} - ${newProduct.name} (${newProduct.stockQty.toLocaleString('vi-VN')} m²)!`,
          );
        }}
        existingProducts={products}
      />
    </div>
  );
};

