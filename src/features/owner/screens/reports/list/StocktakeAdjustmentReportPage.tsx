import React from 'react';
import {
  AuditOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  PrinterOutlined,
} from '@ant-design/icons';
import { Button, Tag, message } from '@shared/ui';
import {
  StocktakeAdjustmentFilterBar,
  StocktakeAdjustmentKpiCards,
  StocktakeAdjustmentTable,
  exportStocktakeAdjustmentCsv,
  triggerReportPrint,
  useStocktakeAdjustmentReport,
} from './components/stocktake-adjustment';

export const StocktakeAdjustmentReportPage: React.FC = () => {
  const {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    availableStocktakes,
    availableReasons,
    filters,
    setFilters,
    handleResetFilters,
    reportRows,
    metrics,
  } = useStocktakeAdjustmentReport();

  const handleExportExcel = () => {
    try {
      exportStocktakeAdjustmentCsv(reportRows, metrics, filters);
      message.success('Đã xuất báo cáo kiểm kê & điều chỉnh sang file Excel thành công!');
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
      {/* 1. Tiêu đề báo cáo & Thao tác xuất dữ liệu (Ẩn khi in ấn) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Tag color="purple" className="font-semibold text-xs flex items-center gap-1">
              <AuditOutlined /> M-N32 &bull; UC-106
            </Tag>
            <span className="text-xs text-slate-500 font-medium">
              Báo Cáo Kiểm Kê &amp; Điều Chỉnh Kho
            </span>
            {isWarehouse && assignedWarehouseName && (
              <Tag color="blue" className="text-xs">
                Kho: {assignedWarehouseName}
              </Tag>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-800">
            Báo Cáo Kiểm Kê &amp; Điều Chỉnh
          </h1>
          <p className="text-xs text-slate-500">
            Theo dõi kết quả kiểm đếm định kỳ, tỉ lệ chính xác sổ sách, mức độ hao hụt và xử lý điều chỉnh tồn kho
          </p>
        </div>

        {/* Nút thao tác xuất dữ liệu */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={reportRows.length === 0}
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

      {/* 2. Thẻ KPI tổng hợp kết quả kiểm kê */}
      <StocktakeAdjustmentKpiCards metrics={metrics} />

      {/* 3. Thanh tham số lọc báo cáo (Ẩn khi in ấn) */}
      <div className="print:hidden">
        <StocktakeAdjustmentFilterBar
          filters={filters}
          onFilterChange={setFilters}
          onResetFilters={handleResetFilters}
          warehouses={warehouses}
          availableStocktakes={availableStocktakes}
          availableReasons={availableReasons}
          isWarehouse={isWarehouse}
        />
      </div>

      {/* 4. Bảng dữ liệu đợt kiểm kê & dòng lệch mở rộng */}
      <StocktakeAdjustmentTable rows={reportRows} metrics={metrics} />
    </div>
  );
};
