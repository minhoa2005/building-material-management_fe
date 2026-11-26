import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  ExportOutlined,
  PlusOutlined,
  ReloadOutlined,
  SwapOutlined,
  FileTextOutlined,ProfileOutlined,ExclamationCircleOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Dialog,
  Button,
  Input,
  Select,
  Steps,
  Table,
  Tag,
  type ColumnsType, DetailPageSkeleton,
} from '@shared/ui';
import {
  EmptyState,
  MovementDocumentHeader,
  MovementList,
  MovementStatus,
  PageContainer,
  PageHeader,
  SectionCard,
} from '@shared/components';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { TransferIssueForm } from '@features/goods-issues/NativeIssueForm';
import { SourceReceiptForm } from '@features/receipts/create/SourceReceiptForm';
import { TransferDifferences } from './TransferDifferences';
import { PickerNameInput } from './PickerNameInput';
import { TransferPickConfirm, pickBody, pickError, type PickForm } from './TransferPickConfirm';
import { TransferReviewLines, approvedFor, reviewLinesError, type ApprovedQuantities } from './TransferReviewLines';
import {
  type TransferDetail,
  type TransferLine,
  useLiveTransfersQuery,
  useLiveTransferQuery,
  useTransferOptionsQuery,
  useCancelDraftDispatchMutation,
  useReviewTransferMutation,
  useCreateRequirementMutation,
  useConfirmTransferTaskMutation,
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

// Every quantity on this page is shown in base units, with the entered pack unit in brackets (e.g. 120 Viên (10 Thùng)).
const baseQuantity = (value: string | null | undefined, line: TransferLine) => {
  if (value == null) return '—';
  const base = `${value} ${line.baseUnit || (line.baseUnitsPerUnit === '1' && line.enteredUnit) || 'đơn vị gốc'}`;
  const per = Number(line.baseUnitsPerUnit);
  if (!line.enteredUnit || !Number.isFinite(per) || per <= 1) return base;
  const packs = Number(value) / per;
  return Number.isFinite(packs) ? `${base} (${Number(packs.toFixed(2))} ${line.enteredUnit})` : base;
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
  const navigate = useNavigate();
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


  const [review] = useReviewTransferMutation();
  const [requirement] = useCreateRequirementMutation();
  const [confirm] = useConfirmTransferTaskMutation();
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
  const [approvedEdits, setApprovedEdits] = useState<ApprovedQuantities>({});
  const [assignees, setAssignees] = useState<Record<string, string | undefined>>({});
  const [pickForms, setPickForms] = useState<Record<string, PickForm>>({});
  const [panel,setPanel]=useState<'documents'|'tasks'|'reports'|null>(null);
  const [issuing,setIssuing]=useState(false);
  const [receivingId,setReceivingId]=useState('');
  const reportPermission=useHasPermission('stock_transfer:update'),reviewReports=useHasPermission('stock_transfer:approve_variance');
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
        <DetailPageSkeleton compact ariaLabel="Đang tải phiếu chuyển kho…" />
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

  const hasRequirement = (documentId: string) =>
    transfer.internalRequirements.some((row) => row.sourceDocumentId === documentId);
  const missingLines = transfer.lines.filter(
    (line) =>
      Number(transfer.lineProgress?.find((progress) => progress.lineId === line.id)?.dispatchedQtyBase ?? 0) <
      Number(line.approvedQtyBase ?? line.qtyBase),
  );
  const inTransit = (transfer.lineProgress ?? []).some((line) => Number(line.transitQtyBase) > 0);
  // Dispatches that still have goods on the road and can be received now.
  const receivableDispatchIds = (transfer.progress ?? []).filter((row) => row.lines.some((line) => Number(line.remainingQtyBase) > 0)).map((row) => row.dispatchId);
  const hasPostedReceipt = transfer.receipts.some((receipt) => receipt.status === 'POSTED');
  const hasUnresolvedDifference = (transfer.lineProgress ?? []).some(
    (line) => Number(line.unresolvedQtyBase) > 0,
  );
  const hasWrittenOff = (transfer.lineProgress ?? []).some((line) => Number(line.writtenOffQtyBase ?? 0) > 0);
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
      render: (name: string, line) => <div className="space-y-1 whitespace-normal">
        <div className="font-semibold text-text-main">{name}</div>
        {line.lotLabel && <div className="text-sm text-text-secondary">Lô {line.lotLabel}</div>}
        {line.sourceLocations?.length ? <ul aria-label="Vị trí lấy hàng" className="m-0 list-none space-y-1 p-0 text-sm tabular-nums">
          {line.sourceLocations.map(row => <li key={row.sourceBalanceId}>{row.locationCode}, {baseQuantity(row.qtyBase, line)}</li>)}
        </ul> : null}
      </div>,
    },
    {
      title: 'SL yêu cầu',
      dataIndex: 'qtyBase',
      key: 'qtyBase',
      align: 'right',
      render: (val: string, line) => <span className="tabular-nums text-text-main">{baseQuantity(val, line)}</span>,
    },
    {
      title: 'SL duyệt',
      dataIndex: 'approvedQtyBase',
      key: 'approvedQtyBase',
      align: 'right',
      render: (val: string | null, line) => <span className="tabular-nums text-text-main">{baseQuantity(val, line)}</span>,
    },
    {
      title: 'Đã xuất',
      key: 'dispatched',
      align: 'right',
      render: (_val, line) => {
        const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
        return <span className="tabular-nums font-semibold text-text-main">{baseQuantity(progress?.dispatchedQtyBase, line)}</span>;
      },
    },
    ...([
          {
            title: 'Nhận tốt',
            key: 'receivedGood',
            align: 'right' as const,
            render: (_val: unknown, line: TransferLine) => {
              const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
              return (
                <span className="tabular-nums font-medium text-text-main">{baseQuantity(progress?.receivedGoodQtyBase, line)}</span>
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
                <span className="tabular-nums text-text-danger">{baseQuantity(progress?.receivedDamagedQtyBase, line)}</span>
              );
            },
          },
        ]),
    ...(hasWrittenOff
      ? [
          {
            title: 'Hao hụt ghi giảm',
            key: 'writtenOff',
            align: 'right' as const,
            render: (_val: unknown, line: TransferLine) => {
              const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
              return <span className="tabular-nums text-text-danger">{baseQuantity(progress?.writtenOffQtyBase ?? '0', line)}</span>;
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
        return <span className="tabular-nums">{baseQuantity(progress?.transitQtyBase, line)}</span>;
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
              return <span className="tabular-nums font-semibold text-text-main">{baseQuantity(progress?.unresolvedQtyBase, line)}</span>;
            },
          },
        ]
      : []),
  ];

  const draftDispatchesWithoutReq = transfer.dispatches.filter(
    (row) => row.status === 'DRAFT' && !hasRequirement(row.id),
  );
  const draftDispatches = transfer.dispatches.filter((d) => d.status === 'DRAFT');
  const putawayReceipts = transfer.receipts.filter(
    (row) => row.status === 'POSTED' && row.lines.some((l) => l.qualityCode !== 'DAMAGED') && !hasRequirement(row.id),
  );
  const openPickTasks = transfer.tasks.filter(
    (task) => task.status === 'OPEN' && task.taskKind === 'PICK' && canDispatch,
  );
  const destinationAssigned=Boolean(getCurrentUser()?.warehouseIds?.includes(transfer.destinationWarehouseId));
  const openDifferences=(transfer.differences??[]).filter(row=>row.workflowStatus==='OPEN').length;
  const showReports=destinationAssigned && (reportPermission && transfer.status==='APPROVED' || Boolean(transfer.differences?.length)) || reviewReports && destinationAccess && Boolean(transfer.differences?.length);
  // What happens next and who does it, so nobody has to guess from the status chip.
  const nextStep = (() => {
    const source = transfer.sourceWarehouseName, destination = transfer.destinationWarehouseName;
    if (transfer.status === 'PENDING_APPROVAL') return { what: 'Duyệt yêu cầu', who: 'Chủ cửa hàng' };
    if (transfer.status === 'REVISION_REQUIRED') return { what: 'Chỉnh sửa và gửi lại yêu cầu', who: 'Người lập yêu cầu' };
    if (transfer.status !== 'APPROVED') return null;
    if (openDifferences) return { what: 'Quyết định hồ sơ chênh lệch (ghi giảm hao hụt hoặc đối chiếu phiếu nhận)', who: 'Chủ cửa hàng' };
    if (openPickTasks.length || transfer.tasks.some((task) => task.taskKind === 'PICK' && task.status === 'OPEN')) return { what: 'Lấy hàng, đưa ra ô tập kết và bàn giao', who: `Thủ kho ${source}` };
    if (draftDispatchesWithoutReq.length) return { what: 'Tạo nhiệm vụ lấy hàng', who: `Thủ kho ${source}` };
    if (inTransit) return { what: 'Nhận hàng và kiểm đếm', who: `Thủ kho ${destination}` };
    if (putawayReceipts.length || transfer.tasks.some((task) => task.taskKind === 'PUTAWAY' && task.status === 'OPEN')) return { what: 'Cất hàng vào ô đích', who: `Thủ kho ${destination}` };
    if (!transfer.dispatches.length || missingLines.length) return { what: missingLines.length && transfer.dispatches.length ? 'Xuất bù phần còn thiếu hoặc đóng một phần' : 'Lập phiếu xuất', who: `Thủ kho ${source}` };
    return null;
  })();
  const partialReady=transfer.status==='APPROVED'&&(canReceive||canDispatch)&&missingLines.length>0&&!inTransit&&hasPostedReceipt&&!hasUnresolvedDifference&&!draftDispatches.length&&!putawayReceipts.length&&transfer.tasks.every(task=>task.status==='CONFIRMED');

  const combinedDocuments = [
    ...transfer.dispatches.map((doc) => ({ ...doc, docKind: 'DISPATCH' as const })),
    ...transfer.receipts.map((doc) => ({ ...doc, docKind: 'RECEIPT' as const })),
  ];

  const statusAlert = message ? (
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
  ) : null;
  const latestReview = [...(transfer.approvals ?? [])].sort((a, b) => String(b.decidedAt ?? '').localeCompare(String(a.decidedAt ?? '')))[0];
  const reviewBanner = latestReview && ['REVISION_REQUIRED', 'REJECTED'].includes(transfer.status) ? (
    <Alert
      type={transfer.status === 'REJECTED' ? 'error' : 'warning'}
      showIcon
      title={transfer.status === 'REJECTED' ? 'Chủ cửa hàng đã từ chối yêu cầu' : 'Chủ cửa hàng yêu cầu chỉnh sửa trước khi duyệt lại'}
      description={latestReview.reason || 'Không có ghi chú.'}
    />
  ) : null;

  return (
    <PageContainer>
      <MovementDocumentHeader
        kind="transfer"
        title={transfer.documentNo}
        subtitle="Chi tiết đơn chuyển kho. Xem bước cần thực hiện và đối chiếu số lượng."
        backTo="/transfers"
        backLabel="Danh sách đơn"
        status={transfer.status}
        actions={
          <>
            {canUpdate && ['PENDING_APPROVAL', 'REVISION_REQUIRED'].includes(transfer.status) &&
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
            {transfer.status === 'APPROVED' && canReceive && receivableDispatchIds.length > 0 && (
              <Button
                variant="primary"
                leftIcon={<ExportOutlined />}
                className="w-full sm:w-auto"
                onClick={() => setReceivingId(receivableDispatchIds[0])}
              >
                Nhận hàng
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

      {reviewBanner}
      {reviewReports && openDifferences > 0 && (
        <Alert
          type="warning"
          showIcon
          title={`Có ${openDifferences} hồ sơ chênh lệch chờ bạn quyết định`}
          description="Đơn chuyển không thể hoàn tất khi còn hồ sơ chênh lệch mở."
          action={<Button size="sm" variant="outline" onClick={() => setPanel('reports')}>Xem & xử lý</Button>}
        />
      )}

      <div className="flex flex-wrap gap-2">
        <Button htmlType="button" variant="outline" leftIcon={<FileTextOutlined aria-hidden="true" />} onClick={()=>setPanel('documents')}>Đơn phiếu ({combinedDocuments.length})</Button>
        <Button htmlType="button" variant="outline" leftIcon={<ProfileOutlined aria-hidden="true" />} onClick={()=>setPanel('tasks')}>Nhiệm vụ ({transfer.tasks.length})</Button>
        {showReports&&<Button htmlType="button" variant={openDifferences ? 'primary' : 'outline'} leftIcon={<ExclamationCircleOutlined aria-hidden="true" />} onClick={()=>setPanel('reports')}>Chênh lệch{openDifferences ? ` (${openDifferences} chờ xử lý)` : ''}</Button>}
      </div>

      <SectionCard className="mb-0!" title={<h2 className="m-0 text-base font-semibold text-text-main">Thông tin chung</h2>}>
        <dl className="m-0 grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { label: 'Kho nguồn', value: <span className="font-semibold text-text-main">{transfer.sourceWarehouseName}</span> },
          { label: 'Kho đích', value: <span className="font-semibold text-text-brand">{transfer.destinationWarehouseName}</span> },
          { label: 'Lý do chuyển', value: transfer.reason || '—' },
          {
            label: 'Ngày tạo',
            value: transfer.createdAt
              ? new Date(transfer.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
              : '—',
          },
        ].map(item => <div key={item.label} className="min-w-0">
          <dt className="text-sm font-medium text-text-secondary">{item.label}</dt>
          <dd className="m-0 mt-1 wrap-anywhere text-sm font-medium text-text-main">{item.value}</dd>
        </div>)}
        </dl>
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
      </SectionCard>

      {nextStep && <Alert type="info" title={`Bước tiếp theo: ${nextStep.what}`} description={`Người thực hiện: ${nextStep.who}`} />}
      {statusAlert}

      {transfer.status === 'PENDING_APPROVAL' && canApprove && (
        <SectionCard
          className="mb-0! border-brand/25"
          title={<h2 className="m-0 text-base font-semibold text-text-main">Duyệt yêu cầu</h2>}
        >
          <div className="space-y-4">
            <TransferReviewLines transfer={transfer} edits={approvedEdits} onChange={setApprovedEdits} disabled={commandBusy} />
            <div>
              <label htmlFor="transfer-review-reason" className="mb-2 block text-xs font-semibold text-text-main">
                Ghi chú duyệt (không bắt buộc) hoặc lý do từ chối / yêu cầu chỉnh sửa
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
                disabled={Boolean(reviewLinesError(transfer, approvedEdits)) || commandBusy}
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
                        ...(reviewReason.trim() && { reason: reviewReason.trim() }),
                        ...(transfer.lines.some((line) => approvedFor(line, approvedEdits) !== line.qtyBase) && {
                          lines: transfer.lines.map((line) => ({ lineId: line.id, approvedQtyBase: approvedFor(line, approvedEdits) })),
                        }),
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

      <Dialog open={!!receivingId} onClose={() => setReceivingId('')} title="Nhận hàng điều chuyển" width={1100} destroyOnHidden>
        <div className="space-y-4">
          {receivableDispatchIds.length > 1 && (
            <label className="block space-y-2">
              <span className="block text-xs font-semibold text-text-main">Phiếu xuất cần nhận</span>
              <Select aria-label="Phiếu xuất cần nhận" className="w-full" value={receivingId}
                options={receivableDispatchIds.map(dispatchId => ({ value: dispatchId,
                  label: transfer.dispatches.find(doc => doc.id === dispatchId)?.documentNo ?? dispatchId }))}
                onChange={value => setReceivingId(value as string)} />
            </label>
          )}
          {receivingId && <SourceReceiptForm key={receivingId} kind="TRANSFER" id={receivingId}
            onCancel={() => setReceivingId('')}
            onDone={() => { setReceivingId(''); void detail.refetch(); }} />}
        </div>
      </Dialog>
      <Dialog open={panel === 'documents'} onClose={() => { setPanel(null); setIssuing(false); }} title="Đơn phiếu" width={issuing ? 1100 : 640}>
        <div className="space-y-4">
          {statusAlert}
          {transfer.status==='APPROVED'&&canDispatch&&missingLines.length>0&&(issuing
            ? <><TransferIssueForm id={transfer.id} setLocked={() => undefined} onDone={() => setIssuing(false)} />
              <Button htmlType="button" variant="outline" className="w-full sm:w-auto" onClick={()=>setIssuing(false)}>Đóng form tạo phiếu</Button></>
            : <Button htmlType="button" variant="primary" leftIcon={<ExportOutlined aria-hidden="true" />} className="w-full sm:w-auto" onClick={()=>setIssuing(true)}>Tạo phiếu xuất kho</Button>)}
          {!combinedDocuments.length && <EmptyState variant="simple" description="Chưa có phiếu xuất hoặc nhận." />}
          {combinedDocuments.map(document => <SectionCard key={document.id} title={document.documentNo}>
            <div className="mb-3 flex flex-wrap items-center gap-2"><Tag>{document.docKind === 'DISPATCH' ? 'Phiếu xuất' : 'Phiếu nhận'}</Tag><MovementStatus status={document.status} />
              {document.docKind === 'RECEIPT' && <Button htmlType="button" variant="outline" onClick={() => navigate('/receipts/'+encodeURIComponent(document.id)+'?kind=TRANSFER')}>Xem</Button>}</div>
            <ul className="m-0 list-none space-y-2 p-0">{document.lines.map(line => <li key={line.id} className="flex flex-wrap justify-between gap-2 text-sm"><span>{line.productName}</span><strong className="tabular-nums">{baseQuantity(line.qtyBase,line)}{line.qualityCode === 'DAMAGED' ? ', Hàng hỏng' : ''}</strong></li>)}</ul>
          </SectionCard>)}
        </div>
      </Dialog>
      <Dialog open={panel === 'tasks'} onClose={() => {if(!commandBusy)setPanel(null);}} title="Nhiệm vụ" width={640}>
        <div className="space-y-4">
          {statusAlert}
      {transfer.status === 'APPROVED' &&
        canDispatch &&
        draftDispatchesWithoutReq.map((row) => (
          <SectionCard key={row.id} className="mb-0! border-brand/25">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <strong className="text-sm text-text-main">{row.documentNo}</strong>
                <Tag color="default">Chờ lấy hàng</Tag>
              </div>
              <PickerNameInput value={assignees[row.id]} disabled={commandBusy} onChange={(name) => setAssignees({ ...assignees, [row.id]: name })} />
              <Button
                variant="primary"
                disabled={commandBusy}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run(`pick-requirement-${row.id}`, (idempotencyKey) =>
                    requirement({ id: row.id, body: { idempotencyKey, expectedVersion: row.version, ...(assignees[row.id]?.trim() && { pickerName: assignees[row.id]!.trim() }) } }).unwrap(),
                  )
                }
              >
                Tạo nhiệm vụ lấy hàng
              </Button>
            </div>
          </SectionCard>
        ))}

      {transfer.status === 'APPROVED' &&
        openPickTasks.map((task) => (
          <SectionCard key={task.id} className="mb-0! border-brand/25">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-text-main">{task.documentNo}</strong>
                <Tag color="blue">{task.taskKind === 'PICK' ? 'Đưa hàng ra ô tập kết' : 'Cất hàng vào ô đích'}</Tag>
                {task.pickerName && <span className="text-sm text-text-secondary">Người lấy hàng: {task.pickerName}</span>}
              </div>
              {task.taskKind === 'PICK' && (
                <TransferPickConfirm task={task} requestLines={transfer.lines} form={pickForms[task.id] ?? {}} disabled={commandBusy}
                  onChange={(next) => setPickForms({ ...pickForms, [task.id]: next })} />
              )}
              <Button
                variant="primary"
                disabled={commandBusy || (task.taskKind === 'PICK' && Boolean(pickError(task, pickForms[task.id] ?? {})))}
                className="w-full sm:w-auto"
                onClick={() =>
                  void run(`confirm-task-${task.id}`, (idempotencyKey) =>
                    confirm({
                      id: task.id,
                      body: {
                        idempotencyKey,
                        expectedVersion: task.version,
                        ...(task.taskKind === 'PICK' ? pickBody(task, pickForms[task.id] ?? {}) : {}),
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

          {!transfer.tasks.length && !putawayReceipts.length && !draftDispatchesWithoutReq.length && <EmptyState variant="simple" description="Chưa có nhiệm vụ nội bộ." />}
          {transfer.tasks.filter(task => task.taskKind === 'PUTAWAY' || task.status !== 'OPEN').map(task => <SectionCard key={task.id} title={task.documentNo}>
            <div className="flex flex-wrap items-center justify-between gap-3"><Tag>{task.taskKind === 'PUTAWAY' ? 'Cất hàng' : 'Lấy hàng'}</Tag><MovementStatus status={task.status} />
              {task.taskKind === 'PUTAWAY' && canReceive && <Button htmlType="button" variant="primary" onClick={() => navigate('/transfer-tasks/' + encodeURIComponent(task.id))}>{task.status === 'CONFIRMED' ? 'Xem TO' : 'Chọn vị trí đích'}</Button>}</div>
          </SectionCard>)}
          {canReceive && putawayReceipts.map(receipt => <SectionCard key={receipt.id} title={'Cất hàng, ' + receipt.documentNo}>
            <p>Phiếu nhận cũ chưa có TO. Mở cất hàng để hệ thống bổ sung nhiệm vụ, sau đó chọn vị trí đích.</p>
            <Button htmlType="button" variant="primary" onClick={() => navigate('/receipts/' + encodeURIComponent(receipt.id) + '/putaway?version=' + receipt.version + '&requestId=' + encodeURIComponent(transfer.id))}>Mở cất hàng</Button>
          </SectionCard>)}
        </div>
      </Dialog>
      <Dialog open={panel === 'reports'} onClose={() => setPanel(null)} title="Chênh lệch & hao hụt vận chuyển" width={720}>
        <TransferDifferences transfer={transfer} refresh={() => void detail.refetch()} />
      </Dialog>

      {((partialReady) ||
        (canUpdate &&
          transfer.createdBy === getCurrentUser()?.id &&
          ['PENDING_APPROVAL', 'REVISION_REQUIRED', 'APPROVED'].includes(transfer.status) &&
          !transfer.dispatches.length) ||
        (transfer.status === 'APPROVED' && canDispatch && draftDispatches.length > 0)) && (
        <div className="space-y-3">
          {partialReady && (
            <details className="rounded-md border border-status-warning-border bg-status-warning-light p-4">
              <summary className="cursor-pointer text-sm font-semibold text-text-main">
                Dừng chuyển tiếp và hoàn tất theo thực tế
              </summary>
              <div className="space-y-3 pt-3">
                <p className="m-0 text-sm text-text-secondary">
                  Đơn còn thiếu hàng nhưng bạn có thể ngưng các đợt tiếp theo. Hệ thống sẽ giữ lại số đã xuất/đã nhận và ghi lý do phần còn thiếu.
                </p>
                <div>
                  <label className="mb-2 block text-xs font-semibold text-text-main">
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
              <details className="rounded-md border border-status-danger-border bg-status-danger-light p-4">
                <summary className="cursor-pointer text-sm font-semibold text-text-danger">
                  Hủy yêu cầu điều chuyển
                </summary>
                <div className="space-y-3 pt-3">
                  <p className="m-0 text-sm text-text-secondary">
                    Chỉ hủy được yêu cầu chưa phát sinh phiếu xuất. Hãy nhập lý do để lưu lịch sử.
                  </p>
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-text-main">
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
              <details key={'cancel-' + d.id} className="rounded-md border border-status-danger-border bg-bg-card p-4">
                <summary className="cursor-pointer text-sm font-semibold text-text-danger">
                  Hủy phiếu xuất nháp {d.documentNo}
                </summary>
                <div className="space-y-3 pt-3">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-text-main">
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
