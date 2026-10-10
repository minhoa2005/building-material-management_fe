import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, Empty, Spin } from '@shared/ui';
import { LeftOutlined } from '@ant-design/icons';
import { useCustomerReturnDetail } from './hooks/useCustomerReturnDetail';
import {
  CustomerReturnAccountingModal,
  CustomerReturnConfirmModal,
  CustomerReturnDetailHeader,
  CustomerReturnHistoryTimeline,
  CustomerReturnInfoCard,
  CustomerReturnLinesDetailTable,
  CustomerReturnRejectModal,
} from './components';

export const CustomerReturnDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    returnData,
    loading,
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    warehouseDraftItems,
    warehouseGeneralNotes,
    setWarehouseGeneralNotes,
    availableLocations,
    defectLocations,
    validationError,
    confirmModalOpen,
    setConfirmModalOpen,
    rejectModalOpen,
    setRejectModalOpen,
    accountingModalOpen,
    setAccountingModalOpen,
    rejectReasonInput,
    setRejectReasonInput,
    updateItemReceivedBoxes,
    updateItemReceivedLoosePieces,
    updateItemCondition,
    updateItemFinalHandling,
    updateItemLocation,
    updateItemWarehouseNotes,
    handleOpenConfirmModal,
    handleConfirmSubmit,
    handleOpenRejectModal,
    handleRejectSubmit,
    handlePostAccounting,
    handlePrint,
  } = useCustomerReturnDetail(id);

  if (loading) {
    return (
      <div className='w-full min-w-0 flex items-center justify-center p-12'>
        <Spin size='large' />
      </div>
    );
  }

  if (!returnData) {
    return (
      <div className='w-full min-w-0 space-y-6 p-6'>
        <Empty
          description={`Không tìm thấy phiếu trả hàng với mã "${id}"`}
          className='my-12'
        >
          <Button
            type='primary'
            icon={<LeftOutlined />}
            onClick={() => navigate('/returns')}
            className='!bg-[#11025e] !border-[#11025e]'
          >
            Quay lại danh sách phiếu trả hàng
          </Button>
        </Empty>
      </div>
    );
  }

  const isWarehouseEditMode =
    (isWarehouse || isOwner) && returnData.status === 'pending_confirmation';

  return (
    <div className='w-full min-w-0 space-y-6 p-6'>
      {/* 1. Header */}
      <CustomerReturnDetailHeader
        returnData={returnData}
        isWarehouse={isWarehouse}
        isAccountant={isAccountant}
        isSales={isSales}
        isOwner={isOwner}
        onOpenConfirmModal={handleOpenConfirmModal}
        onOpenRejectModal={handleOpenRejectModal}
        onOpenAccountingModal={() => setAccountingModalOpen(true)}
        onPrint={handlePrint}
      />

      {/* 2. Thông tin chung + ảnh hiện trạng */}
      <CustomerReturnInfoCard returnData={returnData} />

      {/* 3. Bảng dòng chi tiết (Có thể chỉnh sửa khi Kho xác nhận) */}
      <CustomerReturnLinesDetailTable
        items={isWarehouseEditMode ? warehouseDraftItems : returnData.items}
        isWarehouseEditMode={isWarehouseEditMode}
        availableLocations={availableLocations}
        defectLocations={defectLocations}
        validationError={validationError}
        onUpdateReceivedBoxes={updateItemReceivedBoxes}
        onUpdateReceivedLoosePieces={updateItemReceivedLoosePieces}
        onUpdateCondition={updateItemCondition}
        onUpdateFinalHandling={updateItemFinalHandling}
        onUpdateLocation={updateItemLocation}
        onUpdateWarehouseNotes={updateItemWarehouseNotes}
      />

      {/* 4. Lịch sử xử lý phiếu */}
      <CustomerReturnHistoryTimeline history={returnData.history} />

      {/* 5. Modals */}
      {confirmModalOpen && (
        <CustomerReturnConfirmModal
          open={confirmModalOpen}
          returnData={returnData}
          draftItems={warehouseDraftItems}
          warehouseGeneralNotes={warehouseGeneralNotes}
          onGeneralNotesChange={setWarehouseGeneralNotes}
          onCancel={() => setConfirmModalOpen(false)}
          onConfirm={handleConfirmSubmit}
        />
      )}

      {rejectModalOpen && (
        <CustomerReturnRejectModal
          open={rejectModalOpen}
          returnData={returnData}
          rejectReason={rejectReasonInput}
          onRejectReasonChange={setRejectReasonInput}
          onCancel={() => setRejectModalOpen(false)}
          onConfirm={handleRejectSubmit}
        />
      )}

      {accountingModalOpen && (
        <CustomerReturnAccountingModal
          open={accountingModalOpen}
          returnData={returnData}
          onCancel={() => setAccountingModalOpen(false)}
          onConfirm={handlePostAccounting}
        />
      )}
    </div>
  );
};
export default CustomerReturnDetailPage;
