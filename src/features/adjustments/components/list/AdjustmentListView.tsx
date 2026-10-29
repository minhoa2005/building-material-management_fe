import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AccountBookOutlined,
  AppstoreOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FileTextOutlined,
  FilterOutlined,
  InfoCircleOutlined,
  MinusCircleOutlined,
  PlusCircleOutlined,
  PrinterOutlined,
  ReloadOutlined,
  ShopOutlined,
  SwapOutlined,
  ThunderboltOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  EmptyState,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { AdjustmentItem, StockAdjustment } from '@features/adjustments/types';
import {
  type AdjustmentsStats,
  type EvidencePhoto,
  formatVND,
} from '../types';
import {
  renderReasonBadge,
  renderSeverityBadge,
  renderSourceDocBadge,
} from '../badges';

export interface AdjustmentListViewProps {
  adjustments: StockAdjustment[];
  filtered: StockAdjustment[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedWarehouse: string;
  onSelectWarehouse: (w: string) => void;
  selectedSourceType: string;
  onSelectSourceType: (s: string) => void;
  selectedReasonCategory: string;
  onSelectReasonCategory: (r: string) => void;
  selectedSeverity: string;
  onSelectSeverity: (s: string) => void;
  lossOnly: boolean;
  onToggleLossOnly: (v: boolean) => void;
  selectedRowKeys: React.Key[];
  onSelectRowKeys: (keys: React.Key[]) => void;
  stats: AdjustmentsStats;
  warehouseOptions: string[];
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  clearAdvancedFilters: () => void;
  onOpenDrawer: (item: StockAdjustment) => void;
  onQuickApprove: (item: StockAdjustment) => void;
  onOpenPrint: (item: StockAdjustment) => void;
  onOpenPhotos: (photos: EvidencePhoto[], slipCode: string) => void;
  canApprove?: boolean;
}

export const AdjustmentListView: React.FC<AdjustmentListViewProps> = ({
  adjustments,
  filtered,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  selectedWarehouse,
  onSelectWarehouse,
  selectedSourceType,
  onSelectSourceType,
  selectedReasonCategory,
  onSelectReasonCategory,
  selectedSeverity,
  onSelectSeverity,
  lossOnly,
  onToggleLossOnly,
  selectedRowKeys,
  onSelectRowKeys,
  stats,
  warehouseOptions,
  hasActiveFilters,
  clearAllFilters,
  clearAdvancedFilters,
  onOpenDrawer,
  onQuickApprove,
  onOpenPrint,
  onOpenPhotos,
  canApprove = true,
}) => {
  const navigate = useNavigate();

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState(selectedWarehouse);
  const [draftSourceType, setDraftSourceType] = useState(selectedSourceType);
  const [draftReasonCategory, setDraftReasonCategory] = useState(selectedReasonCategory);
  const [draftSeverity, setDraftSeverity] = useState(selectedSeverity);
  const [draftLossOnly, setDraftLossOnly] = useState(lossOnly);

  const activeAdvancedCount =
    (selectedWarehouse !== 'all' ? 1 : 0) +
    (selectedSourceType !== 'all' ? 1 : 0) +
    (selectedReasonCategory !== 'all' ? 1 : 0) +
    (selectedSeverity !== 'all' ? 1 : 0) +
    (lossOnly ? 1 : 0);

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftSourceType(selectedSourceType);
    setDraftReasonCategory(selectedReasonCategory);
    setDraftSeverity(selectedSeverity);
    setDraftLossOnly(lossOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    onSelectWarehouse(draftWarehouse);
    onSelectSourceType(draftSourceType);
    onSelectReasonCategory(draftReasonCategory);
    onSelectSeverity(draftSeverity);
    onToggleLossOnly(draftLossOnly);
    setAdvancedSearchOpen(false);
  };

  // Main table columns
  const columns: ColumnsType<StockAdjustment> = [
    {
      title: 'Mã Phiếu & Nguồn',
      key: 'code',
      width: 200,
      render: (_, r) => (
        <div className="space-y-1">
          <div>
            <Button
              variant="link"
              size="sm"
              onClick={() => onOpenDrawer(r)}
              className="p-0! h-auto! font-mono font-bold text-brand hover:underline text-sm"
            >
              {r.code}
            </Button>
          </div>
          <div>
            {r.sourceDocType === 'stocktake' ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('/stocktakes')}
                className="p-0! h-auto! font-mono text-xs text-brand font-semibold hover:underline"
              >
                {r.sourceDoc}
              </Button>
            ) : r.sourceDocType === 'transfer_discrepancy' ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('/transfers')}
                className="p-0! h-auto! font-mono text-xs text-brand font-semibold hover:underline"
              >
                {r.sourceDoc}
              </Button>
            ) : (
              <span className="font-mono text-xs text-text-main font-semibold">{r.sourceDoc}</span>
            )}
          </div>
          <div>{renderSourceDocBadge(r.sourceDocType)}</div>
          {r.createdBy && (
            <div className="text-[10px] text-text-muted truncate max-w-[190px] flex items-center gap-1" title={r.createdBy}>
              <UserOutlined className="text-[10px] text-text-muted shrink-0" />
              <span>Lập bởi: <strong className="text-text-secondary">{r.createdBy}</strong></span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Kho & Khu Vực Kệ',
      key: 'warehouse',
      width: 175,
      render: (_, r) => (
        <div className="space-y-1">
          <span className="font-semibold text-text-main text-xs flex items-center gap-1">
            <ShopOutlined className="text-brand text-xs shrink-0" />
            {r.warehouseName}
          </span>
          {r.warehouseZone ? (
            <span className="inline-block text-[11px] text-text-secondary bg-bg-neutral/70 px-1.5 py-0.5 rounded border border-border-divider/50">
              {r.warehouseZone}
            </span>
          ) : (
            <span className="text-[11px] text-text-muted italic">Toàn bộ kho</span>
          )}
          {r.department && (
            <div className="text-[10px] text-text-muted truncate">
              {r.department}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Nguyên Nhân & Mức Độ',
      key: 'reasonSeverity',
      width: 155,
      render: (_, r) => (
        <div className="space-y-1">
          <div>{renderReasonBadge(r.reasonCategory)}</div>
          <div>{renderSeverityBadge(r.totalImpactValue, r.severity)}</div>
          {r.evidencePhotos && r.evidencePhotos.length > 0 && (
            <Button
              variant="link"
              size="sm"
              onClick={() => onOpenPhotos(r.evidencePhotos || [], r.code)}
              className="p-0! h-auto! text-[11px] text-brand flex items-center gap-1 font-semibold hover:underline"
            >
              <CameraOutlined className="text-xs" />
              {r.evidencePhotos.length} ảnh hiện trường
            </Button>
          )}
        </div>
      ),
    },
    {
      title: 'Chi Tiết Gạch & Lô',
      key: 'itemsSummary',
      width: 250,
      render: (_, r) => {
        if (!r.items || r.items.length === 0) {
          return <span className="text-xs text-text-muted italic">Chưa có dòng gạch</span>;
        }
        const firstItem = r.items[0];
        const remainingCount = r.items.length - 1;
        return (
          <div className="space-y-1">
            <div className="font-medium text-xs text-text-main line-clamp-1" title={firstItem.productName}>
              {firstItem.productName}
            </div>
            <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-1">
              <span className="font-mono text-brand font-semibold">{firstItem.productSku}</span>
              {firstItem.lotNumber && (
                <span className="font-mono bg-bg-neutral px-1 rounded text-text-secondary">
                  Lô {firstItem.lotNumber}
                </span>
              )}
              {firstItem.colorTone && (
                <span className="bg-brand-light text-brand px-1 rounded font-semibold text-[10px]">
                  Tone {firstItem.colorTone}
                </span>
              )}
              {firstItem.calibre && (
                <span className="bg-bg-neutral text-text-secondary px-1 rounded font-mono text-[10px]">
                  Cal {firstItem.calibre}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] text-text-muted pt-0.5">
              <span className="text-brand font-semibold">
                {r.items.length} mã gạch điều chỉnh
              </span>
              {remainingCount > 0 && (
                <span className="text-[10px] text-brand font-medium flex items-center gap-1 bg-brand-light/40 px-1.5 py-0.5 rounded">
                  <PlusCircleOutlined className="text-[10px]" /> Bấm xem tất cả
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Biến Động Tồn (Hộp & m²)',
      key: 'diffVariance',
      width: 165,
      render: (_, r) => {
        const netBoxes = r.totalIncreaseQty - r.totalDecreaseQty;
        const isNegative = netBoxes < 0;
        const sqm = r.totalImpactSqm ?? Math.round(netBoxes * 1.44 * 100) / 100;
        return (
          <div>
            <div className={`font-mono font-bold text-sm ${isNegative ? 'text-status-error' : 'text-brand'}`}>
              {netBoxes > 0 ? `+${netBoxes}` : netBoxes} hộp
            </div>
            <div className="text-[11px] text-text-secondary font-mono">
              {sqm > 0 ? `+${sqm}` : sqm} m²
            </div>
            {r.totalIncreaseQty > 0 && r.totalDecreaseQty > 0 && (
              <div className="text-[10px] text-text-muted mt-0.5">
                (+{r.totalIncreaseQty} / -{r.totalDecreaseQty})
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tác Động Tài Chính',
      dataIndex: 'totalImpactValue',
      key: 'totalImpactValue',
      width: 175,
      sorter: (a, b) => a.totalImpactValue - b.totalImpactValue,
      render: (val: number, r) => {
        const isNeg = val < 0;
        return (
          <div className="space-y-1">
            <div className={`font-bold font-mono text-sm ${isNeg ? 'text-status-error' : 'text-brand'}`}>
              {formatVND(val)}
            </div>
            {r.accountingAccount ? (
              <span className="inline-block text-[10px] font-semibold bg-bg-neutral text-text-main px-1.5 py-0.5 rounded border border-border-divider">
                {r.accountingAccount}
              </span>
            ) : (
              <span className="inline-block text-[10px] text-text-muted bg-bg-neutral px-1.5 py-0.5 rounded">
                Chưa định khoản
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Ngày Tạo & Trạng Thái',
      key: 'status',
      width: 155,
      render: (_, r) => (
        <div className="space-y-1">
          <span className="text-[11px] text-text-muted block">{r.createdAt}</span>
          {r.status === 'pending' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-brand-light text-brand border border-brand/20">
              <ClockCircleOutlined className="text-[10px]" /> Chờ duyệt
            </span>
          )}
          {(r.status === 'approved' || r.status === 'applied') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-brand border border-border-brand/40">
              <CheckCircleOutlined className="text-[10px]" /> Đã áp dụng
            </span>
          )}
          {r.status === 'rejected' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/20">
              <CloseCircleOutlined className="text-[10px]" /> Từ chối
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 205,
      fixed: 'right',
      render: (_, r) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onOpenDrawer(r)}
            className="text-xs"
            leftIcon={<EyeOutlined />}
          >
            {canApprove && r.status === 'pending' ? 'Duyệt' : 'Xem'}
          </Button>
          {canApprove && r.status === 'pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onQuickApprove(r)}
              className="text-xs border-brand text-brand hover:bg-brand-light"
              leftIcon={<ThunderboltOutlined />}
            >
              Duyệt nhanh
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenPrint(r)}
            className="text-xs text-text-muted hover:text-brand px-1.5!"
            title="Xem và in biên bản điều chỉnh"
          >
            <PrinterOutlined className="text-sm" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/adjustments/${r.id}`)}
            className="text-xs text-text-muted hover:text-brand px-1.5!"
            title="Mở toàn trang chi tiết"
            rightIcon={<ArrowRightOutlined className="text-[10px]" />}
          >
            Chi tiết
          </Button>
        </div>
      ),
    },
  ];

  // Drawer items columns for expanded row
  const detailItemColumns: ColumnsType<AdjustmentItem> = [
    {
      title: 'Sản Phẩm & Lô Gạch',
      key: 'product',
      width: 210,
      render: (_, item) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-text-main text-xs">{item.productName}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            SKU: <span className="font-mono text-brand font-bold">{item.productSku}</span>
            • Lô: <span className="font-mono text-text-main font-semibold">{item.lotNumber}</span>
          </div>
          <div className="flex items-center gap-1 text-[10px]">
            {item.colorTone && (
              <span className="bg-brand-light text-brand px-1 rounded font-semibold">
                Tone: {item.colorTone}
              </span>
            )}
            {item.calibre && (
              <span className="bg-bg-neutral text-text-secondary px-1 rounded font-mono">
                Cal: {item.calibre}
              </span>
            )}
            {item.locationCode && (
              <span className="bg-bg-neutral text-brand px-1 rounded font-mono font-semibold">
                Kệ: {item.locationCode}
              </span>
            )}
          </div>
          {item.reason && (
            <div className="mt-1 text-[11px] text-status-error bg-status-error/5 p-1 rounded border border-status-error/20">
              Lý do: {item.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tồn Sổ Sách',
      dataIndex: 'bookQty',
      key: 'bookQty',
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-semibold text-text-main">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Thực Tế',
      dataIndex: 'actualQty',
      key: 'actualQty',
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-brand">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Chênh Lệch',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 110,
      render: (v, item) => {
        const diffSqm = item.diffSqm ?? Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <div className={`font-mono font-bold ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
              {v > 0 ? `+${v}` : v} hộp
            </div>
            <div className="text-[10px] font-mono text-text-secondary">
              {diffSqm > 0 ? `+${diffSqm}` : diffSqm} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trị Giá',
      dataIndex: 'impactValue',
      key: 'impactValue',
      width: 125,
      render: (v) => (
        <div className={`font-mono font-bold text-xs ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
          {formatVND(v)}
        </div>
      ),
    },
  ];

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
      {/* Search & Filter Header */}
      <div className="px-5 py-4 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted whitespace-nowrap">
            Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {adjustments.length} phiếu điều chỉnh
          </span>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="text-text-muted hover:text-status-error text-xs font-medium px-2!"
              leftIcon={<CloseCircleOutlined />}
            >
              Xoá tất cả bộ lọc
            </Button>
          )}
        </div>

        <div className="flex items-center justify-end">
          <div className="w-full sm:w-[400px] lg:w-[440px]">
            <SearchFilterInput
              placeholder="Tìm mã phiếu, chứng từ, SKU, lô, người lập..."
              value={searchQuery}
              onChange={onSearchChange}
              onOpenFilter={handleOpenAdvancedSearch}
              hasActiveFilter={activeAdvancedCount > 0}
              width="100%"
            />
          </div>
        </div>
      </div>

      {/* Active Filter Tags */}
      {activeAdvancedCount > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-border-divider/50 bg-bg-neutral/40">
          <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
          {selectedWarehouse !== 'all' && (
            <Tag
              closable
              onClose={() => onSelectWarehouse('all')}
              className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
            >
              Kho: {selectedWarehouse}
            </Tag>
          )}
          {selectedSourceType !== 'all' && (
            <Tag
              closable
              onClose={() => onSelectSourceType('all')}
              className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
            >
              Nguồn: {selectedSourceType === 'stocktake' ? 'Kiểm kê định kỳ' : selectedSourceType === 'transfer_discrepancy' ? 'Lệch chuyển kho' : selectedSourceType === 'defect_note' ? 'Hàng hỏng' : 'Thủ công'}
            </Tag>
          )}
          {selectedReasonCategory !== 'all' && (
            <Tag
              closable
              onClose={() => onSelectReasonCategory('all')}
              className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
            >
              Nguyên nhân: {selectedReasonCategory === 'forklift_breakage' ? 'Vỡ do xe nâng' : selectedReasonCategory === 'moisture_damage' ? 'Ẩm ướt rạn men' : selectedReasonCategory === 'transit_loss' ? 'Sự cố xe tải' : selectedReasonCategory === 'count_error' ? 'Sai số kiểm đếm' : 'Hao hụt định mức'}
            </Tag>
          )}
          {selectedSeverity !== 'all' && (
            <Tag
              closable
              onClose={() => onSelectSeverity('all')}
              className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
            >
              Mức độ: {selectedSeverity === 'critical' ? 'Thất thoát cao' : selectedSeverity === 'medium' ? 'Trung bình' : 'Nhẹ'}
            </Tag>
          )}
          {lossOnly && (
            <Tag
              closable
              onClose={() => onToggleLossOnly(false)}
              className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
            >
              Chỉ giảm tồn (Hao hụt/Hỏng)
            </Tag>
          )}
        </div>
      )}

      {/* Segment Tabs */}
      <div className="px-5 pt-2 border-b border-border-divider">
        <Tabs
          activeKey={activeTab}
          onChange={(k) => onTabChange(k)}
          items={[
            {
              key: 'pending',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <ClockCircleOutlined />
                  Chờ duyệt
                  <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                    {stats.pendingCount}
                  </span>
                </span>
              ),
            },
            {
              key: 'applied',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircleOutlined />
                  Đã áp dụng ({stats.appliedCount})
                </span>
              ),
            },
            {
              key: 'loss_only',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <WarningOutlined />
                  Hao hụt & Vỡ nứt
                  {stats.lossCount > 0 && (
                    <span className="rounded-full bg-status-error/10 px-2 py-0.5 text-[11px] font-bold text-status-error">
                      {stats.lossCount}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'stocktake_source',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <AuditOutlined />
                  Từ kiểm kê ({stats.stocktakeSourceCount})
                </span>
              ),
            },
            {
              key: 'transfer_source',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <SwapOutlined />
                  Từ chuyển kho ({stats.transferSourceCount})
                </span>
              ),
            },
            {
              key: 'rejected',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <CloseCircleOutlined />
                  Từ chối ({stats.rejectedCount})
                </span>
              ),
            },
            {
              key: 'all',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <AppstoreOutlined />
                  Tất cả ({adjustments.length})
                </span>
              ),
            },
          ]}
        />
      </div>

      {/* Table with Row Selection & Expandable Nested Rows */}
      <Table<StockAdjustment>
        columns={columns}
        dataSource={filtered}
        rowKey="id"
        pagination={false}
        className="overflow-x-auto"
        rowSelection={
          canApprove
            ? {
                selectedRowKeys,
                onChange: (keys) => onSelectRowKeys(keys),
                getCheckboxProps: (record) => ({
                  disabled: record.status !== 'pending',
                }),
              }
            : undefined
        }
        expandable={{
          expandIcon: ({ expanded, onExpand, record }) =>
            expanded ? (
              <MinusCircleOutlined
                className="text-brand text-sm cursor-pointer hover:opacity-75 transition-all p-0.5"
                onClick={(e) => onExpand(record, e)}
                title="Thu gọn dòng chi tiết"
              />
            ) : (
              <PlusCircleOutlined
                className="text-text-muted hover:text-brand text-sm cursor-pointer hover:opacity-75 transition-all p-0.5"
                onClick={(e) => onExpand(record, e)}
                title="Xem chi tiết các dòng gạch"
              />
            ),
          expandedRowRender: (record: StockAdjustment) => (
            <div className="bg-bg-neutral/30 p-4 rounded-xl border border-border-divider space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border-divider/60">
                <div className="flex items-center gap-3 flex-wrap text-xs">
                  <span className="font-bold text-brand font-mono flex items-center gap-1">
                    <FileTextOutlined className="text-xs" /> Phiếu: {record.code}
                  </span>
                  <span className="text-text-muted">•</span>
                  <span className="flex items-center gap-1">
                    <ShopOutlined className="text-text-muted text-xs" /> Kho: <strong>{record.warehouseName}</strong> ({record.warehouseZone || 'Toàn kho'})
                  </span>
                  <span className="text-text-muted">•</span>
                  <span className="flex items-center gap-1">
                    <UserOutlined className="text-text-muted text-xs" /> Người lập: <strong>{record.createdBy || 'Thủ kho'}</strong> {record.department && `(${record.department})`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {record.evidencePhotos && record.evidencePhotos.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenPhotos(record.evidencePhotos || [], record.code)}
                      className="text-xs"
                      leftIcon={<CameraOutlined />}
                    >
                      Xem {record.evidencePhotos.length} ảnh hiện trường
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenPrint(record)}
                    className="text-xs"
                    leftIcon={<PrinterOutlined />}
                  >
                    In biên bản
                  </Button>
                </div>
              </div>

              {record.notes && (
                <div className="text-xs bg-white p-2.5 rounded-lg border border-border-divider text-text-secondary flex items-start gap-1.5">
                  <InfoCircleOutlined className="text-brand text-xs mt-0.5 shrink-0" />
                  <div>
                    <strong>Ghi chú sự cố / kiểm kê:</strong> {record.notes}
                  </div>
                </div>
              )}

              {/* Nested items table */}
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-text-main uppercase tracking-wider flex items-center gap-1.5">
                  <AppstoreOutlined className="text-brand text-xs" /> Chi tiết các dòng gạch điều chỉnh ({record.items?.length || 0} mã hàng):
                </div>
                <Table<AdjustmentItem>
                  columns={detailItemColumns}
                  dataSource={record.items || []}
                  rowKey="id"
                  pagination={false}
                  size="small"
                />
              </div>

              {/* Accounting Preview Strip */}
              <div className="p-3 bg-white rounded-lg border border-border-divider/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <AccountBookOutlined className="text-brand text-xs" />
                  <span className="text-text-muted">Định khoản kế toán:</span>{' '}
                  <strong className="text-brand">
                    {record.accountingAccount || 'Dự kiến TK 632 - Giá vốn hàng hao hụt'}
                  </strong>
                </div>
                <div className="font-mono text-xs flex items-center gap-1">
                  <SwapOutlined className="text-text-muted text-xs" />
                  <span>Tác động ròng:</span>{' '}
                  <strong className={record.totalImpactValue < 0 ? 'text-status-error' : 'text-brand'}>
                    {formatVND(record.totalImpactValue)}
                  </strong>{' '}
                  <span>({record.totalImpactSqm} m²)</span>
                </div>
              </div>
            </div>
          ),
          rowExpandable: (record: StockAdjustment) => Boolean(record.items && record.items.length > 0),
        }}
        locale={{
          emptyText: (
            <EmptyState
              variant="simple"
              description={
                <div className="space-y-1 py-4">
                  <p className="text-sm font-semibold text-text-main">Không tìm thấy phiếu điều chỉnh phù hợp</p>
                  <p className="text-xs text-text-muted">
                    Vui lòng thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc kho / trạng thái
                  </p>
                </div>
              }
              action={
                hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={clearAllFilters} leftIcon={<ReloadOutlined />}>
                    Xoá tất cả bộ lọc
                  </Button>
                ) : undefined
              }
            />
          ),
        }}
      />

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title={
          <span className="flex items-center gap-2">
            <FilterOutlined className="text-brand" />
            Tìm kiếm nâng cao Điều chỉnh kho
          </span>
        }
        width={420}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho phát sinh điều chỉnh
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho hàng' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Chứng từ nguồn phát sinh
            </label>
            <Select
              value={draftSourceType}
              onChange={(v) => setDraftSourceType(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nguồn phát sinh' },
                { value: 'stocktake', label: 'Đợt kiểm kê kho định kỳ' },
                { value: 'transfer_discrepancy', label: 'Biên bản lệch chuyển kho' },
                { value: 'defect_note', label: 'Biên bản phát hiện hàng hỏng bãi' },
                { value: 'manual', label: 'Điều chỉnh kiểm đếm thủ công' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Nhóm nguyên nhân hao hụt
            </label>
            <Select
              value={draftReasonCategory}
              onChange={(v) => setDraftReasonCategory(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nguyên nhân' },
                { value: 'forklift_breakage', label: 'Vỡ do xe nâng xếp hàng' },
                { value: 'moisture_damage', label: 'Ẩm ướt rạn men / dột kho' },
                { value: 'transit_loss', label: 'Sự cố xe tải trung chuyển' },
                { value: 'count_error', label: 'Sai sót kiểm đếm nhập xuất' },
                { value: 'normal_tolerance', label: 'Hao hụt tự nhiên định mức' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Mức độ ảnh hưởng tài chính
            </label>
            <Select
              value={draftSeverity}
              onChange={(v) => setDraftSeverity(v as string)}
              options={[
                { value: 'all', label: 'Tất cả mức độ' },
                { value: 'critical', label: 'Thất thoát cao (≥ 2.000.000 đ)' },
                { value: 'medium', label: 'Trung bình (500.000 đ - 2.000.000 đ)' },
                { value: 'low', label: 'Mức nhẹ (< 500.000 đ)' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 font-semibold text-text-muted">
              Loại biến động tồn kho
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftLossOnly}
                onChange={(e) => setDraftLossOnly(e.target.checked)}
              >
                <span className="font-semibold text-status-error flex items-center gap-1.5 text-xs">
                  <ExclamationCircleOutlined /> Chỉ hiện phiếu giảm tồn (Hao hụt / Bể vỡ)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    </Card>
  );
};

