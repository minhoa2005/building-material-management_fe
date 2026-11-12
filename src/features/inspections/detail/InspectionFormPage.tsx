import React, { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  FileAddOutlined,
  SaveOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, PageHeader, Select, Tag, message } from '@shared/ui';
import { InboundProcessBar } from '@shared/components';
import { commandError, refOf, uncertainCommand, type CommandReceipt } from '@shared/lib/commandReceipt';
import { useHasPermission } from '@shared/hooks';
import { quantityError } from '@features/return-workflows/quantity';
import { CancelDraftModal } from '../components/CancelDraftModal';
import { useGetPurchaseOrderQuery, useGetPurchaseOrdersQuery } from '@features/purchase-orders/api/purchaseOrdersApi';
import {
  useCancelInspectionMutation,
  useConfirmInspectionMutation,
  useCreateInspectionMutation,
  useGetInspectionContextQuery,
  useGetInspectionDetailQuery,
  useLazyGetInspectionDetailQuery,
  type InspectionContextResponse,
  useUpdateInspectionMutation,
  type InspectionLineItem,
} from '../api/inspectionsApi';
import { InspectionLinesGrid } from '../components/InspectionLinesGrid';

type RowErrors = Record<number, { enteredQty?: string; lotId?: string; destinationLocationId?: string }>;
type Draft = { deliveryReference: string; deliveredBy: string; arrivedAt: string; lines: InspectionLineItem[] };

export function toLocalInputValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function enteredHeadroom(base: string, factor: string) {
  const [quantity, fraction = ''] = base.split('.');
  const [conversion, scale = ''] = factor.split('.');
  const denominator = BigInt(conversion + scale) * 10n ** BigInt(fraction.length);
  return denominator > 0 ? String(BigInt(quantity + fraction) * 10n ** BigInt(scale.length) / denominator) : '';
}

function defaultLines(context?: InspectionContextResponse): InspectionLineItem[] {
  if (!context) return [];
  const locationId = context.locations?.find(row => row?.kind === 'RECEIVING')?._id;
  return (context.lines ?? []).filter(Boolean).flatMap(line => {
    const headroom = context.quantities?.find(row => row && row.lineId === line._id)?.acceptanceHeadroomQtyBase;
    if (!headroom || Number(headroom) <= 0) return [];
    return [{
      poLineId: line._id,
      lotId: context.batches?.find(row => row && row.productId === line.productId)?.id ?? '',
      enteredQty: enteredHeadroom(headroom, line.conversionSnapshot),
      qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', destinationLocationId: locationId,
    }];
  });
}

type SaveFields = {
  arrivedAt: string;
  deliveryReference?: string;
  deliveredBy?: string;
  expectedPoVersion: number;
  lines: Array<Pick<InspectionLineItem, 'id' | 'poLineId' | 'lotId' | 'enteredQty' | 'qualityCode' | 'ownershipDecision' | 'packagingCondition' | 'handlingNote'>
    & { receivingLocationId?: string }>;
};
type ConfirmFields = { expectedVersion: number; expectedPoVersion: number; operationKey: string;
  destinations: Array<{ inspectionItemId: string; locationId: string }> };
type PendingInspection = {
  poId: string; id?: string; version?: number; key: string; form: SaveFields; confirm: boolean;
  saved?: CommandReceipt; confirmation?: ConfirmFields;
};

export const InspectionFormPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const canCreate = useHasPermission('goods_receipt_inspection:create');
  const canConfirm = useHasPermission('goods_receipt_inspection:update');
  const isCreate = !id || id === 'create';
  const inspectionDetailQuery = useGetInspectionDetailQuery(id ?? '', { skip: isCreate });
  const [getSavedDetail] = useLazyGetInspectionDetailQuery();
  const inspectionDoc = inspectionDetailQuery.currentData?.data;
  const targetPoId = isCreate ? searchParams.get('poId') ?? '' : inspectionDoc?.header.purchaseOrderId ?? '';
  const poDetailQuery = useGetPurchaseOrderQuery(targetPoId, { skip: !targetPoId });
  const poData = poDetailQuery.currentData?.data;
  const contextQuery = useGetInspectionContextQuery(targetPoId, { skip: !targetPoId });
  const context = contextQuery.currentData?.data;
  const choosePo = isCreate && canCreate;
  const open = useGetPurchaseOrdersQuery({ status: 'OPEN', limit: 100 }, { skip: !choosePo });
  const partial = useGetPurchaseOrdersQuery({ status: 'PARTIAL', limit: 100 }, { skip: !choosePo });
  const purchaseOrders = [...(open.data?.data.items ?? []), ...(partial.data?.data.items ?? [])];
  const poOptions = purchaseOrders.map(po => ({
    value: po.id,
    label: [po.documentNo, po.supplier?.name, po.warehouse?.name].filter(Boolean).join(' · '),
  }));
  if (targetPoId && !poOptions.some(option => option.value === targetPoId)) {
    poOptions.unshift({ value: targetPoId, label: poData?.documentNo ?? targetPoId });
  }
  const poListLoading = open.isFetching || partial.isFetching;
  const poListError = open.isError || partial.isError;

  const [createInspection] = useCreateInspectionMutation();
  const [updateInspection] = useUpdateInspectionMutation();
  const [confirmInspection] = useConfirmInspectionMutation();
  const [cancelInspection] = useCancelInspectionMutation();
  const [initialDate] = useState(() => toLocalInputValue(new Date()));
  const [override, setOverride] = useState<{ key: string; form: Draft }>();
  const [formErrors, setFormErrors] = useState<RowErrors>({});
  const [cancelOpen, setCancelOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [retry, setRetry] = useState(false);
  const pending = useRef<PendingInspection | undefined>(undefined);
  const formKey = isCreate ? targetPoId : id;
  const firstLocation = context?.locations?.find(row => row?.kind === 'RECEIVING')?._id;
  const initial: Draft = {
    deliveryReference: inspectionDoc?.header.deliveryReference ?? '',
    deliveredBy: [inspectionDoc?.header.delivererName, inspectionDoc?.header.delivererContact].filter(Boolean).join(' - '),
    arrivedAt: inspectionDoc?.header.arrivedAt ? toLocalInputValue(new Date(inspectionDoc.header.arrivedAt)) : initialDate,
    lines: isCreate ? defaultLines(context) : (inspectionDoc?.lines ?? []).filter(Boolean).map(line => ({
      ...line, id: line._id, poLineId: line.details?.poLineId ?? '', enteredQty: String(line.enteredQty ?? '0'),
      qualityCode: line.details?.qualityCode ?? 'GOOD',
      ownershipDecision: line.details?.ownershipDecision ?? (line.details?.disposition === 'PENDING' ? 'CUSTODY' : line.details?.disposition ?? 'ACCEPT'),
      packagingCondition: line.details?.packagingCondition ?? 'SEALED', handlingNote: line.details?.handlingNote,
      destinationLocationId: line.details?.receivingLocationId ?? (inspectionDoc?.workflowStatus === 'DRAFT' ? firstLocation : undefined),
    })),
  };
  const form = override?.key === formKey ? override?.form ?? initial : initial;
  const { lines, deliveryReference, deliveredBy, arrivedAt } = form;
  const change = (patch: Partial<Draft>) => {
    if (!formKey || working || retry) return;
    setOverride({ key: formKey, form: { ...form, ...patch } });
  };
  const isConfirmed = inspectionDoc?.workflowStatus === 'CONFIRMED';
  const isCancelled = inspectionDoc?.workflowStatus === 'CANCELLED';
  const readOnly = isCreate ? !canCreate : !inspectionDoc?.capabilities?.edit;
  const locked = readOnly || working || retry;

  const run = async (confirm: boolean) => {
    if (working) return;
    let command = pending.current;
    if (!command) {
      const expectedPoVersion = context?.purchaseOrder.version;
      if (!context || !targetPoId || expectedPoVersion == null || !lines.length || !arrivedAt) return;
      const errors: RowErrors = {};
      lines.forEach((row, i) => {
        const enteredQty = quantityError(row.enteredQty);
        const lotId = !row.lotId ? 'Chưa chọn lô' : undefined;
        const destinationLocationId = row.ownershipDecision === 'ACCEPT' && (confirm || row.destinationLocationId)
          && !context.locations.some(loc => loc.kind === 'RECEIVING' && loc._id === row.destinationLocationId)
          ? 'Chưa chọn bãi tiếp nhận' : undefined;
        if (enteredQty || lotId || destinationLocationId) errors[i] = { enteredQty, lotId, destinationLocationId };
      });
      setFormErrors(errors);
      if (Object.keys(errors).length) return;
      command = {
        poId: targetPoId, id: inspectionDoc?._id, version: inspectionDoc?.version, key: crypto.randomUUID(), confirm,
        form: {
          expectedPoVersion, arrivedAt: new Date(arrivedAt).toISOString(),
          deliveryReference: deliveryReference.trim() || undefined, deliveredBy: deliveredBy.trim() || undefined,
          lines: lines.map(row => ({
            id: row.id, poLineId: row.poLineId, lotId: row.lotId, enteredQty: row.enteredQty,
            qualityCode: row.qualityCode, ownershipDecision: row.ownershipDecision, packagingCondition: row.packagingCondition,
            handlingNote: row.handlingNote?.trim() || undefined,
            receivingLocationId: row.ownershipDecision === 'ACCEPT' ? row.destinationLocationId || undefined : undefined,
          })),
        },
      };
      pending.current = command;
    }
    setWorking(true);
    try {
      command.saved ??= (command.id && command.version != null
        ? await updateInspection({ id: command.id, body: { ...command.form, expectedVersion: command.version, operationKey: command.key } }).unwrap()
        : await createInspection({ poId: command.poId, body: {
          ...command.form, lines: command.form.lines.map(row => ({ ...row, id: undefined })), creationKey: command.key,
        } }).unwrap()).data;
      const saved = command.saved;
      if (command.confirm) {
        if (!command.confirmation) {
          const [detail, freshContext] = await Promise.all([
            getSavedDetail(saved.id).unwrap(), contextQuery.refetch().unwrap(),
          ]);
          const persisted = [...(detail.data.lines ?? [])].sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0));
          if (detail.data.version !== saved.version || persisted.length !== command.form.lines.length) {
            throw { status: 409, data: { message: 'Biên bản đã thay đổi. Vui lòng kiểm tra lại bản nháp.' } };
          }
          command.confirmation = {
            expectedVersion: saved.version, expectedPoVersion: freshContext.data.purchaseOrder.version, operationKey: crypto.randomUUID(),
            destinations: command.form.lines.flatMap((row, i) => row.ownershipDecision === 'ACCEPT' && row.receivingLocationId && persisted[i]?._id
              ? [{ inspectionItemId: persisted[i]._id, locationId: row.receivingLocationId }] : []),
          };
        }
        const { data } = await confirmInspection({ id: saved.id, body: command.confirmation }).unwrap();
        const receiptId = refOf(data, 'goods_receipts');
        const custodyId = refOf(data, 'custody_receipts');
        message.success('Đã chốt kiểm hàng');
        if (receiptId) navigate(`/receipts/${encodeURIComponent(receiptId)}?kind=PURCHASE`);
        else if (custodyId) navigate(`/custody-receipts/${encodeURIComponent(custodyId)}`);
        else navigate(`/inspections/${encodeURIComponent(saved.id)}`, { replace: true });
      } else {
        message.success('Đã lưu nháp biên bản kiểm hàng');
        if (isCreate) navigate(`/inspections/${encodeURIComponent(saved.id)}`, { replace: true });
        else await inspectionDetailQuery.refetch().unwrap();
      }
      setOverride(undefined);
      pending.current = undefined;
      setRetry(false);
    } catch (error) {
      const uncertain = uncertainCommand(error);
      setRetry(uncertain);
      if (!uncertain) {
        pending.current = undefined;
        if (isCreate && command.saved) navigate(`/inspections/${encodeURIComponent(command.saved.id)}`, { replace: true });
        else if (command.saved) {
          setOverride(undefined);
          void inspectionDetailQuery.refetch();
        }
      }
      message.error(commandError(error, uncertain ? 'Chưa xác định kết quả. Hãy thử lại thao tác.' : 'Không thể lưu biên bản'));
    } finally {
      setWorking(false);
    }
  };

  if (!isCreate && inspectionDetailQuery.isLoading) return <div className="p-6">Đang tải biên bản kiểm hàng…</div>;
  if (!isCreate && !inspectionDoc) return <Alert type="error" message="Không tải được biên bản kiểm hàng" />;

  const totalReceived = lines.reduce((s, l) => s + (parseFloat(l.enteredQty) || 0), 0);
  const totalAccepted = lines
    .filter((l) => l.ownershipDecision === 'ACCEPT')
    .reduce((s, l) => s + (parseFloat(l.enteredQty) || 0), 0);
  const totalCustody = lines
    .filter((l) => l.ownershipDecision === 'CUSTODY')
    .reduce((s, l) => s + (parseFloat(l.enteredQty) || 0), 0);

  return (
    <div className="w-full min-w-0 space-y-5 p-6">
      <InboundProcessBar activeKeyOverride="inspections" />

      <PageHeader
        title={
          isCreate
            ? 'Tiếp nhận & kiểm hàng mới'
            : `Biên bản kiểm hàng #${inspectionDoc?.documentNo || id}`
        }
        extra={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<ArrowLeftOutlined />}
              onClick={() =>
                targetPoId ? navigate(`/purchase-orders/${targetPoId}`) : navigate('/inspections')
              }
            >
              {targetPoId ? 'Về đơn mua' : 'Về danh sách'}
            </Button>
            {isConfirmed && inspectionDoc?.goodsReceiptId && (
              <Button
                type="primary"
                leftIcon={<FileAddOutlined />}
                onClick={() => navigate(`/receipts/${encodeURIComponent(inspectionDoc.goodsReceiptId!)}?kind=PURCHASE`)}
              >
                Mở phiếu nhập mua
              </Button>
            )}
            {isConfirmed && inspectionDoc?.custodyReceiptIds && inspectionDoc.custodyReceiptIds.length > 0 && (
              <Button
                variant="outline"
                leftIcon={<SafetyCertificateOutlined />}
                onClick={() => navigate(`/custody-receipts/${inspectionDoc.custodyReceiptIds![0]}`)}
              >
                Xử lý hàng tạm giữ
              </Button>
            )}
          </div>
        }
      />

      {/* Thông tin chung + Theo dõi tình trạng (2 khối 8:4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Khung Thông tin chung (8 cột) */}
        <Card className="lg:col-span-8 p-4 rounded-lg border border-slate-200 bg-white">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 mb-3">
            Thông tin chung
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Đơn mua hàng *</label>
              {choosePo ? <Select aria-label="Đơn mua hàng" showSearch className="w-full"
                loading={poListLoading} optionFilterProp="label" placeholder="Chọn đơn mua đang mở"
                value={targetPoId || undefined} disabled={working || retry}
                notFoundContent={poListLoading ? 'Đang tải…' : 'Không có đơn mua Đang mở / Nhận một phần'}
                options={poOptions}
                onChange={(poId: string) => { setOverride(undefined); setFormErrors({}); setSearchParams({ poId }); }} /> :
              <input
                type="text"
                disabled
                value={poData?.documentNo || targetPoId || '—'}
                className="w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono font-semibold text-slate-800"
              />}
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Nhà cung cấp</label>
              <input
                type="text"
                disabled
                value={poData?.supplier?.name || poData?.supplier?.code || '—'}
                className="w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800 truncate"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Kho tiếp nhận *</label>
              <input
                type="text"
                disabled
                value={poData?.warehouse?.name || poData?.warehouse?.code || '—'}
                className="w-full rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-800"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Số phiếu giao NCC</label>
              <input
                type="text"
                disabled={locked}
                placeholder="Ví dụ: GH-2026-001..."
                value={deliveryReference}
                onChange={(e) => change({ deliveryReference: e.target.value })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-800 focus:border-brand focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Người giao hàng</label>
              <input
                type="text"
                disabled={locked}
                placeholder="Tên hoặc SĐT tài xế..."
                value={deliveredBy}
                onChange={(e) => change({ deliveredBy: e.target.value })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-800 focus:border-brand focus:outline-hidden"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Thời điểm nhận *</label>
              <input
                type="datetime-local"
                disabled={locked}
                value={arrivedAt}
                onChange={(e) => change({ arrivedAt: e.target.value })}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-slate-800 focus:border-brand focus:outline-hidden"
              />
            </div>
          </div>
        </Card>

        {/* Khung Theo dõi tình trạng (4 cột) */}
        <Card className="lg:col-span-4 p-4 rounded-lg border border-slate-200 bg-white space-y-3">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
            Theo dõi tình trạng
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Trạng thái:</span>
              <Tag
                color={
                  isConfirmed
                    ? 'success'
                    : isCancelled
                    ? 'error'
                    : 'warning'
                }
              >
                {isConfirmed
                  ? 'Đã chốt kiểm'
                  : isCancelled
                  ? 'Đã hủy'
                  : 'Đang kiểm (Nháp)'}
              </Tag>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Chứng từ gốc:</span>
              <span className="font-mono font-medium text-slate-800">
                {poData?.documentNo || targetPoId || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Tổng SL nhận:</span>
              <span className="font-bold tabular-nums text-slate-900">
                {totalReceived.toLocaleString('vi-VN')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Đạt / Tạm giữ:</span>
              <span className="text-xs">
                <strong className="text-emerald-700">{totalAccepted.toLocaleString('vi-VN')}</strong> Đạt /{' '}
                <strong className="text-amber-700">{totalCustody.toLocaleString('vi-VN')}</strong> Tạm giữ
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Bảng Chi Tiết Hàng Hóa (Editable Grid) */}
      <Card className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-bold text-slate-800">Chi tiết kiểm hàng</h3>
        </div>

        {contextQuery.isError && <Alert type="error" message="Không tải được dữ liệu kiểm hàng của đơn mua" />}
        {isCreate && poListError && <Alert type="error" message="Không tải được danh sách đơn mua đang mở" />}
        {isCreate && !targetPoId ? <Alert type="info" showIcon
          message="Chọn đơn mua hàng ở mục “Thông tin chung” để bắt đầu kiểm hàng"
          description={!poListLoading && !poListError && purchaseOrders.length === 0
            ? 'Hiện chưa có đơn mua nào ở trạng thái Đang mở hoặc Nhận một phần trong kho bạn phụ trách.' : undefined} />
        : isCreate && context && defaultLines(context).length === 0 ? <Alert type="info" message="Đơn đã nhận đủ" /> : <InspectionLinesGrid
          lines={lines}
          context={context}
          readOnly={locked}
          onChange={next => change({ lines: next })}
          errors={formErrors}
        />}
      </Card>

      {cancelOpen && inspectionDoc && <CancelDraftModal title="Hủy biên bản kiểm hàng" onClose={() => setCancelOpen(false)}
        submit={async (reason, operationKey) => {
          await cancelInspection({ id: inspectionDoc._id, body: { expectedVersion: inspectionDoc.version, operationKey, reason } }).unwrap();
          message.success('Đã hủy biên bản');
          void inspectionDetailQuery.refetch();
        }} />}

      {/* Sticky Footer Action Bar */}
      {!readOnly && (
        <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 rounded-lg border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-xs">
          {inspectionDoc?.workflowStatus === 'DRAFT' && (
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              onClick={() => setCancelOpen(true)}
              disabled={working || retry}
            >
              Hủy biên bản
            </Button>
          )}
          <Button
            variant="outline"
            leftIcon={<SaveOutlined />}
            onClick={() => void run(false)}
            disabled={working || retry || !lines.length}
          >
            Lưu nháp
          </Button>
          <Button
            type="primary"
            leftIcon={<CheckCircleOutlined />}
            onClick={() => void run(true)}
            loading={working}
            disabled={!retry && (!lines.length || (isCreate ? !canConfirm : !inspectionDoc?.capabilities?.confirm))}
          >
            {retry ? 'Thử lại thao tác' : 'Chốt kiểm'}
          </Button>
        </div>
      )}
    </div>
  );
};
