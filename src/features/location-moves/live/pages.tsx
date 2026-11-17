import { ExcelDocumentExportButton, ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DragOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Dialog,
  Input,
  Table,
  Tag,
  Timeline,
  type ColumnsType,
} from '@shared/ui';
import {
  EmptyState,
  Loader,
  MovementDocumentHeader,
  MovementFacts,
  MovementList,
  PageContainer,
  PageHeader,
  SectionCard,
} from '@shared/components';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { MoveForm } from './MoveForm';
import {
  useGetLiveLocationMovesQuery,
  useGetLiveLocationMoveQuery,
  useConfirmLiveLocationMoveMutation,
  useCancelLiveLocationMoveMutation,
  type LocationMoveLine,
} from './api';

const formatDateTime = (value?: string) =>
  value ? new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '—';

const errorMessage = (error: unknown) => {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = error.data;
    if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
      return data.message;
    }
  }
  return 'Không thực hiện được. Hãy kiểm tra dữ liệu và thử lại.';
};

export function LiveLocationMovesListPage() {
  const canCreate = useHasPermission('stock_relocation:create');
  const controls = useMovementFilters();
  const list = useGetLiveLocationMovesQuery(controls.query, { skip: controls.invalidDates });

  return (
    <PageContainer>
      <PageHeader
        title="Chuyển vị trí trong kho"
        subtitle="Theo dõi đơn chuyển hàng giữa các vị trí trong cùng kho."
        icon={<DragOutlined />}
        breadcrumbItems={['Chuyển vị trí']}
        extra={
          canCreate ? (
            <Button to="/location-moves/create" variant="primary" leftIcon={<PlusOutlined />} className="w-full sm:w-auto">
              Tạo đơn chuyển vị trí
            </Button>
          ) : undefined
        }
      />
      <ExcelExportButton url="/location-movements" title="Chuyen vi tri" params={controls.query} disabled={controls.invalidDates || list.isFetching || !!list.error} />

      <MovementList
        mode="move"
        controls={controls}
        data={list.data}
        rows={(list.currentData?.items ?? []).map((item) => ({
          id: item.id,
          documentNo: item.documentNo,
          warehouse: item.warehouseName,
          status: item.workflowStatus,
          createdAt: item.createdAt,
        }))}
        loading={list.isFetching && !list.currentData}
        refreshing={list.isFetching}
        error={list.error ? errorMessage(list.error) : undefined}
        onRefresh={() => void list.refetch()}
      />
    </PageContainer>
  );
}

export function LiveLocationMoveDetailPage() {
  const { id = '' } = useParams();
  const canCreate = useHasPermission('stock_relocation:create');
  const canConfirm = useHasPermission('stock_relocation:confirm');
  const user = getCurrentUser();
  const { data, isLoading, error, refetch } = useGetLiveLocationMoveQuery(id, {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirm, confirmState] = useConfirmLiveLocationMoveMutation();
  const [cancel, cancelState] = useCancelLiveLocationMoveMutation();
  const confirmKey = useRef<string | null>(null);
  const cancelKey = useRef<string | null>(null);

  const creator = canCreate && Boolean(user?.id) && user?.id === data?.createdBy;
  const active = data?.workflowStatus === 'OPEN';

  const submitConfirmation = async () => {
    if (!data) return;
    const lines = data.lines.map((line) => ({ lineId: line.id, actualQtyBase: line.plannedQtyBase }));
    confirmKey.current ??= crypto.randomUUID();
    try {
      await confirm({
        id: data.id,
        body: { expectedVersion: data.version, idempotencyKey: confirmKey.current, lines },
      }).unwrap();
      confirmKey.current = null;
      setActionError('');
      refetch();
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };

  const submitCancellation = async () => {
    if (!data || !cancelReason.trim()) {
      setActionError('Nhập lý do hủy.');
      return;
    }
    cancelKey.current ??= crypto.randomUUID();
    try {
      await cancel({
        id: data.id,
        body: { expectedVersion: data.version, idempotencyKey: cancelKey.current, reason: cancelReason.trim() },
      }).unwrap();
      cancelKey.current = null;
      setCancelling(false);
      setCancelReason('');
      setActionError('');
      refetch();
    } catch (cause) {
      setActionError(errorMessage(cause));
    }
  };

  const lineColumns: ColumnsType<LocationMoveLine> = [
    {
      title: 'STT',
      key: 'index',
      width: 60,
      align: 'right',
      render: (_value, _record, index) => <span className="tabular-nums text-text-secondary">{index + 1}</span>,
    },
    {
      title: 'Sản phẩm / lô',
      key: 'product',
      render: (_value, line) => (
        <div className="min-w-44">
          <div className="font-medium text-text-main">{line.productName}</div>
          <div className="text-xs text-text-secondary">Lô {line.lot?.manufacturerLot ?? '—'}</div>
        </div>
      ),
    },
    {
      title: 'Vị trí nguồn → Vị trí đích',
      key: 'route',
      render: (_value, line) => (
        <div className="inline-flex flex-wrap items-center gap-1.5">
          <Tag>{line.fromLocationLabel}</Tag>
          <ArrowRightOutlined className="text-xs text-text-muted" aria-hidden="true" />
          <Tag color="blue">{line.toLocationLabel}</Tag>
        </div>
      ),
    },
    {
      title: 'Kế hoạch',
      dataIndex: 'plannedQtyBase',
      key: 'plannedQtyBase',
      align: 'right',
      render: (val: string) => <span className="font-medium tabular-nums">{val}</span>,
    },
    {
      title: 'Đã chuyển',
      dataIndex: 'actualQtyBase',
      key: 'actualQtyBase',
      align: 'right',
      render: (val: string) => <span className="font-semibold tabular-nums text-status-success">{val}</span>,
    },
    {
      title: 'Còn lại',
      dataIndex: 'remainingQtyBase',
      key: 'remainingQtyBase',
      align: 'right',
      render: (val: string) => <span className="tabular-nums text-text-secondary">{val}</span>,
    },
  ];

  return (
    <PageContainer>
      {isLoading && <Loader text="Đang tải đơn chuyển vị trí…" />}
      {error && <Alert type="error" showIcon title={errorMessage(error)} />}

      {data && !error && (
        <>
          <MovementDocumentHeader
            kind="move"
            title={data.documentNo}
            subtitle="Chi tiết đơn chuyển vị trí · Theo dõi hàng hóa và lịch sử thực hiện."
            backTo="/location-moves"
            backLabel="Danh sách đơn"
            status={data.workflowStatus}
            actions={
              <>
                <Button variant="outline" leftIcon={<ReloadOutlined />} onClick={() => void refetch()} className="w-full sm:w-auto">
                  Làm mới
                </Button>
                {creator && active && (
                  <Button
                    to={'/location-moves/' + data.id + '/edit'}
                    variant="primary"
                    leftIcon={<EditOutlined />}
                    className="w-full sm:w-auto"
                  >
                    Cập nhật đơn
                  </Button>
                )}
                <ExcelDocumentExportButton document={data} title={data.documentNo} />
              </>
            }
          />

          <MovementFacts
            items={[
              { label: 'Kho thực hiện', value: data.warehouseName },
              { label: 'Ngày tạo', value: formatDateTime(data.createdAt) },
              { label: 'Phiên bản', value: <span className="tabular-nums">{data.version}</span> },
              { label: 'Số dòng hàng', value: <span className="tabular-nums">{data.lines.length}</span> },
              { label: 'Lý do chuyển', value: data.reason || '—' },
            ]}
          />

          {creator && active && (
            <SectionCard className="mb-0! border-border-brand-soft bg-brand-50">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <h2 className="m-0 text-base font-semibold text-text-main">Thực hiện đơn chuyển vị trí</h2>
                  <p className="m-0 text-sm text-text-secondary">
                    Kiểm tra hàng hóa và vị trí trước khi xác nhận. Xác nhận sẽ cập nhật tồn kho ngay lập tức.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {canConfirm && (
                    <Button
                      variant="primary"
                      loading={confirmState.isLoading}
                      disabled={confirmState.isLoading}
                      leftIcon={<CheckCircleOutlined />}
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setCancelling(false);
                        setActionError('');
                        void submitConfirmation();
                      }}
                    >
                      Xác nhận thực chuyển
                    </Button>
                  )}
                  <Button
                    variant="danger-outline"
                    leftIcon={<CloseCircleOutlined />}
                    className="w-full sm:w-auto"
                    onClick={() => {
                      setCancelling(true);
                      setActionError('');
                    }}
                  >
                    Hủy đơn chưa chuyển
                  </Button>
                </div>
              </div>
            </SectionCard>
          )}

          {actionError && <Alert type="error" showIcon title={actionError} />}

          <SectionCard
            className="mb-0!"
            title={<h2 className="m-0 text-base font-semibold text-text-main">Hàng hóa chuyển vị trí</h2>}
          >
            <Table<LocationMoveLine>
              rowKey="id"
              columns={lineColumns}
              dataSource={data.lines}
              pagination={false}
              scroll={{ x: 'max-content' }}
              locale={{ emptyText: <EmptyState variant="simple" description="Không có dòng hàng." /> }}
            />
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard
              className="mb-0!"
              title={<h2 className="m-0 text-base font-semibold text-text-main">Lịch sử lệnh</h2>}
            >
              {data.operations.length === 0 ? (
                <EmptyState variant="simple" description="Chưa có lịch sử thao tác." />
              ) : (
                <Timeline
                  items={data.operations.map((operation) => ({
                    key: operation.id,
                    content: (
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-text-main">
                          {operation.operation} · phiên bản {operation.documentVersion}
                        </div>
                        <div className="text-xs tabular-nums text-text-secondary">
                          {formatDateTime(operation.performedAt)}
                        </div>
                        {operation.reason && (
                          <div className="text-xs text-text-secondary">Lý do: {operation.reason}</div>
                        )}
                      </div>
                    ),
                  }))}
                />
              )}
            </SectionCard>

            <SectionCard
              className="mb-0!"
              title={<h2 className="m-0 text-base font-semibold text-text-main">Lịch sử cập nhật tồn</h2>}
            >
              {data.postings.length === 0 ? (
                <EmptyState variant="simple" description="Chưa có bút toán cập nhật tồn." />
              ) : (
                <Timeline
                  items={data.postings.map((posting) => ({
                    key: posting.id,
                    color: 'green',
                    content: (
                      <div className="space-y-0.5">
                        <div className="text-sm font-medium text-text-main">
                          {posting.operation} · {posting.movements.length} dòng
                        </div>
                        <div className="text-xs tabular-nums text-text-secondary">
                          {formatDateTime(posting.postedAt)}
                        </div>
                      </div>
                    ),
                  }))}
                />
              )}
            </SectionCard>
          </div>

          <Dialog
            open={cancelling}
            onClose={() => setCancelling(false)}
            title="Hủy lệnh chưa chuyển"
            icon={<CloseCircleOutlined />}
            footer={
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => setCancelling(false)} className="w-full sm:w-auto">
                  Đóng
                </Button>
                <Button
                  variant="danger"
                  loading={cancelState.isLoading}
                  disabled={cancelState.isLoading}
                  onClick={submitCancellation}
                  className="w-full sm:w-auto"
                >
                  Xác nhận hủy
                </Button>
              </div>
            }
          >
            <div className="space-y-3 py-2">
              <p className="m-0 text-sm text-text-secondary">
                Hủy lệnh chuyển vị trí sẽ giữ lại hồ sơ để tra cứu và không làm thay đổi tồn kho.
              </p>
              <div>
                <label htmlFor="cancel-move-reason" className="mb-1.5 block text-xs font-semibold text-text-main">
                  Lý do hủy <span className="text-text-danger">*</span>
                </label>
                <Input.TextArea
                  id="cancel-move-reason"
                  rows={3}
                  value={cancelReason}
                  maxLength={2000}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder="Nhập lý do hủy lệnh…"
                />
              </div>
              {actionError && <Alert type="error" showIcon title={actionError} />}
            </div>
          </Dialog>
        </>
      )}
    </PageContainer>
  );
}

export function LiveLocationMoveEditorPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const canCreate = useHasPermission('stock_relocation:create');
  const user = getCurrentUser();
  const detail = useGetLiveLocationMoveQuery(id ?? '', { skip: !id, refetchOnMountOrArgChange: true });
  const data = detail.currentData;
  const backTo = id ? '/location-moves/' + id : '/location-moves';
  const editable = !id || (data?.workflowStatus === 'OPEN' && data.createdBy === user?.id);
  const prefill = id ? undefined : {
    warehouseId: search.get('warehouseId') ?? '',
    fromLocationId: search.get('fromLocationId') ?? '',
    balanceIds: search.get('balanceIds')?.split(',').filter(Boolean) ?? [],
    reason: search.get('reason') ?? '',
  };

  return (
    <PageContainer>
      <MovementDocumentHeader
        kind="move"
        title={id ? 'Cập nhật đơn chuyển vị trí' : 'Tạo đơn chuyển vị trí'}
        subtitle={
          id
            ? 'Chỉnh sửa hàng hóa và vị trí trước khi xác nhận thực chuyển.'
            : 'Chọn kho, vị trí nguồn, vị trí đích và hàng hóa cần chuyển.'
        }
        backTo={backTo}
        backLabel={id ? 'Chi tiết đơn' : 'Danh sách đơn'}
        status={data?.workflowStatus}
      />

      {id && detail.isFetching && !data ? (
        <Loader text="Đang tải đơn…" />
      ) : detail.error ? (
        <Alert type="error" showIcon title={errorMessage(detail.error)} />
      ) : !canCreate || !editable ? (
        <Alert type="error" showIcon title="Đơn không còn được phép cập nhật hoặc bạn không có quyền thực hiện." />
      ) : (
        <>
          {data && (
            <MovementFacts
              items={[
                { label: 'Mã đơn', value: data.documentNo },
                { label: 'Kho', value: data.warehouseName },
                { label: 'Phiên bản đang sửa', value: <span className="tabular-nums">{data.version}</span> },
              ]}
            />
          )}
          <MoveForm
            key={id ?? search.toString()}
            initial={data}
            prefill={prefill}
            onClose={() => navigate(backTo)}
            onDone={(savedId) => navigate('/location-moves/' + savedId, { replace: true })}
          />
        </>
      )}
    </PageContainer>
  );
}
