import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Input, PageHeader, Select, Table, Tag } from '@shared/ui';
import {
  usePurchaseReceiptsQuery,
  useTransferReceiptsQuery,
  type ReceivingDocument,
} from '@features/purchase-orders/api/receivingApi';
import { TransferReceiptWorkspace } from '../transfer/TransferReceiptWorkspace';

function getReceiptStatusTag(status: string): {
  label: string;
  color: 'success' | 'warning' | 'error' | 'default';
} {
  switch (status) {
    case 'DRAFT':
      return { label: 'Bản nháp', color: 'warning' };
    case 'POSTED':
      return { label: 'Đã nhập kho', color: 'success' };
    case 'CANCELLED':
      return { label: 'Đã hủy', color: 'error' };
    default:
      return { label: status, color: 'default' };
  }
}

function getReceiptPutawayProgress(receipt: ReceivingDocument): {
  label: string;
  color: 'success' | 'processing' | 'warning' | 'default';
  needsPutaway: boolean;
} {
  if (receipt.workflowStatus !== 'POSTED') {
    return { label: '—', color: 'default', needsPutaway: false };
  }
  const lines = receipt.lines ?? [];
  if (lines.length === 0) {
    return { label: 'Chờ xếp kệ', color: 'warning', needsPutaway: true };
  }

  let hasPutawayMetadata = false;
  let totalReceived = 0;
  let totalPlaced = 0;
  let totalClaimed = 0;

  for (const line of lines) {
    const qty = Number(line.putaway?.receivedQtyBase ?? line.qtyBase ?? 0);
    totalReceived += Number.isFinite(qty) ? qty : 0;
    if (line.putaway) {
      hasPutawayMetadata = true;
      const placed = Number(line.putaway.placedQtyBase ?? 0);
      const claimed = Number(line.putaway.claimedQtyBase ?? 0);
      totalPlaced += Number.isFinite(placed) ? placed : 0;
      totalClaimed += Number.isFinite(claimed) ? claimed : 0;
    }
  }

  if (!hasPutawayMetadata) {
    return { label: 'Chờ xếp kệ', color: 'warning', needsPutaway: true };
  }

  if (totalReceived > 0 && totalPlaced >= totalReceived) {
    return { label: 'Đã xếp xong', color: 'success', needsPutaway: false };
  }

  if (totalPlaced > 0 || totalClaimed > 0) {
    return { label: 'Đang xếp kệ', color: 'processing', needsPutaway: true };
  }

  return { label: 'Chờ xếp kệ', color: 'warning', needsPutaway: true };
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_TABS: Array<{ key: string | undefined; label: string }> = [
  { key: undefined, label: 'Tất cả' },
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'POSTED', label: 'Đã nhập kho' },
  { key: 'CANCELLED', label: 'Đã hủy' },
];

export function ReceiptsListPage() {
  const [searchParams] = useSearchParams();
  const transferId = searchParams.get('transferId');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState('');

  const query = usePurchaseReceiptsQuery({ page, status });
  const transferQuery = useTransferReceiptsQuery({ page, status });
  const rawItems = [...(query.data?.data.items ?? []), ...(transferQuery.data?.data.items ?? [])];
  const total = (query.data?.data.total ?? 0) + (transferQuery.data?.data.total ?? 0);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return rawItems;
    return rawItems.filter((item) => {
      const docMatch = item.documentNo?.toLowerCase().includes(q);
      const delivererMatch = item.header?.delivererName?.toLowerCase().includes(q);
      const refMatch = item.header?.deliveryReference?.toLowerCase().includes(q);
      const lineMatch = item.lines?.some((line) =>
        line.productNameSnapshot?.toLowerCase().includes(q)
      );
      return Boolean(docMatch || delivererMatch || refMatch || lineMatch);
    });
  }, [rawItems, searchTerm]);

  if (transferId) return <TransferReceiptWorkspace transferId={transferId} dispatchId={searchParams.get('dispatchId') ?? undefined} />;

  const columns = [
    {
      title: 'Mã phiếu nhập',
      key: 'documentNo',
      render: (_: unknown, record: ReceivingDocument) => (
        <span className="font-mono font-semibold text-slate-900">{record.documentNo}</span>
      ),
    },
    {
      title: 'Ngày lập',
      key: 'createdAt',
      render: (_: unknown, record: ReceivingDocument) => (
        <span className="tabular-nums text-slate-700">
          {formatDateTime(record.createdAt ?? record.header?.arrivedAt)}
        </span>
      ),
    },
    {
      title: 'Người giao hàng',
      key: 'delivererName',
      render: (_: unknown, record: ReceivingDocument) => (
        <span className="text-slate-800">{record.header?.delivererName || '—'}</span>
      ),
    },
    {
      title: 'Số phiếu giao',
      key: 'deliveryReference',
      render: (_: unknown, record: ReceivingDocument) => (
        <span className="font-mono text-slate-700">
          {record.header?.deliveryReference || '—'}
        </span>
      ),
    },
    {
      title: 'Số mặt hàng',
      key: 'lineCount',
      align: 'right' as const,
      render: (_: unknown, record: ReceivingDocument) => (
        <span className="tabular-nums font-medium text-slate-800">
          {record.lines?.length ?? 0}
        </span>
      ),
    },
    {
      title: 'Tổng lượng nhập',
      key: 'totalQtyBase',
      align: 'right' as const,
      render: (_: unknown, record: ReceivingDocument) => {
        const sum = (record.lines ?? []).reduce((acc, line) => {
          const val = Number(line.qtyBase ?? 0);
          return acc + (Number.isFinite(val) ? val : 0);
        }, 0);
        return <span className="tabular-nums font-semibold text-slate-900">{sum}</span>;
      },
    },
    {
      title: 'Tiến độ xếp kệ',
      key: 'putawayProgress',
      render: (_: unknown, record: ReceivingDocument) => {
        const prog = getReceiptPutawayProgress(record);
        if (prog.label === '—') {
          return <span className="text-slate-400">—</span>;
        }
        return <Tag color={prog.color}>{prog.label}</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      key: 'workflowStatus',
      render: (_: unknown, record: ReceivingDocument) => {
        const st = getReceiptStatusTag(record.workflowStatus);
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      align: 'right' as const,
      render: (_: unknown, record: ReceivingDocument) => {
        const prog = getReceiptPutawayProgress(record);
        return (
          <div className="inline-flex items-center justify-end gap-2">
            {record.kind === 'TRANSFER' ? <Button size="small" type="primary" to={`/receipts?transferId=${encodeURIComponent(record.transferId ?? '')}&dispatchId=${encodeURIComponent(record.dispatchId ?? '')}`}>Mở kiểm nhận</Button> : record.workflowStatus === 'POSTED' && prog.needsPutaway && (
              <Button
                size="small"
                type="primary"
                to={`/receipts/${record._id}?tab=putaway`}
              >
                Xếp kệ
              </Button>
            )}
            {record.kind === 'TRANSFER' ? <Button size="small" to={`/transfers/${record.transferId ?? ''}`}>Xem đơn chuyển kho</Button> : <Button size="small" to={`/receipts/${record._id}`}>Xem phiếu nhập</Button>}
          </div>
        );
      },
    },
  ];

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <div className="p-6 space-y-4">
      <PageHeader
        title="Phiếu nhập kho"
        extra={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => void query.refetch()}
              loading={query.isFetching}
            >
              Làm mới
            </Button>
            <Button type="primary" to="/purchase-orders">
              Tiếp nhận hàng từ đơn mua
            </Button>
          </div>
        }
      />

      <div className="border border-slate-200 bg-white">
        {/* Toolbar lọc & tìm kiếm */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {STATUS_TABS.map((tab) => {
                const active = status === tab.key;
                return (
                  <button
                    key={tab.key ?? 'ALL'}
                    type="button"
                    onClick={() => {
                      setStatus(tab.key);
                      setPage(1);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Select
              aria-label="Trạng thái phiếu nhập"
              className="w-48"
              allowClear
              placeholder="Tất cả trạng thái"
              value={status}
              onChange={(value: string | undefined) => {
                setStatus(value);
                setPage(1);
              }}
              options={[
                { value: 'DRAFT', label: 'Bản nháp' },
                { value: 'POSTED', label: 'Đã nhập kho' },
                { value: 'CANCELLED', label: 'Đã hủy' },
              ]}
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="w-72">
              <Input
                placeholder="Tìm mã phiếu, người giao, mặt hàng..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            {(status !== undefined || searchTerm.trim() !== '') && (
              <Button
                size="small"
                onClick={() => {
                  setStatus(undefined);
                  setSearchTerm('');
                  setPage(1);
                }}
              >
                Xóa lọc
              </Button>
            )}
          </div>
        </div>

        {/* Nội dung danh sách */}
        {query.error ? (
          <div className="p-4">
            <Alert
              type="error"
              message="Không tải được phiếu nhập mua"
              action={<Button onClick={() => void query.refetch()}>Thử lại</Button>}
            />
          </div>
        ) : (
          <>
            <Table
              dataSource={filteredItems}
              columns={columns}
              rowKey="_id"
              loading={query.isLoading}
              pagination={false}
              locale={{ emptyText: 'Chưa có phiếu nhập kho phù hợp.' }}
            />

            {/* Thanh phân trang */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
              <span className="tabular-nums">
                Tổng cộng <strong className="text-slate-900">{total}</strong> phiếu nhập kho
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  disabled={page === 1 || query.isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trang trước
                </Button>
                <span className="px-2 font-medium tabular-nums text-slate-800">
                  Trang {page} / {totalPages}
                </span>
                <Button
                  size="small"
                  disabled={page * 10 >= total || query.isFetching}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
