import React, { useState, useMemo } from 'react';
import {
  AppstoreOutlined,
  FolderOpenOutlined,
  PlusOutlined,
  TableOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Select, Switch, Table, message } from '@shared/ui';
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

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      if (selectedWarehouseId !== 'all' && loc.warehouseId !== selectedWarehouseId) return false;
      if (selectedZone !== 'all' && loc.zone !== selectedZone) return false;
      return true;
    });
  }, [locations, selectedWarehouseId, selectedZone]);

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
        `Quy tắc UC-45: Không thể ngừng dùng vị trí ${loc.code} vì vẫn còn tồn ${loc.currentBoxes} hộp (${loc.currentSqm} m²)! Vui lòng chuyển vị trí hàng trước.`,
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
              M-O11 &bull; UC-41, 43, 44, 45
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
            + Tạo Vị Trí (UC-43)
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng vị trí kệ lưu</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalLocations}</span>
            <span className="text-xs text-text-muted">vị trí ({stats.activeLocations} khả dụng)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ lấp đầy bình quân</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.avgFill}%</span>
            <span className="text-xs text-text-muted">dung tích kho</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tải trọng lưu trữ thực tế</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalWeightTon}</span>
            <span className="text-xs text-text-muted">tấn gạch (An toàn sàn)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Quy tắc chặn trộn lô</span>
          <div className="mt-1 text-xs font-bold text-status-success">100% Tuân Thủ</div>
          <span className="text-[11px] text-text-muted">Không ghép khác Tone trên cùng kệ</span>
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
        <div className="lg:col-span-9">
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
        title={editingLocation ? 'Sửa vị trí lưu trữ (UC-44)' : 'Tạo mới vị trí lưu trữ (UC-43)'}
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
    </div>
  );
};
