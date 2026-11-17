import { allocateSourceLines, sourceBalances, type LineInputs } from './dispatchAllocation';
import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  ExportOutlined,
  PlusOutlined,
  ReloadOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Input,
  Select,
  Steps,
  Table,
  Tag,
  type ColumnsType,
} from '@shared/ui';
import {
  EmptyState,
  Loader,
  MovementDocumentHeader,
  MovementFacts,
  MovementList,
  MovementStatus,
  PageContainer,
  PageHeader,
  SectionCard,
} from '@shared/components';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { TransferDifferences } from './TransferDifferences';
import {
  type TransferDetail,
  type TransferLine,
  useLiveTransfersQuery,
  useLiveTransferQuery,
  useTransferOptionsQuery,
  useCancelDraftDispatchMutation,
  useReviewTransferMutation,
  useCreateDispatchMutation,
  useCreateRequirementMutation,
  useConfirmTransferTaskMutation,
  useCloseTransferMutation,
  useClosePartialTransferMutation,
  useCancelTransferMutation,
} from './api';

const errorText = (error: unknown) => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
      return data.message;
    }
  }
  return 'Không thực hiện được thao tác. Hãy tải lại dữ liệu và thử lại.';
};

function getTransferStep(transfer: TransferDetail): { current: number; status: 'process' | 'finish' | 'error' } {
  if (transfer.status === 'REJECTED' || transfer.status === 'CANCELLED') {
    return { current: 1, status: 'error' };
  }
  if (transfer.status === 'COMPLETED') {
    return { current: 4, status: 'finish' };
  }
  if (transfer.status === 'PENDING_APPROVAL' || transfer.status === 'REVISION_REQUIRED') {
    return { current: 1, status: 'process' };
  }
  if (transfer.receipts.some((r) => r.status === 'POSTED')) {
    return { current: 3, status: 'process' };
  }
  if (transfer.dispatches.length > 0) {
    return { current: 2, status: 'process' };
  }
  return { current: 2, status: 'process' };
}

export function TransferFlowPage() {
  const { id } = useParams();
  const canCreate = useHasPermission('stock_transfer:create');
  const canUpdate = useHasPermission('stock_transfer:update');
  const canApprove = useHasPermission('stock_transfer:approve');
  const dispatchPermission = useHasPermission('stock_transfer:dispatch');
  const receivePermission = useHasPermission('stock_transfer:receive');

  const detail = useLiveTransferQuery(id ?? '', { skip: !id });
  const controls = useMovementFilters();
  const list = useLiveTransfersQuery(controls.query, { skip: Boolean(id) || controls.invalidDates });
  const catalogue = useTransferOptionsQuery(undefined);

  const sourceAccess = !id || Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.sourceWarehouseId ?? ''));
  const destinationAccess = Boolean(
    catalogue.data?.sourceWarehouseIds.includes(detail.data?.destinationWarehouseId ?? ''),
  );
  const canDispatch = dispatchPermission && sourceAccess;
  const canReceive = receivePermission && destinationAccess;

  const sourceOptions = useTransferOptionsQuery(detail.data?.sourceWarehouseId, {
    skip: !canDispatch || !id || !detail.data?.sourceWarehouseId || detail.data.status!=='APPROVED',
  });
  const destinationOptions = useTransferOptionsQuery({warehouseId:detail.data?.destinationWarehouseId??'',mode:'locations'}, {
    skip: !id || !canReceive || !detail.data?.destinationWarehouseId || detail.data.status!=='APPROVED',
  });

  const [review] = useReviewTransferMutation();
  const [dispatch] = useCreateDispatchMutation();
  const [requirement] = useCreateRequirementMutation();
  const [confirm] = useConfirmTransferTaskMutation();
  const [close] = useCloseTransferMutation();
  const [closePartial] = useClosePartialTransferMutation();
  const [cancelTransfer] = useCancelTransferMutation();
  const [cancelDispatch] = useCancelDraftDispatchMutation();

  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const pendingCommand = useRef<{ operation: string; execute: () => Promise<{ id: string }> } | null>(null);
  const busyRef = useRef(false);
  const [commandBusy, setCommandBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');
  const [reviewReason, setReviewReason] = useState('');
  const [dispatchLines, setDispatchLines] = useState<LineInputs>({});
  const [recipientNames, setRecipientNames] = useState<Record<string, string>>({});
  const [putawayLocations, setPutawayLocations] = useState<Record<string, string>>({});
  const [partialCloseReason, setPartialCloseReason] = useState('');
  const [cancelRequestReason, setCancelRequestReason] = useState('');

  const run = async <T extends { id: string }>(
    operation: string,
    action: (idempotencyKey: string) => Promise<T>,
  ) => {
    if (busyRef.current) return;
    if (pendingCommand.current && pendingCommand.current.operation !== operation) {
      setMessage('Hãy kiểm tra / thử lại thao tác trước trước khi thực hiện thao tác khác.');
      return;
    }
    if (!pendingCommand.current) {
      const key = crypto.randomUUID();
      pendingCommand.current = { operation, execute: () => action(key) };
    }
    const saved = pendingCommand.current;
    busyRef.current = true;
    setCommandBusy(true);
    try {
      await saved.execute();
      if (operation === 'dispatch') setDispatchLines({});
      pendingCommand.current = null;
      setUncertain(false);
      setMessage('Đã lưu thay đổi.');
      await detail.refetch();
    } catch (error) {
      const status = (error as { status?: number | string })?.status;
      if (typeof status === 'number' && status < 500) {
        pendingCommand.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }
      setMessage(errorText(error));
    } finally {
      busyRef.current = false;
      setCommandBusy(false);
    }
  };

  if (!id) {
    return (
      <PageContainer>
        <PageHeader
          title="Chuyển kho"
          subtitle="Theo dõi đơn điều chuyển gạch giữa các kho, từ duyệt đến xuất và nhận hàng."
          icon={<SwapOutlined />}
          breadcrumbItems={['Chuyển kho']}
          extra={
            canCreate ? (
              <Button to="/transfers/create" variant="primary" leftIcon={<PlusOutlined />} className="w-full sm:w-auto">
                Tạo đơn chuyển kho
              </Button>
            ) : undefined
          }
        />
      <ExcelExportButton url="/warehouse-transfers" title="Chuyen kho" params={controls.query} disabled={controls.invalidDates || list.isFetching || !!list.error} />

        <MovementList
          mode="transfer"
          controls={controls}
          data={list.data}
          rows={(list.currentData?.items ?? []).map((item) => ({
            id: item.id,
            documentNo: item.documentNo,
            warehouse: item.sourceWarehouseName,
            destination: item.destinationWarehouseName,
            status: item.status,
            createdAt: item.createdAt,
          }))}
          loading={list.isFetching && !list.currentData}
          refreshing={list.isFetching}
          error={list.error ? errorText(list.error) : undefined}
          onRefresh={() => void list.refetch()}
        />
      </PageContainer>
    );
  }

  const transfer = detail.data;
  if (detail.isLoading) {
    return (
      <PageContainer>
        <Loader text="Đang tải phiếu chuyển kho…" />
      </PageContainer>
    );
  }

  if (detail.error || !transfer) {
    return (
      <PageContainer>
        <Alert type="error" showIcon title={errorText(detail.error)} />
        <div>
          <Button to="/transfers" variant="outline">
            Quay lại danh sách
          </Button>
        </div>
      </PageContainer>
    );
  }

  const source = sourceOptions.data;
  const destination = destinationOptions.data;
  const hasRequirement = (documentId: string) =>
    transfer.internalRequirements.some((row) => row.sourceDocumentId === documentId);
  const storageLocations = (destination?.locations ?? []).filter((row) => row.locationType === 'STORAGE');
  const missingLines = transfer.lines.filter(
    (line) =>
      Number(transfer.lineProgress?.find((progress) => progress.lineId === line.id)?.dispatchedQtyBase ?? 0) <
      Number(line.approvedQtyBase ?? line.qtyBase),
  );
  const inTransit = (transfer.lineProgress ?? []).some((line) => Number(line.transitQtyBase) > 0);
  const hasPostedReceipt = transfer.receipts.some((receipt) => receipt.status === 'POSTED');
  const hasUnresolvedDifference = (transfer.lineProgress ?? []).some(
    (line) => Number(line.unresolvedQtyBase) > 0,
  );
  const stepInfo = getTransferStep(transfer);

  const lineColumns: ColumnsType<TransferLine> = [
    {
      title: 'STT',
      key: 'index',
      width: 56,
      align: 'right',
      render: (_val, _row, index) => <span className="tabular-nums text-text-secondary">{index + 1}</span>,
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'productName',
      key: 'productName',
      render: (name: string) => <span className="font-semibold text-text-main">{name}</span>,
    },
    {
      title: 'SL yêu cầu',
      dataIndex: 'qtyBase',
      key: 'qtyBase',
      align: 'right',
      render: (val: string) => <span className="tabular-nums text-text-main">{val}</span>,
    },
    {
      title: 'SL duyệt',
      dataIndex: 'approvedQtyBase',
      key: 'approvedQtyBase',
      align: 'right',
      render: (val: string | null) => <span className="tabular-nums text-text-main">{val ?? '—'}</span>,
    },
    {
      title: 'Đã xuất',
      key: 'dispatched',
      align: 'right',
      render: (_val, line) => {
        const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
        return <span className="tabular-nums font-semibold text-text-main">{progress?.dispatchedQtyBase ?? '—'}</span>;
      },
    },
    ...(canReceive
      ? [
          {
            title: 'Nhận tốt',
            key: 'receivedGood',
            align: 'right' as const,
            render: (_val: unknown, line: TransferLine) => {
              const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
              return (
                <span className="tabular-nums font-medium text-emerald-800">{progress?.receivedGoodQtyBase ?? '—'}</span>
              );
            },
          },
          {
            title: 'Nhận hỏng',
            key: 'receivedDamaged',
            align: 'right' as const,
            render: (_val: unknown, line: TransferLine) => {
              const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
              return (
                <span className="tabular-nums text-text-danger">{progress?.receivedDamagedQtyBase ?? '—'}</span>
              );
            },
          },
        ]
      : []),
    {
      title: 'Đang chuyển',
      key: 'transit',
      align: 'right',
      render: (_val, line) => {
        const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
        return <span className="tabular-nums">{progress?.transitQtyBase ?? '—'}</span>;
      },
    },
    ...(hasUnresolvedDifference
      ? [
          {
            title: 'Chênh lệch mở',
            key: 'unresolved',
            align: 'right' as const,
            render: (_val: unknown, line: TransferLine) => {
              const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
              return <span className="tabular-nums font-semibold text-amber-800">{progress?.unresolvedQtyBase ?? '—'}</span>;
            },
          },
        ]
      : []),
  ];

  const draftDispatchesWithoutReq = transfer.dispatches.filter(
    (row) => row.status === 'DRAFT' && !hasRequirement(row.id),
  );
  const draftDispatches = transfer.dispatches.filter((d) => d.status === 'DRAFT');
  const receivableDispatches = transfer.dispatches.filter(
    (d) =>
      d.status === 'POSTED' &&
      transfer.progress?.find((p) => p.dispatchId === d.id)?.lines.some((l) => l.remainingQtyBase !== '0'),
  );
  const putawayReceipts = transfer.receipts.filter(
    (row) => row.status === 'POSTED' && row.lines.some((l) => l.qualityCode !== 'DAMAGED') && !hasRequirement(row.id),
  );
  const openTasks = transfer.tasks.filter(
    (task) => task.status === 'OPEN' && (task.taskKind === 'PICK' ? canDispatch : canReceive),
  );

  const combinedDocuments = [
    ...transfer.dispatches.map((doc) => ({ ...doc, docKind: 'DISPATCH' as const })),
    ...(canReceive ? transfer.receipts.map((doc) => ({ ...doc, docKind: 'RECEIPT' as const })) : []),
  ];

  return (
    <PageContainer>
      <MovementDocumentHeader
        kind="transfer"
        title={transfer.documentNo}
        subtitle="Chi tiết đơn chuyển kho · Xem bước cần thực hiện và đối chiếu số lượng."
        backTo="/transfers"
        backLabel="Danh sách đơn"
        status={transfer.status}
        actions={
          <>
            {['PENDING_APPROVAL', 'REVISION_REQUIRED'].includes(transfer.status) &&
              transfer.createdBy === getCurrentUser()?.id && (
                <Button
                  to={'/transfers/' + id + '/edit'}
                  variant="primary"
                  leftIcon={<EditOutlined />}
                  className="w-full sm:w-auto"
                >
                  Cập nhật yêu cầu
                </Button>
              )}
            <Button
              variant="outline"
              leftIcon={<ReloadOutlined />}
              onClick={() => void detail.refetch()}
              className="w-full sm:w-auto"
            >
              Làm mới
            </Button>
            <ExcelDocumentExportButton document={transfer} title={transfer.documentNo} />
          </>
        }
      />

      <SectionCard className="mb-0!">
        <Steps
          size="small"
          current={stepInfo.current}
          status={stepInfo.status}
          items={[
            { title: 'Tạo yêu cầu' },
            { title: 'Duyệt yêu cầu' },
            { title: 'Xuất kho nguồn' },
            { title: 'Nhận & cất hàng' },
            { title: 'Hoàn tất' },
          ]}
        />
      </SectionCard>

      <MovementFacts
        items={[
          { label: 'Kho nguồn', value: <span className="font-semibold text-text-main">{transfer.sourceWarehouseName}</span> },
          { label: 'Kho đích', value: <span className="font-semibold text-text-brand">{transfer.destinationWarehouseName}</span> },
          {
            label: 'Ngày tạo',
            value: transfer.createdAt
              ? new Date(transfer.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
              : '—',
          },
          { label: 'Lý do chuyển', value: transfer.reason || '—' },
        ]}
      >
        <div className="mt-5 border-t border-border-divider pt-5">
          <h3 className="m-0 mb-3 text-sm font-semibold text-text-main">Hàng hóa yêu cầu điều chuyển</h3>
          <Table<TransferLine>
            rowKey="id"
            columns={lineColumns}
            dataSource={transfer.lines}
            pagination={false}
            scroll={{ x: 'max-content' }}
            locale={{ emptyText: <EmptyState variant="simple" description="Không có dòng hàng." /> }}
          />
        </div>
      </MovementFacts>

      {message && (
        <Alert
          type={uncertain ? 'warning' : message === 'Đã lưu thay đổi.' ? 'success' : 'error'}
          showIcon
          title={message}
          action={
            uncertain ? (
              <Button
                size="sm"
                variant="outline"
                disabled={commandBusy}
                onClick={() => {
                  const saved = pendingCommand.current;
                  if (saved) void run(saved.operation, () => saved.execute());
                }}
              >
                Kiểm tra / thử lại thao tác trước
              </Button>
            ) : undefined
          }
        />
      )}

      {transfer.status === 'PENDING_APPROVAL' && canApprove && (
        <SectionCard
          className="mb-0! border-brand/25"
          title={<h2 className="m-0 text-base font-semibold text-text-main">Duyệt yêu cầu</h2>}
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="transfer-review-reason" className="mb-1.5 block text-xs font-semibold text-text-main">
                Ghi chú duyệt hoặc lý do từ chối <span className="text-text-danger">*</span>
              </label>
              <Input.TextArea
                id="transfer-review-reason"
                rows={2}
                value={reviewReason}
                maxLength={2000}
                onChange={(event) => setReviewReason(event.target.value)}
                placeholder="Nhập ghi chú duyệt, yêu cầu chỉnh sửa hoặc lý do từ chối…"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button
                variant="primary"
                loading={commandBusy}
                disabled={!reviewReason.trim() || commandBusy}
                leftIcon={<CheckCircleOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run('review', (idempotencyKey) =>
                    review({
                      id: transfer.id,
                      body: {
                        idempotencyKey,
                        expectedVersion: transfer.version,
                        decision: 'APPROVE',
                        reason: reviewReason.trim(),
                      },
                    }).unwrap(),
                  )
                }
              >
                Duyệt
              </Button>
              <Button
                variant="danger-outline"
                disabled={!reviewReason.trim() || commandBusy}
                leftIcon={<CloseCircleOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run('review', (idempotencyKey) =>
                    review({
                      id: transfer.id,
                      body: {
                        idempotencyKey,
                        expectedVersion: transfer.version,
                        decision: 'REJECT',
                        reason: reviewReason.trim(),
                      },
                    }).unwrap(),
                  )
                }
              >
                Từ chối
              </Button>
              <Button
                variant="outline"
                disabled={!reviewReason.trim() || commandBusy}
                leftIcon={<EditOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run('review', (idempotencyKey) =>
                    review({
                      id: transfer.id,
                      body: {
                        idempotencyKey,
                        expectedVersion: transfer.version,
                        decision: 'REVISE',
                        reason: reviewReason.trim(),
                      },
                    }).unwrap(),
                  )
                }
              >
                Yêu cầu chỉnh sửa
              </Button>
            </div>
          </div>
        </SectionCard>
      )}

      {transfer.status === 'APPROVED' && canReceive && (
        <Alert
          type={missingLines.length || inTransit ? 'info' : 'success'}
          showIcon
          title={
            missingLines.length
              ? `Còn thiếu ${missingLines.length} dòng hàng. Kho nguồn có thể tạo thêm phiếu xuất bổ sung.`
              : inTransit
                ? 'Hàng đã xuất nhưng vẫn còn số lượng đang vận chuyển.'
                : 'Đã xuất đủ lượng yêu cầu; tiếp tục nhận hàng, cất hàng rồi hoàn tất đơn.'
          }
        />
      )}

      {transfer.status === 'APPROVED' && canDispatch && !canReceive && !missingLines.length && (
        <Alert
          type="info"
          showIcon
          title="Đã xuất đủ và bàn giao cho vận chuyển. Nhân viên tại kho đích sẽ tiếp tục kiểm nhận."
        />
      )}

      {transfer.status === 'APPROVED' && canDispatch && missingLines.length > 0 && (
        <SectionCard
          className="mb-0! border-brand/25"
          title={
            <div>
              <h2 className="m-0 text-base font-semibold text-text-main">Tạo phiếu xuất</h2>
              <p className="m-0 mt-0.5 text-xs font-normal text-text-secondary">
                Nhập số lượng xuất đợt này (hoặc bấm Điền tối đa). Hệ thống tự lấy từ tồn khả dụng tại kho nguồn.
              </p>
            </div>
          }
        >
          <div className="space-y-3">
            {transfer.lines.map((line) => {
              const input = dispatchLines[line.id] ?? {};
              const candidates = sourceBalances(source, line.productId).filter(
                (row) => !line.lotId || row.batch.id === line.lotId,
              );
              const alreadyDispatched = Number(
                transfer.lineProgress?.find((row) => row.lineId === line.id)?.dispatchedQtyBase ?? 0,
              );
              const remainingApproved = Math.max(0, Number(line.approvedQtyBase ?? line.qtyBase) - alreadyDispatched);
              const totalAvailable = candidates.reduce(
                (sum, c) => sum + Number(c.availableQtyBase ?? c.quantityBase ?? 0),
                0,
              );
              const maxDispatchable = Math.min(remainingApproved, totalAvailable);

              return (
                <div
                  key={line.id}
                  className="grid grid-cols-1 items-center gap-3 rounded-lg border border-border-divider bg-bg-surface/40 p-3 md:grid-cols-12"
                >
                  <div className="md:col-span-6">
                    <div className="font-semibold text-text-main">{line.productName}</div>
                    <div className="mt-0.5 text-xs text-text-secondary">
                      Còn phải xuất: <strong className="tabular-nums text-text-main">{remainingApproved}</strong> ·{' '}
                      {candidates.length
                        ? `Khả dụng tại kho nguồn: ${totalAvailable}`
                        : 'Chưa có tồn nguồn phù hợp'}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center md:col-span-6">
                    <Input
                      className="flex-1 tabular-nums"
                      inputMode="decimal"
                      disabled={!remainingApproved}
                      placeholder="Số lượng xuất đợt này"
                      value={input.qtyBase ?? ''}
                      onChange={(event) =>
                        setDispatchLines({
                          ...dispatchLines,
                          [line.id]: { ...input, qtyBase: event.target.value },
                        })
                      }
                    />
                    {maxDispatchable > 0 && (
                      <Button
                        htmlType="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setDispatchLines({
                            ...dispatchLines,
                            [line.id]: { ...input, qtyBase: String(maxDispatchable) },
                          })
                        }
                      >
                        Điền tối đa ({maxDispatchable})
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="pt-2">
              <Button
                variant="primary"
                loading={commandBusy}
                disabled={commandBusy}
                leftIcon={<ExportOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() => {
                  const allocation = allocateSourceLines(source, transfer, dispatchLines);
                  if (!allocation.lines.length || allocation.error) {
                    setMessage(allocation.error || 'Nhập ít nhất một số lượng xuất.');
                    return;
                  }
                  void run('dispatch', (idempotencyKey) =>
                    dispatch({
                      id: transfer.id,
                      body: { idempotencyKey, expectedVersion: transfer.version, lines: allocation.lines },
                    }).unwrap(),
                  );
                }}
              >
                {commandBusy ? 'Đang tạo phiếu xuất…' : 'Tạo phiếu xuất'}
              </Button>
            </div>
          </div>
        </SectionCard>
      )}

      {transfer.status === 'APPROVED' &&
        canDispatch &&
        draftDispatchesWithoutReq.map((row) => (
          <SectionCard key={row.id} className="mb-0! border-brand/25">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <strong className="text-sm text-text-main">{row.documentNo}</strong>
                <Tag color="default">Chờ lấy hàng</Tag>
              </div>
              <Button
                variant="primary"
                disabled={commandBusy}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run(`pick-requirement-${row.id}`, (idempotencyKey) =>
                    requirement({ id: row.id, body: { idempotencyKey, expectedVersion: row.version } }).unwrap(),
                  )
                }
              >
                Tạo nhiệm vụ lấy hàng
              </Button>
            </div>
          </SectionCard>
        ))}

      {transfer.status === 'APPROVED' &&
        canReceive &&
        receivableDispatches.map((document) => {
          const draftReceipt = transfer.receipts.find(
            (r) => r.status === 'DRAFT' && r.dispatchId === document.id,
          );
          return (
            <SectionCard
              key={document.id}
              className="mb-0! border-brand/25"
              title={<h2 className="m-0 text-base font-semibold text-text-main">Kiểm nhận {document.documentNo}</h2>}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="m-0 text-sm text-text-secondary">
                  {draftReceipt
                    ? `Phiếu nhập kho ${draftReceipt.documentNo} đã được tạo sẵn tại trang Phiếu nhập kho để kiểm nhận tại kho đích.`
                    : 'Phiếu nhập kho đã được tạo sẵn tại trang Phiếu nhập kho để kiểm nhận tại kho đích.'}
                </p>
                <Button
                  variant="primary"
                  to="/receipts"
                  className="w-full sm:w-auto"
                >
                  Xem
                </Button>
              </div>
            </SectionCard>
          );
        })}

      {transfer.status === 'APPROVED' &&
        canReceive &&
        putawayReceipts.map((document) => {
          const goodLines = document.lines.filter((line) => line.qualityCode !== 'DAMAGED');
          return (
            <SectionCard
              key={document.id}
              className="mb-0! border-brand/25"
              title={<h2 className="m-0 text-base font-semibold text-text-main">Cất hàng {document.documentNo}</h2>}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {goodLines.map((line) => (
                    <div key={line.id} className="min-w-0">
                      <label className="mb-1.5 block text-xs font-semibold text-text-main">
                        {line.productName} <span className="text-text-danger">*</span>
                      </label>
                      <Select
                        className="w-full"
                        showSearch
                        optionFilterProp="label"
                        placeholder="Chọn vị trí lưu trữ"
                        value={putawayLocations[line.id] || undefined}
                        onChange={(value) =>
                          setPutawayLocations({ ...putawayLocations, [line.id]: (value as string) ?? '' })
                        }
                        options={storageLocations.map((location) => ({
                          value: location.id,
                          label: (location as { name?: string; code: string }).name?.trim() || location.code,
                        }))}
                      />
                    </div>
                  ))}
                </div>
                <Button
                  variant="primary"
                  disabled={commandBusy}
                  className="w-full sm:w-auto"
                  onClick={() => {
                    const destinations = goodLines.map((line) => ({
                      receiptLineId: line.id,
                      locationId: putawayLocations[line.id],
                    }));
                    if (destinations.some((row) => !row.locationId)) {
                      setMessage('Chọn vị trí lưu trữ cho mọi dòng hàng tốt.');
                      return;
                    }
                    void run(`putaway-requirement-${document.id}`, (idempotencyKey) =>
                      requirement({
                        id: document.id,
                        body: { idempotencyKey, expectedVersion: document.version, destinations },
                      }).unwrap(),
                    );
                  }}
                >
                  {goodLines.length ? 'Tạo nhiệm vụ xếp hàng' : 'Hoàn tất TO hàng hỏng'}
                </Button>
              </div>
            </SectionCard>
          );
        })}

      {transfer.status === 'APPROVED' &&
        openTasks.map((task) => (
          <SectionCard key={task.id} className="mb-0! border-brand/25">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-text-main">{task.documentNo}</strong>
                <Tag color="blue">{task.taskKind === 'PICK' ? 'Đưa hàng ra ô tập kết' : 'Cất hàng vào ô đích'}</Tag>
              </div>
              {task.taskKind === 'PICK' && (
                <div className="max-w-md">
                  <Input
                    value={recipientNames[task.id] ?? ''}
                    placeholder="Tên người nhận bàn giao"
                    onChange={(event) => setRecipientNames({ ...recipientNames, [task.id]: event.target.value })}
                  />
                </div>
              )}
              <Button
                variant="primary"
                disabled={commandBusy || (task.taskKind === 'PICK' && !recipientNames[task.id]?.trim())}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run(`confirm-task-${task.id}`, (idempotencyKey) =>
                    confirm({
                      id: task.id,
                      body: {
                        idempotencyKey,
                        expectedVersion: task.version,
                        ...(task.taskKind === 'PICK' ? { recipientName: recipientNames[task.id].trim() } : {}),
                      },
                    }).unwrap(),
                  )
                }
              >
                {task.taskKind === 'PICK' ? 'Xác nhận lấy hàng & bàn giao' : 'Xác nhận xếp hàng'}
              </Button>
            </div>
          </SectionCard>
        ))}

      {transfer.status === 'APPROVED' && canReceive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-divider bg-bg-card px-4 py-3">
          <span className="text-sm text-text-secondary">
            Khi kho đích đã nhận và cất xong hàng, bấm nút để đóng đơn chuyển kho.
          </span>
          <Button
            variant="primary"
            disabled={commandBusy}
            leftIcon={<CheckCircleOutlined aria-hidden="true" />}
            className="w-full sm:w-auto"
            onClick={() =>
              void run('close', (idempotencyKey) =>
                close({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version } }).unwrap(),
              )
            }
          >
            Hoàn tất đơn chuyển kho
          </Button>
        </div>
      )}

      <TransferDifferences transfer={transfer} refresh={() => void detail.refetch()} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SectionCard
          className="mb-0!"
          title={<h2 className="m-0 text-base font-semibold text-text-main">Phiếu xuất và nhận</h2>}
        >
          {combinedDocuments.length === 0 ? (
            <EmptyState variant="simple" description="Chưa có phiếu xuất hoặc nhận." />
          ) : (
            <div className="space-y-3">
              {combinedDocuments.map((document) => (
                <div key={document.id} className="space-y-2 rounded-lg border border-border-divider bg-bg-card p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm text-text-main">{document.documentNo}</strong>
                      <Tag color={document.docKind === 'DISPATCH' ? 'blue' : 'green'} className="m-0">
                        {document.docKind === 'DISPATCH' ? 'Phiếu xuất' : 'Phiếu nhận'}
                      </Tag>
                    </div>
                    <div className="flex items-center gap-2">
                      {document.docKind === 'RECEIPT' && (
                        <Button size="small" variant="outline" to="/receipts">
                          Xem
                        </Button>
                      )}
                      <MovementStatus status={document.status} />
                    </div>
                  </div>
                  {document.lines.length > 0 && (
                    <ul className="m-0 list-none space-y-1 p-0 text-xs text-text-secondary">
                      {document.lines.map((line) => (
                        <li key={line.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span>{line.productName}</span>
                          <span className="tabular-nums font-medium text-text-main">
                            {line.qtyBase}
                            {line.qualityCode === 'GOOD'
                              ? ' · Hàng tốt'
                              : line.qualityCode === 'DAMAGED'
                                ? ' · Hàng hỏng'
                                : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="mb-0!"
          title={<h2 className="m-0 text-base font-semibold text-text-main">Nhiệm vụ nội bộ</h2>}
        >
          {transfer.tasks.length === 0 ? (
            <EmptyState variant="simple" description="Chưa có nhiệm vụ nội bộ." />
          ) : (
            <div className="space-y-2">
              {transfer.tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-divider px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <strong className="text-sm text-text-main">{task.documentNo}</strong>
                    <Tag className="m-0">{task.taskKind === 'PICK' ? 'Lấy hàng' : 'Xếp hàng'}</Tag>
                  </div>
                  <MovementStatus status={task.status} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {((transfer.status === 'APPROVED' && canReceive && Boolean(missingLines.length) && !inTransit && hasPostedReceipt) ||
        (canUpdate &&
          transfer.createdBy === getCurrentUser()?.id &&
          ['PENDING_APPROVAL', 'REVISION_REQUIRED', 'APPROVED'].includes(transfer.status) &&
          !transfer.dispatches.length) ||
        (transfer.status === 'APPROVED' && canDispatch && draftDispatches.length > 0)) && (
        <div className="space-y-3">
          {transfer.status === 'APPROVED' && canReceive && Boolean(missingLines.length) && !inTransit && hasPostedReceipt && (
            <details className="rounded-lg border border-status-warning-border bg-status-warning-light p-4">
              <summary className="cursor-pointer text-sm font-semibold text-text-main">
                Dừng chuyển tiếp và hoàn tất theo thực tế
              </summary>
              <div className="space-y-3 pt-3">
                <p className="m-0 text-sm text-text-secondary">
                  Đơn còn thiếu hàng nhưng bạn có thể ngưng các đợt tiếp theo. Hệ thống sẽ giữ lại số đã xuất/đã nhận và ghi lý do phần còn thiếu.
                </p>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-text-main">
                    Lý do dừng chuyển tiếp <span className="text-text-danger">*</span>
                  </label>
                  <Input
                    value={partialCloseReason}
                    maxLength={2000}
                    onChange={(event) => setPartialCloseReason(event.target.value)}
                    placeholder="Ví dụ: Kho nguồn hết hàng, khách chấp nhận giao thiếu…"
                  />
                </div>
                <Button
                  variant="outline"
                  disabled={commandBusy || !partialCloseReason.trim()}
                  className="w-full sm:w-auto"
                  onClick={() =>
                    void run('close-partial', (key) =>
                      closePartial({
                        id: transfer.id,
                        body: {
                          idempotencyKey: key,
                          expectedVersion: transfer.version,
                          reason: partialCloseReason.trim(),
                        },
                      }).unwrap(),
                    )
                  }
                >
                  Dừng chuyển tiếp &amp; ghi nhận hoàn tất
                </Button>
              </div>
            </details>
          )}

          {canUpdate &&
            transfer.createdBy === getCurrentUser()?.id &&
            ['PENDING_APPROVAL', 'REVISION_REQUIRED', 'APPROVED'].includes(transfer.status) &&
            !transfer.dispatches.length && (
              <details className="rounded-lg border border-status-danger-border bg-status-danger-light p-4">
                <summary className="cursor-pointer text-sm font-semibold text-text-danger">
                  Hủy yêu cầu điều chuyển
                </summary>
                <div className="space-y-3 pt-3">
                  <p className="m-0 text-sm text-text-secondary">
                    Chỉ hủy được yêu cầu chưa phát sinh phiếu xuất. Hãy nhập lý do để lưu lịch sử.
                  </p>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-text-main">
                      Lý do hủy <span className="text-text-danger">*</span>
                    </label>
                    <Input
                      value={cancelRequestReason}
                      maxLength={2000}
                      onChange={(event) => setCancelRequestReason(event.target.value)}
                      placeholder="Nhập lý do hủy yêu cầu"
                    />
                  </div>
                  <Button
                    variant="danger"
                    disabled={commandBusy || !cancelRequestReason.trim()}
                    className="w-full sm:w-auto"
                    onClick={() =>
                      void run('cancel-request', (key) =>
                        cancelTransfer({
                          id: transfer.id,
                          body: {
                            idempotencyKey: key,
                            expectedVersion: transfer.version,
                            reason: cancelRequestReason.trim(),
                          },
                        }).unwrap(),
                      )
                    }
                  >
                    Hủy yêu cầu
                  </Button>
                </div>
              </details>
            )}

          {transfer.status === 'APPROVED' &&
            canDispatch &&
            draftDispatches.map((d) => (
              <details key={'cancel-' + d.id} className="rounded-lg border border-status-danger-border bg-bg-card p-4">
                <summary className="cursor-pointer text-sm font-semibold text-text-danger">
                  Hủy phiếu xuất nháp {d.documentNo}
                </summary>
                <div className="space-y-3 pt-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-text-main">
                      Lý do hủy <span className="text-text-danger">*</span>
                    </label>
                    <Input
                      value={cancelReasons[d.id] ?? ''}
                      placeholder="Nhập lý do hủy phiếu xuất nháp…"
                      onChange={(e) => setCancelReasons({ ...cancelReasons, [d.id]: e.target.value })}
                    />
                  </div>
                  <Button
                    variant="danger-outline"
                    disabled={commandBusy || !cancelReasons[d.id]?.trim()}
                    className="w-full sm:w-auto"
                    onClick={() =>
                      void run('cancel-' + d.id, (key) =>
                        cancelDispatch({
                          id: d.id,
                          body: { idempotencyKey: key, expectedVersion: d.version, reason: cancelReasons[d.id].trim() },
                        }).unwrap(),
                      )
                    }
                  >
                    Hủy nháp &amp; trả giữ hàng
                  </Button>
                </div>
              </details>
            ))}
        </div>
      )}
    </PageContainer>
  );
}
