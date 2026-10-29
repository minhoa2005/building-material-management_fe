import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  EmptyState,
  SearchFilterInput,
  Table,
  Tabs,
  Tag,
  Typography,
} from '@shared/ui';
import type { LocationMove, LocationMoveFilterOptions, LocationMoveStatus } from '@features/location-moves/locationMoveTypes';

const { Text } = Typography;

export interface LocationMovesTableProps {
  moves: LocationMove[];
  filters: LocationMoveFilterOptions;
  onFilterChange: (newFilters: LocationMoveFilterOptions) => void;
  onOpenAdvancedFilter: () => void;
  onResetFilters: () => void;
}

export const LocationMovesTable: React.FC<LocationMovesTableProps> = ({
  moves,
  filters,
  onFilterChange,
  onOpenAdvancedFilter,
  onResetFilters,
}) => {
  const navigate = useNavigate();

  const activeStatus = filters.status || 'all';

  const handleTabChange = (key: string) => {
    onFilterChange({
      ...filters,
      status: key as LocationMoveStatus | 'all',
    });
  };

  const handleSearchChange = (val: string) => {
    onFilterChange({
      ...filters,
      search: val,
    });
  };

  // Determine if advanced filters are active (excluding quick status tab and simple search)
  const hasActiveFilter = Boolean(
    (filters.warehouseId && filters.warehouseId !== 'all') ||
      filters.fromLocationCode ||
      filters.toLocationCode ||
      filters.productSku ||
      filters.actor,
  );

  const renderStatusTag = (status: LocationMoveStatus) => {
    switch (status) {
      case 'completed':
        return <Tag color='success'>Hoàn tất</Tag>;
      case 'in_progress':
        return <Tag color='processing'>Đang chuyển</Tag>;
      case 'draft':
        return <Tag color='warning'>Nháp</Tag>;
      case 'cancelled':
        return <Tag color='default'>Đã huỷ</Tag>;
      default:
        return null;
    }
  };

  const columns = [
    {
      title: 'Mã phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (code: string) => (
        <span className='font-mono text-xs font-bold text-indigo-900 hover:underline'>
          {code}
        </span>
      ),
    },
    {
      title: 'Ngày lập',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (date: string) => (
        <span className='text-xs text-gray-700'>{date}</span>
      ),
    },
    {
      title: 'Kho thực hiện',
      dataIndex: 'warehouseName',
      key: 'warehouseName',
      width: 190,
      render: (warehouseName: string) => (
        <div className='font-medium text-gray-900 line-clamp-1'>{warehouseName}</div>
      ),
    },
    {
      title: 'Số dòng',
      dataIndex: 'totalLines',
      key: 'totalLines',
      width: 100,
      align: 'center' as const,
      render: (lines: number) => (
        <Tag color='geekblue' className='font-semibold'>
          {lines} dòng
        </Tag>
      ),
    },
    {
      title: 'Tổng số lượng',
      key: 'totalQuantity',
      width: 180,
      align: 'right' as const,
      render: (_: unknown, record: LocationMove) => (
        <div className='text-right'>
          <div className='font-bold text-gray-900'>
            {record.totalBoxes.toLocaleString('vi-VN')} <span className='text-xs font-normal text-gray-500'>hộp</span>
          </div>
          <div className='text-xs font-medium text-indigo-700'>
            ~{record.totalSqm.toLocaleString('vi-VN')} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 180,
      render: (_: unknown, record: LocationMove) => (
        <div className='space-y-0.5 text-xs'>
          <div className='font-medium text-gray-900'>{record.creator}</div>
          {record.assignedTo && record.assignedTo !== record.creator && (
            <div className='text-gray-500'>Được giao: {record.assignedTo}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status: LocationMoveStatus) => renderStatusTag(status),
    },
  ];

  const tabItems = [
    { key: 'all', label: 'Tất cả' },
    { key: 'in_progress', label: 'Đang chuyển' },
    { key: 'completed', label: 'Hoàn tất' },
    { key: 'draft', label: 'Nháp' },
    { key: 'cancelled', label: 'Đã huỷ' },
  ];

  return (
    <Card className='w-full border border-gray-100 shadow-sm'>
      {/* Top Filter and Search Bar */}
      <div className='flex flex-col gap-4 border-b border-gray-100 pb-4 sm:flex-row sm:items-center sm:justify-between'>
        <Tabs
          activeKey={activeStatus}
          onChange={handleTabChange}
          items={tabItems}
          className='mb-0!'
        />

        <div className='flex items-center gap-3 self-end sm:self-auto'>
          <SearchFilterInput
            placeholder='Tìm mã phiếu, người tạo, SKU, vị trí...'
            value={filters.search || ''}
            onChange={handleSearchChange}
            onOpenFilter={onOpenAdvancedFilter}
            hasActiveFilter={hasActiveFilter}
            width={340}
          />
        </div>
      </div>

      {/* Active Filter Tags */}
      {hasActiveFilter && (
        <div className='flex flex-wrap items-center gap-2 pt-3'>
          <Text type='secondary' className='text-xs font-medium text-gray-500'>
            Đang lọc theo:
          </Text>

          {filters.warehouseId && filters.warehouseId !== 'all' && (
            <Tag
              closable
              onClose={() => onFilterChange({ ...filters, warehouseId: 'all' })}
              color='blue'
            >
              Kho: {filters.warehouseId === 'wh-01' ? 'Hà Nội' : filters.warehouseId === 'wh-02' ? 'TP.HCM' : 'Đà Nẵng'}
            </Tag>
          )}

          {filters.fromLocationCode && (
            <Tag
              closable
              onClose={() => onFilterChange({ ...filters, fromLocationCode: '' })}
              color='purple'
            >
              Nguồn: {filters.fromLocationCode}
            </Tag>
          )}

          {filters.toLocationCode && (
            <Tag
              closable
              onClose={() => onFilterChange({ ...filters, toLocationCode: '' })}
              color='indigo'
            >
              Đích: {filters.toLocationCode}
            </Tag>
          )}

          {filters.productSku && (
            <Tag
              closable
              onClose={() => onFilterChange({ ...filters, productSku: '' })}
              color='geekblue'
            >
              SKU: {filters.productSku}
            </Tag>
          )}

          {filters.actor && (
            <Tag
              closable
              onClose={() => onFilterChange({ ...filters, actor: '' })}
              color='cyan'
            >
              Người thực hiện: {filters.actor}
            </Tag>
          )}

          <span
            onClick={onResetFilters}
            className='cursor-pointer text-xs font-semibold text-indigo-700 hover:underline'
          >
            Xoá tất cả bộ lọc
          </span>
        </div>
      )}

      {/* Table Content */}
      <div className='w-full overflow-x-auto pt-3'>
        {moves.length === 0 ? (
          <EmptyState
            description='Chưa có phiếu chuyển vị trí nào phù hợp với bộ lọc hiện tại. Thử thay đổi tiêu chí tìm kiếm.'
          />
        ) : (
          <Table<LocationMove>
            rowKey='id'
            columns={columns}
            dataSource={moves}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50'],
              showTotal: (total) => `Tổng cộng ${total} phiếu`,
            }}
            onRow={(record) => ({
              onClick: () => navigate(`/location-moves/${record.id}`),
              className: 'cursor-pointer hover:bg-gray-50/80 transition-colors',
            })}
            className='w-full'
          />
        )}
      </div>
    </Card>
  );
};

