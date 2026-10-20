import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  EyeOutlined,
  RollbackOutlined,
  SwapOutlined,
  TruckOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  EmptyState,
  SearchFilterInput,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { StockTransfer } from '@features/owner/ownerTypes';

interface TransfersTableCardProps {
  totalCount: number;
  filteredTransfers: StockTransfer[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedFromWh: string;
  setSelectedFromWh: (wh: string) => void;
  selectedToWh: string;
  setSelectedToWh: (wh: string) => void;
  selectedResolution: string;
  setSelectedResolution: (res: string) => void;
  discrepancyOnly: boolean;
  setDiscrepancyOnly: (d: boolean) => void;
  activeAdvancedCount: number;
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  clearAdvancedFilters: () => void;
  handleOpenAdvancedSearch: () => void;
  selectedRowKeys: React.Key[];
  setSelectedRowKeys: (keys: React.Key[]) => void;
  handleOpenDrawer: (item: StockTransfer) => void;
  handleOpenQuickApprove: (item: StockTransfer) => void;
  handleViewEvidence: (item: StockTransfer) => void;
  formatVND: (num: number) => string;
  pendingCount: number;
  completedCount: number;
  rejectedCount: number;
  canApprove?: boolean;
}

export const TransfersTableCard: React.FC<TransfersTableCardProps> = React.memo(({
  totalCount,
  filteredTransfers,
  searchQuery,
  setSearchQuery,
  activeTab,
  setActiveTab,
  selectedFromWh,
  setSelectedFromWh,
  selectedToWh,
  setSelectedToWh,
  selectedResolution,
  setSelectedResolution,
  discrepancyOnly,
  setDiscrepancyOnly,
  activeAdvancedCount,
  hasActiveFilters,
  clearAllFilters,
  clearAdvancedFilters,
  handleOpenAdvancedSearch,
  selectedRowKeys,
  setSelectedRowKeys,
  handleOpenDrawer: _handleOpenDrawer,
  handleOpenQuickApprove,
  handleViewEvidence,
  formatVND,
  pendingCount,
  completedCount,
  rejectedCount,
  canApprove = true,
}) => {
  const navigate = useNavigate();

  // Resolution Tag Helper
  const renderResolutionTag = (resType?: string) => {
    switch (resType) {
      case 'transit_damage':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <TruckOutlined className="text-[10px]" /> Vỡ do vận chuyển
          </span>
        );
      case 'source_loss':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Thất thoát kho xuất
          </span>
        );
      case 'dest_excess':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
            <CheckCircleOutlined className="text-[10px]" /> Nhận thừa kho đích
          </span>
        );
      case 'tone_calibre_mismatch':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
            <RollbackOutlined className="text-[10px]" /> Sai Tone/Calibre (Chuyển trả)
          </span>
        );
      case 'recount':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
            <ClockCircleOutlined className="text-[10px]" /> Yêu cầu đếm lại
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
            Chưa xác định
          </span>
        );
    }
  };

  // Table Columns
  const columns: ColumnsType<StockTransfer> = useMemo(() => [
    {
      title: 'Mã Phiếu & Thời Gian',
      key: 'code',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            variant="link"
            size="sm"
            className="h-auto! p-0! font-mono font-bold text-brand hover:underline"
            onClick={() => navigate(`/transfers/${r.id}`)}
          >
            {r.code}
          </Button>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <ClockCircleOutlined className="text-[10px]" />
            {r.transferDate}
          </div>
          {r.createdAdjustmentCode && (
            <div className="text-[10px] text-brand font-mono font-semibold bg-brand-light px-1.5 py-0.5 rounded border border-border-brand/30 inline-block">
              {r.createdAdjustmentCode}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tuyến Đường & Phương Tiện',
      key: 'route',
      width: 275,
      render: (_, r) => (
        <div className="space-y-1.5">
          <div className="font-semibold text-text-main text-xs flex items-center gap-1.5">
            <span className="truncate max-w-[125px]">{r.fromWarehouse}</span>
            <SwapOutlined className="text-brand shrink-0 text-xs mx-0.5" />
            <span className="truncate max-w-[125px]">{r.toWarehouse}</span>
          </div>

          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            <TruckOutlined className="text-text-secondary" />
            <span className="font-mono font-bold text-text-main">{r.vehiclePlate || '29C-842.15'}</span>
            <span>•</span>
            <span>{r.driverName || 'Nguyễn Văn Hùng'}</span>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-text-secondary">
            {r.distanceKm && <span>Cự ly: {r.distanceKm} km</span>}
            {r.totalBoxes && <span>• Tổng tải: {r.totalBoxes} hộp ({r.totalSqm?.toFixed(1)} m²)</span>}
          </div>
        </div>
      ),
    },
    {
      title: 'Mặt Hàng & Chi Tiết Chênh Lệch',
      key: 'discrepancy',
      width: 310,
      render: (_, r) => {
        if (!r.discrepancy) {
          return (
            <div className="space-y-1 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
                <CheckCircleOutlined className="text-[10px]" /> Khớp 100% số lượng
              </span>
              <div className="text-[11px] text-text-muted">
                {r.totalBoxes || 80} hộp • {r.totalSqm || 115.2} m² không phát sinh hư hỏng
              </div>
            </div>
          );
        }

        const d = r.discrepancy;
        const isLoss = d.diffQty < 0;

        return (
          <div className="space-y-1.5 py-1 text-xs">
            <div className="font-semibold text-text-main line-clamp-1">
              {d.productName}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
              <span>
                Lô: <strong className="font-mono text-brand">{d.lotNumber}</strong>
              </span>
              {d.colorTone && <span>Tone: <strong>{d.colorTone}</strong></span>}
              {d.calibre && <span>Cỡ: <strong className="font-mono">{d.calibre}</strong></span>}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-text-secondary flex items-center">
                Xuất: <strong>{d.exportQty}</strong> • Nhận: <strong>{d.importQty}</strong> <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" />
              </span>
              <span className={`font-mono font-bold ${isLoss ? 'text-status-error' : 'text-brand'}`}>
                {isLoss ? `Thiếu ${Math.abs(d.diffQty)} hộp` : `Thừa ${d.diffQty} hộp`}
              </span>
              <span className="font-mono font-bold text-status-error">
                ({formatVND(d.diffValue)})
              </span>
            </div>

            <div className="text-[11px] text-text-muted italic line-clamp-1">
              "{d.reason}"
            </div>

            <div className="pt-0.5">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<CameraOutlined />}
                onClick={() => handleViewEvidence(r)}
                className="h-6! px-1.5! text-[11px] text-brand hover:bg-brand-light border-0! font-medium"
              >
                Xem {r.evidencePhotos?.length || 2} ảnh hiện trường vỡ gạch
              </Button>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lịch Sử Tuyến (90 ngày)',
      key: 'history',
      width: 180,
      render: (_, r) => (
        <div className="text-[11px] text-text-muted space-y-1">
          <div>
            Số lần lệch: <strong className={r.discrepancyHistoryCount90d > 1 ? 'text-status-error' : 'text-text-main'}>
              {r.discrepancyHistoryCount90d} lần
            </strong>
          </div>
          <div>
            Lũy kế thiệt hại:{' '}
            <strong className="text-status-error font-mono">
              {formatVND(r.cumulativeDiscrepancyValue)}
            </strong>
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái & Hướng Xử Lý',
      key: 'status',
      width: 170,
      render: (_, r) => {
        if (r.status === 'discrepancy_pending') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <ClockCircleOutlined className="text-[10px]" /> Chênh lệch chờ duyệt
              </span>
              <div className="text-[10px] text-text-muted">Đề xuất: {r.discrepancy?.proposal ? 'Vỡ do xe' : 'Đếm lại'}</div>
            </div>
          );
        }

        if (r.status === 'completed') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <CheckCircleOutlined className="text-[10px]" /> Đã hoàn tất
              </span>
              {r.discrepancy && (
                <div>{renderResolutionTag(r.discrepancy.resolvedType)}</div>
              )}
            </div>
          );
        }

        return (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined className="text-[10px]" /> Yêu cầu đếm lại
            </span>
            <div className="text-[10px] text-text-muted line-clamp-1">{r.rejectionReason}</div>
          </div>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => {
        const isPending = record.status === 'discrepancy_pending';
        return (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/transfers/${record.id}`)}
              leftIcon={<EyeOutlined />}
              className="text-xs"
            >
              Chi tiết
            </Button>
            {canApprove && isPending && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenQuickApprove(record)}
                className="text-xs"
              >
                Duyệt
              </Button>
            )}
          </div>
        );
      },
    },
  ], [navigate, handleOpenQuickApprove, handleViewEvidence, formatVND, canApprove]);

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
      {/* Toolbar */}
      <div className="px-5 py-4 sm:px-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs sm:text-sm text-text-secondary whitespace-nowrap">
            Tìm thấy <strong className="text-brand font-bold text-sm sm:text-base">{filteredTransfers.length}</strong> / {totalCount} chuyến chuyển kho
          </span>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="text-text-muted hover:text-status-error text-xs font-medium px-2.5!"
            >
              Xoá tất cả bộ lọc
            </Button>
          )}
        </div>

        <div className="flex items-center justify-end">
          <div className="w-full sm:w-[400px] lg:w-[440px]">
            <SearchFilterInput
              placeholder="Tìm mã phiếu, kho xuất, kho đích, lái xe, biển số..."
              value={searchQuery}
              onChange={setSearchQuery}
              onOpenFilter={handleOpenAdvancedSearch}
              hasActiveFilter={activeAdvancedCount > 0}
              width="100%"
            />
          </div>
        </div>
      </div>

      {/* Active Filter Badges */}
      {activeAdvancedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 sm:px-6 border-b border-border-divider/50 bg-bg-neutral/40">
          <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
          {selectedFromWh !== 'all' && (
            <Tag
              closable
              onClose={() => setSelectedFromWh('all')}
              className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Kho xuất: {selectedFromWh}
            </Tag>
          )}
          {selectedToWh !== 'all' && (
            <Tag
              closable
              onClose={() => setSelectedToWh('all')}
              className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Kho đích: {selectedToWh}
            </Tag>
          )}
          {selectedResolution !== 'all' && (
            <Tag
              closable
              onClose={() => setSelectedResolution('all')}
              className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Hướng xử lý: {selectedResolution}
            </Tag>
          )}
          {discrepancyOnly && (
            <Tag
              closable
              onClose={() => setDiscrepancyOnly(false)}
              className="rounded-full bg-red-100 border-red-300 text-status-error text-[11px] px-2.5 py-0.5 font-bold"
            >
              Chỉ hiện chuyến có chênh lệch
            </Tag>
          )}
        </div>
      )}

      {/* Segment Tabs */}
      <div className="px-5 pt-3 sm:px-6 sm:pt-4 border-b border-border-divider bg-bg-neutral/15">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k)}
          items={[
            {
              key: 'discrepancy_pending',
              label: (
                <span className="flex items-center gap-1.5 font-semibold text-xs sm:text-sm">
                  Chênh lệch chờ duyệt
                  <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                    {pendingCount}
                  </span>
                </span>
              ),
            },
            {
              key: 'completed',
              label: `Đã hoàn tất (${completedCount})`,
            },
            {
              key: 'transit_damage',
              label: 'Vỡ do vận chuyển',
            },
            {
              key: 'source_loss',
              label: 'Thất thoát kho nguồn',
            },
            {
              key: 'tone_calibre_mismatch',
              label: 'Sai Tone/Calibre',
            },
            {
              key: 'rejected',
              label: `Yêu cầu đếm lại (${rejectedCount})`,
            },
            {
              key: 'all',
              label: `Tất cả chuyến (${totalCount})`,
            },
          ]}
        />
      </div>

      {/* Table */}
      <Table<StockTransfer>
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
        }}
        columns={columns}
        dataSource={filteredTransfers}
        rowKey="id"
        pagination={false}
        className="overflow-x-auto"
        locale={{
          emptyText: (
            <EmptyState
              description="Không tìm thấy chuyến chuyển kho nào phù hợp với bộ lọc hiện tại"
              action={
                hasActiveFilters ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      clearAdvancedFilters();
                    }}
                  >
                    Xóa bộ lọc
                  </Button>
                ) : undefined
              }
            />
          ),
        }}
      />
    </Card>
  );
});

TransfersTableCard.displayName = 'TransfersTableCard';
