import React, { useState } from 'react';
import {
  BarChartOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Button, message } from '@shared/ui';
import {
  PurchaseReceiptFilterBar,
  PurchaseReceiptMonthlyBarChart,
  PurchaseReceiptSummaryCards,
  PurchaseReceiptTable,
  exportPurchaseReceiptCsv,
  triggerReportPrint,
  usePurchaseReceiptReport,
  type PurchaseReceiptFilterParams,
} from './components/purchase-receipt';

const INITIAL_FILTERS: PurchaseReceiptFilterParams = {
  dateFrom: '2026-01-01',
  dateTo: '2026-12-31',
  supplierId: 'all',
  productId: 'all',
  warehouseId: 'all',
  status: 'all',
  groupBy: 'supplier',
};

export const PurchaseReceiptReportPage: React.FC = () => {
  const [filters, setFilters] = useState<PurchaseReceiptFilterParams>(INITIAL_FILTERS);
  const [selectedMonth, setSelectedMonth] = useState<string | undefined>(undefined);

  const {
    suppliers,
    products,
    warehouses,
    metrics,
    monthlyChartData,
    tableRows,
  } = usePurchaseReceiptReport(filters);

  const handleFilterChange = (updates: Partial<PurchaseReceiptFilterParams>) => {
    setFilters((prev) => ({ ...prev, ...updates }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setSelectedMonth(undefined);
    message.info('Đã đặt lại bộ lọc về mặc định');
  };

  const handleExportExcel = () => {
    try {
      exportPurchaseReceiptCsv(tableRows, metrics, filters);
      message.success('Đã xuất báo cáo mua hàng & nhập hàng sang file Excel thành công!');
    } catch {
      message.error('Không thể xuất file Excel. Vui lòng thử lại!');
    }
  };

  const handleExportPdf = () => {
    message.info('Đang mở hộp thoại lưu định dạng PDF...');
    triggerReportPrint();
  };

  const handlePrint = () => {
    triggerReportPrint();
  };

  const handleSelectMonth = (monthKey: string) => {
    if (selectedMonth === monthKey) {
      setSelectedMonth(undefined);
    } else {
      setSelectedMonth(monthKey);
      message.info(`Đang xem chi tiết ${monthKey}`);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6 print:p-0 print:space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <BarChartOutlined /> M-K20 &bull; UC-104
            </span>
            <span className="text-xs text-text-muted">Báo Cáo Mua Hàng &amp; Nhập Hàng</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Báo Cáo Mua Hàng &amp; Nhập Hàng
          </h1>
          <p className="text-xs text-text-secondary">
            Thống kê giá trị đặt mua, tiến độ tiếp nhận kho, hàng lỗi và kiểm soát công nợ theo nhà cung cấp &amp; sản phẩm
          </p>
        </div>

        {/* Action Buttons: Xuất Excel, Xuất PDF, In */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            variant="outline"
            leftIcon={<PrinterOutlined />}
            onClick={handlePrint}
          >
            In
          </Button>

          <Button
            variant="outline"
            leftIcon={<FilePdfOutlined />}
            onClick={handleExportPdf}
          >
            Xuất PDF
          </Button>

          <Button
            variant="primary"
            leftIcon={<DownloadOutlined />}
            onClick={handleExportExcel}
          >
            Xuất Excel
          </Button>
        </div>
      </div>

      {/* 1. Filter Bar */}
      <div className="print:hidden">
        <PurchaseReceiptFilterBar
          filters={filters}
          onFilterChange={handleFilterChange}
          onReset={handleResetFilters}
          suppliers={suppliers}
          products={products}
          warehouses={warehouses}
        />
      </div>

      {/* 2. 5 Summary Metric Cards */}
      <PurchaseReceiptSummaryCards metrics={metrics} />

      {/* 3. Exactly One Bar Chart (Monthly Purchase Value) */}
      <div className="print:hidden">
        <PurchaseReceiptMonthlyBarChart
          data={monthlyChartData}
          selectedMonth={selectedMonth}
          onSelectMonth={handleSelectMonth}
        />
      </div>

      {/* 4. Detailed Grouped Table (≤ 7 columns) */}
      <PurchaseReceiptTable
        rows={tableRows}
        groupBy={filters.groupBy}
      />
    </div>
  );
};
