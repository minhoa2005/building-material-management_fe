import React, { useMemo } from 'react';
import {
  BarcodeOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  HistoryOutlined,
  PercentageOutlined,
} from '@ant-design/icons';
import { Button, Card, Table } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { TileLot } from '@features/owner/ownerTypes';

interface LotsTableCardProps {
  filteredLots: TileLot[];
  totalLotsCount: number;
  onOpenDetail: (lot: TileLot) => void;
  onOpenEdit: (lot: TileLot) => void;
  onOpenCreateLabelForLot: (lot: TileLot) => void;
  onOpenTraceModal: (lot: TileLot) => void;
  oddLotThreshold: number;
  canEdit?: boolean;
}

export const LotsTableCard: React.FC<LotsTableCardProps> = React.memo(({
  filteredLots,
  totalLotsCount: _totalLotsCount,
  onOpenDetail,
  onOpenEdit,
  onOpenCreateLabelForLot,
  onOpenTraceModal,
  oddLotThreshold,
  canEdit = true,
}) => {
  const columns: ColumnsType<TileLot> = useMemo(() => [
    {
      title: 'Mã Lô & Mẻ Nung',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      fixed: 'left',
      width: 175,
      render: (code: string, record) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              onClick={() => onOpenDetail(record)}
              className="font-mono font-bold text-brand hover:underline cursor-pointer text-sm"
              title="Nhấn để xem hồ sơ chi tiết kỹ thuật của lô"
            >
              {code}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {record.factoryBatchCode && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-bg-neutral-pill text-text-secondary border border-border-divider">
                {record.factoryBatchCode}
              </span>
            )}
            {record.fifoPriority && (
              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-light text-brand">
                FIFO #{record.fifoPriority}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Sản Phẩm & Phẩm Cấp',
      key: 'product',
      width: 230,
      render: (_, record) => (
        <div className="space-y-0.5">
          <span
            onClick={() => onOpenDetail(record)}
            className="font-semibold text-text-main hover:text-brand cursor-pointer block leading-snug line-clamp-2"
          >
            {record.productName}
          </span>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-mono text-text-muted">{record.productSku}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-status-success/10 text-status-success border border-status-success/30">
              {record.grade || 'A1'}
            </span>
            {record.nominalSize && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-bg-neutral-pill text-text-secondary">
                {record.nominalSize}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Tone Màu & Sắc Độ',
      dataIndex: 'colorTone',
      key: 'colorTone',
      width: 190,
      render: (tone: string, record) => {
        const hex = record.hexColor || '#E8D8C8';
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-border-standard shadow-xs shrink-0"
                style={{ backgroundColor: hex }}
                title={`Mã màu đại diện: ${hex}`}
              />
              <span className="font-semibold text-text-main text-xs">{tone}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-bg-neutral-pill text-text-secondary border-border-divider font-mono">
                Độ biến màu: {record.shadeVariation || 'V2'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Cỡ Gạch & Dung Sai',
      key: 'calibre',
      width: 170,
      render: (_, record) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-text-main text-xs">{record.calibre}</span>
          </div>
          <div className="text-[11px] text-text-muted font-mono">
            Thực tế: <strong className="text-text-main">{record.actualSizeMm || 'Chuẩn'}</strong>
          </div>
          {record.dimensionToleranceMm !== undefined && (
            <div className="text-[10px] text-text-secondary">
              Dung sai: <span className="font-mono font-medium">{record.dimensionToleranceMm > 0 ? `+${record.dimensionToleranceMm}` : record.dimensionToleranceMm} mm</span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ngày Nhập & Tuổi Kho',
      dataIndex: 'firstImportDate',
      key: 'firstImportDate',
      width: 160,
      sorter: (a, b) => a.firstImportDate.localeCompare(b.firstImportDate),
      defaultSortOrder: 'ascend',
      render: (date: string, record) => {
        const days = record.agingDays || 15;
        const isLongAging = days >= 90;
        return (
          <div className="space-y-1">
            <span className="text-xs font-mono text-text-main block">{date}</span>
            <div className="flex items-center gap-1">
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded flex items-center gap-1 ${
                  isLongAging
                    ? 'bg-brand-light text-brand border border-border-brand/30'
                    : 'bg-bg-neutral-pill text-text-muted border border-border-divider'
                }`}
              >
                <ClockCircleOutlined className="text-[9px]" /> {days} ngày
              </span>
              {isLongAging && (
                <span className="text-[9px] font-bold text-brand">Ưu tiên FIFO</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Tồn Kho & Khả Dụng',
      key: 'stock',
      width: 200,
      render: (_, record) => {
        const isOdd = record.isOddLot || record.remainingSqm < oddLotThreshold;
        const reserved = record.reservedBoxes || 0;
        const availableBoxes = Math.max(0, record.remainingBoxes - reserved);
        const availableSqm = Number((availableBoxes * (record.sqmPerBox || 1.44)).toFixed(1));
        const total = Math.max(record.initialImportBoxes, record.remainingBoxes);
        const percent = total > 0 ? Math.round((record.remainingBoxes / total) * 100) : 0;

        return (
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="font-bold text-text-main font-mono text-xs">
                {record.remainingBoxes} hộp ({record.remainingSqm} m²)
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-bg-neutral-pill rounded-full h-1.5 overflow-hidden border border-border-divider">
              <div
                className={`h-full rounded-full ${
                  record.qualityStatus === 'quarantine'
                    ? 'bg-status-error'
                    : 'bg-brand'
                }`}
                style={{ width: `${Math.min(100, Math.max(8, percent))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-text-muted">
              <span>Khả dụng: <strong className="text-status-success font-mono">{availableBoxes} h</strong> ({availableSqm}m²)</span>
              {reserved > 0 && (
                <span className="text-text-secondary font-mono text-[10px]">Giữ: {reserved}h</span>
              )}
            </div>

            {isOdd && (
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-brand-light text-brand border border-border-brand/30">
                  <PercentageOutlined className="text-[9px]" /> Lô lẻ &lt;{oddLotThreshold}m² (-{record.salesDiscountSuggested || 15}%)
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Chất Lượng KCS',
      dataIndex: 'qualityStatus',
      key: 'qualityStatus',
      width: 150,
      render: (status: 'normal' | 'monitoring' | 'quarantine', record) => {
        if (status === 'quarantine') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
                <ExclamationCircleOutlined /> Phong toả
              </span>
              <span className="block text-[10px] text-status-error font-medium line-clamp-1" title={record.quarantineReason}>
                {record.quarantineReason || 'Chặn xuất bán'}
              </span>
            </div>
          );
        }
        if (status === 'monitoring') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-bg-neutral-pill text-text-secondary border border-border-divider">
                <ClockCircleOutlined /> Theo dõi tồn
              </span>
              <span className="block text-[10px] text-text-muted">
                Kiểm tra định kỳ
              </span>
            </div>
          );
        }
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success border border-status-success/30">
              <CheckCircleOutlined /> Đạt KCS A1
            </span>
            {record.inspectorName && (
              <span className="block text-[10px] text-text-muted line-clamp-1" title={record.inspectorName}>
                {record.inspectorName}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Kho & Pallet Vị Trí',
      key: 'location',
      width: 170,
      render: (_, record) => (
        <div className="space-y-0.5 text-xs">
          <span className="text-text-muted block">{record.warehouseName}</span>
          <div className="flex items-center gap-1.5">
            <strong className="text-text-main font-mono bg-bg-neutral-pill px-1.5 py-0.5 rounded border border-border-divider text-[11px]">
              {record.locationName}
            </strong>
            {record.palletsCount !== undefined && (
              <span className="text-[11px] text-text-secondary font-mono">
                {record.palletsCount} Pallet
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 250,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<EyeOutlined />}
            onClick={() => onOpenDetail(record)}
            className="!px-2 text-brand hover:bg-brand-light"
          >
            Chi tiết
          </Button>
          {canEdit && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<EditOutlined />}
              onClick={() => onOpenEdit(record)}
              className="!px-2"
            >
              Sửa
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<BarcodeOutlined />}
            onClick={() => onOpenCreateLabelForLot(record)}
            className="!px-2 text-text-main hover:text-brand font-medium"
            title="Tạo và in tem mã vạch cho lô này"
          >
            In tem
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<HistoryOutlined />}
            onClick={() => onOpenTraceModal(record)}
            className="!px-2 text-text-muted"
            title="Truy xuất nguồn gốc xuất nhập"
          >
            Nguồn gốc
          </Button>
        </div>
      ),
    },
  ], [onOpenDetail, onOpenEdit, onOpenCreateLabelForLot, onOpenTraceModal, oddLotThreshold, canEdit]);

  return (
    <Card className="border-border-divider p-0 overflow-hidden">
      <Table<TileLot>
        columns={columns}
        dataSource={filteredLots}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showTotal: (t) => `Tổng cộng ${t} lô gạch trong hệ thống`,
        }}
        scroll={{ x: 1550 }}
      />
    </Card>
  );
});

LotsTableCard.displayName = 'LotsTableCard';
