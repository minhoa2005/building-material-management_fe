import React, { useState, useMemo } from 'react';
import {
  CheckCircleOutlined,
  EyeInvisibleOutlined,
  LockOutlined,
  PlusOutlined,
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
  Switch,
  Table,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { StocktakeAudit } from '../ownerTypes';

export const StocktakesPage: React.FC = () => {
  const [audits, setAudits] = useState<StocktakeAudit[]>(() => ownerStore.getStocktakes());
  const warehouses = ownerStore.getWarehouses();

  // Create Audit Modal (UC-72)
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [warehouseName, setWarehouseName] = useState(warehouses[0]?.name || 'Kho Hà Nội');
  const [type, setType] = useState<StocktakeAudit['type']>('all');
  const [scope, setScope] = useState('Toàn bộ mặt bằng kệ kho');
  const [cutOffTime, setCutOffTime] = useState('08/10/2026 18:00');
  const [countStartDate, setCountStartDate] = useState('09/10/2026 08:00');
  const [managerName] = useState('Nguyễn Văn Hùng');
  const [blindCount, setBlindCount] = useState(true);
  const [countTimes, setCountTimes] = useState(2);
  const [lockTransactions, setLockTransactions] = useState(true);

  // Blind Count Simulator Modal
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simulatedCountInput, setSimulatedCountInput] = useState<number>(48);
  const [revealed, setRevealed] = useState(false);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [blindOnly, setBlindOnly] = useState(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftBlindOnly, setDraftBlindOnly] = useState(false);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (selectedStatus !== 'all') count++;
    if (blindOnly) count++;
    return count;
  }, [selectedWarehouse, selectedStatus, blindOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftStatus(selectedStatus);
    setDraftBlindOnly(blindOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedWarehouse(draftWarehouse);
    setSelectedStatus(draftStatus);
    setBlindOnly(draftBlindOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedStatus('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftStatus('all');
    setDraftBlindOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setSelectedStatus('all');
    setBlindOnly(false);
    setDraftWarehouse('all');
    setDraftStatus('all');
    setDraftBlindOnly(false);
  };

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      if (selectedWarehouse !== 'all' && a.warehouseName !== selectedWarehouse) return false;
      if (selectedStatus !== 'all' && a.status !== selectedStatus) return false;
      if (blindOnly && !a.blindCount) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchWh = a.warehouseName.toLowerCase().includes(q);
        if (!matchTitle && !matchWh) return false;
      }
      return true;
    });
  }, [audits, selectedWarehouse, selectedStatus, blindOnly, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalAudits = audits.length;
    const inProgressCount = audits.filter((a) => a.status === 'in_progress').length;
    const completedCount = audits.filter((a) => a.status === 'completed').length;
    return { totalAudits, inProgressCount, completedCount };
  }, [audits]);

  const handleOpenCreate = () => {
    setTitle(`Kiểm kê định kỳ Quý IV/2026 – ${warehouseName}`);
    setBlindCount(true);
    setCountTimes(2);
    setLockTransactions(true);
    setCreateModalOpen(true);
  };

  const handleCreateAudit = () => {
    if (!title.trim()) {
      message.error('Tên đợt kiểm kê không được để trống!');
      return;
    }

    const newAudit: StocktakeAudit = {
      id: `st-${Date.now()}`,
      code: `KK-2026-${Date.now().toString().slice(-4)}`,
      title: title.trim(),
      warehouseName,
      type,
      scope,
      cutOffTime,
      countStartDate,
      managerName,
      participants: ['Lê Minh Tuấn', 'Trần Quân'],
      blindCount,
      countTimes,
      lockTransactions,
      totalLines: 84,
      totalProducts: 25,
      estValue: 1250000000,
      status: 'draft',
    };

    ownerStore.saveStocktake(newAudit);
    setAudits(ownerStore.getStocktakes());
    setCreateModalOpen(false);
    message.success(`Đã tạo thành công đợt kiểm kê ${newAudit.code} (trạng thái Nháp)!`);
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(num) + ' đ';
  };

  const columns: ColumnsType<StocktakeAudit> = [
    {
      title: 'Mã Đợt',
      dataIndex: 'code',
      key: 'code',
      width: 160,
      render: (v) => <span className="font-mono font-bold text-brand">{v}</span>,
    },
    {
      title: 'Tên Đợt Kiểm Kê',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => (
        <div>
          <span className="font-semibold text-text-main">{t}</span>
          <span className="block text-[11px] text-text-muted">
            {r.warehouseName} &bull; {r.scope}
          </span>
        </div>
      ),
    },
    {
      title: 'Thời Điểm Cut-off & Bắt Đầu',
      key: 'timing',
      width: 220,
      render: (_, r) => (
        <div className="text-xs">
          <p className="text-text-muted">Cut-off: <strong>{r.cutOffTime}</strong></p>
          <p className="text-text-main">Bắt đầu: {r.countStartDate}</p>
        </div>
      ),
    },
    {
      title: 'Thiết Lập Đếm',
      key: 'settings',
      width: 190,
      render: (_, r) => (
        <div className="text-xs space-y-0.5">
          <span className="font-semibold text-brand flex items-center gap-1">
            <EyeInvisibleOutlined /> {r.blindCount ? 'Đếm mù (ẩn sổ sách)' : 'Hiện sổ sách'}
          </span>
          <div className="text-[11px] text-text-muted">
            {r.countTimes} lần đếm &bull; {r.lockTransactions ? 'Khóa giao dịch' : 'Không khóa'}
          </div>
        </div>
      ),
    },
    {
      title: 'Ước Tính',
      key: 'est',
      width: 170,
      render: (_, r) => (
        <div className="text-xs">
          <span>{r.totalLines} dòng ({r.totalProducts} SP)</span>
          <span className="block font-bold text-text-main font-mono">{formatVND(r.estValue)}</span>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (st: string) => {
        if (st === 'completed') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              Hoàn tất
            </span>
          );
        }
        if (st === 'in_progress') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-brand-light text-brand">
              Đang đếm
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-bg-neutral-pill text-text-muted border border-border-divider">
            Nháp
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 140,
      render: () => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setRevealed(false);
            setSimulatorOpen(true);
          }}
        >
          Phiếu đếm mù
        </Button>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Kiểm kê kho bãi
            </span>
            <span className="text-xs text-text-muted">Khởi tạo và giám sát kiểm kê</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Danh Sách Đợt Kiểm Kê Kho
          </h1>
          <p className="text-xs text-text-secondary">
            Store Owner khởi tạo đợt kiểm kê với chính sách đếm mù (ẩn sổ sách) và khóa giao dịch xuất nhập kho.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<EyeInvisibleOutlined />}
            onClick={() => {
              setRevealed(false);
              setSimulatorOpen(true);
            }}
          >
            Mô Phỏng Phiếu Đếm Mù
          </Button>
          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={handleOpenCreate}
          >
            Tạo Đợt Kiểm Kê
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng đợt kiểm kê</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalAudits}</span>
            <span className="text-xs text-text-muted">đợt tổ chức</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-status-success uppercase">Chính sách đếm mù</span>
          <div className="mt-1 text-xs font-bold text-status-success flex items-center gap-1">
            <CheckCircleOutlined /> 100% Áp dụng
          </div>
          <span className="text-[11px] text-text-muted">Ẩn số tồn sổ sách chống gian lận</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-brand uppercase">Khóa giao dịch xuất nhập</span>
          <div className="mt-1 text-xs font-bold text-brand flex items-center gap-1">
            <LockOutlined /> Bật khi kiểm kê
          </div>
          <span className="text-[11px] text-text-muted">Đảm bảo cut-off chuẩn xác</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ khớp sổ sách TB</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">98.6%</span>
            <span className="text-xs text-text-muted">Đạt chuẩn định mức</span>
          </div>
        </div>
      </div>

      {/* Filter Card */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-text-muted whitespace-nowrap">
                Tìm thấy <strong className="text-brand font-bold">{filteredAudits.length}</strong> / {audits.length} đợt kiểm kê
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
              <div className="w-full sm:w-[380px]">
                <SearchFilterInput
                  placeholder="Tìm theo tên đợt, kho kiểm kê..."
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
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-divider/50">
              <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
              {selectedWarehouse !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedWarehouse('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Kho: {selectedWarehouse}
                </Tag>
              )}
              {selectedStatus !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedStatus('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Trạng thái: {selectedStatus === 'in_progress' ? 'Đang đếm' : selectedStatus === 'completed' ? 'Hoàn tất' : 'Dự kiến'}
                </Tag>
              )}
              {blindOnly && (
                <Tag
                  closable
                  onClose={() => setBlindOnly(false)}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Chính sách đếm mù
                </Tag>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Đợt kiểm kê"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho kiểm kê
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho' },
                ...warehouses.map((w) => ({ value: w.name, label: w.name })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Trạng thái đợt kiểm kê
            </label>
            <Select
              value={draftStatus}
              onChange={(v) => setDraftStatus(v as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'in_progress', label: 'Đang tiến hành đếm' },
                { value: 'completed', label: 'Đã hoàn tất kiểm kê' },
                { value: 'scheduled', label: 'Lên lịch dự kiến' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Chính sách kiểm kê
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftBlindOnly}
                onChange={(e) => setDraftBlindOnly(e.target.checked)}
              >
                <span className="text-xs font-medium text-text-main flex items-center gap-1.5">
                  <EyeInvisibleOutlined /> Chỉ hiện đợt áp dụng đếm mù (ẩn sổ sách)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<StocktakeAudit>
          columns={columns}
          dataSource={filteredAudits}
          rowKey="id"
          pagination={false}
        />
      </Card>

      {/* Modal Tạo đợt kiểm kê */}
      <Dialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Tạo đợt kiểm kê kho"
        width={540}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setCreateModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleCreateAudit}>
              Tạo đợt kiểm kê
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <div>
            <label className="block font-semibold text-text-main mb-1">
              Tên đợt kiểm kê <span className="text-status-error">*</span>:
            </label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Kho kiểm kê:</label>
              <Select
                value={warehouseName}
                onChange={(v) => setWarehouseName(v as string)}
                options={warehouses.map((w) => ({ value: w.name, label: w.name }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Hình thức kiểm kê:</label>
              <Select
                value={type}
                onChange={(v) => setType(v as StocktakeAudit['type'])}
                options={[
                  { value: 'all', label: 'Toàn bộ kho' },
                  { value: 'zone', label: 'Theo khu / vị trí' },
                  { value: 'category', label: 'Theo nhóm hàng gạch' },
                  { value: 'product', label: 'Theo sản phẩm trọng điểm' },
                  { value: 'cycle', label: 'Kiểm kê xoay vòng' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Phạm vi kiểm kê:</label>
            <Input value={scope} onChange={(e) => setScope(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Thời điểm Cut-off:</label>
              <Input value={cutOffTime} onChange={(e) => setCutOffTime(e.target.value)} />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Ngày bắt đầu đếm:</label>
              <Input value={countStartDate} onChange={(e) => setCountStartDate(e.target.value)} />
            </div>
          </div>

          <div className="bg-bg-neutral-pill p-3 rounded-lg border border-border-divider space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-text-main block">
                  Đếm mù (Ẩn số lượng sổ sách)
                </span>
                <span className="text-[11px] text-brand font-medium">
                  Mặc định BẬT: Nhân viên đếm không nhìn thấy số tồn sổ sách để tránh gian lận
                </span>
              </div>
              <Switch checked={blindCount} onChange={(c) => setBlindCount(c)} />
            </div>

            <div className="flex items-center justify-between border-t border-border-divider/50 pt-2">
              <div>
                <span className="font-semibold text-text-main block">
                  Khóa giao dịch xuất nhập khi đếm
                </span>
                <span className="text-[11px] text-text-muted">
                  Chặn phát sinh chứng từ trong phạm vi cho tới khi hoàn tất kiểm kê
                </span>
              </div>
              <Switch checked={lockTransactions} onChange={(c) => setLockTransactions(c)} />
            </div>
          </div>

          {/* Xem trước */}
          <div className="bg-white border border-border-divider rounded-lg p-2.5 text-text-secondary">
            <span>Ước tính phạm vi: </span>
            <strong className="text-text-main">84 dòng tồn &bull; 25 sản phẩm &bull; ~1.250.000.000 đ</strong>
          </div>
        </div>
      </Dialog>

      {/* MODAL MÔ PHỎNG PHIẾU ĐẾM MÙ (BLIND COUNT TALLY SIMULATOR) */}
      <Dialog
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
        title="Mô Phỏng Phiếu Đếm Mù (Nhân Viên Hiện Trường)"
        width={520}
        footer={
          <div className="flex justify-between items-center w-full pt-2 border-t border-border-divider">
            <span className="text-[11px] text-text-muted">Chế độ Store Owner</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setSimulatorOpen(false)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                onClick={() => setRevealed(true)}
              >
                Mở khóa đối chiếu sổ sách &rarr;
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs">
          <div className="p-3 bg-bg-neutral-pill rounded-xl border border-border-divider space-y-1">
            <p className="font-bold text-text-main text-sm">Gạch Lát Nền Prime 600×600 Men Vi Tinh</p>
            <p className="text-text-muted font-mono">
              SKU: GK-PRI-600600-A1-01 &bull; Lô: <strong>L26-0815-01</strong> &bull; Vị trí: <strong>Kệ K1-A-01-01</strong>
            </p>
          </div>

          <div className="p-3 rounded-lg border border-border-divider bg-white space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-text-muted">Số lượng sổ sách trên hệ thống:</span>
              <span className="font-mono font-bold text-brand bg-brand-light px-2 py-0.5 rounded">
                {revealed ? '50 hộp (72 m²)' : '🔒 [ẨN VÌ CHẾ ĐỘ ĐẾM MÙ]'}
              </span>
            </div>

            <div className="pt-2 border-t border-border-divider">
              <label className="block font-semibold text-text-main mb-1">
                Số lượng nhân viên kho đếm thực tế (hộp):
              </label>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  value={simulatedCountInput}
                  onChange={(e) => setSimulatedCountInput(Number(e.target.value))}
                  className="w-32 font-mono font-bold text-sm"
                />
                <span className="font-semibold text-text-main">hộp</span>
                <span className="text-text-muted text-[11px]">
                  (≈ {Math.round(simulatedCountInput * 1.44 * 100) / 100} m²)
                </span>
              </div>
            </div>

            {revealed && (
              <div className="mt-3 p-2.5 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error space-y-1">
                <div className="font-bold flex items-center justify-between">
                  <span>Kết quả so khớp:</span>
                  <span className="font-mono text-sm">LỆCH: -2 hộp (-2.88 m²)</span>
                </div>
                <p className="text-[11px]">
                  Hệ thống sẽ tự động đề xuất lập phiếu Điều Chỉnh Tồn Kho để Store Owner phê duyệt tài khoản hao hụt nứt vỡ!
                </p>
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
};
