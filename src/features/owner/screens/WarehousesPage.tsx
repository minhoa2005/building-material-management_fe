import React, { useState, useMemo } from 'react';
import {
  AppstoreOutlined,
  FolderOpenOutlined,
  PlusOutlined,
  TableOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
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
import type { Warehouse, WarehouseLocation } from '../ownerTypes';

export const WarehousesPage: React.FC = () => {
  const [warehouses] = useState<Warehouse[]>(() => ownerStore.getWarehouses());
  const [locations, setLocations] = useState<WarehouseLocation[]>(() => ownerStore.getLocations());

  // View mode: 'table' or 'grid' (Sơ đồ kệ kho trực quan)
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  // Tree selection state
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [selectedZone, setSelectedZone] = useState<string>('all');

  // Modal Create/Edit Location (UC-43, UC-44)
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<WarehouseLocation | null>(null);

  // Form states
  const [locWarehouseId, setLocWarehouseId] = useState('wh-01');
  const [locZone, setLocZone] = useState('Khu K1');
  const [locCode, setLocCode] = useState('');
  const [locType, setLocType] = useState<WarehouseLocation['type']>('pallet_rack');
  const [locCapacityPallets, setLocCapacityPallets] = useState<number | ''>(8);
  const [locMaxWeightKg, setLocMaxWeightKg] = useState<number | ''>(16000);
  const [locPickOrder, setLocPickOrder] = useState<number>(1);
  const [allowMixProducts, setAllowMixProducts] = useState(true);
  const [allowMixLots, setAllowMixLots] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'pallet_rack' | 'floor_bulk' | 'shelf'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [fillFilter, setFillFilter] = useState<'all' | 'full' | 'available' | 'empty'>('all');

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftTypeFilter, setDraftTypeFilter] = useState<'all' | 'pallet_rack' | 'floor_bulk' | 'shelf'>('all');
  const [draftStatusFilter, setDraftStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [draftFillFilter, setDraftFillFilter] = useState<'all' | 'full' | 'available' | 'empty'>('all');

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (typeFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    if (fillFilter !== 'all') count++;
    return count;
  }, [typeFilter, statusFilter, fillFilter]);

  const handleOpenAdvancedSearch = () => {
    setDraftTypeFilter(typeFilter);
    setDraftStatusFilter(statusFilter);
    setDraftFillFilter(fillFilter);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setTypeFilter(draftTypeFilter);
    setStatusFilter(draftStatusFilter);
    setFillFilter(draftFillFilter);
    setAdvancedSearchOpen(false);
  };

  const handleClearAdvancedFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setFillFilter('all');
    setDraftTypeFilter('all');
    setDraftStatusFilter('all');
    setDraftFillFilter('all');
  };

  const handleResetAllFilters = () => {
    setSearchQuery('');
    handleClearAdvancedFilters();
  };

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      if (selectedWarehouseId !== 'all' && loc.warehouseId !== selectedWarehouseId) return false;
      if (selectedZone !== 'all' && loc.zone !== selectedZone) return false;
      if (typeFilter !== 'all' && loc.type !== typeFilter) return false;
      if (statusFilter !== 'all' && loc.status !== statusFilter) return false;
      if (fillFilter === 'full' && loc.fillPercent < 85) return false;
      if (fillFilter === 'empty' && loc.currentBoxes > 0) return false;
      if (fillFilter === 'available' && (loc.fillPercent >= 85 || loc.currentBoxes === 0)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = loc.code.toLowerCase().includes(q);
        const matchZone = loc.zone.toLowerCase().includes(q);
        const matchWh = loc.warehouseName.toLowerCase().includes(q);
        if (!matchCode && !matchZone && !matchWh) return false;
      }
      return true;
    });
  }, [locations, selectedWarehouseId, selectedZone, typeFilter, statusFilter, fillFilter, searchQuery]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalLocations = locations.length;
    const activeLocations = locations.filter((l) => l.status === 'active').length;
    const totalBoxes = locations.reduce((acc, l) => acc + l.currentBoxes, 0);
    const totalSqm = locations.reduce((acc, l) => acc + l.currentSqm, 0);
    const avgFill = locations.length > 0
      ? Math.round(locations.reduce((acc, l) => acc + l.fillPercent, 0) / locations.length)
      : 0;
    const totalWeightTon = Math.round((totalBoxes * 28) / 1000);
    return { totalLocations, activeLocations, totalBoxes, totalSqm, avgFill, totalWeightTon };
  }, [locations]);

  const handleOpenCreate = () => {
    setEditingLocation(null);
    setLocWarehouseId(warehouses[0]?.id || 'wh-01');
    setLocZone('Khu K1');
    setLocCode('K1-A-01-05');
    setLocType('pallet_rack');
    setLocCapacityPallets(8);
    setLocMaxWeightKg(16000);
    setLocPickOrder(1);
    setAllowMixProducts(true);
    setAllowMixLots(false);
    setLocationModalOpen(true);
  };

  const handleOpenEdit = (loc: WarehouseLocation) => {
    setEditingLocation(loc);
    setLocWarehouseId(loc.warehouseId);
    setLocZone(loc.zone);
    setLocCode(loc.code);
    setLocType(loc.type);
    setLocCapacityPallets(loc.capacityPallets);
    setLocMaxWeightKg(loc.maxWeightKg);
    setLocPickOrder(loc.pickOrder);
    setAllowMixProducts(loc.allowMixProducts);
    setAllowMixLots(loc.allowMixLots);
    setLocationModalOpen(true);
  };

  // Rule UC-45: Không cho ngừng dùng vị trí đang còn tồn > 0
  const handleToggleLocationStatus = (loc: WarehouseLocation) => {
    if (loc.status === 'active' && loc.currentBoxes > 0) {
      message.error(
        `Không thể ngừng dùng vị trí ${loc.code} vì vẫn còn tồn ${loc.currentBoxes} hộp (${loc.currentSqm} m²)! Vui lòng chuyển vị trí hàng trước.`,
      );
      return;
    }

    const updated: WarehouseLocation = {
      ...loc,
      status: loc.status === 'active' ? 'inactive' : 'active',
    };
    ownerStore.saveLocation(updated);
    setLocations(ownerStore.getLocations());
    message.success(`Đã cập nhật trạng thái vị trí ${loc.code}`);
  };

  const handleSaveLocation = () => {
    if (!locCode.trim()) {
      message.error('Mã vị trí không được để trống!');
      return;
    }

    const wh = warehouses.find((w) => w.id === locWarehouseId);
    const newLoc: WarehouseLocation = {
      id: editingLocation ? editingLocation.id : `loc-${Date.now()}`,
      code: locCode.trim().toUpperCase(),
      warehouseId: locWarehouseId,
      warehouseName: wh?.name || 'Kho Hà Nội',
      zone: locZone,
      type: locType,
      capacityPallets: Number(locCapacityPallets) || 8,
      maxWeightKg: Number(locMaxWeightKg) || 16000,
      pickOrder: Number(locPickOrder) || 1,
      allowMixProducts,
      allowMixLots,
      currentBoxes: editingLocation ? editingLocation.currentBoxes : 0,
      currentSqm: editingLocation ? editingLocation.currentSqm : 0,
      fillPercent: editingLocation ? editingLocation.fillPercent : 0,
      status: editingLocation ? editingLocation.status : 'active',
    };

    ownerStore.saveLocation(newLoc);
    setLocations(ownerStore.getLocations());
    setLocationModalOpen(false);
    message.success(
      editingLocation ? `Đã cập nhật vị trí ${newLoc.code}` : `Đã tạo vị trí mới ${newLoc.code}`,
    );
  };

  const columns: ColumnsType<WarehouseLocation> = [
    {
      title: 'Mã Vị Trí Kệ',
      dataIndex: 'code',
      key: 'code',
      width: 150,
      render: (code: string) => <span className="font-mono font-bold text-brand">{code}</span>,
    },
    {
      title: 'Kho & Khu Vực',
      key: 'warehouse',
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main">{r.warehouseName}</span>
          <span className="block text-[11px] text-text-muted">{r.zone}</span>
        </div>
      ),
    },
    {
      title: 'Loại Vị Trí',
      dataIndex: 'type',
      key: 'type',
      width: 140,
      render: (type: string) => {
        if (type === 'pallet_rack') return 'Kệ Pallet tầng';
        if (type === 'defect') return <span className="text-status-error font-semibold">Khu Hàng Lỗi</span>;
        if (type === 'quarantine') return <span className="text-status-error font-semibold">Chờ Xử Lý</span>;
        if (type === 'yard') return 'Bãi Lưu Ngoài Trời';
        return 'Sàn Kho';
      },
    },
    {
      title: 'Sức Chứa & Tải Trọng',
      key: 'capacity',
      width: 170,
      render: (_, r) => (
        <span className="text-xs">
          {r.capacityPallets} Pallet &bull; <strong>{(r.maxWeightKg / 1000).toFixed(1)} tấn</strong>
        </span>
      ),
    },
    {
      title: 'Đang Chứa (Lấp Đầy)',
      key: 'fill',
      width: 190,
      render: (_, r) => (
        <div>
          <div className="flex justify-between text-xs font-semibold">
            <span>{r.currentBoxes} hộp ({r.currentSqm} m²)</span>
            <span className={r.fillPercent > 80 ? 'text-status-error' : 'text-brand'}>
              {r.fillPercent}%
            </span>
          </div>
          <div className="w-full bg-border-divider h-1.5 rounded-full overflow-hidden mt-1">
            <div
              style={{ width: `${r.fillPercent}%` }}
              className={`h-full ${r.fillPercent > 80 ? 'bg-status-error' : 'bg-brand'}`}
            />
          </div>
        </div>
      ),
    },
    {
      title: 'Trộn Lô (Tone)',
      dataIndex: 'allowMixLots',
      key: 'allowMixLots',
      width: 130,
      render: (allow: boolean) => (
        <span className={allow ? 'text-status-error font-semibold' : 'text-text-muted text-xs'}>
          {allow ? 'Cho phép' : 'Chặn (Chuẩn)'}
        </span>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (st: string, record) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={st === 'active'}
            onChange={() => handleToggleLocationStatus(record)}
            size="small"
          />
          <span className={st === 'active' ? 'text-xs text-text-main' : 'text-xs text-status-error'}>
            {st === 'active' ? 'Sử dụng' : 'Khóa'}
          </span>
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 90,
      render: (_, record) => (
        <Button variant="ghost" size="sm" onClick={() => handleOpenEdit(record)}>
          Sửa
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4 p-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Kho &amp; Vị trí lưu trữ
            </span>
            <span className="text-xs text-text-muted">Cấu trúc mặt bằng kho</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Kho &amp; Vị Trí Lưu Trữ
          </h1>
          <p className="text-xs text-text-secondary">
            Quản lý sơ đồ vị trí kệ, giới hạn tải trọng kg chống sập kệ gạch, và quy tắc chặn trộn lô khác tone màu.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-border-divider p-0.5 bg-bg-neutral-pill gap-1">
            <Button
              variant={viewMode === 'table' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('table')}
              leftIcon={<TableOutlined />}
            >
              Danh sách
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('grid')}
              leftIcon={<AppstoreOutlined />}
            >
              Sơ đồ ô kệ
            </Button>
          </div>

          <Button
            variant="primary"
            leftIcon={<PlusOutlined />}
            onClick={handleOpenCreate}
          >
            Tạo Vị Trí Mới
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP (5 Standard Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng vị trí kệ lưu</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalLocations}</span>
            <span className="text-xs text-text-muted">vị trí ({stats.activeLocations} dùng)</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Sơ đồ mặt bằng kho tổng</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ lấp đầy bình quân</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.avgFill}%</span>
            <span className="text-xs text-text-muted">dung tích kho</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Hiệu suất sử dụng sàn</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tải trọng lưu thực tế</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalWeightTon}</span>
            <span className="text-xs text-text-muted">tấn gạch</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Kiểm soát an toàn sàn</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Vị trí trống sẵn sàng</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">
              {locations.filter((l) => l.fillPercent === 0).length}
            </span>
            <span className="text-xs text-text-muted">ô kệ</span>
          </div>
          <span className="text-[11px] text-text-muted block mt-0.5">Sẵn sàng nhận hàng nhập</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Chặn trộn Tone / Lô</span>
          <div className="mt-1 text-xs font-bold text-status-success">100% Tuân Thủ</div>
          <span className="text-[11px] text-text-muted block mt-0.5">Không ghép khác Tone trên cùng kệ</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Cột trái: Cây Kho -> Khu Vực */}
        <div className="lg:col-span-3 space-y-3">
          <Card className="border-border-divider">
            <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-3 flex items-center gap-1.5">
              <FolderOpenOutlined /> Cây Thư Mục Kho Bãi
            </h2>

            <div className="space-y-1 text-xs">
              <Button
                variant={selectedWarehouseId === 'all' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => {
                  setSelectedWarehouseId('all');
                  setSelectedZone('all');
                }}
                className="w-full !justify-start text-left"
              >
                Tất Cả Kho Hàng ({locations.length} vị trí)
              </Button>

              {warehouses.map((wh) => (
                <div key={wh.id} className="pt-2">
                  <div
                    onClick={() => {
                      setSelectedWarehouseId(wh.id);
                      setSelectedZone('all');
                    }}
                    className={`cursor-pointer px-3 py-1.5 rounded-md font-bold flex items-center justify-between ${
                      selectedWarehouseId === wh.id && selectedZone === 'all'
                        ? 'bg-brand-light text-brand'
                        : 'text-text-main hover:bg-bg-neutral-pill'
                    }`}
                  >
                    <span>{wh.name}</span>
                  </div>

                  {/* Zones */}
                  <div className="pl-4 mt-1 space-y-1 border-l-2 border-border-divider/60 ml-3">
                    {wh.zones.map((zone) => (
                      <div
                        key={zone}
                        onClick={() => {
                          setSelectedWarehouseId(wh.id);
                          setSelectedZone(zone);
                        }}
                        className={`cursor-pointer px-2 py-1 rounded text-[11px] ${
                          selectedWarehouseId === wh.id && selectedZone === zone
                            ? 'bg-brand text-white font-bold'
                            : 'text-text-secondary hover:text-brand'
                        }`}
                      >
                        {zone}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Cột phải: Bảng hoặc Sơ đồ Grid */}
        <div className="lg:col-span-9 space-y-3">
          {/* SEARCH & FILTER TOOLBAR */}
          <Card className="border-border-divider p-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-text-muted">
                  Hiển thị <strong className="text-brand">{filteredLocations.length}</strong> / {locations.length} vị trí
                </span>
                {(searchQuery || activeAdvancedCount > 0) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleResetAllFilters}
                    className="text-status-error hover:bg-status-error/10 !h-7 !px-2 text-xs"
                  >
                    Xoá tất cả bộ lọc
                  </Button>
                )}
              </div>

              <div className="w-full sm:w-[360px]">
                <SearchFilterInput
                  placeholder="Tìm theo mã vị trí (K1-...), khu, kho..."
                  value={searchQuery}
                  onChange={(val) => setSearchQuery(val)}
                  onOpenFilter={handleOpenAdvancedSearch}
                  hasActiveFilter={activeAdvancedCount > 0}
                  width="100%"
                />
              </div>
            </div>

            {/* Active Filter Tags */}
            {activeAdvancedCount > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-border-divider/60 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-text-muted mr-1 font-medium">Đang lọc theo:</span>
                {typeFilter !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setTypeFilter('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Loại: {typeFilter === 'pallet_rack' ? 'Kệ Selective (Pallet)' : typeFilter === 'floor_bulk' ? 'Sàn Bulk (Xếp sàn)' : 'Kệ tay vươn / Nhẹ'}
                  </Tag>
                )}
                {statusFilter !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setStatusFilter('all')}
                    className={`rounded-full text-[11px] px-2.5 py-0.5 font-semibold ${
                      statusFilter === 'active'
                        ? 'bg-status-success/10 border-status-success/30 text-status-success'
                        : 'bg-status-error/10 border-status-error/30 text-status-error'
                    }`}
                  >
                    Trạng thái: {statusFilter === 'active' ? 'Sử dụng' : 'Khóa'}
                  </Tag>
                )}
                {fillFilter !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setFillFilter('all')}
                    className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
                  >
                    Lấp đầy: {fillFilter === 'full' ? 'Gần đầy (≥85%)' : fillFilter === 'empty' ? 'Còn trống hoàn toàn' : 'Đang chứa một phần'}
                  </Tag>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearAdvancedFilters}
                  className="text-xs text-text-muted hover:text-status-error !h-6 !px-1.5"
                >
                  Đặt lại
                </Button>
              </div>
            )}
          </Card>
          {viewMode === 'table' ? (
            <Card className="border-border-divider p-0 overflow-hidden">
              <Table<WarehouseLocation>
                columns={columns}
                dataSource={filteredLocations}
                rowKey="id"
                pagination={false}
              />
            </Card>
          ) : (
            /* SƠ ĐỒ Ô KỆ TRỰC QUAN (VISUAL RACK GRID) */
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredLocations.map((loc) => {
                const isOverload = loc.fillPercent > 80;
                return (
                  <div
                    key={loc.id}
                    onClick={() => handleOpenEdit(loc)}
                    className="cursor-pointer p-3.5 rounded-xl border border-border-divider bg-white hover:border-brand shadow-xs transition-all space-y-2"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold text-brand">{loc.code}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                          loc.status === 'active'
                            ? 'bg-brand-light text-brand'
                            : 'bg-status-error/10 text-status-error'
                        }`}
                      >
                        {loc.status === 'active' ? 'Hoạt động' : 'Khóa'}
                      </span>
                    </div>

                    <div className="text-[11px] text-text-muted">{loc.zone} &bull; {loc.warehouseName}</div>

                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold">{loc.currentBoxes} hộp</span>
                        <span className={isOverload ? 'text-status-error font-bold' : 'text-brand font-bold'}>
                          {loc.fillPercent}%
                        </span>
                      </div>
                      <div className="w-full bg-border-divider h-2 rounded-full overflow-hidden">
                        <div
                          style={{ width: `${loc.fillPercent}%` }}
                          className={`h-full ${isOverload ? 'bg-status-error' : 'bg-brand'}`}
                        />
                      </div>
                    </div>

                    <div className="text-[10px] text-text-muted pt-1 border-t border-border-divider/50 flex justify-between">
                      <span>Tải tối đa:</span>
                      <strong>{(loc.maxWeightKg / 1000).toFixed(1)} tấn</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tạo/Sửa Vị Trí (UC-43, UC-44) */}
      <Dialog
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={editingLocation ? 'Sửa vị trí lưu trữ' : 'Tạo mới vị trí lưu trữ'}
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setLocationModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleSaveLocation}>
              Lưu vị trí
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Thuộc Kho:</label>
              <Select
                value={locWarehouseId}
                onChange={(v) => setLocWarehouseId(v as string)}
                options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Khu Vực (Zone):</label>
              <Input value={locZone} onChange={(e) => setLocZone(e.target.value)} />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Mã Vị Trí Kệ (Format chuẩn):
            </label>
            <Input
              value={locCode}
              onChange={(e) => setLocCode(e.target.value)}
              placeholder="VD: K1-A-01-05"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Sức chứa Pallet:</label>
              <Input
                type="number"
                value={locCapacityPallets}
                onChange={(e) => setLocCapacityPallets(e.target.value ? Number(e.target.value) : '')}
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Tải trọng tối đa (kg):</label>
              <Input
                type="number"
                value={locMaxWeightKg}
                onChange={(e) => setLocMaxWeightKg(e.target.value ? Number(e.target.value) : '')}
              />
            </div>
          </div>

          <div className="p-3 bg-bg-neutral-pill rounded-lg border border-border-divider space-y-2">
            <span className="font-semibold text-text-main block">Quy tắc quản lý chuyên biệt kho gạch:</span>
            <div className="flex items-center justify-between">
              <span>Chặn trộn lẫn nhiều Tone màu trên cùng 1 kệ:</span>
              <Switch
                checked={!allowMixLots}
                onChange={(checked) => setAllowMixLots(!checked)}
                size="small"
              />
            </div>
            <div className="flex items-center justify-between">
              <span>Cho phép chứa nhiều SKU khác nhau nếu cùng kích thước:</span>
              <Switch
                checked={allowMixProducts}
                onChange={(checked) => setAllowMixProducts(checked)}
                size="small"
              />
            </div>
          </div>
        </div>
      </Dialog>

      {/* ADVANCED SEARCH DRAWER */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        title="Tìm Kiếm Nâng Cao - Vị Trí Kệ Kho"
        onApply={handleApplyAdvancedSearch}
        onReset={() => {
          setDraftTypeFilter('all');
          setDraftStatusFilter('all');
          setDraftFillFilter('all');
        }}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Loại Vị Trí Lưu Trữ:
            </label>
            <Select
              value={draftTypeFilter}
              onChange={(val) => setDraftTypeFilter(val as 'all' | 'pallet_rack' | 'floor_bulk' | 'shelf')}
              options={[
                { value: 'all', label: 'Tất cả loại kệ / sàn' },
                { value: 'pallet_rack', label: 'Kệ Selective tải nặng (Pallet)' },
                { value: 'floor_bulk', label: 'Sàn Bulk (Xếp chồng bệt)' },
                { value: 'shelf', label: 'Kệ tay vươn / Kệ nhẹ' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Trạng Thái Vị Trí:
            </label>
            <Select
              value={draftStatusFilter}
              onChange={(val) => setDraftStatusFilter(val as 'all' | 'active' | 'inactive')}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'active', label: 'Đang khả dụng (Sử dụng)' },
                { value: 'inactive', label: 'Đang bảo trì / Khóa' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Mức Độ Lấp Đầy Vị Trí:
            </label>
            <Select
              value={draftFillFilter}
              onChange={(val) => setDraftFillFilter(val as 'all' | 'full' | 'available' | 'empty')}
              options={[
                { value: 'all', label: 'Tất cả mức lấp đầy' },
                { value: 'empty', label: 'Vị trí còn trống hoàn toàn (0%)' },
                { value: 'available', label: 'Đang chứa một phần (1% - 84%)' },
                { value: 'full', label: 'Vị trí gần đầy hoặc đầy (≥85%)' },
              ]}
              className="w-full"
            />
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
