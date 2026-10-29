import React from 'react';
import { Breadcrumb } from '@shared/ui';
import { HomeOutlined } from '@ant-design/icons';
import { useIssueRequestsList } from './hooks/useIssueRequestsList';
import {
  IssueRequestsListHeader,
  IssueRequestsFilterBar,
  IssueRequestsAdvancedDrawer,
  IssueRequestsTable,
  IssueRequestsCancelModal,
} from './components';

export const IssueRequestsListPage: React.FC = () => {
  const {
    isWarehouse,
    isSales,
    warehouses,
    assignedWarehouse,
    searchQuery,
    setSearchQuery,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    onlyMyRequests,
    setOnlyMyRequests,
    quickStatusTab,
    setQuickStatusTab,
    activeFilterTags,
    filteredRequests,
    kpiCounts,
    cancelModalOpen,
    setCancelModalOpen,
    selectedRequestToCancel,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClaimPicking,
    handleOpenCancelDialog,
    handleConfirmCancel,
    handleExportExcel,
  } = useIssueRequestsList();

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        items={[
          {
            title: (
              <span className="flex items-center gap-1.5 text-xs text-text-muted hover:text-text-main cursor-pointer">
                <HomeOutlined />
                Trang chủ
              </span>
            ),
          },
          {
            title: (
              <span className="text-xs font-semibold text-text-main">
                {isWarehouse ? 'Hàng Đợi Soạn Hàng (M-N33)' : 'Yêu Cầu Xuất Kho (M-S05)'}
              </span>
            ),
          },
        ]}
      />

      {/* Screen Header */}
      <IssueRequestsListHeader
        isWarehouse={isWarehouse}
        isSales={isSales}
        assignedWarehouseName={assignedWarehouse?.name}
        kpiCounts={kpiCounts}
        onExportExcel={handleExportExcel}
      />

      {/* Filter Bar with Search, Tabs, and Active Tags */}
      <IssueRequestsFilterBar
        isWarehouse={isWarehouse}
        isSales={isSales}
        quickStatusTab={quickStatusTab}
        setQuickStatusTab={setQuickStatusTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onlyMyRequests={onlyMyRequests}
        setOnlyMyRequests={setOnlyMyRequests}
        onOpenDrawer={handleOpenDrawer}
        activeFilterTags={activeFilterTags}
        onResetFilters={handleResetDrawer}
      />

      {/* Main Data Table */}
      <IssueRequestsTable
        isWarehouse={isWarehouse}
        isSales={isSales}
        data={filteredRequests}
        onClaimPicking={handleClaimPicking}
        onOpenCancelDialog={handleOpenCancelDialog}
      />

      {/* Advanced Search Drawer */}
      <IssueRequestsAdvancedDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onApply={handleApplyDrawer}
        onReset={handleResetDrawer}
        draftFilters={draftFilters}
        setDraftFilters={setDraftFilters}
        warehouses={warehouses}
        isWarehouse={isWarehouse}
      />

      {/* Cancel Request Dialog */}
      <IssueRequestsCancelModal
        open={cancelModalOpen}
        request={selectedRequestToCancel}
        onClose={() => setCancelModalOpen(false)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
};
