import type { FC } from 'react';
import {
  ReceiptsAdvancedDrawer,
  ReceiptsFilterBar,
  ReceiptsKpiStrip,
  ReceiptsListHeader,
  ReceiptsTable,
} from './components';
import { useReceiptsList } from './hooks/useReceiptsList';

export const ReceiptsListPage: FC = () => {
  const {
    isWarehouse,
    isAccountant,
    warehouses,
    suppliers,
    assignedWarehouseName,
    filteredReceipts,
    searchQuery,
    setSearchQuery,
    statusTab,
    setStatusTab,
    tabCounts,
    kpiStats,
    isDrawerOpen,
    setIsDrawerOpen,
    draftFilters,
    setDraftFilters,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleStartInspection,
    handleExportCsv,
  } = useReceiptsList();

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Tiêu đề trang & Thao tác chung (Làm mới, Xuất Excel) */}
      <ReceiptsListHeader
        isWarehouse={isWarehouse}
        isAccountant={isAccountant}
        assignedWarehouseName={assignedWarehouseName}
        onRefresh={handleRefresh}
        onExportCsv={handleExportCsv}
        filteredCount={filteredReceipts.length}
      />

      {/* 2. Thẻ KPI tổng hợp phiếu nhập kho */}
      <ReceiptsKpiStrip stats={kpiStats} />

      {/* 3. Thanh bộ lọc nhanh & Tìm kiếm căn phải */}
      <ReceiptsFilterBar
        statusTab={statusTab}
        onSelectStatusTab={setStatusTab}
        tabCounts={tabCounts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveAdvancedFilters={hasActiveAdvancedFilters}
        onOpenAdvancedDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onClearAllFilters={handleClearAllFilters}
      />

      {/* 4. Bảng danh sách phiếu nhập kho (≤ 7 cột chuẩn + Thao tác cho Thủ kho) */}
      <ReceiptsTable
        receipts={filteredReceipts}
        isWarehouse={isWarehouse}
        onStartInspection={handleStartInspection}
        onClearFilters={
          hasActiveAdvancedFilters || searchQuery || statusTab !== 'all'
            ? handleClearAllFilters
            : undefined
        }
      />

      {/* 5. Drawer lọc nâng cao (Nhà cung cấp, Kho, Trạng thái, Ngày, Người tạo) */}
      <ReceiptsAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        filters={draftFilters}
        onFiltersChange={setDraftFilters}
        suppliers={suppliers}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
      />
    </div>
  );
};
