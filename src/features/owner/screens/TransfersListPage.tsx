import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ExclamationCircleOutlined,
  SwapOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Input,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { StockTransfer } from '../ownerTypes';

export const TransfersListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [transfers, setTransfers] = useState<StockTransfer[]>(() => ownerStore.getTransfers());
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('tab') === 'discrepancy' ? 'discrepancy_pending' : 'discrepancy_pending';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFromWh, setSelectedFromWh] = useState('all');
  const [selectedToWh, setSelectedToWh] = useState('all');
  const [discrepancyOnly, setDiscrepancyOnly] = useState(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftFromWh, setDraftFromWh] = useState('all');
  const [draftToWh, setDraftToWh] = useState('all');
  const [draftDiscrepancyOnly, setDraftDiscrepancyOnly] = useState(false);

  const warehouseOptions = useMemo(() => {
    const set = new Set<string>();
    transfers.forEach((t) => {
      set.add(t.fromWarehouse);
      set.add(t.toWarehouse);
    });
    return Array.from(set);
  }, [transfers]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedFromWh !== 'all') count++;
    if (selectedToWh !== 'all') count++;
    if (discrepancyOnly) count++;
    return count;
  }, [selectedFromWh, selectedToWh, discrepancyOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftFromWh(selectedFromWh);
    setDraftToWh(selectedToWh);
    setDraftDiscrepancyOnly(discrepancyOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedFromWh(draftFromWh);
    setSelectedToWh(draftToWh);
    setDiscrepancyOnly(draftDiscrepancyOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedFromWh('all');
    setSelectedToWh('all');
    setDiscrepancyOnly(false);
    setDraftFromWh('all');
    setDraftToWh('all');
    setDraftDiscrepancyOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedFromWh('all');
    setSelectedToWh('all');
    setDiscrepancyOnly(false);
    setDraftFromWh('all');
    setDraftToWh('all');
    setDraftDiscrepancyOnly(false);
  };

  // Modal approve discrepancy UC-69
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<StockTransfer | null>(null);
  const [resolution, setResolution] = useState<'source_loss' | 'dest_excess' | 'transit_damage' | 'recount'>('transit_damage');
  const [notes, setNotes] = useState('');

  // Modal reject
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const filtered = useMemo(() => {
    return transfers.filter((t) => {
      if (activeTab !== 'all' && t.status !== activeTab) return false;
      if (selectedFromWh !== 'all' && t.fromWarehouse !== selectedFromWh) return false;
      if (selectedToWh !== 'all' && t.toWarehouse !== selectedToWh) return false;
      if (discrepancyOnly && (!t.discrepancy || t.discrepancy.diffValue <= 0)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = t.code.toLowerCase().includes(q);
        const matchFrom = t.fromWarehouse.toLowerCase().includes(q);
        const matchTo = t.toWarehouse.toLowerCase().includes(q);
        if (!matchCode && !matchFrom && !matchTo) return false;
      }
      return true;
    });
  }, [transfers, activeTab, selectedFromWh, selectedToWh, discrepancyOnly, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const pendingCount = transfers.filter((t) => t.status === 'discrepancy_pending').length;
    const totalDiscrepancyVal = transfers
      .filter((t) => t.status === 'discrepancy_pending')
      .reduce((acc, t) => acc + (t.discrepancy?.diffValue || 0), 0);
    const completedCount = transfers.filter((t) => t.status === 'completed').length;
    return { pendingCount, totalDiscrepancyVal, completedCount };
  }, [transfers]);

  const handleOpenApprove = (item: StockTransfer) => {
    setSelectedTransfer(item);
    setResolution('transit_damage');
    setNotes(item.discrepancy?.proposal || '');
    setApproveModalOpen(true);
  };

  const handleOpenReject = (item: StockTransfer) => {
    setSelectedTransfer(item);
    setRejectReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmApprove = () => {
    if (!selectedTransfer) return;
    ownerStore.approveTransferDiscrepancy(selectedTransfer.id, resolution, notes);
    setTransfers(ownerStore.getTransfers());
    setApproveModalOpen(false);
    message.success(
      `Đã phê duyệt xử lý chênh lệch phiếu chuyển kho ${selectedTransfer.code}! Đã tự động sinh phiếu điều chỉnh kho.`,
    );
  };

  const handleConfirmReject = () => {
    if (!selectedTransfer) return;
    if (!rejectReason.trim()) {
      message.error('Bắt buộc phải nhập lý do yêu cầu đếm lại!');
      return;
    }
    ownerStore.rejectTransferDiscrepancy(selectedTransfer.id, rejectReason.trim());
    setTransfers(ownerStore.getTransfers());
    setRejectModalOpen(false);
    message.warning(`Đã trả phiếu ${selectedTransfer.code} về kho để kiểm đếm lại.`);
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  const columns: ColumnsType<StockTransfer> = [
    {
      title: 'Mã Phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Tuyến Chuyển Kho',
      key: 'route',
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main flex items-center gap-1.5">
            {r.fromWarehouse} <SwapOutlined className="text-text-muted" /> {r.toWarehouse}
          </span>
          <span className="text-[11px] text-text-muted flex items-center gap-1 mt-0.5">
            <TruckOutlined /> Xe tải 2.5T &bull; Biển số: 29C-842.15
          </span>
        </div>
      ),
    },
    {
      title: 'Ngày Chuyển',
      dataIndex: 'transferDate',
      key: 'transferDate',
      width: 120,
    },
    {
      title: 'Chi Tiết Chênh Lệch (Xuất - Nhận)',
      key: 'discrepancy',
      render: (_, r) => {
        if (!r.discrepancy) return <span className="text-text-muted">Không chênh lệch</span>;
        const d = r.discrepancy;
        return (
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-text-main">
              {d.productName} &bull; Lô: <span className="font-mono text-brand">{d.lotNumber}</span>
            </p>
            <p className="text-text-secondary">
              Xuất: {d.exportQty} hộp &bull; Nhận: {d.importQty} hộp &rarr;{' '}
              <strong className="text-status-error font-mono">Lệch {d.diffQty} hộp ({formatVND(d.diffValue)})</strong>
            </p>
            <p className="text-[11px] text-text-muted">Nguyên nhân báo: {d.reason}</p>
          </div>
        );
      },
    },
    {
      title: 'Lịch Sử Tuyến (90 ngày)',
      key: 'history',
      width: 180,
      render: (_, r) => (
        <div className="text-[11px] text-text-muted space-y-0.5">
          <div>Lệch: <strong>{r.discrepancyHistoryCount90d} lần</strong></div>
          <div>Luỹ kế thiệt hại: <strong className="text-status-error">{formatVND(r.cumulativeDiscrepancyValue)}</strong></div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (st: string) => {
        if (st === 'discrepancy_pending') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/15 text-status-error">
              Chênh lệch chờ duyệt
            </span>
          );
        }
        if (st === 'completed') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              Đã hoàn tất
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
            Yêu cầu đếm lại
          </span>
        );
      },
    },
    {
      title: 'Thao Tác (Store Owner)',
      key: 'actions',
      width: 170,
      render: (_, record) => {
        if (record.status !== 'discrepancy_pending') {
          return <span className="text-xs text-text-muted">Đã xử lý</span>;
        }
        return (
          <div className="flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenApprove(record)}
            >
              Duyệt
            </Button>
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => handleOpenReject(record)}
            >
              Từ chối
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Chuyển kho &amp; Chênh lệch
            </span>
            <span className="text-xs text-text-muted">Quyền phê duyệt chênh lệch độc quyền</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Điều Chuyển Kho &amp; Xử Lý Chênh Lệch
          </h1>
          <p className="text-xs text-text-secondary">
            Mặc định mở tab Chênh lệch chờ duyệt. Quyết định hướng ghi nhận mất mát, vỡ do vận chuyển hoặc yêu cầu đếm lại.
          </p>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Chênh lệch chờ duyệt</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">chuyến chuyển kho</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Tổng giá trị chênh lệch phát sinh
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-status-error">{formatVND(stats.totalDiscrepancyVal)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Cần xác định trách nhiệm xe / kho</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Chuyển kho thành công</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.completedCount}</span>
            <span className="text-xs text-text-muted">chuyến hoàn tất trong kỳ</span>
          </div>
        </div>
      </div>

      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {transfers.length} chuyến chuyển kho
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-danger text-xs font-medium !px-2"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[360px]">
              <SearchFilterInput
                placeholder="Tìm mã phiếu hoặc tên kho..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-border-divider/50 bg-bg-neutral/20">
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
                Kho nhập: {selectedToWh}
              </Tag>
            )}
            {discrepancyOnly && (
              <Tag
                closable
                onClose={() => setDiscrepancyOnly(false)}
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Có chênh lệch phát sinh
              </Tag>
            )}
          </div>
        )}

        <div className="px-4 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'discrepancy_pending', label: `Chênh lệch chờ duyệt (${stats.pendingCount})` },
              { key: 'completed', label: 'Đã hoàn tất' },
              { key: 'rejected', label: 'Yêu cầu đếm lại' },
              { key: 'all', label: 'Tất cả phiếu' },
            ]}
          />
        </div>

        <Table<StockTransfer>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={false}
        />
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Chuyển kho"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho xuất hàng
            </label>
            <Select
              value={draftFromWh}
              onChange={(v) => setDraftFromWh(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho xuất' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho đích nhận hàng
            </label>
            <Select
              value={draftToWh}
              onChange={(v) => setDraftToWh(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho đích' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Cảnh báo chuyến hàng
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftDiscrepancyOnly}
                onChange={(e) => setDraftDiscrepancyOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Chỉ hiện chuyến có chênh lệch tồn ({stats.pendingCount} chuyến)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* Modal Duyệt Xử Lý */}
      <Dialog
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Phê duyệt xử lý chênh lệch chuyển kho"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmApprove}>
              Xác nhận hướng xử lý
            </Button>
          </div>
        }
      >
        {selectedTransfer && selectedTransfer.discrepancy && (
          <div className="space-y-4 py-2 text-xs">
            <div className="bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider space-y-1">
              <p className="font-bold text-text-main">
                Phiếu: <span className="font-mono text-brand">{selectedTransfer.code}</span> ({selectedTransfer.fromWarehouse} &rarr; {selectedTransfer.toWarehouse})
              </p>
              <p className="text-text-secondary">
                {selectedTransfer.discrepancy.productName} &bull; Lô:{' '}
                <span className="font-mono font-bold">{selectedTransfer.discrepancy.lotNumber}</span>
              </p>
              <p className="text-status-error font-semibold">
                Lệch: {selectedTransfer.discrepancy.diffQty} hộp &bull; Giá trị chênh:{' '}
                {formatVND(selectedTransfer.discrepancy.diffValue)}
              </p>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Hướng xử lý cuối cùng (Store Owner quyết định):
              </label>
              <Select
                value={resolution}
                onChange={(v) =>
                  setResolution(v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'recount')
                }
                options={[
                  { value: 'transit_damage', label: 'Ghi nhận vỡ do vận chuyển (chuyển phần vỡ sang Khu Hàng Hư Hỏng)' },
                  { value: 'source_loss', label: 'Ghi nhận mất mát tại kho nguồn (kho xuất chịu chi phí)' },
                  { value: 'dest_excess', label: 'Ghi nhận thừa tại kho đích (nhập thêm vào kho đích)' },
                  { value: 'recount', label: 'Yêu cầu nhân viên 2 kho đếm lại lần 2' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú quyết định:</label>
              <Input.TextArea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Xe tải gặp sự cố đổ vỡ trên đường, lập biên bản tài xế và chuyển 4 hộp vào kho hàng hỏng..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal Từ chối */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối xử lý chênh lệch - Yêu cầu đếm lại"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận trả về
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do yêu cầu đếm lại để thủ kho hai đầu tiến hành đối soát thùng hàng.
          </p>
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="VD: Số lượng chênh lệch lớn bất thường, yêu cầu kiểm tra lại camera bốc xếp tại kho xuất..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};
