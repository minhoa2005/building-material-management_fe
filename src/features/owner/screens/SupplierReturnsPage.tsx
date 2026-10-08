import React, { useState, useMemo } from 'react';
import {
  CameraOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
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
import type { SupplierReturnOrder } from '../ownerTypes';

export const SupplierReturnsPage: React.FC = () => {
  const [returns, setReturns] = useState<SupplierReturnOrder[]>(() =>
    ownerStore.getSupplierReturns(),
  );
  const [activeTab, setActiveTab] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('all');
  const [selectedCompensation, setSelectedCompensation] = useState('all');

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftSupplier, setDraftSupplier] = useState('all');
  const [draftCompensation, setDraftCompensation] = useState('all');

  const supplierOptions = useMemo(() => {
    return Array.from(new Set(returns.map((r) => r.supplierName)));
  }, [returns]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedSupplier !== 'all') count++;
    if (selectedCompensation !== 'all') count++;
    return count;
  }, [selectedSupplier, selectedCompensation]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftSupplier(selectedSupplier);
    setDraftCompensation(selectedCompensation);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedSupplier(draftSupplier);
    setSelectedCompensation(draftCompensation);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedSupplier('all');
    setSelectedCompensation('all');
    setDraftSupplier('all');
    setDraftCompensation('all');
  };

  const clearAdvancedFilters = () => {
    setSelectedSupplier('all');
    setSelectedCompensation('all');
    setDraftSupplier('all');
    setDraftCompensation('all');
  };

  // Modal approve UC-100
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<SupplierReturnOrder | null>(null);
  const [compensationType, setCompensationType] = useState<'refund' | 'exchange' | 'debt_deduction'>('debt_deduction');
  const [notes, setNotes] = useState('');

  // Modal reject
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Evidence preview modal
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);

  const filtered = useMemo(() => {
    return returns.filter((r) => {
      if (activeTab !== 'all' && r.status !== activeTab) return false;
      if (selectedSupplier !== 'all' && r.supplierName !== selectedSupplier) return false;
      if (selectedCompensation !== 'all' && r.compensationType !== selectedCompensation) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = r.code.toLowerCase().includes(q);
        const matchSupplier = r.supplierName.toLowerCase().includes(q);
        if (!matchCode && !matchSupplier) return false;
      }
      return true;
    });
  }, [returns, activeTab, selectedSupplier, selectedCompensation, searchQuery]);

  // Aggregate metrics
  const stats = useMemo(() => {
    const pendingCount = returns.filter((r) => r.status === 'pending').length;
    const pendingValue = returns
      .filter((r) => r.status === 'pending')
      .reduce((acc, r) => acc + r.returnTotalValue, 0);
    const avgDefect = returns.length > 0
      ? Math.round((returns.reduce((acc, r) => acc + r.supplierDefectRate90d, 0) / returns.length) * 10) / 10
      : 1.2;
    return { pendingCount, pendingValue, avgDefect };
  }, [returns]);

  const handleOpenApprove = (item: SupplierReturnOrder) => {
    setSelectedReturn(item);
    setCompensationType('debt_deduction');
    setNotes('');
    setApproveModalOpen(true);
  };

  const handleOpenReject = (item: SupplierReturnOrder) => {
    setSelectedReturn(item);
    setRejectReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmApprove = () => {
    if (!selectedReturn) return;
    ownerStore.approveSupplierReturn(selectedReturn.id, compensationType, notes);
    setReturns(ownerStore.getSupplierReturns());
    setApproveModalOpen(false);
    message.success(`Đã duyệt xuất trả hàng NCC cho phiếu ${selectedReturn.code}!`);
  };

  const handleConfirmReject = () => {
    if (!selectedReturn) return;
    if (!rejectReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu trả hàng!');
      return;
    }
    ownerStore.rejectSupplierReturn(selectedReturn.id, rejectReason.trim());
    setReturns(ownerStore.getSupplierReturns());
    setRejectModalOpen(false);
    message.warning(`Đã từ chối phiếu ${selectedReturn.code}`);
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  const columns: ColumnsType<SupplierReturnOrder> = [
    {
      title: 'Mã Phiếu',
      dataIndex: 'code',
      key: 'code',
      width: 160,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Nhà Cung Cấp',
      dataIndex: 'supplierName',
      key: 'supplierName',
      render: (name) => <span className="font-semibold text-text-main">{name}</span>,
    },
    {
      title: 'Ngày Tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 140,
    },
    {
      title: 'Giá Trị Trả',
      dataIndex: 'returnTotalValue',
      key: 'returnTotalValue',
      width: 160,
      render: (val: number) => <span className="font-bold text-status-error font-mono">{formatVND(val)}</span>,
    },
    {
      title: 'Mặt Hàng & Lô Gạch',
      key: 'items',
      render: (_, r) => (
        <div className="text-xs space-y-1">
          {r.items.map((i) => (
            <div key={i.id} className="flex items-center gap-2">
              <span className="font-semibold text-text-main">{i.productName}</span> &bull; Lô:{' '}
              <span className="font-mono text-brand font-bold">{i.lotNumber}</span> ({i.requestedQty} {i.unit})
            </div>
          ))}
          <Button
            variant="link"
            size="sm"
            onClick={() => setEvidenceModalOpen(true)}
            leftIcon={<CameraOutlined />}
            className="!h-auto !min-h-0 !p-0 text-[11px] font-normal"
          >
            Xem ảnh chụp chứng cứ lỗi (3 ảnh)
          </Button>
        </div>
      ),
    },
    {
      title: 'Chỉ Số NCC',
      key: 'metrics',
      width: 180,
      render: (_, r) => (
        <div className="text-[11px] text-text-muted space-y-0.5">
          <div>
            Lỗi 90 ngày: <strong className={r.supplierDefectRate90d > 1.5 ? 'text-status-error' : 'text-brand'}>
              {r.supplierDefectRate90d}%
            </strong>
          </div>
          <div>Đã trả trước đây: <strong>{r.previousReturnsCount} lần</strong></div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (st: string) => {
        if (st === 'pending') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-brand-light text-brand">
              Chờ duyệt
            </span>
          );
        }
        if (st === 'approved') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              Đã duyệt
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
            Từ chối
          </span>
        );
      },
    },
    {
      title: 'Thao Tác (Store Owner)',
      key: 'actions',
      width: 170,
      render: (_, record) => {
        if (record.status !== 'pending') {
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
              Trả hàng nhà cung cấp
            </span>
            <span className="text-xs text-text-muted">Quyền phê duyệt độc quyền Store Owner</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Trả Hàng Nhà Cung Cấp
          </h1>
          <p className="text-xs text-text-secondary">
            Phê duyệt hình thức bù trừ (trừ công nợ, hoàn tiền, đổi lô mới) và kiểm soát chất lượng gạch từ các nhà máy.
          </p>
        </div>
      </div>

      {/* KPI METRICS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Yêu cầu trả hàng chờ duyệt</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu trả</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Tổng giá trị hàng trả đề xuất
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-status-error">{formatVND(stats.pendingValue)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Khuyến nghị cấn trừ công nợ</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ lỗi bình quân (90 ngày)</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.avgDefect}%</span>
            <span className="text-xs text-text-muted">(Ngưỡng chấp nhận: &le; 2.0%)</span>
          </div>
        </div>
      </div>

      <Card className="border-border-divider p-0 overflow-hidden">
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {returns.length} phiếu trả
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
                placeholder="Tìm mã phiếu hoặc tên NCC..."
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
            {selectedSupplier !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedSupplier('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Nhà cung cấp: {selectedSupplier}
              </Tag>
            )}
            {selectedCompensation !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedCompensation('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Bồi hoàn: {selectedCompensation === 'refund' ? 'Hoàn tiền' : selectedCompensation === 'exchange' ? 'Đổi lô mới' : 'Cấn trừ công nợ'}
              </Tag>
            )}
          </div>
        )}

        <div className="px-4 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'pending', label: `Chờ duyệt (${stats.pendingCount})` },
              { key: 'approved', label: 'Đã phê duyệt' },
              { key: 'rejected', label: 'Đã từ chối' },
              { key: 'all', label: 'Tất cả' },
            ]}
          />
        </div>

        <Table<SupplierReturnOrder>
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
        title="Tìm kiếm nâng cao Trả hàng NCC"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhà cung cấp
            </label>
            <Select
              value={draftSupplier}
              onChange={(v) => setDraftSupplier(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà cung cấp' },
                ...supplierOptions.map((sup) => ({ value: sup, label: sup })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Hình thức bồi hoàn mong muốn
            </label>
            <Select
              value={draftCompensation}
              onChange={(v) => setDraftCompensation(v as string)}
              options={[
                { value: 'all', label: 'Tất cả hình thức bồi hoàn' },
                { value: 'debt_deduction', label: 'Cấn trừ công nợ' },
                { value: 'refund', label: 'Hoàn tiền trực tiếp' },
                { value: 'exchange', label: 'Đổi lô gạch mới' },
              ]}
              className="w-full !h-10"
            />
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* Modal Duyệt UC-100 kèm xem trước cấn trừ công nợ */}
      <Dialog
        open={approveModalOpen}
        onClose={() => setApproveModalOpen(false)}
        title="Phê duyệt trả hàng nhà cung cấp"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmApprove}>
              Xác nhận phê duyệt
            </Button>
          </div>
        }
      >
        {selectedReturn && (
          <div className="space-y-4 py-2 text-xs">
            <div className="bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand text-sm">{selectedReturn.code}</span>
                <span className="font-bold text-status-error text-sm">{formatVND(selectedReturn.returnTotalValue)}</span>
              </div>
              <p className="font-semibold text-text-main">NCC: {selectedReturn.supplierName}</p>
              <p className="text-text-muted">
                Tỉ lệ lỗi 90 ngày: <strong>{selectedReturn.supplierDefectRate90d}%</strong> &bull; Đã trả trước đó: {selectedReturn.previousReturnsCount} lần
              </p>
            </div>

            {/* Sổ cái cấn trừ công nợ dự kiến */}
            <div className="p-3 rounded-lg border border-border-divider bg-white space-y-1 text-xs">
              <div className="font-semibold text-text-main mb-1">Dự toán cấn trừ công nợ NCC:</div>
              <div className="flex justify-between text-text-secondary">
                <span>Công nợ hiện hành với {selectedReturn.supplierName}:</span>
                <span className="font-mono">1.250.000.000 đ</span>
              </div>
              <div className="flex justify-between text-status-error font-semibold">
                <span>Giá trị trả hàng cấn trừ (-):</span>
                <span className="font-mono">-{formatVND(selectedReturn.returnTotalValue)}</span>
              </div>
              <div className="flex justify-between text-brand font-bold pt-1 border-t border-border-divider">
                <span>Công nợ còn lại sau cấn trừ:</span>
                <span className="font-mono">{formatVND(1250000000 - selectedReturn.returnTotalValue)}</span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Chọn hình thức xử lý bù trừ (Bắt buộc):
              </label>
              <Select
                value={compensationType}
                onChange={(v) => setCompensationType(v as 'refund' | 'exchange' | 'debt_deduction')}
                options={[
                  { value: 'debt_deduction', label: 'Trừ thẳng vào công nợ phải trả NCC (Khuyến nghị)' },
                  { value: 'exchange', label: 'Yêu cầu đổi lô hàng mới cùng quy cách' },
                  { value: 'refund', label: 'NCC chuyển khoản hoàn tiền mặt' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú duyệt:</label>
              <Input.TextArea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="VD: Trừ công nợ kỳ đối soát thanh toán cuối tháng 10/2026..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Modal Xem ảnh chứng cứ lỗi */}
      <Dialog
        open={evidenceModalOpen}
        onClose={() => setEvidenceModalOpen(false)}
        title="Biên Bản Giám Định Chất Lượng &amp; Ảnh Lỗi Gạch"
        width={550}
        footer={
          <div className="flex justify-end pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setEvidenceModalOpen(false)}>
              Đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Ảnh chụp hiện trường do tổ kiểm nhận Kho Đông Anh thực hiện khi bốc dỡ hàng:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-28 rounded-lg bg-bg-neutral-pill border border-border-divider flex flex-col items-center justify-center p-2 text-center">
              <CameraOutlined className="text-2xl text-text-muted mb-1" />
              <span className="text-[11px] font-semibold text-text-main">Mẻ vát cạnh góc</span>
              <span className="text-[10px] text-text-muted">12 hộp bị ảnh hưởng</span>
            </div>
            <div className="h-28 rounded-lg bg-bg-neutral-pill border border-border-divider flex flex-col items-center justify-center p-2 text-center">
              <CameraOutlined className="text-2xl text-text-muted mb-1" />
              <span className="text-[11px] font-semibold text-text-main">Cong vênh bề mặt</span>
              <span className="text-[10px] text-text-muted">Độ võng &gt; 1.5mm</span>
            </div>
            <div className="h-28 rounded-lg bg-bg-neutral-pill border border-border-divider flex flex-col items-center justify-center p-2 text-center">
              <CameraOutlined className="text-2xl text-text-muted mb-1" />
              <span className="text-[11px] font-semibold text-text-main">Lệch màu tone</span>
              <span className="text-[10px] text-text-muted">Khác tone bao bì</span>
            </div>
          </div>
          <div className="p-2.5 rounded bg-brand-light border border-brand/20 text-brand">
            Kết luận thủ kho: Lỗi thuộc về công đoạn phân loại đóng gói của nhà máy, đủ điều kiện trả hàng 100%.
          </div>
        </div>
      </Dialog>

      {/* Modal Từ chối */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối yêu cầu trả hàng NCC"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để kho và kế toán nắm rõ nguyên nhân.
          </p>
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="VD: Lỗi vỡ do nội bộ xe nâng tại kho, không thuộc bảo hành NCC..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};
