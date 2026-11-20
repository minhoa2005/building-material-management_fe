import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircleOutlined, CloseOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Modal, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useRetryableCommand } from '@shared/hooks';
import { commandError } from '@shared/lib/commandReceipt';
import { MAX_EVIDENCE_FILES, PurchaseEvidenceField } from '@features/purchase-orders/detail/components/receiving/modals/PurchaseEvidenceField';
import {
  useReplaceInspectionMutation,
  type CorrectionBlocker,
  type InspectionCommandLinePayload,
} from '../api/inspectionsApi';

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
        <Table<CorrectionBlocker>
          rowKey={(row) => `${row.documentType}-${row.documentId}`}
          dataSource={blockers}
          columns={blockerColumns}
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
        />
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
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          leftIcon={<ReloadOutlined />}
          loading={checking}
          onClick={onRecheck}
        >
          Kiểm tra lại
        </Button>
        <Button type="primary" leftIcon={<CloseOutlined />} onClick={onClose} disabled={checking}>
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

export interface CorrectionFormSnapshot {
  expectedPoVersion: number;
  arrivedAt: string;
  deliveryReference?: string;
  deliveredBy?: string;
  lines: Array<Omit<InspectionCommandLinePayload, 'id'>>;
}

interface CorrectionSubmitModalProps {
  open: boolean;
  inspectionId: string;
  inspectionVersion: number;
  canAttachEvidence: boolean;
  formSnapshot: CorrectionFormSnapshot | null;
  onClose: () => void;
  onSuccess: (newInspectionId: string) => void;
}

export const CorrectionSubmitModal: React.FC<CorrectionSubmitModalProps> = ({
  open,
  inspectionId,
  inspectionVersion,
  canAttachEvidence,
  formSnapshot,
  onClose,
  onSuccess,
}) => {
  const reasonId = useId();
  const [reason, setReason] = useState('');
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [attachedVersion, setAttachedVersion] = useState(0);
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [runtimeBlockers, setRuntimeBlockers] = useState<CorrectionBlocker[]>([]);
  const { run, uncertain } = useRetryableCommand();
  const [replaceInspection, { isLoading }] = useReplaceInspectionMutation();

  const expectedVersion = Math.max(inspectionVersion, attachedVersion);
  const hasRuntimeBlockers = runtimeBlockers.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSnapshot || isLoading || evidenceBusy || (!uncertain && hasRuntimeBlockers)) return;
    setErrorMsg('');

    const trimmedReason = reason.trim();
    if (!trimmedReason || trimmedReason.length > 2000) {
      setErrorMsg('Vui lòng nhập lý do sửa kết quả kiểm (tối đa 2.000 ký tự).');
      return;
    }

    try {
      const response = (await run(
        'replace-inspection',
        {
          id: inspectionId,
          body: {
            ...formSnapshot,
            expectedVersion,
            operationKey: crypto.randomUUID(),
            reason: trimmedReason,
            ...(evidenceIds.length > 0 ? { evidenceIds } : {}),
          },
        },
        (request) => replaceInspection(request).unwrap(),
      )) as Awaited<ReturnType<ReturnType<typeof replaceInspection>['unwrap']>>;

      onSuccess(response.data.id);
    } catch (error) {
      const blockers = extractCorrectionBlockers(error);
      if (blockers.length > 0) {
        setRuntimeBlockers(blockers);
      }
      setErrorMsg(
        commandError(
          error,
          uncertain ? 'Chưa xác định kết quả. Hãy thử lại.' : 'Không thể sửa kết quả kiểm.',
        ),
      );
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      closable={!isLoading && !uncertain}
      maskClosable={false}
      keyboard={!isLoading && !uncertain}
      title="Xác nhận sửa kết quả kiểm"
      width={hasRuntimeBlockers ? 880 : 640}
      footer={null}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {hasRuntimeBlockers && <CorrectionBlockersContent blockers={runtimeBlockers} />}

        {errorMsg && (
          <Alert type={uncertain ? 'warning' : 'error'} showIcon message={errorMsg} />
        )}

        <div>
          <label
            htmlFor={reasonId}
            className="block text-(length:--font-size-sm) font-semibold text-text-secondary mb-1"
          >
            Lý do sửa kết quả kiểm <span className="text-status-danger">*</span>
          </label>
          <Input.TextArea
            id={reasonId}
            rows={3}
            maxLength={2000}
            value={reason}
            disabled={isLoading || uncertain || hasRuntimeBlockers}
            placeholder="Nhập lý do chi tiết (VD: Nhầm số thùng kiểm nhận, cần sửa lại số lượng thực tế...)"
            onChange={(e) => {
              setReason(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
          />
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

        <div className="flex flex-wrap justify-end gap-2 pt-4 border-t border-border-divider">
          <Button
            variant="outline"
            leftIcon={<CloseOutlined />}
            onClick={onClose}
            disabled={isLoading || uncertain}
          >
            Đóng
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            leftIcon={uncertain ? <ReloadOutlined /> : <CheckCircleOutlined />}
            loading={isLoading}
            disabled={evidenceBusy || (!uncertain && (hasRuntimeBlockers || !reason.trim()))}
          >
            {uncertain ? 'Thử lại' : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
