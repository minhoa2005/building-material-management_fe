import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOutlined,
  AppstoreOutlined,
  ArrowRightOutlined,
  ArrowUpOutlined,
  BankOutlined,
  CheckCircleOutlined,
  CrownOutlined,
  DollarOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  TeamOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  Input,
  Select,
  message,
} from '@shared/ui';
import {
  MOCK_OWNER_KPI,
  MOCK_SALES_ORDERS,
  MOCK_SUPPLIER_ORDERS,
  MOCK_TILE_PRODUCTS,
} from './mockData';
import {
  CreateBatchModal,
  ProductBatchTable,
  SalesOrdersTable,
  SupplierOrdersTable,
  InventoryReportTable,
  LoginAuditTable,
} from './components';
import type { SalesOrderDelivery, TileProduct } from './types';

export const OwnerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'inventory' | 'sales' | 'suppliers' | 'reports' | 'admin'>('inventory');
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
            Hệ thống quản lý gạch theo số lô &amp; mã màu, tồn khả dụng đa kho,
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
            Kiểm Kê Kho
          </Button>
          <Button
            variant="outline"
            onClick={() => setIsReturnModalOpen(true)}
          >
            Hàng Trả Lại
          </Button>
          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={() => setIsNewOrderModalOpen(true)}
          >
            + Tạo Đơn Bán
          </Button>
        </div>
      </div>


      {/* 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Revenue & Profit */}
        <Card className="relative overflow-hidden border-border-divider hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Doanh Thu &amp; Lợi Nhuận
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
              Tồn Kho Theo Lô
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
              Cân Đối Công Nợ 2 Đầu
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
              Đơn Hàng &amp; Giao Vận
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
                Cảnh Báo Lệch Tone Màu Khi Xuất Kho (Quy Tắc Xuất Khác Lô)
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
                Lái Xe Hoàn Tất Giao Đợt 1 &amp; Nộp Tiền Mặt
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
                  : 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400'
              }`}
            >
              <AppstoreOutlined className="mr-1.5" /> Quản Lý Kho &amp; Lô Gạch
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sales')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'sales'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400'
              }`}
            >
              <TruckOutlined className="mr-1.5" /> Đơn Bán &amp; Giao Nhiều Đợt
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('suppliers')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'suppliers'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400'
              }`}
            >
              <BankOutlined className="mr-1.5" /> Đặt Hàng Nhà Máy &amp; NCC
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'reports'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400'
              }`}
            >
              <DollarOutlined className="mr-1.5" /> Báo Cáo Lãi Lỗ &amp; Công Nợ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`cursor-pointer px-4 py-3 text-xs font-bold transition-all border-b-2 ${
                activeTab === 'admin'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-secondary hover:text-brand hover:border-brand-400'
              }`}
            >
              <TeamOutlined className="mr-1.5" /> Quản Trị Hệ Thống WMSD &amp; Tài Khoản
            </button>
          </div>
        </div>


        {/* Tab 1: Inventory & Lots */}
        {activeTab === 'inventory' && (
          <div className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Input
                  prefix={<SearchOutlined className="text-text-muted" />}
                  placeholder="Tìm theo mã SKU, tên gạch, số lô..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="!w-72 sm:!w-80"
                  style={{ width: 300 }}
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
                  className="!w-44"
                  style={{ width: 170 }}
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
                  Nhập Kho Lô Mới
                </Button>
              </div>
            </div>


            <ProductBatchTable
              products={filteredProducts}
              onViewDetail={(prod) => {
                setSelectedProduct(prod);
                setIsProductModalOpen(true);
              }}
            />
          </div>
        )}

        {/* Tab 2: Sales Orders & Multi-phase Deliveries */}
        {activeTab === 'sales' && (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-main">
                  Danh Sách Đơn Bán Hàng &amp; Tiến Độ Giao Nhiều Đợt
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
                Tạo Đơn Mới
              </Button>
            </div>

            <SalesOrdersTable
              orders={MOCK_SALES_ORDERS}
              onViewDelivery={(ord) => {
                setSelectedBatchOrder(ord);
                setIsBatchModalOpen(true);
              }}
            />
          </div>
        )}

        {/* Tab 3: Suppliers & Factory Orders */}
        {activeTab === 'suppliers' && (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-text-main">
                  Đơn Mua Hàng Nhà Máy &amp; Quản Lý Nhà Cung Cấp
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
                Đặt Hàng NCC Mới
              </Button>
            </div>

            <SupplierOrdersTable
              orders={MOCK_SUPPLIER_ORDERS}
              onReconciliation={(sup) => {
                message.info(`Mở biên bản đối chiếu công nợ với ${sup.supplierName}`);
              }}
            />
          </div>
        )}

        {/* Tab 4: Financial Reports & Debt Balances */}
        {activeTab === 'reports' && (
          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-text-main">
                Báo Cáo Hoạt Động &amp; Phân Tích Lợi Nhuận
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

            {/* Comprehensive Nhap - Xuat - Ton Report */}
            <Card title="Báo Cáo Tổng Hợp Nhập – Xuất – Tồn Kho Gạch" className="border-border-divider">
              <InventoryReportTable products={products} />
            </Card>
          </div>
        )}

        {/* Tab 5: WMSD System Administration & Accounts */}
        {activeTab === 'admin' && (
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-divider pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-bold text-brand">
                    WMSD ADMIN PORTAL
                  </span>
                  <span className="text-xs text-text-muted">Kiến trúc RBAC &amp; Giám sát truy cập</span>
                </div>
                <h2 className="text-lg font-black text-text-main mt-1">
                  Quản Trị Người Dùng &amp; An Ninh Hệ Thống WMSD
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">
                  Theo dõi trạng thái các tài khoản nghiệp vụ, lịch sử đăng nhập và điều hướng quản lý tài khoản.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="primary"
                  icon={<ArrowRightOutlined />}
                  onClick={() => navigate('/accounts')}
                >
                  Đến Trang Quản Lý Tài Khoản
                </Button>
              </div>
            </div>

            {/* 4 Role Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="p-4 border-ui60-border hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-ui60-muted">Quản Trị Viên (Admin)</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ui30-light text-ui30">
                    <CrownOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ui60-text">1</span>
                  <span className="text-xs font-semibold text-ui60-secondary">tài khoản</span>
                </div>
                <div className="mt-2 pt-2 border-t border-ui60-border text-[11px] text-ui60-muted flex justify-between">
                  <span>Toàn quyền hệ thống</span>
                  <span className="text-ui10-success font-semibold">Trực tuyến</span>
                </div>
              </Card>

              <Card className="p-4 border-ui60-border hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-ui60-muted">Kinh Doanh (Sales)</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ui30-light text-ui30">
                    <TeamOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ui60-text">2</span>
                  <span className="text-xs font-semibold text-ui60-secondary">nhân sự</span>
                </div>
                <div className="mt-2 pt-2 border-t border-ui60-border text-[11px] text-ui60-muted flex justify-between">
                  <span>Báo giá, đơn hàng, cọc</span>
                  <span className="text-ui30 font-semibold">2 Active</span>
                </div>
              </Card>

              <Card className="p-4 border-ui60-border hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-ui60-muted">Thủ Kho (Warehouse)</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ui30-light text-ui30">
                    <TruckOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ui60-text">2</span>
                  <span className="text-xs font-semibold text-ui60-secondary">nhân sự kho</span>
                </div>
                <div className="mt-2 pt-2 border-t border-ui60-border text-[11px] text-ui60-muted flex justify-between">
                  <span>Kho Long Biên &amp; Tây Mỗ</span>
                  <span className="text-ui10-danger font-semibold">1 Tạm khóa</span>
                </div>
              </Card>

              <Card className="p-4 border-ui60-border hover:shadow-xs transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-ui60-muted">Kế Toán (Accountant)</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-ui30-light text-ui30">
                    <SafetyCertificateOutlined />
                  </div>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-black text-ui60-text">1</span>
                  <span className="text-xs font-semibold text-ui60-secondary">nhân sự</span>
                </div>
                <div className="mt-2 pt-2 border-t border-border-divider/70 text-[11px] text-text-muted flex justify-between">
                  <span>Công nợ &amp; hóa đơn MISA</span>
                  <span className="text-status-success font-semibold">Active</span>
                </div>
              </Card>
            </div>

            {/* Security Alert & Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Alert banner */}
              <div className="lg:col-span-2 rounded-xl border border-status-danger-border bg-status-danger-light/50 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-status-danger text-white">
                    <LockOutlined />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xs font-bold text-status-danger">
                      Cảnh Báo Tài Khoản Tạm Khóa An Ninh
                    </h3>
                    <p className="text-xs text-text-main mt-1 leading-relaxed">
                      Tài khoản <strong>@kho.hung (Đỗ Hùng Cường - Thủ kho phụ Tây Mỗ)</strong> đang ở trạng thái TẠM KHÓA do chính sách điều chuyển địa bàn. Mọi phiên đăng nhập qua WMSD đều bị chặn tự động.
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => navigate('/accounts')}
                      >
                        Kiểm tra &amp; Xử lý tài khoản
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Launchpad */}
              <Card className="p-4 border-card-border flex flex-col justify-between">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
                    Lối Tắt Quản Trị WMSD
                  </h4>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => navigate('/accounts')}
                      className="w-full text-left p-2 rounded-lg bg-bg-app hover:bg-brand-light text-xs font-medium text-text-main flex items-center justify-between transition-colors"
                    >
                      <span>1. Danh Sách Tài Khoản</span>
                      <ArrowRightOutlined className="text-text-muted text-[10px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/accounts/create')}
                      className="w-full text-left p-2 rounded-lg bg-bg-app hover:bg-brand-light text-xs font-medium text-text-main flex items-center justify-between transition-colors"
                    >
                      <span>2. Khởi Tạo Nhân Viên Mới</span>
                      <ArrowRightOutlined className="text-text-muted text-[10px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/accounts/roles')}
                      className="w-full text-left p-2 rounded-lg bg-bg-app hover:bg-brand-light text-xs font-medium text-text-main flex items-center justify-between transition-colors"
                    >
                      <span>3. Bảng Ma Trận Phân Quyền</span>
                      <ArrowRightOutlined className="text-text-muted text-[10px]" />
                    </button>
                  </div>
                </div>
              </Card>
            </div>

            {/* Login Audit Log Table */}
            <Card className="border-card-border p-4">
              <div className="flex items-center justify-between mb-3 border-b border-border-divider pb-2.5">
                <div>
                  <h4 className="text-sm font-bold text-text-main">
                    Nhật Ký Đăng Nhập &amp; Phiên Truy Cập Hệ Thống
                  </h4>
                  <p className="text-[11px] text-text-muted mt-0.5">
                    Ghi vết bảo mật các lần truy cập gần nhất của nhân sự các phân hệ WMSD
                  </p>
                </div>
                <span className="rounded px-2 py-0.5 text-[11px] font-semibold bg-brand-light text-brand-dark border border-brand/20">
                  Giám sát Real-time
                </span>
              </div>

              <LoginAuditTable />
            </Card>
          </div>
        )}
      </div>

      {/* Modal 1: Batch & Color Tone Inspection / Approval */}
      <Dialog
        open={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        title="Kiểm Soát Quy Tắc Xuất Khác Lô & Lệch Tone Màu"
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
        title="Thông Tin Chi Tiết Sản Phẩm & Lô Gạch"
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
                  <span className="rounded px-2 py-0.5 text-xs font-semibold bg-brand-light text-brand-dark border border-brand/20">
                    {selectedProduct.shadeVariation}
                  </span>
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
                  <span className="rounded px-2 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {selectedProduct.qualityGrade}
                  </span>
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
        title="Tạo Đơn Bán Hàng Gạch Mới"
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
            <label className="block font-semibold text-text-main mb-1">Tiền Đặt Cọc</label>
            <Input placeholder="Vd: 20.000.000" defaultValue="20000000" />
          </div>
        </div>
      </Dialog>

      {/* Modal 4: Inventory Adjustment */}
      <Dialog
        open={isInventoryAdjModalOpen}
        onClose={() => setIsInventoryAdjModalOpen(false)}
        title="Lập Phiếu Kiểm Kê & Điều Chỉnh Kho"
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

      {/* Modal 5: Goods Return Management */}

      <Dialog
        open={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        title="Xử Lý Hàng Khách Trả Lại & Nhập Kho"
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

      {/* Modal 6: Create & Import New Batch */}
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

