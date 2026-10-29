import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Table, Tag } from '@shared/ui';
import {
  CheckCircleOutlined,
  EditOutlined,
  EyeOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_STATUS_META,
  type CustomerReturn,
} from '@features/customer-returns/customerReturnTypes';
import { formatCurrency } from '@shared/lib/format';

export interface CustomerReturnsTableProps {
  returns: CustomerReturn[];
  isWarehouse: boolean;
  isSales: boolean;
  onClearFilters?: () => void;
}

export const CustomerReturnsTable: React.FC<CustomerReturnsTableProps> = React.memo(({
  returns,
  isWarehouse,
  isSales,
  onClearFilters,
}) => {
  const navigate = useNavigate();

  const columns = [
    {
      title: 'Mã phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 140,
      render: (code: string, record: CustomerReturn) => (
        <span
          className='font-bold text-[#11025e] hover:underline cursor-pointer'
          onClick={() => navigate(`/returns/${record.id}`)}
        >
          {code}
        </span>
      ),
    },
    {
      title: 'Ngày trả',
      dataIndex: 'returnDate',
      key: 'returnDate',
      width: 110,
      sorter: (a: CustomerReturn, b: CustomerReturn) =>
        a.returnDate.localeCompare(b.returnDate),
      render: (date: string) => <span className='text-xs text-gray-700'>{date}</span>,
    },
    {
      title: 'Khách hàng',
      key: 'customer',
      width: 220,
      render: (_: unknown, record: CustomerReturn) => (
        <div>
          <div className='font-semibold text-xs text-gray-900'>{record.customerName}</div>
          <div className='text-[11px] text-gray-500'>{record.customerPhone}</div>
        </div>
      ),
    },
    {
      title: 'YCXK gốc',
      key: 'sourceRequest',
      width: 150,
      render: (_: unknown, record: CustomerReturn) => (
        <Link
          to={`/issue-requests/${record.sourceIssueRequestId}`}
          className='inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800'
          onClick={(e) => e.stopPropagation()}
        >
          <LinkOutlined />
          <span>{record.sourceIssueRequestCode}</span>
        </Link>
      ),
    },
    {
      title: 'Quy mô hàng trả',
      key: 'scale',
      width: 180,
      render: (_: unknown, record: CustomerReturn) => (
        <div className='text-xs'>
          <div className='font-semibold text-gray-800'>
            {record.items.length} mặt hàng • {record.totalReceivedBoxes ?? record.totalBoxes} hộp
          </div>
          <div className='text-[11px] text-gray-500'>
            Diện tích: {(record.totalReceivedSqm ?? record.totalSqm).toFixed(2)} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Lý do chính',
      key: 'reason',
      width: 160,
      render: (_: unknown, record: CustomerReturn) => (
        <Tag color='purple' className='text-xs'>
          {CUSTOMER_RETURN_REASON_LABELS[record.mainReason] || record.mainReason}
        </Tag>
      ),
    },
    {
      title: 'Giá trị (VND)',
      key: 'amount',
      width: 140,
      align: 'right' as const,
      sorter: (a: CustomerReturn, b: CustomerReturn) =>
        (a.totalReceivedAmount ?? a.totalAmount) - (b.totalReceivedAmount ?? b.totalAmount),
      render: (_: unknown, record: CustomerReturn) => (
        <div className='text-right font-bold text-xs text-[#11025e]'>
          {formatCurrency(record.totalReceivedAmount ?? record.totalAmount)}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 150,
      render: (_: unknown, record: CustomerReturn) => {
        const meta = CUSTOMER_RETURN_STATUS_META[record.status];
        return (
          <div className='space-y-0.5'>
            <Tag color={meta.color} className='text-xs font-semibold'>
              {meta.label}
            </Tag>
            {record.accountingPosted && (
              <Tag color='success' className='text-[10px] m-0 block w-fit'>
                Đã hạch toán
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 130,
      align: 'center' as const,
      render: (_: unknown, record: CustomerReturn) => {
        const isDraft = record.status === 'draft';
        const isPending = record.status === 'pending_confirmation';

        return (
          <div className='flex items-center justify-center gap-1.5' onClick={(e) => e.stopPropagation()}>
            {isWarehouse && isPending ? (
              <Button
                type='primary'
                size='small'
                className='bg-[#11025e]! border-[#11025e]! text-xs'
                icon={<CheckCircleOutlined />}
                onClick={() => navigate(`/returns/${record.id}`)}
              >
                Tiếp nhận
              </Button>
            ) : isSales && isDraft ? (
              <Button
                size='small'
                icon={<EditOutlined />}
                onClick={() => navigate(`/returns/create?edit=${record.id}`)}
              >
                Sửa
              </Button>
            ) : (
              <Button
                size='small'
                icon={<EyeOutlined />}
                onClick={() => navigate(`/returns/${record.id}`)}
              >
                Chi tiết
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className='rounded-lg border border-gray-200 bg-white shadow-sm overflow-hidden'>
      <Table
        dataSource={returns}
        columns={columns}
        rowKey='id'
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total) => `Tổng cộng ${total} phiếu hàng khách trả`,
        }}
        onRow={(record) => ({
          onClick: () => navigate(`/returns/${record.id}`),
          className: 'cursor-pointer hover:bg-gray-50 transition-colors',
        })}
        scroll={{ x: 1200 }}
        size='middle'
        locale={{
          emptyText: (
            <div className='py-8 text-center text-gray-500 space-y-2'>
              <p className='text-sm'>Không tìm thấy phiếu hàng khách trả nào phù hợp bộ lọc.</p>
              {onClearFilters && (
                <Button size='small' onClick={onClearFilters}>
                  Đặt lại bộ lọc
                </Button>
              )}
            </div>
          ),
        }}
      />
    </div>
  );
});

