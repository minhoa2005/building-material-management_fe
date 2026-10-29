import React, { useMemo } from 'react';
import {
  AuditOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  EnvironmentOutlined,
  HistoryOutlined,
  SwapOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '@shared/lib/format';
import { Button, Drawer, EmptyState, Table, Tag } from '@shared/ui';
import { movementStore } from '@features/inventory/movementStore';
import type { StockMovement } from '@features/inventory/movementTypes';
import type { InventoryBalance } from '@features/inventory/inventoryTypes';

interface InventoryBalanceDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  balance: InventoryBalance | null;
  isAccountant: boolean;
  isOwner: boolean;
  onOpenStatusChange?: (balance: InventoryBalance) => void;
}

export const InventoryBalanceDetailDrawer: React.FC<InventoryBalanceDetailDrawerProps> = React.memo(({
  open,
  onClose,
  balance,
  isAccountant,
  isOwner,
  onOpenStatusChange,
}) => {
  const navigate = useNavigate();

  // Load 20 latest movements for this SKU and lot
  const movements = useMemo<StockMovement[]>(() => {
    if (!balance) return [];
    const list = movementStore.getMovements({
      productSku: balance.productSku,
      lotNumber: balance.lotNumber,
    });
    return list.slice(0, 20);
  }, [balance]);

  if (!balance) return null;

  const movementColumns = [
    {
      title: 'Mã GD / Thời gian',
      key: 'code',
      render: (_: unknown, r: StockMovement) => (
        <div className="flex flex-col">
          <span className="font-semibold text-text-primary text-xs">{r.code}</span>
          <span className="text-[11px] text-text-muted">{r.timestamp}</span>
        </div>
      ),
    },
    {
      title: 'Chứng từ',
      key: 'doc',
      render: (_: unknown, r: StockMovement) => (
        <div className="flex flex-col">
          <span className="font-medium text-xs text-brand-primary">{r.docCode}</span>
          <span className="text-[11px] text-text-muted capitalize">
            {r.docType === 'receipt'
              ? 'Nhập kho'
              : r.docType === 'issue'
                ? 'Xuất kho'
                : r.docType === 'transfer'
                  ? 'Chuyển kho'
                  : r.docType === 'location_move'
                    ? 'Đổi vị trí'
                    : r.docType === 'status_change'
                      ? 'Đổi trạng thái'
                      : 'Kiểm kê'}
          </span>
        </div>
      ),
    },
    {
      title: 'Biến động',
      key: 'delta',
      align: 'right' as const,
      render: (_: unknown, r: StockMovement) => {
        const isPlus = r.qtyInBoxes > 0;
        const boxes = isPlus ? r.qtyInBoxes : r.qtyOutBoxes;
        const sqm = isPlus ? r.qtyInSqm : r.qtyOutSqm;
        return (
          <div className="text-right">
            <span
              className={`font-bold text-xs ${
                isPlus ? 'text-color-success' : 'text-color-error'
              }`}
            >
              {isPlus ? `+${boxes}` : `-${boxes}`} hộp
            </span>
            <div className="text-[11px] text-text-muted">
              {isPlus ? `+${sqm}` : `-${sqm}`} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Vị trí',
      key: 'locations',
      render: (_: unknown, r: StockMovement) => (
        <div className="text-xs text-text-secondary">
          {r.fromLocationCode && r.toLocationCode ? (
            <span className="flex items-center gap-1">
              <span>{r.fromLocationCode}</span>
              <span>→</span>
              <span className="font-semibold text-text-primary">{r.toLocationCode}</span>
            </span>
          ) : (
            r.toLocationCode || r.fromLocationCode || '-'
          )}
        </div>
      ),
    },
    {
      title: 'Tồn sau',
      key: 'balanceAfter',
      align: 'right' as const,
      render: (_: unknown, r: StockMovement) => (
        <div className="text-right">
          <span className="font-semibold text-text-primary text-xs">
            {r.balanceAfterBoxes} hộp
          </span>
          <div className="text-[11px] text-text-muted">{r.balanceAfterSqm} m²</div>
        </div>
      ),
    },
    {
      title: 'Thực hiện',
      key: 'actor',
      render: (_: unknown, r: StockMovement) => (
        <div className="text-xs text-text-muted">
          <span>{r.actor}</span>
        </div>
      ),
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <AuditOutlined className="text-brand-primary" />
            <span className="font-bold text-text-primary text-base">
              Chi tiết tồn kho: {balance.productSku}
            </span>
          </div>
          <span className="text-xs text-text-muted font-normal mt-0.5">
            Lô: {balance.lotNumber} · {balance.warehouseName} ({balance.locationCode})
          </span>
        </div>
      }
      width={720}
      extra={
        <div className="flex items-center gap-2">
          {balance.boxes > 0 && onOpenStatusChange && (
            <Button
              size="small"
              onClick={() => {
                onClose();
                onOpenStatusChange(balance);
              }}
            >
              <SwapOutlined className="mr-1" />
              Chuyển trạng thái
            </Button>
          )}
          {balance.status === 'available' && (
            <Button
              size="small"
              onClick={() => {
                onClose();
                navigate(
                  `/location-moves?sku=${encodeURIComponent(
                    balance.productSku,
                  )}&lot=${encodeURIComponent(balance.lotNumber)}&loc=${encodeURIComponent(
                    balance.locationCode,
                  )}`,
                );
              }}
            >
              <EnvironmentOutlined className="mr-1" />
              Chuyển vị trí
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Nhóm 1: Thông tin sản phẩm & Quy cách */}
        <div className="p-4 rounded-xl border border-border-default bg-fill-quaternary space-y-3">
          <div className="flex items-center justify-between border-b border-border-default pb-2">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
              <TagsOutlined className="text-brand-primary" />
              Thông tin sản phẩm & Quy cách
            </span>
            <Tag color={balance.grade === 'A1' ? 'success' : 'warning'}>
              Cấp {balance.grade}
            </Tag>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            <div>
              <span className="text-xs text-text-muted block">Tên sản phẩm</span>
              <span className="font-semibold text-text-primary">
                {balance.productName}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Mã SKU</span>
              <span className="font-semibold text-brand-primary font-mono">
                {balance.productSku}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Thương hiệu / Phân loại</span>
              <span className="text-text-secondary">
                {balance.brand} ({balance.category})
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Kích thước định danh</span>
              <span className="text-text-secondary">{balance.nominalSize}</span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Số lô sản xuất</span>
              <span className="font-semibold text-text-primary font-mono">
                {balance.lotNumber}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Tone / Calibre</span>
              <span className="text-text-secondary">
                Tone <strong className="text-brand-primary">{balance.colorTone}</strong> · Calibre{' '}
                <strong className="text-brand-primary">{balance.calibre}</strong>
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Định mức đóng gói</span>
              <span className="text-text-secondary">
                {balance.sqmPerBox} m²/hộp · {balance.piecesPerBox} viên/hộp
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">KCS Kiểm định</span>
              <span className="text-text-secondary">
                {balance.isQuarantined ? (
                  <Tag color="error">Phong toả KCS</Tag>
                ) : (
                  <Tag color="success">Đạt chuẩn KCS</Tag>
                )}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Tồn an toàn tối thiểu</span>
              <span className="text-text-secondary">
                {balance.minStockBoxes} hộp{' '}
                {balance.isBelowMinStock && (
                  <span className="text-color-error text-xs font-semibold">(Dưới mức)</span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Nhóm 2: Kho, Vị trí & Số lượng tồn */}
        <div className="p-4 rounded-xl border border-border-default bg-fill-quaternary space-y-3">
          <div className="flex items-center justify-between border-b border-border-default pb-2">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
              <EnvironmentOutlined className="text-brand-primary" />
              Kho lưu trữ & Số dư tồn kho
            </span>
            <Tag
              color={
                balance.status === 'available'
                  ? 'success'
                  : balance.status === 'reserved'
                    ? 'processing'
                    : balance.status === 'pending'
                      ? 'warning'
                      : 'error'
              }
            >
              {balance.status === 'available'
                ? 'Khả dụng'
                : balance.status === 'reserved'
                  ? 'Giữ chỗ'
                  : balance.status === 'pending'
                    ? 'Chờ xử lý'
                    : 'Hư hỏng'}
            </Tag>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div>
              <span className="text-xs text-text-muted block">Kho hàng</span>
              <span className="font-semibold text-text-primary">
                {balance.warehouseName}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Ô vị trí kệ</span>
              <span className="font-bold text-brand-primary font-mono">
                {balance.locationCode}
              </span>
              <span className="text-[11px] text-text-muted block truncate">
                {balance.locationName}
              </span>
            </div>
            <div>
              <span className="text-xs text-text-muted block">Số lượng nguyên hộp</span>
              <span className="font-bold text-text-primary text-base">
                {balance.boxes.toLocaleString()} hộp
              </span>
              {balance.oddPieces > 0 && (
                <span className="text-xs text-text-muted block">
                  + {balance.oddPieces} viên lẻ
                </span>
              )}
            </div>
            <div>
              <span className="text-xs text-text-muted block">Tổng diện tích</span>
              <span className="font-bold text-color-success text-base">
                {balance.sqm.toLocaleString()} m²
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm pt-2 border-t border-border-default">
            <div>
              <span className="text-xs text-text-muted block flex items-center gap-1">
                <CalendarOutlined /> Ngày nhập kho đầu
              </span>
              <span className="text-text-secondary">{balance.firstImportDate}</span>
            </div>
            <div>
              <span className="text-xs text-text-muted block flex items-center gap-1">
                <ClockCircleOutlined /> Tuổi kho
              </span>
              <span
                className={`font-semibold ${
                  balance.agingDays > 180 ? 'text-color-error' : 'text-text-secondary'
                }`}
              >
                {balance.agingDays} ngày
              </span>
            </div>

            {(isAccountant || isOwner) && (
              <>
                <div>
                  <span className="text-xs text-text-muted block flex items-center gap-1">
                    <DollarOutlined /> Đơn giá vốn
                  </span>
                  <span className="font-medium text-text-primary">
                    {formatCurrency(balance.unitCost)} / m²
                  </span>
                </div>
                <div>
                  <span className="text-xs text-text-muted block flex items-center gap-1">
                    <DollarOutlined /> Giá trị tồn kho
                  </span>
                  <span className="font-bold text-brand-primary">
                    {formatCurrency(balance.totalValue)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Nhóm 3: 20 biến động kho gần nhất */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1.5">
              <HistoryOutlined className="text-brand-primary" />
              Lịch sử 20 giao dịch biến động gần nhất
            </span>
            <span className="text-xs text-text-muted">
              Tổng số giao dịch: {movements.length}
            </span>
          </div>

          {movements.length === 0 ? (
            <div className="py-8 bg-fill-quaternary rounded-xl border border-border-default">
              <EmptyState
                description="Chưa có dữ liệu biến động kho cho số lô và sản phẩm này."
              />
            </div>
          ) : (
            <Table
              dataSource={movements}
              columns={movementColumns}
              rowKey="id"
              pagination={false}
              size="small"
              className="border border-border-default rounded-lg overflow-hidden"
            />
          )}
        </div>
      </div>
    </Drawer>
  );
});

InventoryBalanceDetailDrawer.displayName = 'InventoryBalanceDetailDrawer';

