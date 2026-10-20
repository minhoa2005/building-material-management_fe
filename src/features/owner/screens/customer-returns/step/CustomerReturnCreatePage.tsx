import React from 'react';
import { Modal, Button } from '@shared/ui';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { useCustomerReturnCreate } from './hooks/useCustomerReturnCreate';
import {
  CustomerReturnHeaderSection,
  CustomerReturnGeneralInfo,
  CustomerReturnLinesTable,
  CustomerReturnSummaryFooter,
  CustomerReturnPrintModal,
} from './components';

export const CustomerReturnCreatePage: React.FC = () => {
  const {
    returnDaysWindow,
    warehouses,
    eligibleCustomers,
    filteredRequests,
    currentSourceRequest,
    selectedCustomerId,
    setSelectedCustomerId,
    selectedRequestId,
    returnDate,
    setReturnDate,
    sourceDate,
    maxAllowedPolicyDate,
    isReturnDateOverdue,
    isReturnDateBeforeSource,
    warehouseId,
    setWarehouseId,
    mainReason,
    handleMainReasonChange,
    notes,
    setNotes,
    photos,
    handleAddPhoto,
    handleRemovePhoto,
    lineItems,
    updateLineItem,
    errors,
    totals,
    savedReturn,
    printModalOpen,
    setPrintModalOpen,
    cancelConfirmOpen,
    setCancelConfirmOpen,
    handleSelectSourceRequest,
    handleSave,
    navigate,
  } = useCustomerReturnCreate();

  const handleCancelClick = () => {
    // If lines are selected, confirm before navigating back
    if (totals.selectedLineCount > 0 || notes || photos.length > 0) {
      setCancelConfirmOpen(true);
    } else {
      navigate('/returns');
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* Screen Header */}
      <CustomerReturnHeaderSection returnDaysWindow={returnDaysWindow} />

      {/* Group 1: General Return Info */}
      <CustomerReturnGeneralInfo
        eligibleCustomers={eligibleCustomers}
        selectedCustomerId={selectedCustomerId}
        onSelectCustomer={(cId) => setSelectedCustomerId(cId)}
        filteredRequests={filteredRequests}
        selectedRequestId={selectedRequestId}
        onSelectSourceRequest={handleSelectSourceRequest}
        currentSourceRequest={currentSourceRequest}
        returnDate={returnDate}
        setReturnDate={setReturnDate}
        sourceDate={sourceDate}
        maxAllowedPolicyDate={maxAllowedPolicyDate}
        isReturnDateOverdue={isReturnDateOverdue}
        isReturnDateBeforeSource={isReturnDateBeforeSource}
        returnDaysWindow={returnDaysWindow}
        warehouses={warehouses}
        warehouseId={warehouseId}
        setWarehouseId={setWarehouseId}
        mainReason={mainReason}
        onMainReasonChange={handleMainReasonChange}
        notes={notes}
        setNotes={setNotes}
        photos={photos}
        onAddPhoto={handleAddPhoto}
        onRemovePhoto={handleRemovePhoto}
        errors={errors}
      />

      {/* Group 2: Return Line Items Table */}
      <CustomerReturnLinesTable
        lineItems={lineItems}
        onUpdateLineItem={updateLineItem}
        error={errors.lineItems}
      />

      {/* Summary Metrics & Actions Footer */}
      <CustomerReturnSummaryFooter
        totals={totals}
        hasSavedReturn={Boolean(savedReturn)}
        onCancel={handleCancelClick}
        onPrint={() => setPrintModalOpen(true)}
        onSaveDraft={() => handleSave('draft')}
        onSubmitToWarehouse={() => handleSave('pending_confirmation')}
      />

      {/* Printable Return Document Modal */}
      <CustomerReturnPrintModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        customerReturn={savedReturn}
      />

      {/* Cancel Confirmation Modal */}
      <Modal
        open={cancelConfirmOpen}
        onCancel={() => setCancelConfirmOpen(false)}
        footer={null}
        title={
          <div className="flex items-center gap-2 text-base font-bold text-amber-700">
            <ExclamationCircleOutlined className="text-lg" />
            Xác nhận huỷ lập phiếu trả hàng
          </div>
        }
        width={460}
      >
        <div className="space-y-4 py-2 text-xs">
          <p className="text-text-secondary leading-relaxed">
            Các thông tin sản phẩm và số lượng trả bạn vừa nhập sẽ không được lưu lại.
            Bạn có chắc chắn muốn rời khỏi trang này?
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-divider">
            <Button
              variant="secondary"
              onClick={() => setCancelConfirmOpen(false)}
              className="text-xs"
            >
              Tiếp tục chỉnh sửa
            </Button>
            <Button
              type="primary"
              variant="primary"
              onClick={() => navigate('/returns')}
              className="bg-status-danger! border-status-danger! text-xs font-semibold text-white"
            >
              Đồng ý huỷ
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
