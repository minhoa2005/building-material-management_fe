import React, { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Input,
  PageContainer,
  PageHeader,
  Result,
  Select,
  Table,
  Tag,
  message,
  type ColumnsType,
} from '@shared/ui';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { ExcelDocumentExportButton } from '@shared/components/ExcelExportButton';
import { useHasPermission, useNavigateBack } from '@shared/hooks';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { commandError } from '@shared/lib/commandReceipt';
import { quantityError } from '@features/return-workflows/quantity';
import { CancelDraftModal } from '@features/inspections/components/CancelDraftModal';
import { useGetWarehouseLocationsQuery } from '@shared/api/warehouseLocationsApi';
import type { PutawayContextLine } from '@features/purchase-orders/api/receivingApi';
import {
  useCancelPutawayRemainderMutation,
  useConfirmPutawayTaskMutation,
  useCreatePutawayTaskMutation,
  useGetAwaitingPutawayQueueQuery,
  useGetPutawayContextQuery,
  useGetPutawayTaskQuery,
} from '../api/putawayApi';

type PlanLine = PutawayContextLine;

// A receipt line keeps the unit it was entered in: whole cartons (unit != base unit) or loose base units.
const isCartonLine = (line: PlanLine) => {
  const unit = line.enteredUnit ?? line.enteredUomCodeSnapshot;
  return Boolean(line.piecesPerCarton && unit && unit !== (line.baseUnitSnapshot ?? 'Viên'));
};
const lineCartonSize = (line: PlanLine) => (isCartonLine(line) ? line.piecesPerCarton : undefined);

export const PutawayTaskDetailPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useNavigateBack('/putaway-tasks');

  const isCreateMode = !id || id === 'create';
  const receiptIdParam = searchParams.get('receiptId') || '';

  // Queries
  const taskQuery = useGetPutawayTaskQuery(id || '', { skip: isCreateMode });
  const task = taskQuery.data?.data ?? taskQuery.currentData?.data;

  const targetReceiptId = isCreateMode ? receiptIdParam : task?.header?.receiptId || '';

  const contextQuery = useGetPutawayContextQuery(targetReceiptId, {
    skip: !isCreateMode || !targetReceiptId,
  });
  const context = contextQuery.currentData?.data;
  const awaitingQuery = useGetAwaitingPutawayQueueQuery({ page: 1, limit: 100 }, { skip: !isCreateMode });
  const awaitingReceipts = awaitingQuery.data?.data.items ?? [];
  const receiptOptions = awaitingReceipts.map(row => ({
    value: row._id,
    label: [row.documentNo, row.header.purchaseOrderNo, row.header.warehouseName].filter(Boolean).join(' · '),
  }));
  if (receiptIdParam && !receiptOptions.some(option => option.value === receiptIdParam)) {
    receiptOptions.unshift({ value: receiptIdParam, label: receiptIdParam });
  }

  const warehouseLocationsQuery = useGetWarehouseLocationsQuery(
    { warehouseId: task?.header?.warehouseId || '' },
    { skip: isCreateMode || !task?.header?.warehouseId }
  );

  // Mutations
  const [createTask, { isLoading: isCreating }] = useCreatePutawayTaskMutation();
  const [confirmTask, { isLoading: isConfirming }] = useConfirmPutawayTaskMutation();
  const [cancelRemainder] = useCancelPutawayRemainderMutation();

  // Local State for Execution
  const [actualQuantities, setActualQuantities] = useState<Record<string, string>>({});

  // Local State for Creation
  const [planDestinations, setPlanDestinations] = useState<Record<string, string>>({});
  const [planQuantities, setPlanQuantities] = useState<Record<string, string>>({});

  const canCreate = useHasPermission('putaway_task:create');
  const canConfirm = useHasPermission('putaway_task:confirm');
  const canCancel = useHasPermission('putaway_task:cancel');
  const [cancelOpen, setCancelOpen] = useState(false);
  const createCommand = useCommandAttempt<Parameters<typeof createTask>[0]>();
  const confirmCommand = useCommandAttempt<Parameters<typeof confirmTask>[0]>();
  const storageLocations = isCreateMode
    ? (context?.locations.filter(row => row.kind === 'STORAGE') ?? [])
    : ((warehouseLocationsQuery.data?.data.items ?? []).filter(row => row.kind === 'STORAGE'));
  const openTask = context?.tasks.find(row => ['OPEN', 'PARTIAL'].includes(row.workflowStatus));
  const planLines = context?.lines.filter(row => row.putawayBlockedReason || (Number(row.unplannedQtyBase) > 0 && row.sourceBalanceVersion != null)) ?? [];
  const plannableLines = planLines.filter(row => !row.putawayBlockedReason);
  const executableLines = task?.lines.filter(row => !row.putawayBlockedReason && Number(row.remainingQtyBase) > 0) ?? [];

  const handleFillAll = () => setActualQuantities(Object.fromEntries(executableLines.map(row => [row._id, row.remainingQtyBase])));

  const handleConfirmExecution = async () => {
    if (!task || !canConfirm) return;
    const selected = executableLines.map(row => ({
      taskLineId: row._id, actualQtyBase: actualQuantities[row._id] ?? row.remainingQtyBase,
      maximum: row.remainingQtyBase, whole: row.wholeBaseUnits !== false,
    })).filter(row => row.actualQtyBase !== '' && Number(row.actualQtyBase) !== 0);
    if (!confirmCommand.retry && (!selected.length || selected.some(row => quantityError(row.actualQtyBase, row.maximum, false, row.whole)))) {
      message.error('Nhập số lượng thực cất trong phạm vi còn lại.');
      return;
    }
    try {
      await confirmCommand.run(() => ({
        id: task._id,
        body: { expectedVersion: task.version, operationKey: crypto.randomUUID(),
          lines: selected.map(({ taskLineId, actualQtyBase }) => ({ taskLineId, actualQtyBase })) },
      }), input => confirmTask(input).unwrap());
      setActualQuantities({});
      message.success('Đã xác nhận cất hàng');
    } catch (error) {
      message.error(commandError(error, 'Chưa xác nhận được thao tác cất hàng'));
    }
  };

  const handleCreateTaskSubmit = async () => {
    if (!context || !targetReceiptId || !canCreate) return;
    const payloadLines = plannableLines.map(row => ({
      receiptLineId: row._id, expectedSourceVersion: row.sourceBalanceVersion!,
      expectedPlacementVersion: row.placementVersion,
      qtyBase: planQuantities[row._id] ?? row.unplannedQtyBase ?? '',
      toLocationId: planDestinations[row._id] ?? storageLocations[0]?._id ?? '',
    })).filter(row => row.qtyBase !== '' && Number(row.qtyBase) !== 0);
    if (!createCommand.retry && (!payloadLines.length || payloadLines.some(row => !storageLocations.some(loc => loc._id === row.toLocationId)
      || quantityError(row.qtyBase, plannableLines.find(line => line._id === row.receiptLineId)?.unplannedQtyBase, false,
        plannableLines.find(line => line._id === row.receiptLineId)?.wholeBaseUnits !== false)))) {
      message.error('Chọn kệ và nhập số lượng trong phạm vi chưa lập lệnh.');
      return;
    }
    try {
      const { data } = await createCommand.run(() => ({
        receiptId: targetReceiptId, body: { expectedVersion: context.receiptVersion, creationKey: crypto.randomUUID(), lines: payloadLines },
      }), input => createTask(input).unwrap());
      message.success('Đã tạo lệnh cất hàng');
      navigate(`/putaway-tasks/${encodeURIComponent(data.id)}`, { replace: true });
    } catch (error) {
      message.error(commandError(error, 'Chưa tạo được lệnh cất hàng'));
    }
  };

  if (isCreateMode && openTask && !isCreating) return <Navigate to={`/putaway-tasks/${encodeURIComponent(openTask._id)}`} replace />;

  if (!isCreateMode && taskQuery.isLoading) {
    return <div className="p-6">Đang tải lệnh cất hàng...</div>;
  }

  // CREATE MODE VIEW
  if (isCreateMode) {
    const planColumns: ColumnsType<(typeof plannableLines)[number]> = [
      {
        title: '#',
        key: 'index',
        width: 50,
        align: 'center',
        render: (_, __, idx) => (
          <span className="font-mono text-slate-400 text-xs">{idx + 1}</span>
        ),
      },
      {
        title: 'Mặt hàng',
        key: 'product',
        width: 220,
        render: (_, line) => (
          <div>
            <span className="font-semibold text-slate-800 block text-xs">
              {line.productNameSnapshot || line.productId}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              {line.productSkuSnapshot}
            </span>
          </div>
        ),
      },
      {
        title: 'Số lô',
        key: 'lot',
        width: 140,
        render: (_, line) => (
          <span className="font-mono text-slate-700 text-xs">
            {line.lotLabelSnapshot || '—'}
          </span>
        ),
      },
      {
        title: 'Chưa xếp',
        key: 'unplannedQty',
        width: 170,
        align: 'right',
        render: (_, line) => (
          <span className="font-bold tabular-nums text-slate-900 text-xs">
            {formatCartons(line.unplannedQtyBase, lineCartonSize(line), line.baseUnitSnapshot ?? 'Viên')}
          </span>
        ),
      },
      {
        title: 'Quy cách',
        key: 'carton',
        width: 130,
        render: (_, line) => (
          <span className="text-[11px] text-slate-500">
            {isCartonLine(line)
              ? `${line.piecesPerCarton} ${(line.baseUnitSnapshot ?? 'Viên').toLowerCase()}/thùng`
              : line.baseUnitSnapshot ?? 'Viên'}
          </span>
        ),
      },
      {
        title: 'Vị trí nguồn',
        key: 'fromLocation',
        width: 130,
        render: () => (
          <span className="font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-xs">
            Bãi tiếp nhận
          </span>
        ),
      },
      {
        title: '',
        key: 'arrow',
        width: 30,
        align: 'center',
        render: () => <span className="text-slate-400">→</span>,
      },
      {
        title: 'Kệ lưu trữ đích *',
        key: 'toLocation',
        width: 200,
        render: (_, line) => (
          <Select
            aria-label="Chọn kệ lưu trữ đích"
            size="small"
            disabled={isCreating || createCommand.retry || Boolean(line.putawayBlockedReason)}
            value={planDestinations[line._id] || storageLocations[0]?._id || ''}
            onChange={(value) =>
              setPlanDestinations((prev) => ({ ...prev, [line._id]: value }))
            }
            className="w-full text-xs"
            options={storageLocations.map((loc) => ({
              value: loc._id,
              label: loc.name ? `${loc.name} (${loc.code})` : loc.code,
            }))}
          />
        ),
      },
      {
        title: 'Cần cất *',
        key: 'planQty',
        width: 230,
        align: 'right',
        render: (_, line) => line.putawayBlockedReason ? (
          <span className="text-sm text-status-error">{line.putawayBlockedReason}</span>
        ) : (
          <CartonQtyInput
            label="Cần cất"
            perCarton={lineCartonSize(line)}
            cartonOnly={!Number(line.looseQtyBase)}
            baseUnit={line.baseUnitSnapshot ?? 'Viên'}
            disabled={isCreating || createCommand.retry}
            value={planQuantities[line._id] ?? line.unplannedQtyBase ?? ''}
            onChange={(qty) => setPlanQuantities((prev) => ({ ...prev, [line._id]: qty }))}
          />
        ),
      },
    ];

    return (
      <PageContainer>
        <PageHeader title="Tạo lệnh cất hàng" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            leftIcon={<ArrowLeftOutlined />}
            onClick={goBack}
          >
            Quay lại
          </Button>
        </div>

        <Card className="rounded-lg border border-slate-200 bg-white">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Vị trí lưu trữ
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>Phiếu nhập tham chiếu *</span>
                  <Select aria-label="Phiếu nhập chờ cất" showSearch optionFilterProp="label" className="min-w-72"
                    placeholder="Chọn phiếu đã nhập kho chờ cất" loading={awaitingQuery.isFetching}
                    value={targetReceiptId || undefined} options={receiptOptions}
                    disabled={isCreating || createCommand.retry}
                    notFoundContent={awaitingQuery.isFetching ? 'Đang tải…' : 'Không có phiếu nhập nào chờ cất'}
                    onChange={(receiptId: string) => {
                      setPlanDestinations({}); setPlanQuantities({}); setSearchParams({ receiptId }, { replace: true });
                    }} />
                </div>
              </div>
            </div>
            {awaitingQuery.isError && <Alert type="error" message="Không tải được danh sách phiếu chờ cất" />}
            {!targetReceiptId && <Alert type="info" showIcon message="Chọn phiếu nhập để tạo lệnh cất"
              description={!awaitingQuery.isFetching && !awaitingReceipts.length
                ? 'Chưa có phiếu mua nào đã nhập kho còn hàng chờ cất.' : undefined} />}

            {contextQuery.isError && <Alert type="error" message="Không tải được dữ liệu phiếu nhập" />}
            {context && !storageLocations.length && <Alert type="warning" message="Kho chưa có kệ lưu trữ khả dụng" />}
            {!targetReceiptId ? null : contextQuery.isLoading ? (
              <div className="py-8 text-center text-xs text-slate-500">Đang tải dữ liệu phiếu nhập...</div>
            ) : planLines.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Không còn mặt hàng nào chờ xếp kệ trong phiếu nhập này.
              </div>
            ) : (
              <Table<(typeof plannableLines)[number]>
                columns={planColumns}
                dataSource={planLines}
                rowKey="_id"
                pagination={false}
                size="small"
                scroll={{ x: 800 }}
              />
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="primary"
                leftIcon={<CheckCircleOutlined aria-hidden />}
                onClick={handleCreateTaskSubmit}
                loading={isCreating}
                disabled={!canCreate || (!createCommand.retry && (!plannableLines.length || !storageLocations.length))}
              >
                {createCommand.retry ? 'Thử lại' : 'Tạo lệnh'}
              </Button>
            </div>
          </div>
        </Card>
      </PageContainer>
    );
  }

  // EXECUTE / DETAIL MODE VIEW
  if (!task) {
    return (
      <Result
        status="404"
        title="Không tìm thấy lệnh cất hàng"
        extra={<Button onClick={goBack}>Quay lại</Button>}
      />
    );
  }

  const isConfirmed = task.workflowStatus === 'CONFIRMED';
  const isCancelled = task.workflowStatus === 'CANCELLED';
  const closed = isConfirmed || isCancelled;
  const readOnly = closed || !canConfirm;

  const totalNeeded = task.lines.reduce((s, l) => s + (parseFloat(l.qtyBase) || 0), 0);
  const totalDone = task.lines.reduce((s, l) => s + (parseFloat(l.actualQtyBase || '0') || 0), 0);
  const percentDone = totalNeeded > 0 ? Math.round((totalDone / totalNeeded) * 100) : 0;

  const confirmColumns: ColumnsType<(typeof task.lines)[number]> = [
    {
      title: '#',
      key: 'index',
      width: 50,
      align: 'center',
      render: (_, __, idx) => (
        <span className="font-mono text-slate-400 text-xs">{idx + 1}</span>
      ),
    },
    {
      title: 'Mặt hàng',
      key: 'product',
      width: 200,
      render: (_, line) => (
        <span className="font-semibold text-slate-800 block text-xs">
          {line.productNameSnapshot || line.productId}
        </span>
      ),
    },
    {
      title: 'Số lô',
      key: 'lot',
      width: 130,
      render: (_, line) => (
        <span className="font-mono text-slate-700 text-xs">
          {line.lotLabelSnapshot || '—'}
        </span>
      ),
    },
    {
      title: 'Vị trí nguồn',
      key: 'fromLocation',
      width: 120,
      render: () => (
        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium text-xs">
          Bãi tiếp nhận
        </span>
      ),
    },
    {
      title: '',
      key: 'arrow',
      width: 30,
      align: 'center',
      render: () => <span className="text-slate-400">→</span>,
    },
    {
      title: 'Vị trí đích (Kệ)',
      key: 'toLocation',
      width: 140,
      render: (_, line) => {
        const loc = storageLocations.find(
          (row) => (row._id || (row as unknown as { id?: string }).id) === line.details?.toLocationId
        );
        return (
          <span className="font-semibold text-brand bg-brand-50 px-2 py-0.5 rounded text-xs">
            {loc?.code ?? line.details?.toLocationId ?? '—'}
          </span>
        );
      },
    },
    {
      title: 'Cần cất',
      key: 'needed',
      width: 100,
      align: 'right',
      render: (_, line) => (
        <span className="font-medium tabular-nums text-slate-700 text-xs">
          {line.qtyBase}
        </span>
      ),
    },
    {
      title: 'Đã cất',
      key: 'done',
      width: 100,
      align: 'right',
      render: (_, line) => (
        <span className="font-semibold tabular-nums text-emerald-700 text-xs">
          {line.actualQtyBase || '0'}
        </span>
      ),
    },
    {
      title: 'Thực cất *',
      key: 'actualQty',
      width: 130,
      align: 'right',
      render: (_, line) =>
        line.putawayBlockedReason ? (
          <span className="text-sm text-status-error">{line.putawayBlockedReason}</span>
        ) : readOnly ? (
          <span className="font-bold tabular-nums text-slate-900 text-xs">
            {line.remainingQtyBase}
          </span>
        ) : (
          <Input
            aria-label="Thực cất"
            type="number"
            size="small"
            min="0"
            step="any"
            disabled={isConfirming || confirmCommand.retry || Number(line.remainingQtyBase) <= 0}
            max={line.remainingQtyBase}
            value={
              actualQuantities[line._id] !== undefined
                ? actualQuantities[line._id]
                : line.remainingQtyBase
            }
            onChange={(e) =>
              setActualQuantities((prev) => ({
                ...prev,
                [line._id]: e.target.value,
              }))
            }
            className="w-full text-right font-bold text-xs tabular-nums"
          />
        ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader title={`Lệnh cất hàng #${task.documentNo || id}`} extra={<ExcelDocumentExportButton document={task} title={task.documentNo || id} />} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="outline"
          leftIcon={<ArrowLeftOutlined />}
          onClick={goBack}
        >
          Quay lại
        </Button>
        {task.header?.receiptId && (
          <Button
            variant="outline"
            leftIcon={<FileTextOutlined />}
            onClick={() => navigate(`/receipts/${encodeURIComponent(task.header.receiptId)}?kind=PURCHASE`)}
          >
            Phiếu nhập
          </Button>
        )}
      </div>

      {/* Thông tin chung + Theo dõi tiến độ (8:4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 rounded-lg border border-slate-200 bg-white">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 mb-4">
            Thông tin chung
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-slate-500 block mb-1">Phiếu nhập gốc:</span>
              <span className="font-mono font-semibold text-slate-800">
                {task.header?.receiptId || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Kho thực hiện:</span>
              <span className="font-medium text-slate-800">
                {task.header?.warehouseName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Công việc:</span>
              <span className="font-semibold text-brand">Cất hàng lên kệ</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-4 rounded-lg border border-slate-200 bg-white">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              Theo dõi tiến độ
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
                      : task.workflowStatus === 'PARTIAL'
                      ? 'processing'
                      : 'warning'
                  }
                >
                  {isConfirmed
                    ? 'Đã cất xong'
                    : isCancelled
                    ? 'Đã hủy'
                    : task.workflowStatus === 'PARTIAL'
                    ? 'Đang cất một phần'
                    : 'Đang chờ cất'}
                </Tag>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tiến độ:</span>
                <span className="font-bold tabular-nums text-slate-900">
                  {totalDone} / {totalNeeded} ({percentDone}%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-brand h-full rounded-full transition-all"
                  style={{ width: `${percentDone}%` }}
                />
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Bảng Chi Tiết Cất Hàng Lên Kệ */}
      <Card className="rounded-lg border border-slate-200 bg-white">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="text-sm font-bold text-slate-800">Chi tiết cất hàng lên kệ</h3>
            {!readOnly && (
              <Button
                size="small"
                variant="outline"
                leftIcon={<ThunderboltOutlined />}
                onClick={handleFillAll}
                disabled={isConfirming || confirmCommand.retry || !executableLines.length}
              >
                Điền đủ
              </Button>
            )}
          </div>

          <Table<(typeof task.lines)[number]>
            columns={confirmColumns}
            dataSource={task.lines}
            rowKey="_id"
            pagination={false}
            size="small"
            scroll={{ x: 800 }}
          />
        </div>
      </Card>

      {cancelOpen && <CancelDraftModal title="Hủy phần chưa cất" onClose={() => setCancelOpen(false)}
        submit={async (reason, operationKey) => {
          await cancelRemainder({ id: task._id, body: { expectedVersion: task.version, operationKey, reason } }).unwrap();
          message.success('Đã hủy phần chưa cất');
        }} />}
      {!closed && (canCancel || canConfirm) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {canCancel && <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setCancelOpen(true)}
            disabled={isConfirming || confirmCommand.retry}>Hủy dư</Button>}
          {canConfirm && <Button
            type="primary"
            leftIcon={<CheckCircleOutlined aria-hidden />}
            onClick={() => void handleConfirmExecution()}
            loading={isConfirming}
            disabled={!confirmCommand.retry && !executableLines.length}
          >
            {confirmCommand.retry ? 'Thử lại' : 'Đã cất'}
          </Button>}
        </div>
      )}
    </PageContainer>
  );
};
