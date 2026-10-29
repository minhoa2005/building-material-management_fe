import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AuditOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LockOutlined,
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
import type { StocktakeAudit } from '@features/stocktakes/types';

interface StocktakesTableCardProps {
  audits: StocktakeAudit[];
  filteredAudits: StocktakeAudit[];
  activeTab: string;
  setActiveTab: (tab: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onOpenAdvancedSearch: () => void;
  activeAdvancedCount: number;
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  selectedWarehouse: string;
  setSelectedWarehouse: (v: string) => void;
  selectedType: string;
  setSelectedType: (v: string) => void;
  blindOnly: boolean;
  setBlindOnly: (v: boolean) => void;
  inProgressCount: number;
  discrepancyCount: number;
  completedCount: number;
  draftCount: number;
  onOpenDrawer: (audit: StocktakeAudit) => void;
  onOpenSimulator: () => void;
  formatVND: (num: number) => string;
}

export const StocktakesTableCard: React.FC<StocktakesTableCardProps> = React.memo(({
  audits,
  filteredAudits,
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  onOpenAdvancedSearch,
  activeAdvancedCount,
  hasActiveFilters,
  clearAllFilters,
  selectedWarehouse,
  setSelectedWarehouse,
  selectedType,
  setSelectedType,
  blindOnly,
  setBlindOnly,
  inProgressCount,
  discrepancyCount,
  completedCount,
  draftCount,
  onOpenDrawer,
  onOpenSimulator: _onOpenSimulator,
  formatVND,
}) => {
  const navigate = useNavigate();

  // Columns definition
  const columns: ColumnsType<StocktakeAudit> = useMemo(() => [
    {
      title: 'Mã Đợt & Ngày Bắt Đầu',
      key: 'code',
      width: 175,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            variant="link"
            size="sm"
            onClick={() => navigate(`/stocktakes/${r.id}`)}
            className="p-0 h-auto font-mono font-bold text-brand hover:underline"
          >
            {r.code}
          </Button>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <CalendarOutlined className="text-[10px]" />
            Bắt đầu: {r.countStartDate}
          </div>
          {r.adjustmentCode && (
            <Button
              variant="link"
              size="sm"
              onClick={() => navigate('/adjustments')}
              className="p-0! h-auto! text-[10px] text-brand font-mono font-semibold bg-bg-neutral px-1.5 py-0.5 rounded border border-border-divider inline-block hover:underline"
            >
              {r.adjustmentCode}
            </Button>
          )}
        </div>
      ),
    },
    {
      title: 'Tên Đợt Kiểm Kê & Phạm Vi Kho',
      key: 'title',
      render: (_, r) => (
        <div className="space-y-1 py-1">
          <div className="font-semibold text-text-main text-xs">{r.title}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-brand">{r.warehouseName}</span>
            <span>•</span>
            <span>{r.scope}</span>
          </div>
          <div className="text-[10px] text-text-secondary">
            Phụ trách: <strong>{r.managerName}</strong> • Cut-off: <span className="font-mono">{r.cutOffTime}</span>
          </div>
        </div>
      ),
    },
    {
      title: 'Chính Sách & Thiết Lập Đếm',
      key: 'settings',
      width: 220,
      render: (_, r) => (
        <div className="text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {r.blindCount ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
                <EyeInvisibleOutlined className="text-[10px]" /> Đếm mù (ẩn sổ)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
                Hiện sổ sách
              </span>
            )}

            {r.lockTransactions && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
                <LockOutlined className="text-[9px]" /> Khóa xuất nhập
              </span>
            )}
          </div>

          <div className="text-[11px] text-text-muted">
            Đếm {r.countTimes} lần chéo độc lập • {r.participants.length} nhân sự
          </div>
        </div>
      ),
    },
    {
      title: 'Quy Mô & Độ Chuẩn Xác Sổ Sách',
      key: 'scale',
      width: 220,
      render: (_, r) => (
        <div className="text-xs space-y-1">
          <div className="flex items-baseline justify-between gap-1">
            <span className="font-mono font-bold text-text-main">{formatVND(r.estValue)}</span>
            {r.accuracyRatePercent !== undefined && (
              <span
                className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded ${
                  r.accuracyRatePercent >= 98.0
                    ? 'bg-bg-neutral text-text-main border border-border-divider'
                    : 'bg-status-error/10 text-status-error border border-status-error/20'
                }`}
              >
                Khớp {r.accuracyRatePercent}%
              </span>
            )}
          </div>

          <div className="text-[11px] text-text-muted">
            {r.totalLines} dòng tồn • {r.totalProducts} mặt hàng gạch
          </div>

          {r.discrepancyLinesCount !== undefined && r.discrepancyLinesCount > 0 ? (
            <div className="text-[11px] font-semibold text-status-error flex items-center gap-1">
              <WarningOutlined className="text-[10px]" /> Lệch {r.discrepancyLinesCount} dòng ({formatVND(r.totalDiffValue || 0)})
            </div>
          ) : r.status === 'completed' ? (
            <div className="text-[11px] font-medium text-text-muted">
              Số liệu chuẩn xác 100%
            </div>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 140,
      render: (st: string) => {
        if (st === 'in_progress') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-brand-light text-brand border border-brand/20">
              <ClockCircleOutlined className="text-[10px]" /> Đang đếm
            </span>
          );
        }
        if (st === 'completed') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-brand border border-border-brand/40">
              <CheckCircleOutlined className="text-[10px]" /> Hoàn tất
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-text-muted border border-border-divider">
            Nháp / Lên lịch
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/stocktakes/${record.id}`)}
            leftIcon={<AuditOutlined />}
            className="text-xs"
          >
            {record.status === 'completed' ? 'Đối soát' : 'Vào đếm'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenDrawer(record)}
            leftIcon={<EyeOutlined />}
            className="text-xs"
          >
            Xem nhanh
          </Button>
        </div>
      ),
    },
  ], [onOpenDrawer, formatVND, navigate]);

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
      {/* Toolbar */}
      <div className="px-5 py-4 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted whitespace-nowrap">
            Tìm thấy <strong className="text-brand font-bold">{filteredAudits.length}</strong> / {audits.length} đợt kiểm kê
          </span>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="text-text-muted hover:text-status-error text-xs font-medium px-2!"
            >
              Xoá tất cả bộ lọc
            </Button>
          )}
        </div>

        <div className="flex items-center justify-end">
          <div className="w-full sm:w-[400px] lg:w-[440px]">
            <SearchFilterInput
              placeholder="Tìm mã đợt, tên đợt, kho kiểm kê, phụ trách..."
              value={searchQuery}
              onChange={setSearchQuery}
              onOpenFilter={onOpenAdvancedSearch}
              hasActiveFilter={activeAdvancedCount > 0}
              width="100%"
            />
          </div>
        </div>
      </div>

      {/* Active Filter Badges */}
      {activeAdvancedCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-border-divider/50 bg-bg-neutral/40">
          <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
          {selectedWarehouse !== 'all' && (
            <Tag
              closable
              onClose={() => setSelectedWarehouse('all')}
              className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Kho: {selectedWarehouse}
            </Tag>
          )}
          {selectedType !== 'all' && (
            <Tag
              closable
              onClose={() => setSelectedType('all')}
              className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Hình thức: {selectedType === 'all' ? 'Toàn bộ kho' : selectedType === 'category' ? 'Theo nhóm gạch' : 'Theo phân khu'}
            </Tag>
          )}
          {blindOnly && (
            <Tag
              closable
              onClose={() => setBlindOnly(false)}
              className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5 font-bold"
            >
              Chính sách đếm mù
            </Tag>
          )}
        </div>
      )}

      {/* Lifecycle Tabs */}
      <div className="px-5 pt-2 border-b border-border-divider">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'all',
              label: `Tất cả (${audits.length})`,
            },
            {
              key: 'in_progress',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  Đang kiểm đếm
                  <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                    {inProgressCount}
                  </span>
                </span>
              ),
            },
            {
              key: 'discrepancy',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  Có chênh lệch
                  {discrepancyCount > 0 && (
                    <span className="rounded-full bg-status-error/10 px-2 py-0.5 text-[11px] font-bold text-status-error">
                      {discrepancyCount}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'completed',
              label: `Đã hoàn tất (${completedCount})`,
            },
            {
              key: 'draft',
              label: `Kế hoạch nháp (${draftCount})`,
            },
          ]}
        />
      </div>

      {/* Table */}
      <Table<StocktakeAudit>
        columns={columns}
        dataSource={filteredAudits}
        rowKey="id"
        pagination={false}
        className="overflow-x-auto"
        locale={{
          emptyText: (
            <EmptyState
              variant="simple"
              description={
                <div className="space-y-1 py-4">
                  <p className="text-sm font-semibold text-text-main">Không tìm thấy đợt kiểm kê phù hợp</p>
                  <p className="text-xs text-text-muted">
                    Vui lòng thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc kho / trạng thái
                  </p>
                </div>
              }
              action={
                hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={clearAllFilters}>
                    Xoá tất cả bộ lọc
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

StocktakesTableCard.displayName = 'StocktakesTableCard';

