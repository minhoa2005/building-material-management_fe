import { FieldError } from '@shared/components/FieldError';
import React from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  LockOutlined,
  SendOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Input } from '@shared/ui';
import type { ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';
import type {
  EvaluationAcknowledgment,
  ReplenishmentDetail,
  ReplenishmentLineDetail,
} from '@shared/types/replenishments/replenishment.types';
import { CreatePurchaseOrderModal } from '@features/purchase-orders';
import { ReplenishmentActionAssessment } from '../../components/ReplenishmentActionAssessment';
import { ReplenishmentSourceModal } from '../../components/ReplenishmentSourceModal';
import { CreatePurchaseOrdersDialog } from './CreatePurchaseOrdersDialog';

export interface ReplenishmentActionDialogsProps {
  detailData: ReplenishmentDetail | null;
  storeOrder?: ReplenishmentOrder;
  documentNo: string;
  warehouseName: string;
  totalLines: number;
  canApprove: boolean;
  canEdit: boolean;
  canCreatePO: boolean;
  actionUncertain: boolean;
  isReviewingApi: boolean;
  isSubmittingApi: boolean;
  cancelling: boolean;
  closing: boolean;

  selectedModalLine: ReplenishmentLineDetail | null;
  sourceModalOpen: boolean;
  onCloseSourceModal: () => void;

  purchaseOpen: boolean;
  onClosePurchase: () => void;
  onPurchaseSuccess: (newPoId: string) => void;

  approveOpen: boolean;
  onCloseApprove: () => void;
  notes: string;
  approvalNoteError?: string;
  onNotesChange: (value: string) => void;
  onApprove: () => void;

  rejectOpen: boolean;
  onCloseReject: () => void;
  rejectDecision: 'REJECT' | 'REVISE';
  rejectionReason: string;
  onRejectionReasonChange: (value: string) => void;
  rejectionError: string;
  onClearRejectionError: () => void;
  onReject: () => void;

  submitOpen: boolean;
  onCloseSubmit: () => void;
  submitValidation: number;
  onAssessmentRequired: (required: boolean) => void;
  onActionEvaluationsChange: (value: EvaluationAcknowledgment[]) => void;
  onSubmit: () => void;

  cancelOpen: boolean;
  onCloseCancel: () => void;
  cancelReason: string;
  onCancelReasonChange: (value: string) => void;
  cancelError: string;
  onClearCancelError: () => void;
  onCancelReplenishment: () => void;

  closeOpen: boolean;
  onCloseCloseDialog: () => void;
  closeReason: string;
  onCloseReasonChange: (value: string) => void;
  closeError: string;
  onClearCloseError: () => void;
  onCloseReplenishment: () => void;

  editApprovedOpen: boolean;
  onCloseEditApproved: () => void;
  onConfirmEditApproved: () => void;

  onReloadOrder: () => void;
}

export const ReplenishmentActionDialogs: React.FC<ReplenishmentActionDialogsProps> = ({
  detailData,
  storeOrder,
  documentNo,
  warehouseName,
  totalLines,
  canApprove,
  canEdit,
  canCreatePO,
  actionUncertain,
  isReviewingApi,
  isSubmittingApi,
  cancelling,
  closing,
  selectedModalLine,
  sourceModalOpen,
  onCloseSourceModal,
  purchaseOpen,
  onClosePurchase,
  onPurchaseSuccess,
  approveOpen,
  onCloseApprove,
  notes,
  approvalNoteError,
  onNotesChange,
  onApprove,
  rejectOpen,
  onCloseReject,
  rejectDecision,
  rejectionReason,
  onRejectionReasonChange,
  rejectionError,
  onClearRejectionError,
  onReject,
  submitOpen,
  onCloseSubmit,
  onActionEvaluationsChange,
  onAssessmentRequired,
  submitValidation,
  onSubmit,
  cancelOpen,
  onCloseCancel,
  cancelReason,
  onCancelReasonChange,
  cancelError,
  onClearCancelError,
  onCancelReplenishment,
  closeOpen,
  onCloseCloseDialog,
  closeReason,
  onCloseReasonChange,
  closeError,
  onClearCloseError,
  onCloseReplenishment,
  editApprovedOpen,
  onCloseEditApproved,
  onConfirmEditApproved,
  onReloadOrder,
}) => {
  return (
    <>
      <ReplenishmentSourceModal
        line={selectedModalLine}
        open={sourceModalOpen}
        onClose={onCloseSourceModal}
      />

      {canCreatePO && purchaseOpen && (
        detailData ? (
          <CreatePurchaseOrderModal
            open={purchaseOpen}
            onClose={onClosePurchase}
            replenishmentId={detailData.id}
            initialReplenishment={detailData}
            onSuccess={onPurchaseSuccess}
          />
        ) : storeOrder ? (
          <CreatePurchaseOrdersDialog
            order={storeOrder}
            onClose={onClosePurchase}
            onCreated={onReloadOrder}
          />
        ) : null
      )}

      <Dialog
        open={canApprove && approveOpen}
        onClose={onCloseApprove}
        title="Xác nhận phê duyệt"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onCloseApprove} className="w-full sm:w-auto">
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={<CheckCircleOutlined />}
              loading={isReviewingApi}
              onClick={onApprove}
              className="w-full sm:w-auto"
            >
              Duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-sm text-text-secondary">
            Xác nhận duyệt đề nghị nhập hàng{' '}
            <strong className="text-text-main font-mono /* taste-skill-ignore */">
              {documentNo}
            </strong>
            . Sau khi duyệt, kế toán có thể tạo đơn mua hàng.
          </p>
          <div>
            <label className="block text-xs font-semibold text-text-main mb-2">
              Ghi chú / Lý do duyệt:
            </label>
            <FieldError error={approvalNoteError}>{(aria) => <Input.TextArea
              {...aria} maxLength={2000} status={approvalNoteError ? "error" : undefined}
              disabled={actionUncertain}
              aria-label="Ghi chú phê duyệt"
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              rows={3}
              placeholder="Nhập ghi chú cho kế toán / người lập (hoặc duyệt theo đề xuất)..."
              className="text-sm"
            />}</FieldError>
          </div>
          {detailData && (
            <ReplenishmentActionAssessment
              disabled={actionUncertain}
              key={`approve:${detailData.id}:${approveOpen}`}
              request={detailData}
              mode="review"
            />
          )}
        </div>
      </Dialog>

      <Dialog
        open={canApprove && rejectOpen}
        onClose={onCloseReject}
        title={rejectDecision === 'REVISE' ? 'Yêu cầu sửa đề nghị' : 'Từ chối đề nghị'}
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onCloseReject} className="w-full sm:w-auto">
              Hủy
            </Button>
            <Button
              {...(rejectDecision === 'REVISE'
                ? { type: 'primary' as const, leftIcon: <SendOutlined /> }
                : { variant: 'danger' as const, leftIcon: <CloseCircleOutlined /> })}
              loading={isReviewingApi}
              onClick={onReject}
              className="w-full sm:w-auto"
            >
              {rejectDecision === 'REVISE' ? 'Gửi yêu cầu sửa' : 'Từ chối'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-3">
          <p className="text-sm text-text-secondary">
            {rejectDecision === 'REVISE'
              ? 'Đề nghị sẽ về trạng thái Bản nháp để người lập sửa và gửi lại.'
              : 'Nhập lý do từ chối để người tạo nắm rõ và sửa lại nếu cần.'}
          </p>
          <div>
            <label className="block text-xs font-semibold text-text-main mb-2">
              {rejectDecision === 'REVISE' ? 'Nội dung cần sửa' : 'Lý do từ chối'} <span className="text-status-danger">*</span>:
            </label>
            <FieldError error={rejectionError}>{(aria) => <Input.TextArea
              {...aria}
              disabled={actionUncertain}
              aria-label={rejectDecision === 'REVISE' ? 'Nội dung cần sửa' : 'Lý do từ chối'}
              value={rejectionReason}
              onChange={(event) => {
                onRejectionReasonChange(event.target.value);
                if (rejectionError) onClearRejectionError();
              }}
              status={rejectionError ? 'error' : undefined}
              rows={3}
              maxLength={2000}
              placeholder={rejectDecision === 'REVISE' ? 'Nội dung cần sửa...' : 'Lý do từ chối...'}
              className="text-sm"
            />}</FieldError>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={canEdit && submitOpen}
        onClose={onCloseSubmit}
        title="Gửi đề nghị cho chủ cửa hàng duyệt"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onCloseSubmit} className="w-full sm:w-auto">
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={<SendOutlined />}
              loading={isSubmittingApi}
              onClick={onSubmit}
              className="w-full sm:w-auto"
            >
              Gửi duyệt
            </Button>
          </div>
        }
      >
        <p className="py-4 text-sm text-text-secondary">
          Đề nghị <strong className="text-text-main">{documentNo}</strong> sẽ chuyển sang trạng
          thái <strong className="text-brand">Chờ duyệt</strong> để chủ cửa hàng xem xét.
        </p>
        {detailData && (
          <ReplenishmentActionAssessment
            disabled={actionUncertain}
            key={`submit:${detailData.id}:${submitOpen}`}
            request={detailData}
            onConfirmed={onActionEvaluationsChange}
            onAssessmentRequired={onAssessmentRequired}
            validationRequest={submitValidation}
          />
        )}
      </Dialog>

      <Dialog
        open={cancelOpen}
        onClose={onCloseCancel}
        title={`Hủy đề nghị nhập hàng: ${documentNo}`}
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={cancelling}
              onClick={onCloseCancel}
              className="w-full sm:w-auto"
            >
              Quay lại
            </Button>
            <Button
              variant="danger"
              leftIcon={<CloseCircleOutlined />}
              loading={cancelling}
              onClick={onCancelReplenishment}
              className="w-full sm:w-auto"
            >
              Xác nhận hủy
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="rounded-md bg-status-danger-light border border-status-danger-border p-3 text-status-danger text-xs flex items-center gap-2">
            <ExclamationCircleOutlined className="shrink-0 text-base" />
            <span className="font-semibold">Hành động này không thể hoàn tác.</span>
          </div>

          <div className="text-xs text-text-secondary bg-bg-app border border-border-divider rounded-md p-3 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              Kho tiếp nhận: <strong className="text-text-main">{warehouseName}</strong>
            </span>
            <span>
              Số mặt hàng: <strong className="text-text-main">{totalLines}</strong>
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="replenishment-cancel-reason"
              className="block text-xs font-semibold text-text-main"
            >
              Lý do hủy đề nghị <span className="text-status-danger">*</span>:
            </label>
            <FieldError error={cancelError}>{(aria) => <Input.TextArea
              {...aria}
              id="replenishment-cancel-reason"
              disabled={actionUncertain || cancelling}
              rows={3}
              maxLength={2000}
              showCount
              value={cancelReason}
              onChange={(event) => {
                onCancelReasonChange(event.target.value);
                if (cancelError) onClearCancelError();
              }}
              status={cancelError ? 'error' : undefined}
              placeholder="Ví dụ: Đã cân đối đủ tồn từ nguồn khác, thay đổi kế hoạch kinh doanh, sai thông tin sản phẩm..."
              className="text-sm"
            />}</FieldError>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={closeOpen}
        onClose={onCloseCloseDialog}
        title={`Đóng đề nghị nhập hàng: ${documentNo}`}
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={closing}
              onClick={onCloseCloseDialog}
              className="w-full sm:w-auto"
            >
              Quay lại
            </Button>
            <Button
              type="primary"
              leftIcon={<LockOutlined />}
              loading={closing}
              onClick={onCloseReplenishment}
              className="w-full sm:w-auto"
            >
              Xác nhận đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="rounded-md bg-status-warning-light border border-status-warning-border p-3 text-text-main text-(length:--font-size-sm) flex items-start gap-2">
            <ExclamationCircleOutlined className="shrink-0 text-base text-status-warning mt-0.5" />
            <span>
              Đóng đề nghị sẽ khóa việc lập thêm đơn mua mới cho phần số lượng chưa đặt và{' '}
              <strong className="font-semibold">không thể mở lại</strong>. Các đơn mua đã phát hành vẫn tiếp tục nhận hàng bình thường.
            </span>
          </div>

          <div className="text-(length:--font-size-sm) text-text-secondary bg-bg-app border border-border-divider rounded-md p-3 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              Kho tiếp nhận: <strong className="text-text-main">{warehouseName}</strong>
            </span>
            <span>
              Số mặt hàng: <strong className="text-text-main">{totalLines}</strong>
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="replenishment-close-reason"
              className="block text-(length:--font-size-sm) font-semibold text-text-main"
            >
              Lý do đóng đề nghị <span className="text-status-danger">*</span>:
            </label>
            <FieldError error={closeError}>{(aria) => <Input.TextArea
              {...aria}
              id="replenishment-close-reason"
              disabled={actionUncertain || closing}
              rows={3}
              maxLength={2000}
              showCount
              value={closeReason}
              onChange={(event) => {
                onCloseReasonChange(event.target.value);
                if (closeError) onClearCloseError();
              }}
              status={closeError ? 'error' : undefined}
              placeholder="Ví dụ: Đã đặt đủ nhu cầu thực tế, không cần mua thêm phần còn lại..."
              className="text-(length:--font-size-md)"
            />}</FieldError>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={editApprovedOpen}
        onClose={onCloseEditApproved}
        title={`Xác nhận sửa đề nghị ${documentNo}`}
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              onClick={onCloseEditApproved}
              className="w-full sm:w-auto"
            >
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={<EditOutlined />}
              onClick={onConfirmEditApproved}
              className="w-full sm:w-auto"
            >
              Tiếp tục sửa
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="rounded-md bg-status-warning-light border border-status-warning-border p-3 text-text-main text-(length:--font-size-sm) flex items-start gap-2 leading-relaxed">
            <ExclamationCircleOutlined className="shrink-0 text-base text-status-warning mt-0.5" />
            <span>
              Đề nghị đã được duyệt. Sau khi lưu, đề nghị sẽ chờ duyệt lại và Kế toán chưa lập đơn
              được cho tới khi Owner duyệt. Tiếp tục?
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
};
