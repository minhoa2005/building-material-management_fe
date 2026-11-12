import React, { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Alert, Button, Card, PageHeader, Result, Select, Tag, message } from '@shared/ui';
import { InboundProcessBar } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
import { useCommandAttempt } from '@shared/hooks/useCommandAttempt';
import { commandError } from '@shared/lib/commandReceipt';
import { quantityError } from '@features/return-workflows/quantity';
import { CancelDraftModal } from '@features/inspections/components/CancelDraftModal';
import {
  useCancelPutawayRemainderMutation,
  useConfirmPutawayTaskMutation,
  useCreatePutawayTaskMutation,
  useGetAwaitingPutawayQueueQuery,
  useGetPutawayContextQuery,
  useGetPutawayTaskQuery,
} from '../api/putawayApi';

export const PutawayTaskDetailPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isCreateMode = !id || id === 'create';
  const receiptIdParam = searchParams.get('receiptId') || '';

  // Queries
  const taskQuery = useGetPutawayTaskQuery(id || '', { skip: isCreateMode });
  const task = taskQuery.currentData?.data;

  const targetReceiptId = isCreateMode ? receiptIdParam : task?.header?.receiptId || '';

  const contextQuery = useGetPutawayContextQuery(targetReceiptId, {
    skip: !targetReceiptId,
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
  const storageLocations = context?.locations.filter(row => row.kind === 'STORAGE') ?? [];
  const openTask = context?.tasks.find(row => ['OPEN', 'PARTIAL'].includes(row.workflowStatus));
  const plannableLines = context?.lines.filter(row => Number(row.unplannedQtyBase) > 0 && row.sourceBalanceVersion != null) ?? [];

  const handleFillAll = () => setActualQuantities(Object.fromEntries((task?.lines ?? []).map(row => [row._id, row.remainingQtyBase])));

  const handleConfirmExecution = async () => {
    if (!task || !canConfirm) return;
    const selected = task.lines.map(row => ({
      taskLineId: row._id, actualQtyBase: actualQuantities[row._id] ?? row.remainingQtyBase,
      maximum: row.remainingQtyBase,
    })).filter(row => row.actualQtyBase !== '' && Number(row.actualQtyBase) !== 0);
    if (!confirmCommand.retry && (!selected.length || selected.some(row => quantityError(row.actualQtyBase, row.maximum)))) {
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
      || quantityError(row.qtyBase, plannableLines.find(line => line._id === row.receiptLineId)?.unplannedQtyBase)))) {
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
    return (
      <div className="w-full min-w-0 space-y-5 p-6">
        <InboundProcessBar activeKeyOverride="putaway" />

        <PageHeader
          title="Lập lệnh cất hàng"
          extra={
            <Button
              variant="outline"
              leftIcon={<ArrowLeftOutlined />}
              onClick={() => navigate(-1)}
            >
              Quay lại
            </Button>
          }
        />

        <Card className="p-4 rounded-lg border border-slate-200 bg-white space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Vị trí lưu trữ
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Phiếu nhập tham chiếu *</span>
                <Select aria-label="Phiếu nhập chờ cất" showSearch optionFilterProp="label" className="min-w-72"
                  placeholder="Chọn phiếu nhập đã ghi tồn chờ cất" loading={awaitingQuery.isFetching}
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
          {!targetReceiptId && <Alert type="info" showIcon message="Chọn phiếu nhập để lập lệnh cất"
            description={!awaitingQuery.isFetching && !awaitingReceipts.length
              ? 'Chưa có phiếu nhập mua nào đã ghi tồn và còn hàng ở bãi tiếp nhận.' : undefined} />}

          {contextQuery.isError && <Alert type="error" message="Không tải được dữ liệu phiếu nhập" />}
          {context && !storageLocations.length && <Alert type="warning" message="Kho chưa có kệ lưu trữ khả dụng" />}
          {!targetReceiptId ? null : contextQuery.isLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">Đang tải dữ liệu phiếu nhập...</div>
          ) : plannableLines.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Không còn mặt hàng nào chờ xếp kệ trong phiếu nhập này.
            </div>
          ) : (
            <div className="overflow-x-auto rounded border border-slate-200">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Mặt hàng</th>
                    <th className="py-2.5 px-3">Số lô</th>
                    <th className="py-2.5 px-3 text-right">SL chưa xếp</th>
                    <th className="py-2.5 px-3">Vị trí nguồn</th>
                    <th className="py-2.5 px-3">→</th>
                    <th className="py-2.5 px-3">Kệ lưu trữ đích *</th>
                    <th className="py-2.5 px-3 w-32 text-right">SL lập lệnh *</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plannableLines.map((line, idx) => (
                    <tr key={line._id}>
                      <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2 px-3">
                        <span className="font-semibold text-slate-800 block">
                          {line.productNameSnapshot || line.productId}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {line.productSkuSnapshot}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-700">
                        {line.lotLabelSnapshot || line.lotId || '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold tabular-nums text-slate-900">
                        {line.unplannedQtyBase}
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          Bãi tiếp nhận
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-400">→</td>
                      <td className="py-2 px-3">
                        <select
                          aria-label="Chọn kệ lưu trữ đích"
                          disabled={isCreating || createCommand.retry}
                          value={planDestinations[line._id] || storageLocations[0]?._id || ''}
                          onChange={(e) =>
                            setPlanDestinations((prev) => ({ ...prev, [line._id]: e.target.value }))
                          }
                          className="w-full rounded border border-slate-300 py-1 px-2 text-xs text-slate-800"
                        >
                          {storageLocations.map((loc) => (
                            <option key={loc._id} value={loc._id}>
                              {loc.name ? `${loc.name} (${loc.code})` : loc.code}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          aria-label="SL lập lệnh"
                          type="number"
                          min="0" step="any" disabled={isCreating || createCommand.retry}
                          max={line.unplannedQtyBase}
                          value={planQuantities[line._id] ?? line.unplannedQtyBase}
                          onChange={(e) =>
                            setPlanQuantities((prev) => ({ ...prev, [line._id]: e.target.value }))
                          }
                          className="w-full text-right font-semibold text-xs tabular-nums rounded border border-slate-300 py-1 px-2 text-slate-900"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="primary"
              leftIcon={<CheckCircleOutlined />}
              onClick={handleCreateTaskSubmit}
              loading={isCreating}
              disabled={!canCreate || (!createCommand.retry && (!plannableLines.length || !storageLocations.length))}
            >
              {createCommand.retry ? 'Thử lại' : 'Tạo lệnh cất'}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // EXECUTE / DETAIL MODE VIEW
  if (!task) {
    return (
      <Result
        status="404"
        title="Không tìm thấy lệnh cất hàng"
        extra={<Button onClick={() => navigate('/putaway-tasks')}>Về danh sách</Button>}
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

  return (
    <div className="w-full min-w-0 space-y-5 p-6">
      <InboundProcessBar activeKeyOverride="putaway" />

      <PageHeader
        title={`Lệnh cất hàng #${task.documentNo || id}`}
        extra={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<ArrowLeftOutlined />}
              onClick={() => navigate('/putaway-tasks')}
            >
              Về danh sách
            </Button>
            {task.header?.receiptId && (
              <Button
                variant="outline"
                onClick={() => navigate(`/receipts/${encodeURIComponent(task.header.receiptId)}?kind=PURCHASE`)}
              >
                Mở phiếu nhập
              </Button>
            )}
          </div>
        }
      />

      {/* Thông tin chung + Theo dõi tiến độ (8:4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8 p-4 rounded-lg border border-slate-200 bg-white">
          <h3 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2 mb-3">
            Thông tin chung
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block mb-1">Phiếu nhập gốc:</span>
              <span className="font-mono font-semibold text-slate-800">
                {task.header?.receiptId || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Kho thực hiện:</span>
              <span className="font-medium text-slate-800">
                {task.header?.warehouseId || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block mb-1">Loại tác vụ:</span>
              <span className="font-semibold text-brand">Cất hàng lên kệ</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-4 rounded-lg border border-slate-200 bg-white space-y-3">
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
        </Card>
      </div>

      {/* Bảng Chi Tiết Cất Hàng Lên Kệ */}
      <Card className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-bold text-slate-800">Chi tiết cất hàng lên kệ</h3>
          {!readOnly && (
            <Button
              size="small"
              variant="outline"
              leftIcon={<ThunderboltOutlined />}
              onClick={handleFillAll}
              disabled={isConfirming || confirmCommand.retry}
            >
              Điền đủ SL còn lại
            </Button>
          )}
        </div>

        <div className="overflow-x-auto rounded border border-slate-200">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                <th className="py-2.5 px-3 w-10 text-center">#</th>
                <th className="py-2.5 px-3">Mặt hàng</th>
                <th className="py-2.5 px-3">Số lô</th>
                <th className="py-2.5 px-3">Vị trí nguồn</th>
                <th className="py-2.5 px-3">→</th>
                <th className="py-2.5 px-3">Vị trí đích (Kệ)</th>
                <th className="py-2.5 px-3 text-right">Cần cất</th>
                <th className="py-2.5 px-3 text-right">Đã cất</th>
                <th className="py-2.5 px-3 w-32 text-right">SL thực cất *</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {task.lines.map((line, idx) => (
                <tr key={line._id}>
                  <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                  <td className="py-2 px-3">
                    <span className="font-semibold text-slate-800 block">
                      {line.productNameSnapshot || line.productId}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-700">{line.lotId}</td>
                  <td className="py-2 px-3">
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium">
                      Bãi tiếp nhận
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-400">→</td>
                  <td className="py-2 px-3">
                    <span className="font-semibold text-brand bg-brand-50 px-2 py-0.5 rounded">
                      {storageLocations.find(row => row._id === line.details?.toLocationId)?.code ?? line.details?.toLocationId ?? '—'}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-medium tabular-nums text-slate-700">
                    {line.qtyBase}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold tabular-nums text-emerald-700">
                    {line.actualQtyBase || '0'}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {readOnly ? (
                      <span className="font-bold tabular-nums text-slate-900">
                        {line.remainingQtyBase}
                      </span>
                    ) : (
                      <input
                        aria-label="SL thực cất"
                        type="number"
                        min="0" step="any"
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
                        className="w-full text-right font-bold text-xs tabular-nums rounded border border-slate-300 py-1 px-2 text-slate-900 focus:border-brand focus:outline-hidden"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {cancelOpen && <CancelDraftModal title="Hủy phần chưa cất" onClose={() => setCancelOpen(false)}
        submit={async (reason, operationKey) => {
          await cancelRemainder({ id: task._id, body: { expectedVersion: task.version, operationKey, reason } }).unwrap();
          message.success('Đã hủy phần chưa cất');
        }} />}
      {!closed && (canCancel || canConfirm) && (
        <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 rounded-lg border border-slate-200 bg-white/95 p-3.5 shadow-lg backdrop-blur-xs">
          {canCancel && <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => setCancelOpen(true)}
            disabled={isConfirming || confirmCommand.retry}>Hủy phần dư</Button>}
          {canConfirm && <Button
            type="primary"
            leftIcon={<CheckCircleOutlined />}
            onClick={() => void handleConfirmExecution()}
            loading={isConfirming}
          >
            {confirmCommand.retry ? 'Thử lại' : 'Xác nhận đã cất'}
          </Button>}
        </div>
      )}
    </div>
  );
};
