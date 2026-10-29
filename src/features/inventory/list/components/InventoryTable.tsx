import {
  AlertOutlined,
  CalendarOutlined,
  EyeOutlined,
  FileSearchOutlined,
  SwapOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Button,
  Card,
  EmptyState,
  Space,
  Table,
  Tag,
  type ColumnsType,
} from '@shared/ui';

import type { InventoryBalance } from '@features/inventory/inventoryTypes';
import {
  formatArea,
  formatBoxes,
  formatCurrency,
  renderStockStatusTag,
} from '../../detail/components/movementBadges';

export interface InventoryTableProps {
  balances: InventoryBalance[];
  role: string;
  isWarehouse: boolean;
  isAccountant: boolean;
  isSales: boolean;
  isOwner: boolean;
  onOpenDetail: (balance: InventoryBalance) => void;
  onOpenStatusChange: (balance: InventoryBalance) => void;
  onClearFilters?: () => void;
}

export const InventoryTable: FC<InventoryTableProps> = ({
  balances,
  isWarehouse,
  isAccountant,
  isSales,
  isOwner,
  onOpenDetail,
  onOpenStatusChange,
  onClearFilters,
}) => {
  const navigate = useNavigate();

  // Navigation to location moves creation (UC-57)
  const handleCreateLocationMove = (record: InventoryBalance) => {
    navigate('/location-moves', {
      state: {
        prefillLotId: record.lotId,
        prefillSku: record.productSku,
        fromLocation: record.locationCode,
      },
    });
  };

  // Compute footer totals
  const totalBoxes = balances.reduce((sum, b) => sum + b.boxes, 0);
  const totalSqm = Number(
    balances.reduce((sum, b) => sum + b.sqm, 0).toFixed(2),
  );
  const totalValue = balances.reduce((sum, b) => sum + b.totalValue, 0);

  // Column definitions based on role
  const columns: ColumnsType<InventoryBalance> = [];

  // Cột 1: Sản phẩm (All roles)
  columns.push({
    title: 'Sản Phẩm',
    key: 'product',
    width: 250,
    render: (_, record) => (
      <div className="space-y-1">
        <div className="font-semibold text-slate-900 line-clamp-1" title={record.productName}>
          {record.productName}
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
          <span>{record.productSku}</span>
          <span className="text-slate-300">•</span>
          <Tag color="blue" className="mr-0! text-[11px] font-normal">
            {record.nominalSize}
          </Tag>
          <Tag color={record.grade === 'A1' ? 'cyan' : 'default'} className="mr-0! text-[11px]">
            {record.grade}
          </Tag>
        </div>
      </div>
    ),
  });

  // Cột 2: Lô & Tone & Calibre (All roles)
  columns.push({
    title: 'Lô & Tone / Calibre',
    key: 'lotSpecs',
    width: 190,
    render: (_, record) => (
      <div className="space-y-1">
        <div className="font-mono text-xs font-bold text-brand-primary">
          {record.lotNumber}
        </div>
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <Tag color="cyan" className="mr-0!">
            Tone {record.colorTone}
          </Tag>
          <Tag color="purple" className="mr-0!">
            Cal {record.calibre}
          </Tag>
        </div>
      </div>
    ),
  });

  // Cột 3: Kho & Vị trí (Hidden location for Sales)
  if (isSales) {
    columns.push({
      title: 'Kho Lưu Trữ',
      key: 'warehouse',
      width: 160,
      render: (_, record) => (
        <span className="text-xs font-medium text-slate-700">
          {record.warehouseName}
        </span>
      ),
    });
  } else {
    columns.push({
      title: 'Kho / Vị Trí',
      key: 'location',
      width: 190,
      render: (_, record) => (
        <div className="space-y-0.5">
          <div className="text-xs text-slate-500 truncate" title={record.warehouseName}>
            {record.warehouseName}
          </div>
          <div className="font-mono text-xs font-bold text-slate-800">
            {record.locationCode}
          </div>
        </div>
      ),
    });
  }

  // Cột 4: Trạng thái tồn (All roles)
  columns.push({
    title: 'Trạng Thái',
    key: 'status',
    width: 130,
    render: (_, record) => renderStockStatusTag(record.status),
  });

  // Cột 5: Số lượng tồn (All roles)
  columns.push({
    title: isSales ? 'SL Khả Dụng' : 'Số Lượng Tồn',
    key: 'quantity',
    width: 160,
    render: (_, record) => (
      <div>
        <div className="font-bold text-slate-900 font-mono">
          {formatBoxes(record.boxes)}
          {record.oddPieces > 0 && (
            <span className="text-xs font-normal text-slate-500">
              {' '}+{record.oddPieces} viên
            </span>
          )}
        </div>
        <div className="text-xs font-medium text-slate-500">
          {formatArea(record.sqm)}
        </div>
      </div>
    ),
  });

  // Cột 6 & 7 cho Accountant: Tuổi kho, Giá vốn & Giá trị tồn
  if (isAccountant || isOwner) {
    columns.push({
      title: 'Lưu Kho / Giá Vốn',
      key: 'costAndAging',
      width: 160,
      render: (_, record) => (
        <div className="space-y-0.5 text-xs">
          <div>
            Tuổi kho:{' '}
            <span
              className={`font-semibold ${
                record.agingDays > 180 ? 'text-amber-600' : 'text-slate-800'
              }`}
            >
              {record.agingDays} ngày
            </span>
          </div>
          <div className="text-slate-500">
            {formatCurrency(record.unitCost)}/m²
          </div>
        </div>
      ),
    });

    columns.push({
      title: 'Giá Trị Tồn',
      key: 'totalValue',
      width: 140,
      align: 'right',
      render: (_, record) => (
        <span className="font-bold font-mono text-brand-primary">
          {formatCurrency(record.totalValue)}
        </span>
      ),
    });
  } else if (isWarehouse) {
    // Cột 6 cho Warehouse: Cập nhật lần cuối
    columns.push({
      title: 'Cập Nhật Lần Cuối',
      key: 'lastUpdated',
      width: 150,
      render: (_, record) => (
        <span className="text-xs text-slate-500">
          {record.lastUpdatedAt}
        </span>
      ),
    });
  }

  // Cột Thao tác cho Warehouse & Owner
  if (isWarehouse || isOwner) {
    columns.push({
      title: 'Thao Tác',
      key: 'actions',
      width: 280,
      align: 'center',
      render: (_, record) => (
        <Space size="small">
          <Button
            size="sm"
            variant="ghost"
            icon={<EyeOutlined />}
            onClick={(e) => {
              e.stopPropagation();
              onOpenDetail(record);
            }}
            aria-label="Chi tiết"
            title="Chi tiết số dư (UC-48)"
            className="h-7! text-xs"
          >
            Chi tiết
          </Button>
          {record.boxes > 0 && (
            <Button
              size="sm"
              variant="outline"
              icon={<SyncOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                onOpenStatusChange(record);
              }}
              aria-label="Chuyển trạng thái"
              title="Chuyển trạng thái tồn kho (UC-49)"
              className="h-7! text-xs"
            >
              Chuyển trạng thái
            </Button>
          )}
          {record.status === 'available' && (
            <Button
              size="sm"
              variant="outline"
              icon={<SwapOutlined />}
              onClick={(e) => {
                e.stopPropagation();
                handleCreateLocationMove(record);
              }}
              aria-label="Chuyển vị trí"
              title="Tạo phiếu chuyển vị trí (UC-57)"
              className="h-7! text-xs text-brand-primary"
            >
              Chuyển vị trí
            </Button>
          )}
        </Space>
      ),
    });
  }

  return (
    <Card className="rounded-xl border border-slate-200/80 bg-white p-0 shadow-xs">
      <Table<InventoryBalance>
        columns={columns}
        dataSource={balances}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} trong tổng số ${total} số dư tồn kho`,
        }}
        onRow={(record) => ({
          onClick: () => {
            if (!isSales) onOpenDetail(record);
          },
          className: !isSales
            ? 'cursor-pointer hover:bg-slate-50/80 transition-colors'
            : '',
        })}
        expandable={{
          expandedRowRender: (record) => (
            <div className="rounded-lg border border-slate-200/60 bg-slate-50/70 p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {/* Cột 1: Quy cách sản phẩm */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Quy cách đóng thùng & Phân loại:</div>
                  <div className="text-slate-600">
                    Kích thước: {record.dimensions.length} × {record.dimensions.width}
                    {record.dimensions.thickness ? ` × ${record.dimensions.thickness}` : ''} mm
                  </div>
                  <div className="text-slate-600">
                    Định mức: {record.piecesPerBox} viên/hộp ({record.sqmPerBox} m²/hộp)
                  </div>
                  <div className="text-slate-600">
                    Thương hiệu: {record.brand} ({record.category})
                  </div>
                </div>

                {/* Cột 2: Lưu kho & Cảnh báo */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Thông tin lưu kho & Tuổi tồn:</div>
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <CalendarOutlined className="text-slate-400" />
                    <span>Nhập lần đầu: {record.firstImportDate} ({record.agingDays} ngày)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {record.isOddLot && (
                      <Tag color="warning" icon={<AlertOutlined />} className="mr-0!">
                        Lô lẻ (&lt;10 hộp)
                      </Tag>
                    )}
                    {record.isBelowMinStock && (
                      <Tag color="error" icon={<AlertOutlined />} className="mr-0!">
                        Dưới định mức tối thiểu ({record.minStockBoxes} hộp)
                      </Tag>
                    )}
                    {record.isQuarantined && (
                      <Tag color="gold" className="mr-0! font-semibold">
                        Lô đang phong toả KCS
                      </Tag>
                    )}
                  </div>
                </div>

                {/* Cột 3: Hành động mở rộng */}
                {!isSales && (
                  <div className="flex flex-col justify-between space-y-2">
                    <div className="font-bold text-slate-800">Hành động khả dụng:</div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        icon={<FileSearchOutlined />}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDetail(record);
                        }}
                        className="text-xs"
                      >
                        Mở chi tiết số dư & Biến động (M-N16)
                      </Button>
                      {(isWarehouse || isOwner) && record.boxes > 0 && (
                        <Button
                          size="sm"
                          icon={<SyncOutlined />}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenStatusChange(record);
                          }}
                          className="text-xs"
                        >
                          Đổi trạng thái (UC-49)
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ),
        }}
        footer={() => (
          <div className="flex flex-wrap items-center justify-between gap-4 p-2 text-xs font-semibold text-slate-800">
            <div>
              Tổng cộng hiển thị:{' '}
              <span className="text-slate-900 font-bold">
                {formatBoxes(totalBoxes)}
              </span>{' '}
              ({formatArea(totalSqm)})
            </div>
            {(isAccountant || isOwner) && (
              <div className="text-sm">
                Tổng giá trị tài sản tồn kho:{' '}
                <span className="text-brand-primary font-bold">
                  {formatCurrency(totalValue)}
                </span>
              </div>
            )}
            {isSales && (
              <div className="text-slate-600 font-medium">
                Tổng hàng sẵn sàng xuất bán: {formatBoxes(totalBoxes)} ({formatArea(totalSqm)})
              </div>
            )}
          </div>
        )}
        locale={{
          emptyText: (
            <div className="py-8">
              <EmptyState
                description={
                  <div>
                    <div className="font-semibold text-slate-800">
                      Không tìm thấy số dư tồn kho phù hợp
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Vui lòng thử tìm kiếm với từ khóa khác hoặc xóa bớt các bộ lọc đang chọn.
                    </div>
                  </div>
                }
                action={
                  onClearFilters ? (
                    <Button onClick={onClearFilters}>Xóa bộ lọc để xem tất cả</Button>
                  ) : undefined
                }
              />
            </div>
          ),
        }}
      />
    </Card>
  );
};

