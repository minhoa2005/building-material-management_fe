import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOutlined,
  ArrowLeftOutlined,
} from '@ant-design/icons';
import { Button, Card, Empty, Loader } from '@shared/ui';
import {
  StocktakeAdjustmentConfirmModal,
  StocktakeCountTable,
  StocktakeDetailHeader,
  StocktakeLockBookModal,
  useStocktakeDetail,
} from './components';

export const StocktakeDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    id,
    audit,
    loading,
    isOwner,
    warehouseMismatch,
    metrics,
    filterTab,
    setFilterTab,
    activeRound,
    setActiveRound,
    searchQuery,
    setSearchQuery,
    scannedBarcode,
    setScannedBarcode,
    highlightedRowId,
    revealedBlindCount,
    setRevealedBlindCount,
    lockModalOpen,
    setLockModalOpen,
    adjustModalOpen,
    setAdjustModalOpen,
    filteredItems,
    handleBarcodeJump,
    handleConfirmLockBook,
    handleUpdateItemCount,
    handleSaveProgress,
    handleCompleteCount,
    handleConfirmCreateAdjustment,
  } = useStocktakeDetail();

  // 1. Loading state
  if (loading) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="p-12 text-center">
          <Loader label="Đang tải dữ liệu đợt kiểm kê..." />
        </Card>
      </div>
    );
  }

  // 2. Not found state
  if (!audit) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="p-12 text-center">
          <Empty
            description={`Không tìm thấy đợt kiểm kê với mã "${id}"`}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
          <div className="mt-4">
            <Button
              variant="primary"
              onClick={() => navigate('/stocktakes')}
              leftIcon={<ArrowLeftOutlined />}
            >
              Quay lại danh sách kiểm kê
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // 3. Warehouse mismatch permission guard
  if (warehouseMismatch) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="p-8 text-center bg-amber-50/50 border border-amber-200">
          <div className="flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 text-xl">
              <AlertOutlined />
            </div>
            <h2 className="text-lg font-bold text-amber-900">
              Giới hạn quyền truy cập theo kho
            </h2>
            <p className="text-xs text-amber-800 max-w-md">
              Đợt kiểm kê <strong>{audit.code}</strong> thuộc{' '}
              <strong>{audit.warehouseName}</strong>. Tài khoản Nhân viên kho của bạn chỉ được phân
              quyền thực hiện thao tác kiểm đếm tại kho được chỉ định.
            </p>
            <div className="pt-2">
              <Button
                variant="outline"
                onClick={() => navigate('/stocktakes')}
                leftIcon={<ArrowLeftOutlined />}
              >
                Quay lại danh sách kiểm kê
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header Section */}
      <StocktakeDetailHeader
        audit={audit}
        metrics={metrics}
        isOwner={isOwner}
        onOpenLockModal={() => setLockModalOpen(true)}
        onSaveProgress={handleSaveProgress}
        onCompleteCount={handleCompleteCount}
        onOpenAdjustModal={() => setAdjustModalOpen(true)}
      />

      {/* 2. Main Count Table */}
      <StocktakeCountTable
        audit={audit}
        items={filteredItems}
        metrics={metrics}
        isOwner={isOwner}
        filterTab={filterTab}
        setFilterTab={setFilterTab}
        activeRound={activeRound}
        setActiveRound={setActiveRound}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        scannedBarcode={scannedBarcode}
        setScannedBarcode={setScannedBarcode}
        highlightedRowId={highlightedRowId}
        revealedBlindCount={revealedBlindCount}
        setRevealedBlindCount={setRevealedBlindCount}
        onBarcodeJump={handleBarcodeJump}
        onUpdateCount={handleUpdateItemCount}
      />

      {/* 3. UC-73 Modal: Chốt số dư sổ sách tại cut-off */}
      {lockModalOpen && (
        <StocktakeLockBookModal
          open={lockModalOpen}
          onClose={() => setLockModalOpen(false)}
          audit={audit}
          onConfirm={handleConfirmLockBook}
        />
      )}

      {/* 4. UC-80 Modal: Xác nhận tạo phiếu điều chỉnh từ chênh lệch */}
      {adjustModalOpen && (
        <StocktakeAdjustmentConfirmModal
          open={adjustModalOpen}
          onClose={() => setAdjustModalOpen(false)}
          audit={audit}
          onConfirm={handleConfirmCreateAdjustment}
        />
      )}
    </div>
  );
};
