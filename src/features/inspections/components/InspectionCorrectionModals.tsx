import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { commandConflict } from "@shared/lib/commandReceipt";
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { message } from '@shared/ui';
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircleOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useIsMobile, useRetryableCommand } from '@shared/hooks';
import { MAX_EVIDENCE_FILES, PurchaseEvidenceField } from '@features/receiving/components/PurchaseEvidenceField';
import { useReplaceInspectionMutation } from '../api/inspectionsApi';
import type {
  CorrectionBlocker,
  CorrectionFormSnapshot,
} from '@shared/types/inspections/inspection.types';

const DOC_TYPE_LABELS: Record<string, string> = {
  goods_receipts: 'Phiếu nhập kho',
  custody_receipts: 'Phiếu tạm giữ',
  goods_inspections: 'Phiếu kiểm hàng',
  supplier_returns: 'Đề nghị trả NCC',
};

function blockerPath(blocker: CorrectionBlocker): string {
  const encoded = encodeURIComponent(blocker.documentId);
  switch (blocker.documentType) {
    case 'goods_receipts':
      return `/receipts/${encoded}?kind=PURCHASE`;
    case 'custody_receipts':
      return `/custody-receipts/${encoded}`;
    case 'goods_inspections':
      return `/inspections/${encoded}`;
    case 'supplier_returns':
      return `/supplier-returns/${encoded}`;
    default:
      return '#';
  }
}

function blockerStatusTag(blocker: CorrectionBlocker): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'info' | 'default';
} {
  const status = blocker.workflowStatus;
  if (status === 'DRAFT') {
    return {
      label: blocker.documentType === 'custody_receipts' ? 'Chờ cất giữ' : 'Bản nháp',
      color: 'warning',
    };
  }
  if (status === 'POSTED') {
    return {
      label: blocker.documentType === 'custody_receipts' ? 'Đang tạm giữ' : 'Đã nhập kho',
      color: 'success',
    };
  }
  if (status === 'CONFIRMED') return { label: 'Đã chốt kiểm', color: 'success' };
  if (status === 'PENDING_APPROVAL' || status === 'AGREEMENT_PENDING') {
    return { label: 'Chờ duyệt', color: 'warning' };
  }
  if (status === 'READY') return { label: 'Sẵn sàng xuất', color: 'info' };
  if (status === 'PARTIAL') return { label: 'Một phần', color: 'warning' };
  if (status === 'COMPLETED' || status === 'CLOSED') return { label: 'Hoàn tất', color: 'default' };
  if (status === 'CANCELLED') return { label: 'Đã hủy', color: 'error' };
  if (status === 'REVERSED') return { label: 'Đã đảo', color: 'error' };
  return { label: status, color: 'default' };
}

function extractCorrectionBlockers(error: unknown): CorrectionBlocker[] {
  if (!error || typeof error !== 'object' || !('data' in error)) return [];
  const fieldErrors = (error as { data?: { fieldErrors?: unknown } }).data?.fieldErrors;
  if (!Array.isArray(fieldErrors)) return [];
  return fieldErrors.filter(
    (item): item is CorrectionBlocker =>
      Boolean(item && typeof item === 'object' && 'documentId' in item && 'documentNo' in item && 'documentType' in item),
  );
}

const blockerColumns: ColumnsType<CorrectionBlocker> = [
  {
    title: 'Loại chứng từ',
    key: 'documentType',
    width: 150,
    render: (_, row) => (
      <span className="text-(length:--font-size-md) text-text-main">
        {DOC_TYPE_LABELS[row.documentType] ?? row.documentType}
      </span>
    ),
  },
  {
    title: 'Số chứng từ',
    key: 'documentNo',
    width: 170,
    render: (_, row) => (
      <Link
        to={blockerPath(row)}
        className="font-mono text-(length:--font-size-md) font-semibold text-brand hover:underline"
      >
        {row.documentNo}
      </Link>
    ),
  },
  {
    title: 'Trạng thái',
    key: 'workflowStatus',
    width: 130,
    render: (_, row) => {
      const tag = blockerStatusTag(row);
      return (
        <Tag color={tag.color} className="text-(length:--font-size-sm) text-text-main!">
          {tag.label}
        </Tag>
      );
    },
  },
  {
    title: 'Việc cần làm',
    key: 'message',
    render: (_, row) => (
      <span className="text-(length:--font-size-md) text-text-main">{row.message}</span>
    ),
  },
];

function CorrectionBlockersContent({
  blockers,
  reason,
}: {
  blockers: CorrectionBlocker[];
  reason?: string;
}) {
  const isMobile = useIsMobile();
  return (
    <div className="space-y-3">
      <Alert
        type="warning"
        showIcon
        message="Chưa thể sửa kết quả kiểm"
        description={
          blockers.length > 0
            ? `Cần xử lý ${blockers.length} chứng từ liên quan dưới đây trước khi sửa kết quả kiểm.`
            : reason || 'Phiếu kiểm hiện chưa đủ điều kiện sửa.'
        }
      />
      {blockers.length > 0 && (
        isMobile ? (
          <div className="space-y-2">
            {blockers.map((row) => {
              const tag = blockerStatusTag(row);
              return (
                <div
                  key={`${row.documentType}-${row.documentId}`}
                  className="rounded-md border border-border-divider bg-bg-card p-3 space-y-2 text-(length:--font-size-sm)"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-text-secondary">
                      {DOC_TYPE_LABELS[row.documentType] ?? row.documentType}
                    </span>
                    <Tag color={tag.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                      {tag.label}
                    </Tag>
                  </div>
                  <div>
                    <Link
                      to={blockerPath(row)}
                      className="font-mono text-(length:--font-size-md) font-semibold text-brand hover:underline break-all"
                    >
                      {row.documentNo}
                    </Link>
                  </div>
                  <p className="m-0 text-text-main">{row.message}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <Table<CorrectionBlocker>
            rowKey={(row) => `${row.documentType}-${row.documentId}`}
            dataSource={blockers}
            columns={blockerColumns}
            pagination={false}
            size="small"
            scroll={{ x: 'max-content' }}
          />
        )
      )}
    </div>
  );
}

interface CorrectionBlockersModalProps {
  open: boolean;
  blockers: CorrectionBlocker[];
  reason?: string;
  errorMsg?: string;
  checking: boolean;
  onRecheck: () => void;
  onClose: () => void;
}

export const CorrectionBlockersModal: React.FC<CorrectionBlockersModalProps> = ({
  open,
  blockers,
  reason,
  errorMsg,
  checking,
  onRecheck,
  onClose,
}) => (
  <Modal
    open={open}
    onCancel={onClose}
    title="Không thể sửa kết quả kiểm"
    width={880}
    footer={
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          leftIcon={<ReloadOutlined />}
          loading={checking}
          className="w-full sm:w-auto"
          onClick={onRecheck}
        >
          Kiểm tra lại
        </Button>
        <Button type="primary" leftIcon={<CloseOutlined />} className="w-full sm:w-auto" onClick={onClose} disabled={checking}>
          Đóng
        </Button>
      </div>
    }
  >
    <div className="space-y-4 pt-2">
      {errorMsg ? (
        <Alert type="error" showIcon message={errorMsg} />
      ) : (
        <CorrectionBlockersContent blockers={blockers} reason={reason} />
      )}
    </div>
  </Modal>
);

interface CorrectionSubmitModalProps {
  open: boolean;
  inspectionId: string;
  inspectionVersion: number;
  canAttachEvidence: boolean;
  formSnapshot: CorrectionFormSnapshot | null;
  refreshFormSnapshot: () => Promise<CorrectionFormSnapshot | null>;
  onVersionConflict: () => void;
  onClose: () => void;
  onSuccess: (newInspectionId: string) => void;
}

export const CorrectionSubmitModal: React.FC<CorrectionSubmitModalProps> = ({
  open,
  inspectionId,
  inspectionVersion,
  canAttachEvidence,
  formSnapshot,
  refreshFormSnapshot,
  onVersionConflict,
  onClose,
  onSuccess,
}) => {
  const {name: packagingName} = usePackagingUnit();

  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [checking, setChecking] = useState(false);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [runtimeBlockers, setRuntimeBlockers] = useState<CorrectionBlocker[]>([]);
  const { run, uncertain } = useRetryableCommand();
  const [replaceInspection, { isLoading: replacing }] = useReplaceInspectionMutation();
  const isLoading = replacing || checking;

  const expectedVersion = Math.max(inspectionVersion, attachedVersion);
  const hasRuntimeBlockers = runtimeBlockers.length > 0;
  const reasonError = !reason.trim() || reason.trim().length > 2000 ? 'Vui lòng nhập lý do sửa kết quả kiểm (tối đa 2.000 ký tự).' : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSnapshot || isLoading || evidenceBusy || (!uncertain && hasRuntimeBlockers)) return;
    if (!uncertain) {
      setSubmitted(true);
      if (reasonError) { focusFirstFieldError(); return; }
    }

    try {
      setChecking(true);
      const current = uncertain ? formSnapshot : await refreshFormSnapshot();
      if (!current) { onClose(); return; }
      const response = (await run(
        'replace-inspection',
        () => ({
          id: inspectionId,
          body: {
            ...current,
            expectedVersion,
            operationKey: crypto.randomUUID(),
            reason: reason.trim(),
            ...(evidenceIds.length > 0 ? { evidenceIds } : {}),
          },
        }),
        async (request) => {
          const response = await replaceInspection(request).unwrap();
          if (!response?.data?.id) throw new Error("Chưa nhận được kết quả sửa phiếu kiểm. Hãy thử lại.");
          return response;
        },
      )) as Awaited<ReturnType<ReturnType<typeof replaceInspection>['unwrap']>>;

      onSuccess(response.data.id);
    } catch (error) {
      const blockers = extractCorrectionBlockers(error);
      if (blockers.length > 0) {
        setRuntimeBlockers(blockers);
      }
      if (!blockers.length && commandConflict(error)) {
        onVersionConflict();
        message.warning("Phiếu kiểm đã thay đổi. Kiểm tra lại dữ liệu trước khi lưu.");
      }
      if (error instanceof Error) message.error(error.message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={() => { if (!isLoading && !uncertain && !evidenceBusy) onClose(); }}
      closable={!isLoading && !uncertain && !evidenceBusy}
      maskClosable={false}
      keyboard={!isLoading && !uncertain}
      title="Xác nhận sửa kết quả kiểm"
      width={hasRuntimeBlockers ? 880 : 640}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {hasRuntimeBlockers && <CorrectionBlockersContent blockers={runtimeBlockers} />}

        {uncertain && <Alert type="warning" showIcon message="Chưa xác định kết quả sửa phiếu kiểm. Hãy thử lại cùng lệnh." />}

        <div>
          <label
            htmlFor={reasonId}
            className="block text-(length:--font-size-sm) font-semibold text-text-secondary mb-1"
          >
            Lý do sửa kết quả kiểm <span className="text-status-danger">*</span>
          </label>
          <FieldError error={submitted ? reasonError : undefined}>{(aria) => <Input.TextArea
            {...aria} status={aria["aria-invalid"] ? "error" : undefined} id={reasonId}
            rows={3}
            maxLength={2000}
            value={reason}
            disabled={isLoading || uncertain || hasRuntimeBlockers}
            placeholder={`Nhập lý do chi tiết (VD: Nhầm số ${packagingName.toLocaleLowerCase('vi')} kiểm nhận, cần sửa lại số lượng thực tế...)`}
            onChange={(e) => setReason(e.target.value)}
          />}</FieldError>
        </div>

        {open && (
          <PurchaseEvidenceField
            documentId={inspectionId}
            version={expectedVersion}
            label="Tệp đính kèm (tùy chọn)"
            value={evidenceIds}
            canAttach={canAttachEvidence && !hasRuntimeBlockers}
            disabled={isLoading || uncertain || hasRuntimeBlockers}
            onChange={setEvidenceIds}
            onBusy={setEvidenceBusy}
            onAttached={(id, version) => {
              setEvidenceIds((prev) => (prev.includes(id) || prev.length >= MAX_EVIDENCE_FILES ? prev : [...prev, id]));
              setAttachedVersion(version);
            }}
          />
        )}

        <div className="flex flex-col-reverse gap-2 pt-4 border-t border-border-divider sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            leftIcon={<CloseOutlined />}
            className="w-full sm:w-auto"
            onClick={onClose}
            disabled={isLoading || uncertain || evidenceBusy}
          >
            Đóng
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            leftIcon={uncertain ? <ReloadOutlined /> : <CheckCircleOutlined />}
            loading={isLoading}
            className="w-full sm:w-auto"
            disabled={evidenceBusy || (!uncertain && hasRuntimeBlockers)}
          >
            {uncertain ? 'Thử lại' : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
