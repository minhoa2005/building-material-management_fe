import {
  ArrowRightOutlined,
  EyeOutlined,
  FileSearchOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Button,
  Card,
  EmptyState,
  Table,
  Tag,
  type ColumnsType,
} from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';
import {
  formatArea,
  formatBoxes,
  formatCurrency,
  renderDocTypeTag,
  renderStockStatusTag,
} from '../../detail/components/movementBadges';

export interface InventoryMovementsTableProps {
  movements: StockMovement[];
  isLoading?: boolean;
  onClearFilters?: () => void;
}

export const InventoryMovementsTable: FC<InventoryMovementsTableProps> = ({
  movements,
  isLoading = false,
  onClearFilters,
}) => {
  const navigate = useNavigate();

  const columns: ColumnsType<StockMovement> = [
    // Cột 1: Thời gian & Mã GD
    {
      title: 'Thời Gian / Mã GD',
      key: 'timestamp',
      width: 170,
      render: (_, record) => (
        <div>
          <div className="font-semibold text-slate-900">{record.timestamp}</div>
          <div className="mt-0.5 font-mono text-xs font-bold text-brand-primary">
            {record.code}
          </div>
        </div>
      ),
    },

    // Cột 2: Chứng từ nguồn
    {
      title: 'Chứng Từ Gốc',
      key: 'docInfo',
      width: 180,
      render: (_, record) => (
        <div className="space-y-1">
          <div>{renderDocTypeTag(record.docType)}</div>
          <div>
            {record.docLink ? (
              <Button
                size="sm"
                variant="ghost"
                icon={<LinkOutlined />}
                onClick={(e) => {
                  e.stopPropagation();
                  if (record.docLink) navigate(record.docLink);
                }}
                className="h-6! px-1.5! font-mono text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                {record.docCode}
              </Button>
            ) : (
              <span className="font-mono text-xs font-medium text-slate-700">
                {record.docCode}
              </span>
            )}
          </div>
        </div>
      ),
    },

    // Cột 3: Sản phẩm & Lô
    {
      title: 'Sản Phẩm & Lô Gạch',
      key: 'productLot',
      render: (_, record) => (
        <div className="space-y-1">
          <div className="font-semibold text-slate-900 line-clamp-1" title={record.productName}>
            {record.productName}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-mono text-slate-500">{record.productSku}</span>
            <span className="text-slate-300">•</span>
            <Tag color="geekblue" className="mr-0! font-mono text-[11px]">
              {record.lotNumber}
            </Tag>
            <Tag color="cyan" className="mr-0! text-[11px]">
              T.{record.colorTone}
            </Tag>
            <Tag color="purple" className="mr-0! text-[11px]">
              C.{record.calibre}
            </Tag>
          </div>
        </div>
      ),
    },

    // Cột 4: Luồng vị trí & Kho
    {
      title: 'Kho / Luồng Vị Trí',
      key: 'locationFlow',
      width: 220,
      render: (_, record) => (
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-600 truncate" title={record.warehouseName}>
            {record.warehouseName}
          </div>
          <div className="flex items-center gap-1.5 font-mono text-xs">
            <span className="font-semibold text-slate-800">
              {record.fromLocationCode || '—'}
            </span>
            <ArrowRightOutlined className="text-[10px] text-slate-400" />
            <span className="font-semibold text-slate-800">
              {record.toLocationCode || '—'}
            </span>
          </div>
        </div>
      ),
    },

    // Cột 5: Biến động SL (+/-)
    {
      title: 'Lượng Biến Động',
      key: 'qtyMovement',
      width: 170,
      render: (_, record) => {
        if (record.qtyInBoxes > 0) {
          return (
            <div>
              <div className="font-bold text-emerald-600">
                +{formatBoxes(record.qtyInBoxes)}
              </div>
              <div className="text-xs font-medium text-emerald-700">
                +{formatArea(record.qtyInSqm)}
              </div>
            </div>
          );
        }
        if (record.qtyOutBoxes > 0) {
          return (
            <div>
              <div className="font-bold text-rose-600">
                -{formatBoxes(record.qtyOutBoxes)}
              </div>
              <div className="text-xs font-medium text-rose-700">
                -{formatArea(record.qtyOutSqm)}
              </div>
            </div>
          );
        }
        return (
          <div>
            <div className="font-bold text-slate-500">0 hộp</div>
            <div className="text-xs text-slate-400">Đổi trạng thái</div>
          </div>
        );
      },
    },

    // Cột 6: Tồn sau GD
    {
      title: 'Tồn Sau GD',
      key: 'balanceAfter',
      width: 160,
      render: (_, record) => (
        <div>
          <div className="font-bold font-mono text-slate-900">
            {formatBoxes(record.balanceAfterBoxes)}
          </div>
          <div className="text-xs font-medium text-slate-500">
            {formatArea(record.balanceAfterSqm)}
          </div>
        </div>
      ),
    },

    // Cột 7: Thao tác xem chi tiết
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 110,
      align: 'center',
      render: (_, record) => (
        <Button
          size="sm"
          variant="outline"
          icon={<EyeOutlined />}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/inventory/movements/${record.id}`);
          }}
          className="text-xs"
        >
          Chi tiết
        </Button>
      ),
    },
  ];

  return (
    <Card className="rounded-xl border border-slate-200/80 bg-white p-0 shadow-xs">
      <Table<StockMovement>
        columns={columns}
        dataSource={movements}
        rowKey="id"
        loading={isLoading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} trong tổng số ${total} biến động`,
        }}
        onRow={(record) => ({
          onClick: () => navigate(`/inventory/movements/${record.id}`),
          className: 'cursor-pointer hover:bg-slate-50/80 transition-colors',
        })}
        expandable={{
          expandedRowRender: (record) => (
            <div className="rounded-lg border border-slate-200/60 bg-slate-50/70 p-4 space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                {/* Thông số kỹ thuật */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Quy cách kỹ thuật gạch:</div>
                  <div className="text-slate-600">
                    Kích thước: {record.dimensions.length} × {record.dimensions.width}
                    {record.dimensions.thickness ? ` × ${record.dimensions.thickness}` : ''} mm
                  </div>
                  <div className="text-slate-600">
                    Phẩm cấp: Loại {record.grade} • Đóng thùng: {record.piecesPerBox} viên/hộp ({record.sqmPerBox} m²/hộp)
                  </div>
                  <div className="text-slate-600">
                    Thương hiệu: {record.brand} ({record.category})
                  </div>
                </div>

                {/* Tài chính & Trạng thái */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Tài chính & Trạng thái tồn:</div>
                  <div className="text-slate-600">
                    Giá vốn thời điểm: <span className="font-semibold text-slate-800">{formatCurrency(record.unitCost)} / m²</span>
                  </div>
                  <div className="text-slate-600">
                    Tác động tài chính: <span className={`font-semibold ${record.totalValueImpact > 0 ? 'text-emerald-600' : record.totalValueImpact < 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {record.totalValueImpact > 0 ? '+' : ''}{formatCurrency(record.totalValueImpact)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <span>Trạng thái:</span>
                    {renderStockStatusTag(record.statusBefore)}
                    <ArrowRightOutlined className="text-[10px]" />
                    {renderStockStatusTag(record.statusAfter)}
                  </div>
                </div>

                {/* Nhân sự & Ghi chú */}
                <div className="space-y-1.5">
                  <div className="font-bold text-slate-800">Nhân sự thực hiện & Ghi chú:</div>
                  <div className="text-slate-600">
                    Người ghi nhận: <span className="font-semibold text-slate-800">{record.actor}</span> ({record.actorRole})
                  </div>
                  {record.department && (
                    <div className="text-slate-600">Bộ phận: {record.department}</div>
                  )}
                  <div className="text-slate-600 italic">
                    Ghi chú: {record.notes || 'Không có ghi chú.'}
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-200/50">
                <Button
                  size="sm"
                  type="primary"
                  icon={<FileSearchOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/inventory/movements/${record.id}`);
                  }}
                  className="text-xs"
                >
                  Xem hồ sơ chi tiết biến động (M-N14)
                </Button>
              </div>
            </div>
          ),
        }}
        locale={{
          emptyText: (
            <div className="py-8">
              <EmptyState
                description={
                  <div>
                    <div className="font-semibold text-slate-800">
                      Không có bản ghi biến động tồn kho
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Không tìm thấy lịch sử biến động nào phù hợp với điều kiện tìm kiếm hoặc kỳ lọc hiện tại.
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

