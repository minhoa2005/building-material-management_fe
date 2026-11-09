import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Input, Tabs, Tag } from '@shared/ui';
import {
  useReceivingContextQuery,
  useReceivingDocumentQuery,
  useReceivingCommandMutation,
  type IntakeLine,
  type ReceivingDocument,
} from '../../../api/receivingApi';
import { TripStepperBar } from './TripStepperBar';
import { TripItemsTab, type IntakeLineErrors } from './tabs/TripItemsTab';
import { TripCustodyTab } from './tabs/TripCustodyTab';
import { TripReceiptTab } from './tabs/TripReceiptTab';
import { TripHistoryTab } from './tabs/TripHistoryTab';
import { CancelDraftModal } from './modals/CancelDraftModal';
import { ConfirmInspectionModal } from './modals/ConfirmInspectionModal';
import { ReceiptPutawayWorkspace } from '@features/receipts/components/ReceiptPutawayWorkspace';

interface ReceivingTripDetailProps {
  poId: string;
  document?: ReceivingDocument;
  canWrite: boolean;
  canPost: boolean;
  onBack: () => void;
  onSaved: (id: string) => void;
}

const getErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data;
    if (data && typeof data === 'object' && 'message' in data) {
      return String((data as { message?: unknown }).message);
    }
  }
  return 'Không thể thực hiện thao tác. Nội dung đã nhập được giữ lại.';
};

const toDateTimeLocal = (iso?: string): string => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
};

const formatDisplayDateTime = (iso?: string): string => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const WORKFLOW_STATUS_LABEL: Record<string, string> = {
  CONFIRMED: 'Đã chốt kiểm',
  DRAFT: 'Bản nháp',
  CANCELLED: 'Đã hủy',
};

export const ReceivingTripDetail: React.FC<ReceivingTripDetailProps> = ({
  poId,
  document,
  canWrite,
  canPost,
  onBack,
  onSaved,
}) => {
  const contextQuery = useReceivingContextQuery(poId);
  const receiptQuery = useReceivingDocumentQuery(
    { id: document?.goodsReceiptId ?? '', kind: 'receipt' },
    { skip: !document?.goodsReceiptId }
  );
  const receiptDoc = receiptQuery.data?.data;
  const [saveCommand, saveState] = useReceivingCommandMutation();

  const [lines, setLines] = useState<IntakeLine[]>(() =>
    document?.lines?.map((l) => ({
      poLineId: l.details.poLineId,
      lotId: l.lotId,
      enteredQty: l.enteredQty,
      clientLineKey: l.details.clientLineKey ?? l._id,
      plannedReceiptLocationId: l.details.plannedReceiptLocationId,
      handlingNote: l.details.handlingNote,
      qualityCode: (l.details.qualityCode as IntakeLine['qualityCode']) || 'GOOD',
      disposition: l.details.disposition ?? 'ACCEPT',
      keptOnSite: true,
      packagingCondition: l.details.packagingCondition ?? 'UNKNOWN',
    })) ?? []
  );

  const [arrivedAt, setArrivedAt] = useState(
    document?.header.arrivedAt ?? new Date().toISOString()
  );
  const [delivererName, setDelivererName] = useState(
    document?.header.delivererName ?? ''
  );
  const [delivererContact, setDelivererContact] = useState(
    document?.header.delivererContact ?? ''
  );
  const [deliveryReference, setDeliveryReference] = useState(
    document?.header.deliveryReference ?? ''
  );

  const [dirty, setDirty] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [localError, setLocalError] = useState('');
  const [activeTabKey, setActiveTabKey] = useState('items');
  const [headerErrors, setHeaderErrors] = useState<{ arrivedAt?: string }>({});
  const [lineErrors, setLineErrors] = useState<Record<number, IntakeLineErrors>>({});

  const pendingCommand = useRef<{
    url: string;
    method: 'POST' | 'PUT';
    body: Record<string, unknown>;
  } | null>(null);
  const [uncertain, setUncertain] = useState(false);

  const ctx = contextQuery.data?.data;
  const isEditable = canWrite && (!document || document.workflowStatus === 'DRAFT');
  const defaultReceiving =
    ctx?.locations?.find((loc) => loc.kind === 'RECEIVING')?._id ??
    ctx?.locations?.[0]?._id;

  // Leave guard for unsaved changes or uncertain network state
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty || uncertain) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, uncertain]);

  const markDirty = () => {
    setDirty(true);
    setReviewOpen(false);
  };

  const executeCommand = async (command: NonNullable<typeof pendingCommand.current>) => {
    pendingCommand.current = command;
    try {
      const result = await saveCommand(command).unwrap();
      setDirty(false);
      setUncertain(false);
      pendingCommand.current = null;
      setReviewOpen(false);
      onSaved(result.data.id);
    } catch (error: unknown) {
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        (error.status === 'FETCH_ERROR' ||
          error.status === 'TIMEOUT_ERROR' ||
          (typeof (error as { status: unknown }).status === 'number' &&
            ((error as { status: number }).status >= 500)))
      ) {
        setUncertain(true);
      } else {
        pendingCommand.current = null;
      }
    }
  };

  const handleSaveDraft = () => {
    setLocalError('');
    const newHeaderErrors: { arrivedAt?: string } = {};
    if (!arrivedAt || !Number.isFinite(Date.parse(arrivedAt))) {
      newHeaderErrors.arrivedAt = 'Thời điểm đến không hợp lệ hoặc để trống.';
    }

    if (!ctx) {
      setLocalError('Chưa tải xong cấu hình đơn mua hàng.');
      return;
    }

    const defaultReceiving =
      ctx.locations.find((loc) => loc.kind === 'RECEIVING')?._id ??
      ctx.locations[0]?._id;

    // Validate line by line if lines exist
    const newLineErrors: Record<number, IntakeLineErrors> = {};
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const errs: IntakeLineErrors = {};
      if (!l.lotId) {
        errs.lotId = 'Vui lòng chọn Lô hàng.';
      }
      if (!l.enteredQty || !l.enteredQty.trim() || Number(l.enteredQty) <= 0 || isNaN(Number(l.enteredQty))) {
        errs.enteredQty = 'Số lượng phải là số dương hợp lệ.';
      }
      const locId = l.plannedReceiptLocationId || defaultReceiving;
      if (!locId) {
        errs.plannedReceiptLocationId = 'Vui lòng chọn khu vực tiếp nhận.';
      }
      if (Object.keys(errs).length > 0) {
        newLineErrors[i] = errs;
      }
    }

    setHeaderErrors(newHeaderErrors);
    setLineErrors(newLineErrors);

    if (Object.keys(newHeaderErrors).length > 0 || Object.keys(newLineErrors).length > 0) {
      if (Object.keys(newLineErrors).length > 0) {
        setActiveTabKey('items');
      }
      return;
    }

    // Sanitize lines: strictly conform to backend Zod schema
    const sanitizedLines = lines.map((l: any) => {
      const item: {
        id?: string;
        poLineId: string;
        lotId: string;
        enteredQty: string;
        qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
        ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
        packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN';
        handlingNote?: string;
      } = {
        ...(l.id || l._id ? { id: l.id || l._id } : {}),
        poLineId: l.poLineId,
        lotId: l.lotId,
        enteredQty: l.enteredQty.trim(),
        qualityCode: l.qualityCode || 'GOOD',
        ownershipDecision: l.ownershipDecision || (l.disposition === 'REJECT' ? 'REJECT' : (l.disposition === 'PENDING' ? 'CUSTODY' : 'ACCEPT')),
        packagingCondition: l.packagingCondition || 'SEALED',
      };

      if (l.handlingNote && l.handlingNote.trim()) {
        item.handlingNote = l.handlingNote.trim();
      }

      return item;
    });

    const deliveredBy = [delivererName.trim(), delivererContact.trim()].filter(Boolean).join(' - ') || undefined;
    const body = {
      expectedPoVersion: ctx.purchaseOrder.version,
      arrivedAt: new Date(arrivedAt).toISOString(),
      ...(deliveredBy ? { deliveredBy } : {}),
      ...(deliveryReference.trim() ? { deliveryReference: deliveryReference.trim() } : {}),
      lines: sanitizedLines,
    };

    if (document) {
      void executeCommand({
        url: `/goods-inspections/${document._id}`,
        method: 'PUT',
        body: {
          ...body,
          expectedVersion: document.version,
          operationKey: crypto.randomUUID(),
        },
      });
    } else {
      void executeCommand({
        url: `/purchase-orders/${poId}/inspections`,
        method: 'POST',
        body: {
          ...body,
          creationKey: crypto.randomUUID(),
        },
      });
    }
  };

  const handleConfirmInspection = () => {
    if (!document || !ctx) return;
    const destinations = (document.lines || [])
      .map((l) => ({
        inspectionItemId: l._id,
        locationId: l.details?.receivingLocationId || l.details?.plannedReceiptLocationId || defaultReceiving || '',
      }))
      .filter((d) => Boolean(d.locationId));

    void executeCommand({
      url: `/goods-inspections/${document._id}/confirm`,
      method: 'POST',
      body: {
        expectedVersion: document.version,
        expectedPoVersion: ctx.purchaseOrder.version,
        operationKey: crypto.randomUUID(),
        destinations,
      },
    });
  };

  const tabItems = [
    {
      key: 'items',
      label: `Mặt hàng & Phân bổ Lô (${lines.length})`,
      children: (
        <TripItemsTab
          lines={lines}
          context={ctx}
          disabled={!isEditable || saveState.isLoading || uncertain}
          errors={lineErrors}
          onChange={(newLines) => {
            setLines(newLines);
            setLineErrors({});
            markDirty();
          }}
        />
      ),
    },
    {
      key: 'custody',
      label: 'Hàng giữ hộ & Chờ xử lý',
      children: (
        <TripCustodyTab
          document={document}
          context={ctx}
          canUpdateNote={canWrite}
          onRefresh={() => {
            if (document) onSaved(document._id);
          }}
        />
      ),
    },
    {
      key: 'receipt',
      label: 'Phiếu nhập kho',
      children: (
        <TripReceiptTab
          goodsReceiptId={document?.goodsReceiptId}
          context={ctx}
          canWrite={canWrite}
          canPost={canPost}
          onRefresh={() => {
            if (document) onSaved(document._id);
            void receiptQuery.refetch();
          }}
          onOpenPutaway={() => setActiveTabKey('putaway')}
        />
      ),
    },
    {
      key: 'putaway',
      label: 'Xếp kệ',
      children:
        document?.goodsReceiptId && receiptDoc?.workflowStatus === 'POSTED' ? (
          <ReceiptPutawayWorkspace
            receiptId={document.goodsReceiptId}
            receiptNo={receiptDoc.documentNo}
            onChanged={() => {
              if (document) onSaved(document._id);
              void receiptQuery.refetch();
            }}
          />
        ) : (
          <div className="border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            Vui lòng ghi nhận nhập kho chính thức ở tab &quot;Phiếu nhập kho&quot; trước khi lập phiếu xếp kệ.
          </div>
        ),
    },
    {
      key: 'history',
      label: 'Lịch sử thao tác',
      children: <TripHistoryTab inspectionId={document?._id} />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Header Card */}
      <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <Button onClick={onBack}>← Danh sách đợt nhận</Button>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-800">
                {document ? `Đợt nhận: ${document.documentNo}` : 'Tiếp nhận đợt hàng mới'}
              </h2>
              <Tag
                color={
                  document?.workflowStatus === 'CONFIRMED'
                    ? 'green'
                    : document?.workflowStatus === 'DRAFT'
                    ? 'blue'
                    : document?.workflowStatus === 'CANCELLED'
                    ? 'red'
                    : 'gold'
                }
              >
                {document ? (WORKFLOW_STATUS_LABEL[document.workflowStatus] || document.workflowStatus) : 'Tạo mới'}
              </Tag>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isEditable && (
              <>
                <Button
                  loading={saveState.isLoading}
                  disabled={uncertain}
                  onClick={handleSaveDraft}
                >
                  Lưu nháp
                </Button>
                {document && (
                  <Button
                    type="primary"
                    disabled={dirty || saveState.isLoading || uncertain || !lines.length}
                    onClick={() => setReviewOpen(true)}
                  >
                    Chốt kiểm
                  </Button>
                )}
                {document && !dirty && !uncertain && (
                  <Button
                    danger
                    onClick={() => setCancelModalOpen(true)}
                  >
                    Hủy đợt nhận
                  </Button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Stepper Progress Bar */}
        <div className="mt-5">
          <TripStepperBar
            inspectionStatus={document?.workflowStatus}
            hasGoodsReceipt={!!document?.goodsReceiptId}
            receiptStatus={receiptDoc?.workflowStatus}
            onStepClick={(stepIndex) => {
              if (stepIndex === 1) setActiveTabKey('items');
              else if (stepIndex === 2) setActiveTabKey('receipt');
              else if (stepIndex === 3) setActiveTabKey('putaway');
            }}
          />
        </div>

        {/* Alerts / Error Messages */}
        {saveState.error && (
          <div className="mt-4">
            <Alert type="error" showIcon message={getErrorMessage(saveState.error)} />
          </div>
        )}
        {localError && (
          <div className="mt-4">
            <Alert type="error" showIcon message={localError} />
          </div>
        )}
        {uncertain && (
          <div className="mt-4">
            <Alert
              type="warning"
              showIcon
              message="Chưa xác định kết quả do sự cố mạng. Vui lòng bấm 'Thử lại thao tác' để tái gửi nguyên vẹn lệnh."
              action={
                <Button
                  size="small"
                  onClick={() => pendingCommand.current && void executeCommand(pendingCommand.current)}
                >
                  Thử lại thao tác
                </Button>
              }
            />
          </div>
        )}

        {/* Intake Header Fields */}
        <div className="mt-5 rounded-lg bg-slate-50 p-4 border border-slate-100">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Thông tin tiếp nhận & giao vận
          </h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">
                Thời gian xe đến <span className="text-red-500">*</span>
              </label>
              {isEditable ? (
                <Input
                  type="datetime-local"
                  status={headerErrors.arrivedAt ? 'error' : undefined}
                  disabled={saveState.isLoading || uncertain}
                  value={toDateTimeLocal(arrivedAt)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setArrivedAt(val ? new Date(val).toISOString() : '');
                    if (headerErrors.arrivedAt) {
                      setHeaderErrors((prev) => ({ ...prev, arrivedAt: undefined }));
                    }
                    markDirty();
                  }}
                />
              ) : (
                <div className="rounded-md border border-slate-200 bg-slate-100/60 px-3 py-2 text-xs font-medium text-slate-700">
                  {formatDisplayDateTime(arrivedAt)}
                </div>
              )}
              {headerErrors.arrivedAt && (
                <span className="mt-1 block text-xs text-red-500">{headerErrors.arrivedAt}</span>
              )}
            </div>
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">Người giao</label>
              <Input
                aria-label="Người giao"
                disabled={!isEditable || saveState.isLoading || uncertain}
                placeholder="Tên tài xế / người giao..."
                value={delivererName}
                onChange={(e) => {
                  setDelivererName(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">Số điện thoại liên hệ</label>
              <Input
                disabled={!isEditable || saveState.isLoading || uncertain}
                placeholder="Số điện thoại người giao..."
                value={delivererContact}
                onChange={(e) => {
                  setDelivererContact(e.target.value);
                  markDirty();
                }}
              />
            </div>
            <div>
              <label className="block mb-1 text-xs font-semibold text-slate-700">Số phiếu giao hàng / Vận đơn</label>
              <Input
                disabled={!isEditable || saveState.isLoading || uncertain}
                placeholder="Số phiếu giao từ NCC..."
                value={deliveryReference}
                onChange={(e) => {
                  setDeliveryReference(e.target.value);
                  markDirty();
                }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Main Content Tabs */}
      <Card className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <Tabs
          activeKey={activeTabKey}
          onChange={setActiveTabKey}
          items={tabItems}
        />
      </Card>

      {/* Confirm Inspection Modal */}
      {reviewOpen && document && (
        <ConfirmInspectionModal
          open={reviewOpen}
          document={document}
          lines={lines}
          context={ctx}
          loading={saveState.isLoading}
          onClose={() => setReviewOpen(false)}
          onConfirm={handleConfirmInspection}
        />
      )}

      {/* Cancel Draft Modal */}
      {cancelModalOpen && document && (
        <CancelDraftModal
          open={cancelModalOpen}
          id={document._id}
          kind="inspection"
          version={document.version}
          onClose={() => setCancelModalOpen(false)}
          onSuccess={() => {
            setCancelModalOpen(false);
            onSaved(document._id);
          }}
        />
      )}
    </div>
  );
};
