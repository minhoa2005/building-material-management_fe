import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Tag,
  Button,
  EmptyState,
  type ColumnsType,
} from '@shared/ui';
import {
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SyncOutlined,
  CloseCircleOutlined,
  CarOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  StopOutlined,
} from '@ant-design/icons';
import type { IssueRequest, IssueRequestStatus } from '@features/issue-requests/issueRequestTypes';
import { formatCurrency } from '@shared/lib/format';
import { ISSUE_REQUEST_CURRENCY } from '@features/issue-requests/issueRequestTypes';

const formatNumber = (val: number | undefined | null) =>
  (val ?? 0).toLocaleString('vi-VN');

interface IssueRequestsTableProps {
  isWarehouse: boolean;
  isSales: boolean;
  data: IssueRequest[];
  onClaimPicking: (id: string) => void;
  onOpenCancelDialog: (req: IssueRequest) => void;
}

export const IssueRequestsTable: React.FC<IssueRequestsTableProps> = React.memo(({
  isWarehouse,
  isSales,
  data,
  onClaimPicking,
  onOpenCancelDialog,
}) => {
  const navigate = useNavigate();
  const today = new Date().toISOString().substring(0, 10);

  // Status Badge Helper
  const renderStatusBadge = (status: IssueRequestStatus) => {
    switch (status) {
      case 'draft':
        return (
          <Tag className="border border-slate-200 bg-slate-100 text-slate-700 text-xs font-medium">
            Bản nháp
          </Tag>
        );
      case 'pending':
        return (
          <Tag className="border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold">
            <ClockCircleOutlined className="mr-1" />
            Chờ xuất kho
          </Tag>
        );
      case 'picking':
        return (
          <Tag className="border border-blue-200 bg-blue-50 text-blue-800 text-xs font-medium">
            <SyncOutlined spin className="mr-1" />
            Đang soạn hàng
          </Tag>
        );
      case 'dispatched':
        return (
          <Tag className="border border-purple-200 bg-purple-50 text-purple-800 text-xs font-medium">
            <CarOutlined className="mr-1" />
            Đã xuất kho
          </Tag>
        );
      case 'delivered':
        return (
          <Tag className="border border-green-200 bg-green-50 text-green-800 text-xs font-medium">
            <CheckCircleOutlined className="mr-1" />
            Đã giao
          </Tag>
        );
      case 'cancelled':
        return (
          <Tag className="border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
            <CloseCircleOutlined className="mr-1" />
            Đã huỷ
          </Tag>
        );
      default:
        return <Tag>{status}</Tag>;
    }
  };

  // Helper check overdue
  const isOverdue = (date: string, status: IssueRequestStatus) => {
    if (['dispatched', 'delivered', 'cancelled'].includes(status)) return false;
    return date < today;
  };

  // Expanded Row Render: detailed items and delivery info
  const renderExpandedRow = (record: IssueRequest) => {
    return (
      <div className="space-y-4 rounded-xl border border-border-divider bg-bg-card/70 p-4 text-xs">
        {/* Header row in expansion */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="rounded-lg border border-border-divider bg-white p-2.5">
            <span className="text-[11px] font-medium text-text-muted">Phương thức nhận:</span>
            <p className="mt-0.5 font-semibold text-text-main">
              {record.deliveryMethod === 'delivery'
                ? 'Xe công ty giao tận nơi'
                : 'Khách hàng tự lấy tại kho'}
            </p>
          </div>
          <div className="rounded-lg border border-border-divider bg-white p-2.5">
            <span className="text-[11px] font-medium text-text-muted">Địa chỉ nhận hàng:</span>
            <p className="mt-0.5 font-semibold text-text-main">
              {record.deliveryAddress || 'Nhận tại kho'}
            </p>
          </div>
          <div className="rounded-lg border border-border-divider bg-white p-2.5">
            <span className="text-[11px] font-medium text-text-muted">Tổng tải trọng:</span>
            <p className="mt-0.5 font-semibold text-text-main">
              {formatNumber(record.totalWeightKg)} kg (~{(record.totalWeightKg / 1000).toFixed(2)} tấn)
            </p>
          </div>
          <div className="rounded-lg border border-border-divider bg-white p-2.5">
            <span className="text-[11px] font-medium text-text-muted">Tổng giá trị đơn:</span>
            <p className="mt-0.5 font-semibold text-brand">
              {formatCurrency(record.totalAmount, ISSUE_REQUEST_CURRENCY)}
            </p>
          </div>
        </div>

        {/* Notes & Special messages */}
        {record.notes && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-xs text-amber-900">
            <strong>Ghi chú giao hàng:</strong> {record.notes}
          </div>
        )}

        {record.returnToSalesReason && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
            <strong>Kho trả về Sales:</strong> {record.returnToSalesReason}
          </div>
        )}

        {record.cancelReason && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
            <strong>Lý do huỷ phiếu:</strong> {record.cancelReason}
          </div>
        )}

        {/* Items Table */}
        <div className="overflow-hidden rounded-lg border border-border-divider bg-white">
          <div className="border-b border-border-divider bg-slate-50 px-3 py-2 text-xs font-semibold text-text-main">
            Danh sách {record.items.length} mặt hàng gạch ốp lát yêu cầu xuất
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-divider bg-slate-100/60 text-[11px] font-semibold text-text-muted">
                <tr>
                  <th className="py-2 px-3">Mã SKU</th>
                  <th className="py-2 px-3">Tên sản phẩm gạch</th>
                  <th className="py-2 px-3">Thương hiệu</th>
                  <th className="py-2 px-3 text-right">Số hộp</th>
                  <th className="py-2 px-3 text-right">Diện tích (m²)</th>
                  <th className="py-2 px-3 text-right">Khối lượng</th>
                  <th className="py-2 px-3 text-right">Đơn giá</th>
                  <th className="py-2 px-3 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-divider">
                {record.items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/50">
                    <td className="py-2 px-3 font-mono font-medium text-brand">
                      {it.productSku}
                    </td>
                    <td className="py-2 px-3 font-medium text-text-main">
                      {it.productName}
                    </td>
                    <td className="py-2 px-3 text-text-secondary">
                      {it.brand}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-text-main">
                      {formatNumber(it.issueQtyBoxes)} hộp
                    </td>
                    <td className="py-2 px-3 text-right text-text-main">
                      {formatNumber(it.actualSqm)} m²
                    </td>
                    <td className="py-2 px-3 text-right text-text-muted">
                      {formatNumber(it.weightKg)} kg
                    </td>
                    <td className="py-2 px-3 text-right text-text-secondary">
                      {formatCurrency(it.unitPrice, ISSUE_REQUEST_CURRENCY)}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-text-main">
                      {formatCurrency(it.totalAmount, ISSUE_REQUEST_CURRENCY)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer info */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted pt-1">
          <div>
            Người lập: <span className="font-semibold text-text-main">{record.createdBy}</span> lúc{' '}
            {record.createdAt}
          </div>
          <div>
            Thủ kho phụ trách:{' '}
            <span className="font-semibold text-text-main">
              {record.pickerName || 'Chưa phân công'}
            </span>
          </div>
        </div>
      </div>
    );
  };

  // Columns for Sales / Owner: Exactly 7 columns
  const salesColumns: ColumnsType<IssueRequest> = [
    {
      title: 'Mã yêu cầu',
      key: 'code',
      width: 150,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            type="ghost"
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/issue-requests/${r.id}`)}
            className="h-auto! p-0! font-mono text-xs font-bold text-brand hover:underline cursor-pointer"
          >
            {r.code}
          </Button>
          {r.priority === 'urgent' && (
            <div>
              <Tag className="border border-amber-300 bg-amber-50 text-[10px] font-bold text-amber-800">
                GẤP
              </Tag>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ngày yêu cầu',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
      render: (val: string) => (
        <span className="text-xs text-text-secondary">{val?.substring(0, 16)}</span>
      ),
    },
    {
      title: 'Khách hàng',
      key: 'customer',
      width: 190,
      render: (_, r) => (
        <div className="text-xs">
          <div className="font-semibold text-text-main">{r.customerName}</div>
          <div className="text-text-muted">{r.customerPhone}</div>
        </div>
      ),
    },
    {
      title: 'Kho xuất',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 170,
      render: (val: string) => (
        <span className="text-xs font-medium text-text-secondary">{val}</span>
      ),
    },
    {
      title: 'Quy mô hàng',
      key: 'quantity',
      width: 180,
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-text-main">
            {r.items.length} mặt hàng · {formatNumber(r.totalBoxes)} hộp
          </div>
          <div className="text-text-muted">
            {formatNumber(r.totalSqm)} m² ({formatNumber(r.totalWeightKg)} kg)
          </div>
        </div>
      ),
    },
    {
      title: 'Hẹn giao',
      key: 'deliveryDate',
      width: 150,
      render: (_, r) => {
        const overdue = isOverdue(r.deliveryDate, r.status);
        return (
          <div className="space-y-1 text-xs">
            <span
              className={`font-medium ${
                overdue ? 'text-amber-700 font-bold' : 'text-text-secondary'
              }`}
            >
              {r.deliveryDate}
            </span>
            {overdue && (
              <div>
                <Tag className="border border-amber-300 bg-amber-50 text-[10px] font-bold text-amber-800">
                  <ExclamationCircleOutlined className="mr-0.5" />
                  Quá hạn
                </Tag>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Trạng thái & Thao tác',
      key: 'statusAndActions',
      width: 190,
      render: (_, r) => (
        <div className="flex flex-col gap-1.5 text-xs">
          <div>{renderStatusBadge(r.status)}</div>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <Button
              type="ghost"
              variant="ghost"
              size="sm"
              onClick={() => navigate(`/issue-requests/${r.id}`)}
              className="h-6! px-2! text-xs text-brand hover:bg-bg-brand-soft!"
            >
              <EyeOutlined className="text-xs" />
              Xem
            </Button>

            {isSales && r.status === 'draft' && (
              <Button
                type="ghost"
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/issue-requests/${r.id}`)}
                className="h-6! px-2! text-xs text-text-main hover:bg-slate-100!"
              >
                <EditOutlined className="text-xs" />
                Sửa
              </Button>
            )}

            {isSales && (r.status === 'draft' || r.status === 'pending') && (
              <Button
                type="ghost"
                variant="ghost"
                size="sm"
                aria-label={`Huỷ yêu cầu ${r.code}`}
                onClick={() => onOpenCancelDialog(r)}
                className="h-6! px-2! text-xs text-status-danger hover:bg-red-50!"
              >
                <StopOutlined className="text-xs" />
                Huỷ
              </Button>
            )}
          </div>
        </div>
      ),
    },
  ];

  // Columns for Warehouse (M-N33): Exactly 7 columns
  const warehouseColumns: ColumnsType<IssueRequest> = [
    {
      title: 'Mã yêu cầu',
      key: 'code',
      width: 150,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            type="ghost"
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/issue-requests/${r.id}`)}
            className="h-auto! p-0! font-mono text-xs font-bold text-brand hover:underline cursor-pointer"
          >
            {r.code}
          </Button>
          {r.priority === 'urgent' && (
            <div>
              <Tag className="border border-amber-300 bg-amber-50 text-[10px] font-bold text-amber-800">
                GẤP
              </Tag>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Hẹn giao hàng',
      key: 'deliveryDate',
      width: 140,
      render: (_, r) => {
        const overdue = isOverdue(r.deliveryDate, r.status);
        return (
          <div className="space-y-1 text-xs">
            <span
              className={`font-medium ${
                overdue ? 'text-amber-700 font-bold' : 'text-text-main'
              }`}
            >
              {r.deliveryDate}
            </span>
            {overdue && (
              <div>
                <Tag className="border border-amber-300 bg-amber-50 text-[10px] font-bold text-amber-800">
                  <ExclamationCircleOutlined className="mr-0.5" />
                  Quá hạn
                </Tag>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Khách & Địa chỉ nhận',
      key: 'customer',
      width: 200,
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-text-main">{r.customerName}</div>
          <div className="text-text-muted line-clamp-1">{r.deliveryAddress}</div>
        </div>
      ),
    },
    {
      title: 'Quy mô hàng xuất',
      key: 'scale',
      width: 190,
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <div className="font-semibold text-text-main">
            {r.items.length} SKU · {formatNumber(r.totalBoxes)} hộp
          </div>
          <div className="text-text-muted">
            {formatNumber(r.totalSqm)} m² ({formatNumber(r.totalWeightKg)} kg)
          </div>
        </div>
      ),
    },
    {
      title: 'Chỉ định lô gạch',
      key: 'lotPolicy',
      width: 160,
      render: (_, r) => {
        const allowsMultiLot = r.items.some((it) => it.acceptMultiLot);
        return (
          <div className="text-xs">
            {allowsMultiLot ? (
              <span className="inline-flex items-center text-text-secondary">
                Cho phép gộp lô
              </span>
            ) : (
              <Tag className="border-0 bg-slate-100 text-[11px] font-medium text-slate-800">
                Đúng lô chỉ định
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Trạng thái & Người soạn',
      key: 'status',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1 text-xs">
          <div>{renderStatusBadge(r.status)}</div>
          {r.pickerName && (
            <div className="text-[11px] text-text-muted">
              Soạn bởi: <span className="font-medium text-text-main">{r.pickerName}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Thao tác kho',
      key: 'actions',
      width: 180,
      render: (_, r) => (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {r.status === 'pending' && (
            <Button
              type="primary"
              variant="primary"
              size="sm"
              onClick={() => onClaimPicking(r.id)}
              className="h-7! px-2.5! text-xs font-semibold"
            >
              Nhận soạn hàng
            </Button>
          )}

          {r.status === 'picking' && (
            <Button
              type="primary"
              variant="primary"
              size="sm"
              onClick={() => navigate(`/issue-requests/${r.id}/picking`)}
              className="h-7! px-2.5! text-xs font-semibold bg-blue-700! border-blue-700!"
            >
              Soạn hàng
            </Button>
          )}

          <Button
            type="ghost"
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/issue-requests/${r.id}`)}
            className="h-7! px-2! text-xs text-brand hover:bg-bg-brand-soft!"
          >
            Chi tiết
          </Button>
        </div>
      ),
    },
  ];

  const columns = isWarehouse ? warehouseColumns : salesColumns;

  return (
    <div className="w-full min-w-0 rounded-xl border border-border-divider bg-bg-card shadow-sm overflow-hidden">
      <Table<IssueRequest>
        rowKey="id"
        columns={columns}
        dataSource={data}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) => `${range[0]}-${range[1]} của ${total} yêu cầu xuất`,
          size: 'small',
        }}
        expandable={{
          expandedRowRender: renderExpandedRow,
          rowExpandable: () => true,
        }}
        locale={{
          emptyText: (
            <EmptyState
              description="Chưa có yêu cầu xuất kho nào"
              action={
                isSales ? (
                  <Button
                    variant="primary"
                    onClick={() => navigate('/issue-requests/create')}
                    className="flex items-center gap-1.5 text-xs font-semibold mx-auto mt-2"
                  >
                    <PlusOutlined className="text-xs" />
                    Tạo yêu cầu xuất mới
                  </Button>
                ) : undefined
              }
            />
          ),
        }}
        className="w-full"
      />
    </div>
  );
});

IssueRequestsTable.displayName = 'IssueRequestsTable';

