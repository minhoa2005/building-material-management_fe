import React from 'react';
import { useDefectiveGoodsList } from './hooks/useDefectiveGoodsList';
import {
  DefectiveGoodsListHeader,
  DefectiveGoodsKpiStrip,
  DefectiveGoodsFilterBar,
  DefectiveGoodsTable,
  DefectiveGoodsAdvancedDrawer,
} from './components';

export const DefectiveGoodsListPage: React.FC = () => {
  const {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    searchQuery,
    setSearchQuery,
    quickStatusTab,
    setQuickStatusTab,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredGoods,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleExportCsv,
  } = useDefectiveGoodsList();

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Tiêu đề trang & Thao tác chung */}
      <DefectiveGoodsListHeader
        isWarehouse={isWarehouse}
        assignedWarehouseName={assignedWarehouseName}
        onExportCsv={handleExportCsv}
        onRefresh={handleRefresh}
      />

      {/* 2. Thẻ KPI tổng hợp (Tổng SL, Giá trị tổn thất, Vụ việc chưa xử lý) */}
      <DefectiveGoodsKpiStrip
        stats={kpiStats}
        activeTab={quickStatusTab}
        onSelectTab={setQuickStatusTab}
      />

      {/* 3. Thanh bộ lọc nhanh & Tìm kiếm */}
      <DefectiveGoodsFilterBar
        activeTab={quickStatusTab}
        onSelectTab={setQuickStatusTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        hasActiveAdvancedFilters={hasActiveAdvancedFilters}
        onOpenAdvancedDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onClearAllFilters={handleClearAllFilters}
        stats={kpiStats}
      />

      {/* 4. Bảng danh sách hàng lỗi (≤7 cột chính, full-width) */}
      <DefectiveGoodsTable
        goods={filteredGoods}
        onClearFilters={activeFilterTags.length > 0 || searchQuery || quickStatusTab !== 'all' ? handleClearAllFilters : undefined}
      />

      {/* 5. Drawer lọc nâng cao */}
      <DefectiveGoodsAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        filters={draftFilters}
        onFiltersChange={setDraftFilters}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
      />
    </div>
  );
};

export default DefectiveGoodsListPage;
