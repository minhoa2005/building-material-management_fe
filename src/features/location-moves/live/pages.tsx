import { formatCartons } from '@shared/components/CartonQtyInput';
import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  DragOutlined,
  EditOutlined,
  HistoryOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Dialog,
  Table,
  Tag,
  Timeline,
  type ColumnsType, DetailPageSkeleton, TableSkeleton,
} from '@shared/ui';
import {
  EmptyState,
  MovementDocumentHeader,
  MovementFacts,
  MovementList,
  PageContainer,
  PageHeader,
} from '@shared/components';
import { getCurrentUser, useHasPermission } from '@shared/hooks';
import { useMovementFilters } from '@shared/hooks/useMovementFilters';
import { slotSizeWarning } from '@shared/lib/rackFit';
import { MoveForm } from './MoveForm';
import { MoveActions } from './MoveActions';
import {
  useGetLocationMoveOptionsQuery,
  useGetLiveLocationMovesQuery,
  useGetLiveLocationMoveQuery,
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
        subtitle="Theo dõi và thực hiện chuyển hàng giữa các vị trí kệ/ô trong cùng một kho."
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
  const {name: packagingName} = usePackagingUnit();

  const { id = '' } = useParams();
  const canCreate = useHasPermission('stock_relocation:create');
  const canConfirm = useHasPermission('stock_relocation:confirm');
  const user = getCurrentUser();
  const [actionOpen, setActionOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const { data, isLoading, error, refetch } = useGetLiveLocationMoveQuery(id, {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });

  const isCreator = Boolean(user?.id) && user?.id === data?.createdBy;
  const creator = canCreate && isCreator;
  const active = data?.workflowStatus === 'OPEN' || data?.workflowStatus === 'PARTIAL';

  const {currentData: options} = useGetLocationMoveOptionsQuery(data?.warehouseId,{skip:!active || !canCreate || !data});
  const plannedWarnings = new Set<string>();
  const quantities = new Map<string, number>();
  for (const line of data?.lines ?? []) {
    const key=line.sourceBalanceId+'/'+line.toLocationId;
    quantities.set(key,(quantities.get(key) ?? 0)+Number(line.remainingQtyBase));
  }
  for (const [key,qty] of quantities) {
    const [sourceId,destId]=key.split('/');
    const row=options?.balances.find(b=>b.id===sourceId), slot=options?.locations.find(l=>l.id===destId);
    if (!row || !slot || !active) continue;
    const message=slotSizeWarning(slot,qty,Number(row.piecesPerCarton),row.productDimensions,qty===Number(row.qtyBase)?row.measuredLoad:undefined);
    if (message) plannedWarnings.add(message);
  }

  const lineColumns: ColumnsType<LocationMoveLine> = [
    {
      title: 'STT',
      key: 'index',
      width: 56,
      align: 'right',
      render: (_value, _record, index) => <span className="tabular-nums text-text-secondary">{index + 1}</span>,
    },
    {
      title: 'Sản phẩm / lô',
      key: 'product',
      render: (_value, line) => (
        <div className="min-w-44 space-y-1">
          <div className="font-semibold text-text-main">{line.productName}</div>
          <Tag className="m-0">Lô {line.lot?.manufacturerLot ?? '—'}</Tag>
          {line.packagingState&&<Tag className="m-0">{line.packagingState==='SEALED'?`${packagingName} nguyên`:'Hàng rời'}</Tag>}
        </div>
      ),
    },
    {
      title: 'Vị trí nguồn → Vị trí đích',
      key: 'route',
      render: (_value, line) => (
        <div className="inline-flex flex-wrap items-center gap-2">
          <Tag className="m-0 font-semibold">{line.fromLocationLabel}</Tag>
          <ArrowRightOutlined className="text-xs text-text-secondary" aria-hidden="true" />
          <Tag color="blue" className="m-0 font-semibold">
            {line.toLocationLabel}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Kế hoạch',
      dataIndex: 'plannedQtyBase',
      key: 'plannedQtyBase',
      align: 'right',
      render: (val: string, line) => (
        <span className="font-medium tabular-nums text-text-main">
          {formatCartons(val, line.packagingState === 'LOOSE' ? undefined : line.perCarton, line.baseUnit, packagingName)}
        </span>
      ),
    },
    {
      title: 'Đã chuyển',
      dataIndex: 'actualQtyBase',
      key: 'actualQtyBase',
      align: 'right',
      render: (val: string, line) => (
        <span className="font-semibold tabular-nums text-text-main">
          {formatCartons(val, line.packagingState === 'LOOSE' ? undefined : line.perCarton, line.baseUnit, packagingName)}
        </span>
      ),
    },
    {
      title: data?.workflowStatus === 'CANCELLED' ? 'Đã hủy' : 'Còn lại',
      dataIndex: 'remainingQtyBase',
      key: 'remainingQtyBase',
      align: 'right',
      render: (val: string, line) =>
        val === '0' && data?.workflowStatus !== 'CANCELLED' ? (
          <Tag color="success" className="m-0">
            Đã đủ
          </Tag>
        ) : (
          <span
            className={`tabular-nums ${
              data?.workflowStatus === 'CANCELLED' ? 'text-text-secondary' : 'font-bold text-text-main'
            }`}
          >
            {formatCartons(val, line.packagingState === 'LOOSE' ? undefined : line.perCarton, line.baseUnit, packagingName)}
          </span>
        ),
    },
  ];

  return (
    <PageContainer>
      {isLoading && <TableSkeleton ariaLabel="Đang tải đơn chuyển vị trí…" />}
      {error && <Alert type="error" showIcon title={errorMessage(error)} />}

      {data && (
        <div className="flex flex-col gap-6">
          <MovementDocumentHeader
            kind="move"
            title={data.documentNo}
            status={data.workflowStatus}
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              to="/location-moves"
              variant="outline"
              leftIcon={<ArrowLeftOutlined aria-hidden="true" />}
              className="w-full sm:w-auto"
            >
              Danh sách đơn
            </Button>
            <Button
              variant="outline"
              leftIcon={<HistoryOutlined aria-hidden="true" />}
              className="w-full sm:ml-auto sm:w-auto"
              onClick={() => setHistoryOpen(true)}
            >
              Lịch sử chuyển hàng
            </Button>
            {creator && data.workflowStatus === 'OPEN' && (
              <Button
                to={'/location-moves/' + data.id + '/edit'}
                variant="outline"
                leftIcon={<EditOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
              >
                Cập nhật đơn
              </Button>
            )}
            {isCreator && active && (canCreate || canConfirm) && (
              <Button
                variant="primary"
                leftIcon={<CheckCircleOutlined aria-hidden="true" />}
                className="w-full sm:w-auto"
                onClick={() => setActionOpen(true)}
              >
                Xác nhận số lượng chuyển
              </Button>
            )}
          </div>

          <MovementFacts
            items={[
              { label: 'Kho thực hiện', value: data.warehouseName },
              { label: 'Ngày tạo', value: formatDateTime(data.createdAt) },
              { label: 'Lý do chuyển', value: data.reason || '—' },
              ...(data.cancelReason ? [{ label: 'Lý do hủy phần còn lại', value: data.cancelReason }] : []),
            ]}
          >
            <div className="mt-5 border-t border-border-divider pt-5">
              <h3 className="m-0 mb-3 text-sm font-semibold text-text-main">Hàng hóa chuyển vị trí</h3>
              {!actionOpen && [...plannedWarnings].map(message=><Alert className="mb-3" key={message} type="warning" showIcon title={message} description="Tính theo số lượng còn phải chuyển. Thủ kho có thể xác nhận theo thực tế khi ghi chuyển." />)}
              <Table<LocationMoveLine>
                rowKey="id"
                columns={lineColumns}
                dataSource={data.lines}
                pagination={false}
                scroll={{ x: 'max-content' }}
                locale={{ emptyText: <EmptyState variant="simple" description="Không có dòng hàng." /> }}
              />
            </div>
          </MovementFacts>

          {isCreator && active && (canCreate || canConfirm) && (
            <MoveActions
              key={data.id}
              doc={data}
              open={actionOpen}
              onClose={() => setActionOpen(false)}
              canConfirm={canConfirm}
              canCancel={canCreate}
              onDone={() => void refetch()}
            />
          )}

          <Dialog
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
            destroyOnHidden
            width={640}
            className="max-w-[calc(100vw-24px)]"
            icon={<HistoryOutlined aria-hidden="true" />}
            title={`Lịch sử lần chuyển, ${data.documentNo}`}
            footer={
              <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-3 sm:flex-row sm:justify-end">
                <Button variant="outline" className="w-full sm:w-auto" onClick={() => setHistoryOpen(false)}>
                  Đóng
                </Button>
              </div>
            }
          >
            <div className="max-h-[60vh] overflow-y-auto py-2 pr-1">
              {data.postings.length === 0 ? (
                <EmptyState variant="simple" description="Chưa có lần xác nhận chuyển nào." />
              ) : (
                <Timeline
                  items={data.postings.map((posting) => ({
                    key: posting.id,
                    color: 'green',
                    content: (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                          <span className="font-semibold text-text-main">Đã chuyển {posting.movements.length} dòng</span>
                          <span className="tabular-nums">{formatDateTime(posting.postedAt)}</span>
                          {posting.performedByName && (
                            <>
                              <span>{posting.performedByName}</span>
                            </>
                          )}
                        </div>
                        <div className="space-y-1">
                          {posting.movements.map((movement, index) => {
                            const line = data.lines.find((row) => row.id === movement.lineId);
                            return (
                              <div
                                key={index}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-bg-surface/70 px-3 py-2 text-sm"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-medium text-text-main">{line?.productName}</span>
                                  <Tag className="m-0">Lô {line?.lot?.manufacturerLot ?? '—'}</Tag>
                                  {line?.packagingState&&<Tag className="m-0">{line.packagingState==='SEALED'?`${packagingName} nguyên`:'Hàng rời'}</Tag>}
                                  <span className="text-xs text-text-secondary">
                                    {line?.fromLocationLabel} → {line?.toLocationLabel}
                                  </span>
                                </div>
                                <span className="font-semibold tabular-nums text-status-success">
                                  +{movement.qtyBase} {line?.baseUnit}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ),
                  }))}
                />
              )}
            </div>
          </Dialog>
        </div>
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
            : 'Chọn kho, vị trí nguồn → vị trí đích và chọn số lượng gạch cần chuyển.'
        }
        backTo={backTo}
        backLabel={id ? 'Chi tiết đơn' : 'Danh sách đơn'}
        status={data?.workflowStatus}
      />

      {id && detail.isFetching && !data ? (
        <DetailPageSkeleton compact ariaLabel="Đang tải đơn…" />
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
                { label: 'Kho thực hiện', value: data.warehouseName },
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
