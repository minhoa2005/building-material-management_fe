import React from 'react';
import {
  BarChartOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Button, Tag, message } from '@shared/ui';
import {
  InventoryByLotLocationFilterBar,
  InventoryByLotLocationKpiCards,
  InventoryByLotLocationTable,
  exportInventoryByLotLocationCsv,
  triggerReportPrint,
  useInventoryByLotLocationReport,
} from './components/inventory-by-lot-location';

export const InventoryByLotLocationReportPage: React.FC = () => {
  const {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    availableProducts,
    availableColorTones,
    filters,
    setFilters,
    handleResetFilters,
    filteredBalances,
    metrics,
    locationGroups,
    lotGroups,
  } = useInventoryByLotLocationReport();

  const handleExportExcel = () => {
    try {
      exportInventoryByLotLocationCsv(filteredBalances, metrics, filters);
      message.success('Đã xuất báo cáo tồn kho theo lô & vị trí sang file Excel thành công!');
    } catch {
      message.error('Không thể xuất file Excel. Vui lòng kiểm tra lại dữ liệu!');
    }
  };

  const handleExportPdf = () => {
    message.info('Đang mở hộp thoại lưu báo cáo PDF...');
    triggerReportPrint();
  };

  const handlePrint = () => {
    triggerReportPrint();
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6 print:p-0 print:space-y-4">
      {/* 1. Tiêu đề báo cáo & Nút thao tác (Ẩn khi in ấn) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Tag color="purple" className="font-semibold text-xs flex items-center gap-1">
              <BarChartOutlined /> M-N30 &bull; UC-103
            </Tag>
            <span className="text-xs text-slate-500 font-medium">
              Báo Cáo Tồn Kho Theo Lô &amp; Vị Trí
            </span>
            {isWarehouse && assignedWarehouseName && (
              <Tag color="blue" className="text-xs">
                Kho: {assignedWarehouseName}
              </Tag>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-800">
            Báo Cáo Tồn Theo Lô &amp; Vị Trí
          </h1>
          <p className="text-xs text-slate-500">
            Thống kê chi tiết số lượng, diện tích, giá trị tồn kho theo từng vị trí kệ, lô hàng, tone màu và tuổi lưu kho
          </p>
        </div>

        {/* Nút thao tác xuất dữ liệu */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={filteredBalances.length === 0}
            aria-label="Xuất Excel"
          >
            Xuất Excel
          </Button>

          <Button
            icon={<FilePdfOutlined />}
            onClick={handleExportPdf}
            aria-label="Xuất PDF"
          >
            Xuất PDF
          </Button>

          <Button
            icon={<PrinterOutlined />}
            onClick={handlePrint}
            aria-label="In báo cáo"
          >
            In
          </Button>
        </div>
      </div>

      {/* 2. Thẻ KPI tổng hợp quy mô tồn kho */}
      <InventoryByLotLocationKpiCards metrics={metrics} />

      {/* 3. Thanh tham số lọc báo cáo (Ẩn khi in ấn) */}
      <div className="print:hidden">
        <InventoryByLotLocationFilterBar
          filters={filters}
          onFilterChange={setFilters}
          onResetFilters={handleResetFilters}
          warehouses={warehouses}
          availableProducts={availableProducts}
          availableColorTones={availableColorTones}
          isWarehouse={isWarehouse}
        />
      </div>

      {/* 4. Bảng dữ liệu báo cáo (Hỗ trợ nhóm theo Vị trí / Lô / Bảng phẳng) */}
      <InventoryByLotLocationTable
        balances={filteredBalances}
        locationGroups={locationGroups}
        lotGroups={lotGroups}
        groupBy={filters.groupBy}
        totalBoxes={metrics.totalBoxes}
        totalSqm={metrics.totalSqm}
        totalValue={metrics.totalValue}
      />
    </div>
  );
};
