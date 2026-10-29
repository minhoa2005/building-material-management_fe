import React, { useCallback, useMemo, useState } from 'react';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  HistoryOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Card,
  EmptyState,
  Input,
  Select,
  Table,
  Tag,
  Typography,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { StockMovement } from '@features/inventory/movementTypes';
import type { WarehouseLocation } from '@features/warehouses/types';

const { Text } = Typography;

export interface LocationMovementHistoryTableProps {
  location: WarehouseLocation;
  movements: StockMovement[];
}

const renderDocTypeTag = (docType: StockMovement['docType']) => {
  switch (docType) {
    case 'receipt':
      return <Tag color="success" className="font-medium text-xs">Phiếu nhập kho</Tag>;
    case 'issue':
      return <Tag color="blue" className="font-medium text-xs">Phiếu xuất kho</Tag>;
    case 'location_move':
      return <Tag color="purple" className="font-medium text-xs">Chuyển vị trí</Tag>;
    case 'status_change':
      return <Tag color="orange" className="font-medium text-xs">Đổi trạng thái</Tag>;
    case 'adjustment':
      return <Tag color="default" className="font-medium text-xs">Điều chỉnh kiểm kê</Tag>;
    default:
      return <Tag className="font-medium text-xs">{docType}</Tag>;
  }
};

export const LocationMovementHistoryTable: React.FC<LocationMovementHistoryTableProps> = ({
  location,
  movements,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'in' | 'out'>('all');

  const locCodeLower = location.code.toLowerCase();
  const locIdLower = location.id.toLowerCase();

  const isMovementIn = useCallback(
    (m: StockMovement) => {
      return (
        m.toLocationCode?.toLowerCase() === locCodeLower ||
        m.toLocationId?.toLowerCase() === locIdLower
      );
    },
    [locCodeLower, locIdLower],
  );

  const isMovementOut = useCallback(
    (m: StockMovement) => {
      return (
        m.fromLocationCode?.toLowerCase() === locCodeLower ||
        m.fromLocationId?.toLowerCase() === locIdLower
      );
    },
    [locCodeLower, locIdLower],
  );

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      // Direction filter
      if (directionFilter === 'in' && !isMovementIn(m)) return false;
      if (directionFilter === 'out' && !isMovementOut(m)) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchCode = m.code.toLowerCase().includes(q);
        const matchDoc = m.docCode?.toLowerCase().includes(q);
        const matchSku = m.productSku?.toLowerCase().includes(q);
        const matchLot = m.lotNumber?.toLowerCase().includes(q);
        const matchActor = m.actor?.toLowerCase().includes(q);
        if (!matchCode && !matchDoc && !matchSku && !matchLot && !matchActor) {
          return false;
        }
      }

      return true;
    });
  }, [movements, directionFilter, searchQuery, isMovementIn, isMovementOut]);

  const columns: ColumnsType<StockMovement> = [
    {
      title: 'Mã & Thời gian',
      key: 'codeTime',
      width: 170,
      render: (_, record) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-semibold text-brand-primary">
            {record.code}
          </span>
          <span className="text-[11px] text-text-muted">
            {record.timestamp}
          </span>
        </div>
      ),
    },
    {
      title: 'Chứng từ nguồn',
      key: 'doc',
      width: 170,
      render: (_, record) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono text-xs font-semibold text-text-main">
            {record.docCode}
          </span>
          {renderDocTypeTag(record.docType)}
        </div>
      ),
    },
    {
      title: 'Sản phẩm & Lô',
      key: 'product',
      width: 240,
      render: (_, record) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-brand-primary">
              {record.productSku}
            </span>
            {record.colorTone && (
              <span className="text-[10px] bg-slate-100 text-slate-700 px-1 rounded font-mono font-medium">
                Tone: {record.colorTone}
              </span>
            )}
          </div>
          <Text className="text-xs text-text-main line-clamp-1 font-medium" title={record.productName}>
            {record.productName}
          </Text>
          <span className="text-[11px] text-text-muted">
            Lô: <strong className="font-mono">{record.lotNumber}</strong>
          </span>
        </div>
      ),
    },
    {
      title: 'Hướng biến động',
      key: 'direction',
      width: 150,
      render: (_, record) => {
        const intoLoc = isMovementIn(record);
        const outOfLoc = isMovementOut(record);

        if (intoLoc && !outOfLoc) {
          return (
            <Tag color="success" className="font-medium text-xs flex items-center gap-1 w-fit">
              <ArrowDownOutlined /> Nhập vào vị trí
            </Tag>
          );
        }
        if (outOfLoc && !intoLoc) {
          return (
            <Tag color="error" className="font-medium text-xs flex items-center gap-1 w-fit">
              <ArrowUpOutlined /> Xuất khỏi vị trí
            </Tag>
          );
        }
        return (
          <Tag color="processing" className="font-medium text-xs flex items-center gap-1 w-fit">
            Nội bộ vị trí
          </Tag>
        );
      },
    },
    {
      title: 'Số lượng biến động',
      key: 'quantity',
      width: 170,
      align: 'right',
      render: (_, record) => {
        const intoLoc = isMovementIn(record);
        const boxes = intoLoc ? (record.qtyInBoxes ?? 0) : (record.qtyOutBoxes ?? 0);
        const sqm = intoLoc ? (record.qtyInSqm ?? 0) : (record.qtyOutSqm ?? 0);

        return (
          <div className="flex flex-col items-end">
            <strong
              className={`text-sm ${
                intoLoc ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {intoLoc ? `+${boxes}` : `-${boxes}`} hộp
            </strong>
            <span className="text-xs text-text-muted">
              ~{sqm.toFixed(2)} m²
            </span>
          </div>
        );
      },
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 160,
      render: (_, record) => (
        <div className="flex flex-col">
          <span className="text-xs font-medium text-text-main">
            {record.actor}
          </span>
          <span className="text-[11px] text-text-muted">
            {record.actorRole || record.department || 'Thủ kho'}
          </span>
        </div>
      ),
    },
    {
      title: 'Ghi chú',
      key: 'notes',
      width: 200,
      render: (_, record) => (
        <span className="text-xs text-text-muted line-clamp-2" title={record.notes}>
          {record.notes || '—'}
        </span>
      ),
    },
  ];

  return (
    <Card className="shadow-sm border border-border-card rounded-lg">
      <div className="flex flex-col gap-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-text-main m-0 flex items-center gap-2">
              <HistoryOutlined className="text-brand-primary" />
              <span>Lịch Sử Ra Vào Vị Trí</span>
            </h3>
            <span className="text-xs bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded-full">
              {filteredMovements.length} giao dịch
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Input
              prefix={<SearchOutlined className="text-text-muted" />}
              placeholder="Tìm theo mã GD, chứng từ, SKU, lô..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64"
              allowClear
            />

            <Select
              value={directionFilter}
              onChange={(val) => setDirectionFilter(val)}
              className="w-40"
              options={[
                { value: 'all', label: 'Tất cả hướng biến động' },
                { value: 'in', label: 'Nhập vào vị trí (+)' },
                { value: 'out', label: 'Xuất khỏi vị trí (-)' },
              ]}
            />
          </div>
        </div>

        {/* Content */}
        {filteredMovements.length > 0 ? (
          <Table<StockMovement>
            columns={columns}
            dataSource={filteredMovements}
            rowKey={(r) => r.id}
            pagination={{
              pageSize: 5,
              showSizeChanger: false,
              showTotal: (total) => `Tổng cộng ${total} giao dịch`,
            }}
          />
        ) : (
          <EmptyState
            description="Chưa phát sinh lượt nhập hoặc xuất kho nào liên quan đến vị trí lưu trữ này."
          />
        )}
      </div>
    </Card>
  );
};


