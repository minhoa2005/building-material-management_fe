import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  EditOutlined,
  CarOutlined,
  ImportOutlined,
  InboxOutlined,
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
  type ColumnsType, DetailPageSkeleton, notification,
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
import { formatDayVi } from '@shared/lib/format';
import { addDecimal, compareDecimal } from '@shared/lib/decimal';
import { TransferIssueForm } from './TransferIssueForm';
import { SourceReceiptForm } from '@features/receipts/create/SourceReceiptForm';
import { TransferDifferences } from './TransferDifferences';
import { packText, stackedQuantity } from './quantityDisplay';
import { CancelDispatchDialog } from './CancelDispatchDialog';
import { PutawayDialog } from './PutawayDialog';
import { HandoverDialog } from './HandoverDialog';
import { TransferHandoverInfo } from './TransferHandoverInfo';
import { TransferListDecision, type ListDecision } from './TransferListDecision';
import { ApprovalQtyCell, approvedFor, lineBaseUnit, reviewLinesError, type ApprovedQuantities } from './TransferReviewLines';
import {
  type TransferDetail,
  type TransferLine,
  useLiveTransfersQuery,
  useLiveTransferQuery,
  useTransferOptionsQuery,
  useReviewTransferMutation,
  useCreateRequirementMutation,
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

// Every quantity on this page is shown in base units, with the entered pack unit in brackets (e.g. 120 Viên (10 Hộp)).
const baseQuantity = (value: string | null | undefined, line: TransferLine) => {
  if (value == null) return '—';
  const base = `${value} ${line.baseUnit || (line.baseUnitsPerUnit === '1' && line.enteredUnit) || 'đơn vị gốc'}`;
  const per = Number(line.baseUnitsPerUnit);
  if (!line.enteredUnit || !Number.isFinite(per) || per <= 1) return base;
  const packs = Number(value) / per;
  return Number.isFinite(packs) ? `${base} (${Number(packs.toFixed(2))} ${line.enteredUnit})` : base;
};

const dispatchPath = (id: string) => '/goods-issues/' + encodeURIComponent(id) + '?kind=TRANSFER';

const isInTransit = (transfer: TransferDetail) => (transfer.lineProgress ?? []).some((line) => Number(line.transitQtyBase) > 0);

function getTransferStep(transfer: TransferDetail): { current: number; status: 'process' | 'finish' | 'error' } {
  if (transfer.status === 'REJECTED' || transfer.status === 'CANCELLED') {
    return { current: 1, status: 'error' };
  }
  if (transfer.status === 'COMPLETED') {
    return { current: 5, status: 'finish' };
  }
  if (transfer.status === 'PENDING_APPROVAL' || transfer.status === 'REVISION_REQUIRED') {
    return { current: 1, status: 'process' };
  }
  if (transfer.receipts.some((r) => r.status === 'POSTED')) {
    return { current: 4, status: 'process' };
  }
  // After the handover the source step is ticked and the goods are on the road (30/11/2026).
  if (isInTransit(transfer)) {
    return { current: 3, status: 'process' };
  }
  return { current: 2, status: 'process' };
}

export function TransferFlowPage() {
  const {name: packagingName} = usePackagingUnit();

  const navigate = useNavigate();
  const { id } = useParams();
  const canCreate = useHasPermission('stock_transfer:create');
  const canUpdate = useHasPermission('stock_transfer:update');
  const canApprove = useHasPermission('stock_transfer:approve');
  const canReviewRequest = (status: string, createdBy: string) =>
    status === 'PENDING_APPROVAL' && canApprove && createdBy !== user?.id;
  const user = getCurrentUser();
  const owner = user?.role === 'owner' && canApprove;
  const [listAction, setListAction] = useState<{id:string; decision:ListDecision} | null>(null);
  const dispatchPermission = useHasPermission('stock_transfer:dispatch');
  const receivePermission = useHasPermission('stock_transfer:receive');

  const detail = useLiveTransferQuery(id ?? '', { skip: !id });
  const controls = useMovementFilters();
  const list = useLiveTransfersQuery({
    ...controls.query,
    status: controls.query.status === 'REJECTED' ? 'REJECTED,CANCELLED' : controls.query.status,
  }, { skip: Boolean(id) || controls.invalidDates });
  const catalogue = useTransferOptionsQuery(undefined);

  const sourceAccess = !id || Boolean(catalogue.data?.sourceWarehouseIds.includes(detail.data?.sourceWarehouseId ?? ''));
  const destinationAccess = Boolean(
    catalogue.data?.sourceWarehouseIds.includes(detail.data?.destinationWarehouseId ?? ''),
  );
  const canDispatch = dispatchPermission && sourceAccess;
  const canReceive = receivePermission && destinationAccess;


  const [review] = useReviewTransferMutation();
  const [requirement] = useCreateRequirementMutation();
  const [closePartial] = useClosePartialTransferMutation();
  const [cancelTransfer] = useCancelTransferMutation();

  const [puttingAway, setPuttingAway] = useState(false);
  const [handingOver, setHandingOver] = useState(false);
  const [handoverTaskId, setHandoverTaskId] = useState('');
  const [cancellingDispatch, setCancellingDispatch] = useState<{ id: string; documentNo: string; version: number } | null>(null);
  const pendingCommand = useRef<{ operation: string; execute: () => Promise<{ id: string }> } | null>(null);
  const busyRef = useRef(false);
  const [commandBusy, setCommandBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [approveTried, setApproveTried] = useState(false);
  const [approvedEdits, setApprovedEdits] = useState<ApprovedQuantities>({});
  const [panel,setPanel]=useState<'documents'|'tasks'|'reports'|null>(null);
  const [issuing,setIssuing]=useState(false);
  const [receivingId,setReceivingId]=useState('');
  const reportPermission=useHasPermission('stock_transfer:update'),reviewReports=useHasPermission('stock_transfer:approve_variance');
  const [partialCloseReason, setPartialCloseReason] = useState('');
  const [cancelRequestReason, setCancelRequestReason] = useState('');
  const [cancelRequestOpen, setCancelRequestOpen] = useState(false);
  const [cancelRequestError, setCancelRequestError] = useState('');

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
      return true;
    } catch (error) {
      const status = (error as { status?: number | string })?.status;
      if (typeof status === 'number' && status < 500) {
        pendingCommand.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }
      setMessage(errorText(error));
      return false;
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
        <MovementList
          mode="transfer"
          controls={controls}
          data={list.data}
          rows={(list.currentData?.items ?? []).map((item) => ({
            id: item.id,
            documentNo: item.documentNo,
            warehouse: item.sourceWarehouseName,
            destination: item.destinationWarehouseName,
            status: item.status === 'CANCELLED' ? 'REJECTED' : item.status,
            createdAt: item.createdAt,
            products: item.products,
            actions: <>
              {canReviewRequest(item.status, item.createdBy) && <>
                <Button variant="primary" size="sm" onClick={()=>setListAction({id:item.id,decision:'APPROVE'})}>Duyệt</Button>
                <Button variant="outline" size="sm" onClick={()=>setListAction({id:item.id,decision:'REJECT'})}>Từ chối</Button>
              </>}
              {!item.hasDispatch && (owner || (canUpdate && user?.id === item.createdBy)) &&
                ['PENDING_APPROVAL','REVISION_REQUIRED','APPROVED'].includes(item.status) && <>
                  {(owner || item.status !== 'APPROVED') && <Button size="sm" variant="outline" to={'/transfers/'+encodeURIComponent(item.id)+'/edit'}>Cập nhật</Button>}
                  {!canReviewRequest(item.status, item.createdBy) && <Button size="sm" variant="outline" onClick={()=>setListAction({id:item.id,decision:'CANCEL'})}>Hủy yêu cầu</Button>}
                </>}
            </>,
          }))}
          loading={list.isFetching && !list.currentData}
          refreshing={list.isFetching}
          error={list.error ? errorText(list.error) : undefined}
          onRefresh={() => void list.refetch()}
        />
        {listAction && <TransferListDecision key={listAction.id+listAction.decision} {...listAction} onClose={()=>setListAction(null)}/>}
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
  const inTransit = isInTransit(transfer);
  // Dispatches that still have goods on the road and can be received now.
  const receivableDispatchIds = (transfer.progress ?? []).filter((row) => row.lines.some((line) => Number(line.remainingQtyBase) > 0)).map((row) => row.dispatchId);
  const hasPostedReceipt = transfer.receipts.some((receipt) => receipt.status === 'POSTED');
  const hasUnresolvedDifference = (transfer.lineProgress ?? []).some(
    (line) => Number(line.unresolvedQtyBase) > 0,
  );
  const hasWrittenOff = (transfer.lineProgress ?? []).some((line) => Number(line.writtenOffQtyBase ?? 0) > 0);
  const stepInfo = getTransferStep(transfer);
  // The owner reviews in the item table itself: approved quantities in "SL duyệt", Duyệt / Từ chối under it (30/11/2026).
  const reviewing = canReviewRequest(transfer.status, transfer.createdBy);
  const approvalError = approveTried ? reviewLinesError(transfer, approvedEdits) : '';
  const approve = () => {
    setApproveTried(true);
    if (reviewLinesError(transfer, approvedEdits)) return;
    void run('review', (idempotencyKey) =>
      review({
        id: transfer.id,
        body: {
          idempotencyKey,
          expectedVersion: transfer.version,
          decision: 'APPROVE',
          ...(transfer.lines.some((line) => approvedFor(line, approvedEdits) !== line.qtyBase) && {
            lines: transfer.lines.map((line) => ({ lineId: line.id, approvedQtyBase: approvedFor(line, approvedEdits) })),
          }),
        },
      }).unwrap(),
    );
  };
  // Bottom-right actions of the item card (30/11/2026): cancelling the request and creating a dispatch live here.
  const canCancelRequest = (owner || (canUpdate && transfer.createdBy === user?.id)) &&
    ['PENDING_APPROVAL', 'REVISION_REQUIRED', 'APPROVED'].includes(transfer.status) && !transfer.dispatches.some(doc=>doc.status !== 'CANCELLED');
  // The button stays while some approved quantity is not yet on a dispatch. Draft dispatches count too (they already reserve the goods),
  // so it hides once every approved line is fully issued, and returns after a cancelled draft or a short pick.
  const issuedBase = (line: TransferLine) => {
    const onDispatches = transfer.dispatches
      .filter((doc) => doc.status !== 'CANCELLED')
      .flatMap((doc) => doc.lines)
      .filter((row) => row.requestLineId === line.id)
      .reduce((sum, row) => addDecimal(sum, row.qtyBase), '0');
    const posted = transfer.lineProgress?.find((progress) => progress.lineId === line.id)?.dispatchedQtyBase ?? '0';
    return compareDecimal(onDispatches, posted) >= 0 ? onDispatches : posted;
  };
  const fullyIssued = transfer.lines.every((line) => compareDecimal(issuedBase(line), line.approvedQtyBase ?? line.qtyBase) >= 0);
  const canCreateDispatch = transfer.status === 'APPROVED' && canDispatch && !fullyIssued;
  const cancelRequest = async () => {
    if (!cancelRequestReason.trim()) { setCancelRequestError('Nhập lý do hủy yêu cầu.'); return; }
    setCancelRequestError('');
    const done = await run('cancel-request', (key) =>
      cancelTransfer({ id: transfer.id, body: { idempotencyKey: key, expectedVersion: transfer.version, reason: cancelRequestReason.trim() } }).unwrap(),
    );
    if (done) { setCancelRequestOpen(false); setCancelRequestReason(''); }
  };
  const reject = async () => {
    if (!rejectReason.trim()) { setRejectError('Nhập lý do từ chối.'); return; }
    setRejectError('');
    const done = await run('review', (idempotencyKey) =>
      review({ id: transfer.id, body: { idempotencyKey, expectedVersion: transfer.version, decision: 'REJECT', reason: rejectReason.trim() } }).unwrap(),
    );
    if (done) { setRejectOpen(false); setRejectReason(''); }
  };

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
      // The amount as requested (e.g. 30 Hộp) leads; the base quantity sits underneath (30/11/2026).
      render: (val: string, line) => {
        const packed = line.enteredUnit && line.enteredQty && line.enteredUnit !== lineBaseUnit(line);
        return (
          <div className="tabular-nums">
            <div className="text-text-main">{packed ? `${line.enteredQty} ${line.enteredUnit}` : `${val} ${lineBaseUnit(line)}`}</div>
            {packed && <div className="text-xs text-text-secondary">{`${val} ${lineBaseUnit(line)}`}</div>}
          </div>
        );
      },
    },
    {
      title: 'SL duyệt',
      dataIndex: 'approvedQtyBase',
      key: 'approvedQtyBase',
      align: 'right',
      render: (val: string | null, line) => reviewing
        ? <ApprovalQtyCell transfer={transfer} line={line} edits={approvedEdits} onChange={setApprovedEdits} disabled={commandBusy}
            invalid={approveTried && !approvedFor(line, approvedEdits)} />
        : stackedQuantity(val, line, 'tabular-nums text-text-main', undefined, packagingName),
    },
    {
      title: 'Đã xuất',
      key: 'dispatched',
      align: 'right',
      render: (_val, line) => {
        const progress = transfer.lineProgress?.find((p) => p.lineId === line.id);
        return stackedQuantity(progress?.dispatchedQtyBase, line, 'tabular-nums font-semibold text-text-main', undefined, packagingName);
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
                stackedQuantity(progress?.receivedGoodQtyBase, line, 'tabular-nums font-medium text-text-main', undefined, packagingName)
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
                stackedQuantity(progress?.receivedDamagedQtyBase, line, 'tabular-nums text-text-danger', undefined, packagingName)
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
              return stackedQuantity(progress?.writtenOffQtyBase ?? '0', line, 'tabular-nums text-text-danger', undefined, packagingName);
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
        return stackedQuantity(progress?.transitQtyBase, line, 'tabular-nums', undefined, packagingName);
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
              return stackedQuantity(progress?.unresolvedQtyBase, line, 'tabular-nums font-semibold text-text-main', undefined, packagingName);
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
  // 30/11/2026: an open pick task can be handed over from the detail page's bottom-right "Bàn giao" button.
  const canHandover = transfer.status === 'APPROVED' && openPickTasks.length > 0;
  const destinationAssigned=Boolean(getCurrentUser()?.warehouseIds?.includes(transfer.destinationWarehouseId));
  // 30/11/2026: "Nhận hàng" sits with the other actions at the bottom right of the lines card.
  const canOpenReceipt = transfer.status === 'APPROVED' && canReceive && destinationAssigned && receivableDispatchIds.length > 0;
  // 30/11/2026: open putaway tasks are confirmed from a bottom-right "Cất hàng" button and dialog.
  const openPutawayTasks = transfer.status === 'APPROVED' && canReceive && destinationAssigned
    ? transfer.tasks.filter((task) => task.taskKind === 'PUTAWAY' && (task.status === 'OPEN' || task.status === 'PARTIAL')) : [];
  const canPutaway = openPutawayTasks.length > 0;
  const openDifferences=(transfer.differences??[]).filter(row=>row.workflowStatus==='OPEN').length;
  const showReports=destinationAssigned && (reportPermission && transfer.status==='APPROVED' || Boolean(transfer.differences?.length)) || reviewReports && destinationAccess && Boolean(transfer.differences?.length);
  const partialReady=transfer.status==='APPROVED'&&(canReceive||canDispatch)&&missingLines.length>0&&!inTransit&&hasPostedReceipt&&!hasUnresolvedDifference&&!draftDispatches.length&&!putawayReceipts.length&&transfer.tasks.every(task=>task.status==='CONFIRMED');

  // Dispatch and receipt lines are shown in cartons like the request; their pack size comes from the request line (30/11/2026).
  const dispatchLineRequest = new Map(transfer.dispatches.flatMap((doc) => doc.lines.map((line) => [line.id, line.requestLineId])));
  const requestLineOf = (line: TransferLine) => {
    const requestLineId = line.requestLineId ?? (line.dispatchLineId ? dispatchLineRequest.get(line.dispatchLineId) : undefined);
    return transfer.lines.find((row) => row.id === requestLineId) ?? transfer.lines.find((row) => row.productId === line.productId && row.lotId === line.lotId) ?? line;
  };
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
        status={transfer.status !== 'APPROVED' ? transfer.status : inTransit ? 'IN_TRANSIT' : hasPostedReceipt ? 'RECEIVED' : transfer.status}
        actions={
          <>
            {canCancelRequest && (owner || transfer.status !== 'APPROVED') && (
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
            { title: 'Đang vận chuyển' },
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
          ...(transfer.neededOn ? [{ label: 'Cần hàng trước', value: formatDayVi(transfer.neededOn) }] : []),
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
          <TransferHandoverInfo dispatches={transfer.dispatches} />
          {(reviewing || canCancelRequest || canCreateDispatch || canHandover || canOpenReceipt || canPutaway) && (
            <div className="mt-4 space-y-3">
              {approvalError && <Alert type="warning" showIcon title={approvalError} />}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {canCancelRequest && !reviewing && (
                  <Button
                    variant="danger-outline"
                    disabled={commandBusy}
                    leftIcon={<CloseCircleOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => { setCancelRequestError(''); setMessage(''); setCancelRequestOpen(true); }}
                  >
                    Hủy yêu cầu
                  </Button>
                )}
                {canCreateDispatch && (
                  <Button
                    variant="primary"
                    disabled={commandBusy}
                    leftIcon={<ExportOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => setIssuing(true)}
                  >
                    Tạo phiếu xuất kho
                  </Button>
                )}
                {canHandover && (
                  <Button
                    variant="primary"
                    disabled={commandBusy}
                    leftIcon={<CarOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => { setMessage(''); setHandoverTaskId(''); setHandingOver(true); }}
                  >
                    Bàn giao
                  </Button>
                )}
                {canOpenReceipt && (
                  <Button
                    variant="primary"
                    leftIcon={<ImportOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => setReceivingId(receivableDispatchIds[0])}
                  >
                    Nhận hàng
                  </Button>
                )}
                {canPutaway && (
                  <Button
                    variant="primary"
                    leftIcon={<InboxOutlined aria-hidden="true" />}
                    className="w-full sm:w-auto"
                    onClick={() => setPuttingAway(true)}
                  >
                    Cất hàng
                  </Button>
                )}
                {reviewing && <><Button
                  variant="danger-outline"
                  disabled={commandBusy}
                  leftIcon={<CloseCircleOutlined aria-hidden="true" />}
                  className="w-full sm:w-auto"
                  onClick={() => { setRejectError(''); setMessage(''); setRejectOpen(true); }}
                >
                  Từ chối
                </Button>
                <Button
                  variant="primary"
                  loading={commandBusy}
                  disabled={commandBusy}
                  leftIcon={<CheckCircleOutlined aria-hidden="true" />}
                  className="w-full sm:w-auto"
                  onClick={approve}
                >
                  Duyệt
                </Button></>}
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      <Dialog
        open={rejectOpen}
        onClose={() => { if (!commandBusy) setRejectOpen(false); }}
        title={`Từ chối yêu cầu ${transfer.documentNo}?`}
        icon={<CloseCircleOutlined aria-hidden="true" />}
        destroyOnHidden
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={commandBusy} onClick={() => setRejectOpen(false)}>Hủy</Button>
            <Button variant="danger" loading={commandBusy} onClick={() => void reject()}>Từ chối</Button>
          </div>
        )}
      >
        <div className="space-y-3 pt-3">
          <p className="m-0 text-sm text-text-secondary">Yêu cầu sẽ bị từ chối và không xuất hàng. Người lập yêu cầu sẽ thấy lý do này.</p>
          <label htmlFor="transfer-reject-reason" className="block text-xs font-semibold text-text-main">
            Lý do từ chối <span className="text-text-danger">*</span>
          </label>
          <Input.TextArea
            id="transfer-reject-reason"
            rows={3}
            value={rejectReason}
            maxLength={2000}
            disabled={commandBusy}
            status={rejectError ? 'error' : undefined}
            onChange={(event) => { setRejectReason(event.target.value); setRejectError(''); }}
            placeholder="Nhập lý do từ chối…"
          />
          {rejectError && <p role="alert" className="m-0 text-sm font-medium text-text-danger">{rejectError}</p>}
          {rejectOpen && message && message !== 'Đã lưu thay đổi.' && <Alert type="error" title={message} />}
        </div>
      </Dialog>

      {statusAlert}

      <Dialog open={issuing} onClose={() => setIssuing(false)} title={`Tạo phiếu xuất kho, ${transfer.documentNo}`} icon={<ExportOutlined aria-hidden="true" />} width={1100} destroyOnHidden>
        {issuing && <TransferIssueForm id={transfer.id} setLocked={() => undefined} onDone={() => { setIssuing(false); void detail.refetch(); }} />}
      </Dialog>
      <Dialog
        open={cancelRequestOpen}
        onClose={() => { if (!commandBusy) setCancelRequestOpen(false); }}
        title={`Hủy yêu cầu ${transfer.documentNo}?`}
        icon={<CloseCircleOutlined aria-hidden="true" />}
        destroyOnHidden
        footer={(
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={commandBusy} onClick={() => setCancelRequestOpen(false)}>Đóng</Button>
            <Button variant="danger" loading={commandBusy} onClick={() => void cancelRequest()}>Hủy yêu cầu</Button>
          </div>
        )}
      >
        <div className="space-y-3 pt-3">
          <p className="m-0 text-sm text-text-secondary">Chỉ hủy được yêu cầu chưa phát sinh phiếu xuất. Lý do được lưu vào lịch sử của đơn.</p>
          <label htmlFor="transfer-cancel-reason" className="block text-xs font-semibold text-text-main">
            Lý do hủy <span className="text-text-danger">*</span>
          </label>
          <Input.TextArea
            id="transfer-cancel-reason"
            rows={3}
            value={cancelRequestReason}
            maxLength={2000}
            disabled={commandBusy}
            status={cancelRequestError ? 'error' : undefined}
            onChange={(event) => { setCancelRequestReason(event.target.value); setCancelRequestError(''); }}
            placeholder="Nhập lý do hủy yêu cầu…"
          />
          {cancelRequestError && <p role="alert" className="m-0 text-sm font-medium text-text-danger">{cancelRequestError}</p>}
          {cancelRequestOpen && message && message !== 'Đã lưu thay đổi.' && <Alert type="error" title={message} />}
        </div>
      </Dialog>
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
      <Dialog open={panel === 'documents'} onClose={() => setPanel(null)} title="Đơn phiếu" width={640}>
        <div className="space-y-4">
          {statusAlert}
          {!combinedDocuments.length && <EmptyState variant="simple" description="Chưa có phiếu xuất hoặc nhận." />}
          {combinedDocuments.map(document => <SectionCard key={document.id}
            title={document.docKind === 'DISPATCH' ? <Button variant="link" className="px-0 text-base font-semibold" to={dispatchPath(document.id)}>{document.documentNo}</Button> : document.documentNo}>
            <div className="mb-3 flex flex-wrap items-center gap-2"><Tag>{document.docKind === 'DISPATCH' ? 'Phiếu xuất' : 'Phiếu nhận'}</Tag><MovementStatus status={document.status} />
              {document.docKind === 'RECEIPT' && <Button htmlType="button" variant="outline" onClick={() => navigate('/receipts/'+encodeURIComponent(document.id)+'?kind=TRANSFER')}>Xem</Button>}
              {/* 30/11/2026: a draft dispatch is cancelled here (or on its detail page under Phiếu xuất kho). */}
              {document.docKind === 'DISPATCH' && document.status === 'DRAFT' && transfer.status === 'APPROVED' && canDispatch && (
                <Button htmlType="button" variant="danger-outline" className="ml-auto" disabled={commandBusy} leftIcon={<CloseCircleOutlined aria-hidden="true" />}
                  onClick={() => setCancellingDispatch(document)}>Hủy đơn</Button>
              )}</div>
            <ul className="m-0 list-none space-y-2 p-0">{document.lines.map(line => <li key={line.id} className="flex flex-wrap justify-between gap-2 text-sm"><span>{line.productName}</span><strong className="tabular-nums">{packText(line.qtyBase, requestLineOf(line), undefined, packagingName)}{line.qualityCode === 'DAMAGED' ? ', Hàng hỏng' : ''}</strong></li>)}</ul>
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
        openPickTasks.map((task) => (
          <SectionCard key={task.id} className="mb-0! border-brand/25">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-text-main">{task.documentNo}</strong>
                <Tag color="blue">{task.taskKind === 'PICK' ? 'Đưa hàng ra ô tập kết' : 'Cất hàng vào ô đích'}</Tag>
                {task.pickerName && <span className="text-sm text-text-secondary">Người lấy hàng: {task.pickerName}</span>}
              </div>
              <Button
                variant="primary"
                disabled={commandBusy}
                leftIcon={<CarOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() => { setMessage(''); setPanel(null); setHandoverTaskId(task.id); setHandingOver(true); }}
              >
                Bàn giao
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
      <PutawayDialog tasks={openPutawayTasks} open={puttingAway} onClose={() => setPuttingAway(false)}
        onDone={() => { setPuttingAway(false); setMessage(''); notification.success({ message: 'Đã cất hàng', placement: 'topRight' }); void detail.refetch(); }} />
      <HandoverDialog tasks={openPickTasks} requestLines={transfer.lines} taskId={handoverTaskId} open={handingOver} onClose={() => { setHandingOver(false); setHandoverTaskId(''); }}
        onDone={() => { setHandingOver(false); setHandoverTaskId(''); setMessage(''); notification.success({ message: 'Đã bàn giao hàng', placement: 'topRight' }); void detail.refetch(); }} />
      <CancelDispatchDialog dispatch={cancellingDispatch} onClose={() => setCancellingDispatch(null)}
        onDone={() => { setCancellingDispatch(null); setMessage(''); notification.success({ message: 'Đã hủy phiếu xuất nháp', placement: 'topRight' }); void detail.refetch(); }} />
      <Dialog open={panel === 'reports'} onClose={() => setPanel(null)} title="Chênh lệch & hao hụt vận chuyển" width={720}>
        <TransferDifferences transfer={transfer} refresh={() => void detail.refetch()} />
      </Dialog>

      {partialReady && (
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

        </div>
      )}
    </PageContainer>
  );
}
