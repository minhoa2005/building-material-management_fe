import type { FC } from 'react';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Card, EmptyState } from '@shared/ui';

import { IssueRequestPrintModal } from '../detail/components/IssueRequestPrintModal';
import {
  IssueRequestConfirmDispatchModal,
  IssueRequestDeliveryConfirmModal,
  IssueRequestPickingGeneralCard,
  IssueRequestPickingHeader,
  IssueRequestPickingTable,
  IssueRequestReturnToSalesModal,
} from './components';
import { useIssueRequestPicking } from './hooks/useIssueRequestPicking';

export const IssueRequestPickingPage: FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    request,
    lines,
    pickerName,
    setPickerName,
    stats,
    isReturnModalOpen,
    setIsReturnModalOpen,
    isConfirmDispatchModalOpen,
    setIsConfirmDispatchModalOpen,
    isDeliveryConfirmModalOpen,
    setIsDeliveryConfirmModalOpen,
    isPrintModalOpen,
    setIsPrintModalOpen,
    deliveryPhoto,
    setDeliveryPhoto,
    handleAutoSuggestAll,
    handleAutoSuggestLine,
    handleAddAllocationRow,
    handleRemoveAllocationRow,
    handleUpdateAllocationField,
    handleSaveAllocation,
    handleReturnToSales,
    handleConfirmDispatch,
    handleConfirmDelivered,
  } = useIssueRequestPicking(id);

  if (!request) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Card className="rounded-xl border border-border-default p-12 text-center bg-white">
          <EmptyState
            description={`Không tìm thấy yêu cầu xuất kho với mã ID "${id}".`}
            action={
              <Button
                type="primary"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate('/issue-requests')}
              >
                Quay lại danh sách yêu cầu xuất kho
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const isEditable = request.status === 'pending' || request.status === 'picking';

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header */}
      <IssueRequestPickingHeader
        request={request}
        isFullyAssigned={stats.isFullyAssigned}
        onSaveAllocation={handleSaveAllocation}
        onOpenReturnModal={() => setIsReturnModalOpen(true)}
        onOpenConfirmDispatchModal={() => setIsConfirmDispatchModalOpen(true)}
        onOpenDeliveryConfirmModal={() => setIsDeliveryConfirmModalOpen(true)}
        onOpenPrintModal={() => setIsPrintModalOpen(true)}
      />

      {/* 2. Thông tin chung & Tiến độ */}
      <IssueRequestPickingGeneralCard
        request={request}
        pickerName={pickerName}
        onPickerNameChange={setPickerName}
        assignedLinesCount={stats.assignedLinesCount}
        totalLines={stats.totalLines}
        totalAssignedBoxes={stats.totalAssignedBoxes}
        totalRequiredBoxes={stats.totalRequiredBoxes}
        progressPercent={stats.progressPercent}
        isFullyAssigned={stats.isFullyAssigned}
        onAutoSuggestAll={handleAutoSuggestAll}
        isEditable={isEditable}
      />

      {/* 3. Bảng gán lô & bốc hàng thực tế */}
      <IssueRequestPickingTable
        request={request}
        lines={lines}
        isEditable={isEditable}
        onAutoSuggestLine={handleAutoSuggestLine}
        onAddAllocationRow={handleAddAllocationRow}
        onRemoveAllocationRow={handleRemoveAllocationRow}
        onUpdateAllocationField={handleUpdateAllocationField}
      />

      {/* 4. Modals */}
      <IssueRequestReturnToSalesModal
        open={isReturnModalOpen}
        onClose={() => setIsReturnModalOpen(false)}
        onConfirm={handleReturnToSales}
        requestCode={request.code}
      />

      <IssueRequestConfirmDispatchModal
        open={isConfirmDispatchModalOpen}
        onClose={() => setIsConfirmDispatchModalOpen(false)}
        onConfirm={handleConfirmDispatch}
        request={request}
        lines={lines}
        totalPickedBoxes={stats.totalPickedBoxes}
        totalBreakageBoxes={stats.totalBreakageBoxes}
      />

      <IssueRequestDeliveryConfirmModal
        open={isDeliveryConfirmModalOpen}
        onClose={() => setIsDeliveryConfirmModalOpen(false)}
        onConfirm={handleConfirmDelivered}
        requestCode={request.code}
        deliveryPhoto={deliveryPhoto}
        onDeliveryPhotoChange={setDeliveryPhoto}
      />

      <IssueRequestPrintModal
        open={isPrintModalOpen}
        request={request}
        onClose={() => setIsPrintModalOpen(false)}
      />
    </div>
  );
};
