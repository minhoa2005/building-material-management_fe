import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  InboxOutlined,
  SearchOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Table,
  Tag,
  Typography,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { InventoryBalance } from '@features/inventory/inventoryTypes';
import type { WarehouseLocation } from '@features/warehouses/types';

const { Text } = Typography;

export interface LocationGoodsTableProps {
  location: WarehouseLocation;
  balances: InventoryBalance[];
}

const renderStatusTag = (status: InventoryBalance['status']) => {
  switch (status) {
    case 'available':
      return <Tag color="success" className="font-medium text-xs">Khả dụng</Tag>;
    case 'reserved':
      return <Tag color="processing" className="font-medium text-xs">Giữ chỗ</Tag>;
    case 'pending':
      return <Tag color="warning" className="font-medium text-xs">Chờ xử lý</Tag>;
    case 'damaged':
      return <Tag color="error" className="font-medium text-xs">Hư hỏng</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
};

export const LocationGoodsTable: React.FC<LocationGoodsTableProps> = ({
  location,
  balances,
}) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const filteredBalances = useMemo(() => {
    return balances.filter((item) => {
      // Search by SKU, name, or lot
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchSku = item.productSku.toLowerCase().includes(q);
        const matchName = item.productName.toLowerCase().includes(q);
        const matchLot = item.lotNumber.toLowerCase().includes(q);
        const matchTone = item.colorTone?.toLowerCase().includes(q);
        if (!matchSku && !matchName && !matchLot && !matchTone) return false;
      }

      // Status filter
      if (selectedStatus !== 'all' && item.status !== selectedStatus) {
        return false;
      }

      return true;
    });
  }, [balances, searchQuery, selectedStatus]);

  const handleMoveItem = (item: InventoryBalance) => {
    const params = new URLSearchParams({
      fromLocationId: location.id,
      fromLocationCode: location.code,
      productId: item.productId,
      productSku: item.productSku,
      lotNumber: item.lotNumber,
    });
    navigate(`/location-moves?${params.toString()}`);
  };

  const columns: ColumnsType<InventoryBalance> = [
    {
      title: 'Sản phẩm',
      key: 'product',
      width: 260,
      render: (_, record) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-brand-primary">
              {record.productSku}
            </span>
            {record.grade && (
              <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                {record.grade}
              </span>
            )}
          </div>
          <Text className="text-xs text-text-main line-clamp-1 font-medium" title={record.productName}>
            {record.productName}
          </Text>
          <span className="text-[11px] text-text-muted">
            {record.nominalSize || record.category || 'Gạch ốp lát'}
          </span>
        </div>
      ),
    },
    {
      title: 'Số lô sản xuất',
      key: 'lotNumber',
      width: 170,
      render: (_, record) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-semibold text-text-main">
            {record.lotNumber}
          </span>
          <span className="text-[11px] text-text-muted">
            Nhập: {record.firstImportDate || '10/08/2026'} ({record.agingDays || 0} ngày)
          </span>
        </div>
      ),
    },
    {
      title: 'Tone & Calibre',
      key: 'toneCalibre',
      width: 140,
      render: (_, record) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-text-muted">Tone:</span>
            <strong className="text-xs text-brand-primary font-mono bg-indigo-50 px-1 rounded">
              {record.colorTone || '—'}
            </strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-text-muted">Calibre:</span>
            <span className="text-xs font-mono font-medium text-text-main">
              {record.calibre || '—'}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 120,
      render: (_, record) => renderStatusTag(record.status),
    },
    {
      title: 'Tồn số lượng',
      key: 'quantity',
      width: 160,
      align: 'right',
      render: (_, record) => (
        <div className="flex flex-col items-end">
          <strong className="text-sm text-text-main">
            {record.boxes.toLocaleString('vi-VN')} hộp
          </strong>
          <span className="text-xs text-text-muted">
            ~{record.sqm.toFixed(2)} m²
          </span>
        </div>
      ),
    },
    {
      title: 'Cập nhật lần cuối',
      key: 'lastUpdatedAt',
      width: 150,
      render: (_, record) => (
        <span className="text-xs text-text-muted">
          {record.lastUpdatedAt || '10/10/2026 14:30'}
        </span>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 130,
      align: 'center',
      render: (_, record) => (
        <Button
          size="small"
          type="link"
          icon={<SwapOutlined />}
          className="px-1.5! text-xs text-brand-primary hover:text-brand"
          onClick={() => handleMoveItem(record)}
        >
          Chuyển vị trí
        </Button>
      ),
    },
  ];

  return (
    <Card className="shadow-sm border border-border-card rounded-lg">
      <div className="flex flex-col gap-4">
        {/* Table Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-text-main m-0 flex items-center gap-2">
              <InboxOutlined className="text-brand-primary" />
              <span>Hàng Hoá Đang Lưu Tại Vị Trí</span>
            </h3>
            <span className="text-xs bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
              {filteredBalances.length} mặt hàng
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              prefix={<SearchOutlined className="text-text-muted" />}
              placeholder="Tìm theo mã SKU, tên, số lô..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64"
              allowClear
            />

            <Select
              value={selectedStatus}
              onChange={(val) => setSelectedStatus(val)}
              className="w-40"
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'available', label: 'Khả dụng' },
                { value: 'reserved', label: 'Giữ chỗ' },
                { value: 'pending', label: 'Chờ xử lý' },
                { value: 'damaged', label: 'Hư hỏng' },
              ]}
            />
          </div>
        </div>

        {/* Table Content */}
        {filteredBalances.length > 0 ? (
          <Table<InventoryBalance>
            columns={columns}
            dataSource={filteredBalances}
            rowKey={(r) => r.id}
            pagination={{
              pageSize: 5,
              showSizeChanger: false,
              showTotal: (total) => `Tổng cộng ${total} dòng hàng`,
            }}
          />
        ) : (
          <EmptyState
            description={
              searchQuery || selectedStatus !== 'all'
                ? 'Không tìm thấy dòng hàng nào phù hợp với bộ lọc tìm kiếm.'
                : 'Vị trí hiện tại đang trống, sẵn sàng tiếp nhận hàng nhập hoặc chuyển vị trí.'
            }
          />
        )}
      </div>
    </Card>
  );
};


