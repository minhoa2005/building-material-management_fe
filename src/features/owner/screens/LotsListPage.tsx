import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  DownloadOutlined,
  ExclamationCircleOutlined,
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
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { TileLot } from '../ownerTypes';

export const LotsListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const salesPolicy = ownerStore.getSalesPolicy();

  // Load lots
  const [lots, setLots] = useState<TileLot[]>(() => ownerStore.getLots());

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuality, setSelectedQuality] = useState<string>('all');
  const [oddOnly, setOddOnly] = useState<boolean>(() => searchParams.get('oddOnly') === 'true');
  const [inStockOnly, setInStockOnly] = useState<boolean>(true);
  const [agingOnly, setAgingOnly] = useState<boolean>(() => searchParams.get('aging') === 'true');
  const [damagedOnly, setDamagedOnly] = useState<boolean>(() => searchParams.get('damaged') === 'true');

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftQuality, setDraftQuality] = useState<string>('all');
  const [draftInStockOnly, setDraftInStockOnly] = useState<boolean>(true);
  const [draftOddOnly, setDraftOddOnly] = useState<boolean>(false);
  const [draftAgingOnly, setDraftAgingOnly] = useState<boolean>(false);
  const [draftDamagedOnly, setDraftDamagedOnly] = useState<boolean>(false);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedQuality !== 'all') count++;
    if (!inStockOnly) count++;
    if (oddOnly) count++;
    if (agingOnly) count++;
    if (damagedOnly) count++;
    return count;
  }, [selectedQuality, inStockOnly, oddOnly, agingOnly, damagedOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftQuality(selectedQuality);
    setDraftInStockOnly(inStockOnly);
    setDraftOddOnly(oddOnly);
    setDraftAgingOnly(agingOnly);
    setDraftDamagedOnly(damagedOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedQuality(draftQuality);
    setInStockOnly(draftInStockOnly);
    setOddOnly(draftOddOnly);
    setAgingOnly(draftAgingOnly);
    setDamagedOnly(draftDamagedOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedQuality('all');
    setInStockOnly(true);
    setOddOnly(false);
    setAgingOnly(false);
    setDamagedOnly(false);
    setDraftQuality('all');
    setDraftInStockOnly(true);
    setDraftOddOnly(false);
    setDraftAgingOnly(false);
    setDraftDamagedOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedQuality('all');
    setInStockOnly(true);
    setOddOnly(false);
    setAgingOnly(false);
    setDamagedOnly(false);
    setDraftQuality('all');
    setDraftInStockOnly(true);
    setDraftOddOnly(false);
    setDraftAgingOnly(false);
    setDraftDamagedOnly(false);
  };

  // Edit Lot Modal (UC-17)
  const [editLotModalOpen, setEditLotModalOpen] = useState(false);
  const [selectedLot, setSelectedLot] = useState<TileLot | null>(null);
  const [editTone, setEditTone] = useState('');
  const [editCalibre, setEditCalibre] = useState('');
  const [editQualityStatus, setEditQualityStatus] = useState<'normal' | 'monitoring' | 'quarantine'>('normal');
  const [editReason, setEditReason] = useState('');

  // Traceability Modal (UC-109)
  const [traceModalOpen, setTraceModalOpen] = useState(false);
  const [traceLot, setTraceLot] = useState<TileLot | null>(null);

  // Aggregate metrics
  const stats = useMemo(() => {
    const totalLots = lots.length;
    const oddLotsCount = lots.filter(
      (l) => l.isOddLot || l.remainingSqm < salesPolicy.defaultOddLotThreshold,
    ).length;
    const quarantineCount = lots.filter((l) => l.qualityStatus === 'quarantine').length;
    const monitoringCount = lots.filter((l) => l.qualityStatus === 'monitoring').length;
    const totalSqmInLots = lots.reduce((acc, l) => acc + l.remainingSqm, 0);
    return { totalLots, oddLotsCount, quarantineCount, monitoringCount, totalSqmInLots };
  }, [lots, salesPolicy]);

  // Filtered lots
  const filteredLots = useMemo(() => {
    return lots.filter((lot) => {
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const matchLot = lot.lotNumber.toLowerCase().includes(q);
        const matchSku = lot.productSku.toLowerCase().includes(q);
        const matchName = lot.productName.toLowerCase().includes(q);
        const matchTone = lot.colorTone.toLowerCase().includes(q);
        if (!matchLot && !matchSku && !matchName && !matchTone) return false;
      }

      if (selectedQuality !== 'all' && lot.qualityStatus !== selectedQuality) return false;

      if (oddOnly && !lot.isOddLot && lot.remainingSqm >= salesPolicy.defaultOddLotThreshold) {
        return false;
      }

      if (inStockOnly && lot.remainingBoxes <= 0) return false;

      if (agingOnly && lot.qualityStatus !== 'monitoring') return false;

      if (damagedOnly && lot.qualityStatus !== 'quarantine') return false;

      return true;
    });
  }, [lots, searchQuery, selectedQuality, oddOnly, inStockOnly, agingOnly, damagedOnly, salesPolicy]);

  const handleOpenEdit = (lot: TileLot) => {
    setSelectedLot(lot);
    setEditTone(lot.colorTone);
    setEditCalibre(lot.calibre);
    setEditQualityStatus(lot.qualityStatus);
    setEditReason(lot.quarantineReason || lot.toneChangeReason || '');
    setEditLotModalOpen(true);
  };

  const handleSaveEditLot = () => {
    if (!selectedLot) return;

    if (
      (editTone !== selectedLot.colorTone ||
        editCalibre !== selectedLot.calibre ||
        editQualityStatus === 'quarantine') &&
      !editReason.trim()
    ) {
      message.error('Bắt buộc phải nhập lý do khi sửa Tone / Cỡ hoặc đổi trạng thái sang Phong toả!');
      return;
    }

    const updated: TileLot = {
      ...selectedLot,
      colorTone: editTone,
      calibre: editCalibre,
      qualityStatus: editQualityStatus,
      quarantineReason: editQualityStatus === 'quarantine' ? editReason : undefined,
      toneChangeReason: editTone !== selectedLot.colorTone ? editReason : undefined,
    };

    ownerStore.saveLot(updated);
    setLots(ownerStore.getLots());
    setEditLotModalOpen(false);

    if (editQualityStatus === 'quarantine') {
      message.warning(
        `Đã chuyển lô ${updated.lotNumber} sang trạng thái Phong toả! Tồn kho đã chuyển sang Chờ xử lý.`,
      );
    } else {
      message.success(`Đã cập nhật thông tin lô ${updated.lotNumber}`);
    }
  };

  const columns: ColumnsType<TileLot> = [
    {
      title: 'Mã Lô',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      fixed: 'left',
      width: 170,
      render: (code: string, record) => (
        <span
          onClick={() => {
            setTraceLot(record);
            setTraceModalOpen(true);
          }}
          className="font-mono font-bold text-brand hover:underline cursor-pointer"
        >
          {code}
        </span>
      ),
    },
    {
      title: 'Sản Phẩm & Phẩm Cấp',
      key: 'product',
      render: (_, record) => (
        <div>
          <span className="font-semibold text-text-main">{record.productName}</span>
          <span className="block text-[11px] font-mono text-text-muted">{record.productSku}</span>
        </div>
      ),
    },
    {
      title: 'Tone Màu',
      dataIndex: 'colorTone',
      key: 'colorTone',
      width: 150,
      render: (tone: string) => <span className="font-semibold text-text-main">{tone}</span>,
    },
    {
      title: 'Cỡ Gạch (Calibre)',
      dataIndex: 'calibre',
      key: 'calibre',
      width: 130,
    },
    {
      title: 'Ngày Nhập Đầu (FIFO)',
      dataIndex: 'firstImportDate',
      key: 'firstImportDate',
      width: 150,
      sorter: (a, b) => a.firstImportDate.localeCompare(b.firstImportDate),
      defaultSortOrder: 'ascend',
    },
    {
      title: 'SL Ban Đầu',
      dataIndex: 'initialImportBoxes',
      key: 'initialImportBoxes',
      width: 110,
      render: (boxes: number) => `${boxes} hộp`,
    },
    {
      title: 'SL Còn Lại',
      key: 'remaining',
      width: 170,
      render: (_, record) => {
        const isOdd = record.isOddLot || record.remainingSqm < salesPolicy.defaultOddLotThreshold;
        return (
          <div>
            <span className="font-bold text-text-main font-mono">
              {record.remainingBoxes} hộp ({record.remainingSqm} m²)
            </span>
            {isOdd && (
              <span className="ml-1 inline-block px-1.5 py-0.2 rounded text-[10px] font-bold bg-brand-light text-brand">
                Lô lẻ &lt;{salesPolicy.defaultOddLotThreshold}m²
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Chất Lượng',
      dataIndex: 'qualityStatus',
      key: 'qualityStatus',
      width: 130,
      render: (status: 'normal' | 'monitoring' | 'quarantine') => {
        if (status === 'quarantine') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
              Phong toả
            </span>
          );
        }
        if (status === 'monitoring') {
          return (
            <span className="px-2 py-0.5 rounded text-xs font-semibold bg-bg-neutral-pill text-text-secondary border border-border-divider">
              Theo dõi
            </span>
          );
        }
        return (
          <span className="px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
            Bình thường
          </span>
        );
      },
    },
    {
      title: 'Kho & Kệ Vị Trí',
      key: 'location',
      width: 160,
      render: (_, record) => (
        <span className="text-xs text-text-muted">
          {record.warehouseName} &bull; <strong className="text-text-main font-mono">{record.locationName}</strong>
        </span>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenEdit(record)}
          >
            Sửa
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setTraceLot(record);
              setTraceModalOpen(true);
            }}
          >
            Nguồn gốc
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              Quản lý lô hàng &amp; Tone cỡ
            </span>
            <span className="text-xs text-text-muted">Quản lý lô gạch toàn hệ thống</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Danh Sách Lô Hàng (Tone &amp; Cỡ)
          </h1>
          <p className="text-xs text-text-secondary">
            Sắp xếp mặc định ngày nhập tăng dần (ưu tiên xả lô cũ FIFO). Đặc thù gạch: không có hạn sử dụng (HSD).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<DownloadOutlined />}
            onClick={() => message.success('Đã xuất báo cáo danh sách lô gạch ra Excel!')}
          >
            Xuất Excel
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng số Lô đang lưu kho</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalLots}</span>
            <span className="text-xs text-text-muted">lô ({stats.totalSqmInLots.toLocaleString()} m²)</span>
          </div>
        </div>

        <div
          onClick={() => setOddOnly((prev) => !prev)}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            oddOnly
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <span className="text-[11px] font-semibold text-brand uppercase">Lô lẻ cần xả khuyến mãi</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.oddLotsCount}</span>
            <span className="text-xs text-text-muted">lô lẻ (&lt;{salesPolicy.defaultOddLotThreshold}m²)</span>
          </div>
        </div>

        <div
          onClick={() => setDamagedOnly((prev) => !prev)}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            damagedOnly
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Lô phong toả (Quarantine)
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.quarantineCount}</span>
            <span className="text-xs text-text-muted">lô chặn xuất</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Lô theo dõi tồn lâu</span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.monitoringCount}</span>
            <span className="text-xs text-text-muted">lô lưu &gt; 180 ngày</span>
          </div>
        </div>
      </div>

      {/* Filter Card */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-text-muted whitespace-nowrap">
                Tìm thấy <strong className="text-brand font-bold">{filteredLots.length}</strong> / {lots.length} lô hàng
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
                  placeholder="Mã lô, mã SP, tên gạch, tone màu..."
                  value={searchQuery}
                  onChange={setSearchQuery}
                  onOpenFilter={handleOpenAdvancedSearch}
                  hasActiveFilter={activeAdvancedCount > 0}
                  width="100%"
                />
              </div>
            </div>
          </div>

          {/* Active Filter Chips / Tags */}
          {activeAdvancedCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-divider/50">
              <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>

              {selectedQuality !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSelectedQuality('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Chất lượng: {selectedQuality === 'normal' ? 'Bình thường' : selectedQuality === 'monitoring' ? 'Theo dõi' : 'Phong toả'}
                </Tag>
              )}

              {!inStockOnly && (
                <Tag
                  closable
                  onClose={() => setInStockOnly(true)}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Bao gồm hết tồn (0 m²)
                </Tag>
              )}

              {oddOnly && (
                <Tag
                  closable
                  onClose={() => setOddOnly(false)}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Lô lẻ (&lt;{salesPolicy.defaultOddLotThreshold} m²)
                </Tag>
              )}

              {agingOnly && (
                <Tag
                  closable
                  onClose={() => setAgingOnly(false)}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Lưu kho &gt; 180 ngày
                </Tag>
              )}

              {damagedOnly && (
                <Tag
                  closable
                  onClose={() => setDamagedOnly(false)}
                  className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Lô phong toả ({stats.quarantineCount} lô)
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
        title="Tìm kiếm nâng cao Lô hàng"
        width={420}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Trạng thái chất lượng lô
            </label>
            <Select
              value={draftQuality}
              onChange={(val) => setDraftQuality(val as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái chất lượng' },
                { value: 'normal', label: 'Bình thường' },
                { value: 'monitoring', label: 'Theo dõi (> 180 ngày)' },
                { value: 'quarantine', label: 'Phong toả (Chờ xử lý)' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Tiêu chí lọc tồn kho &amp; Đặc thù lô
            </label>
            <div className="space-y-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <div>
                <Checkbox
                  checked={draftInStockOnly}
                  onChange={(e) => setDraftInStockOnly(e.target.checked)}
                >
                  <span className="text-xs font-medium text-text-main">
                    Chỉ hiện lô còn tồn (&gt; 0 hộp)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftOddOnly}
                  onChange={(e) => setDraftOddOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-brand">
                    Chỉ hiện lô lẻ cần xả khuyến mãi (&lt; {salesPolicy.defaultOddLotThreshold} m²)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftAgingOnly}
                  onChange={(e) => setDraftAgingOnly(e.target.checked)}
                >
                  <span className="text-xs font-medium text-text-main">
                    Lô tồn kho lâu (&gt; 180 ngày)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftDamagedOnly}
                  onChange={(e) => setDraftDamagedOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                    <ExclamationCircleOutlined /> Lô phong toả (Quarantine - Chặn xuất)
                  </span>
                </Checkbox>
              </div>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* Table */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<TileLot>
          columns={columns}
          dataSource={filteredLots}
          rowKey="id"
          pagination={{ pageSize: 10, showTotal: (t) => `Tổng ${t} lô gạch` }}
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* MODAL Cập nhật thông tin lô & phong toả */}
      <Dialog
        open={editLotModalOpen}
        onClose={() => setEditLotModalOpen(false)}
        title="Cập nhật thông tin lô"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setEditLotModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleSaveEditLot}>
              Lưu thay đổi
            </Button>
          </div>
        }
      >
        {selectedLot && (
          <div className="space-y-4 py-2 text-xs">
            <div className="bg-bg-neutral-pill p-3 rounded-lg border border-border-divider">
              <p className="font-bold text-text-main">{selectedLot.productName}</p>
              <p className="text-text-muted font-mono mt-0.5">
                Lô: <strong>{selectedLot.lotNumber}</strong> &bull; Tồn: {selectedLot.remainingBoxes} hộp ({selectedLot.remainingSqm} m²)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-text-main mb-1">Tone màu gạch:</label>
                <Input value={editTone} onChange={(e) => setEditTone(e.target.value)} />
              </div>
              <div>
                <label className="block font-semibold text-text-main mb-1">Cỡ gạch (Calibre):</label>
                <Input value={editCalibre} onChange={(e) => setEditCalibre(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Trạng thái chất lượng lô:</label>
              <Select
                value={editQualityStatus}
                onChange={(val) => setEditQualityStatus(val as 'normal' | 'monitoring' | 'quarantine')}
                options={[
                  { value: 'normal', label: 'Bình thường (Cho phép xuất bán)' },
                  { value: 'monitoring', label: 'Theo dõi (Cảnh báo khi chọn)' },
                  { value: 'quarantine', label: 'Phong toả (Chuyển Chờ xử lý, chặn xuất bán)' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do thay đổi <span className="text-status-error">*</span> (Bắt buộc nếu đổi Tone / Cỡ hoặc Phong toả):
              </label>
              <Input.TextArea
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="VD: Kiểm tra phát hiện mẻ cạnh hàng loạt; hoặc đính chính sai sót tone vỏ thùng..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* MODAL Truy xuất nguồn gốc lô gạch (Flowchart) */}
      <Dialog
        open={traceModalOpen}
        onClose={() => setTraceModalOpen(false)}
        title="Truy Xuất Nguồn Gốc Lô Gạch &amp; Luân Chuyển"
        width={560}
        footer={
          <div className="flex justify-end pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setTraceModalOpen(false)}>
              Đóng
            </Button>
          </div>
        }
      >
        {traceLot && (
          <div className="space-y-4 py-2 text-xs">
            <div className="bg-bg-neutral-pill p-3.5 rounded-xl border border-border-divider space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand text-sm">{traceLot.lotNumber}</span>
                <span className="text-text-muted font-medium">{traceLot.warehouseName}</span>
              </div>
              <p className="font-semibold text-text-main text-sm">{traceLot.productName}</p>
              <p className="text-text-muted">
                Tone màu: <strong>{traceLot.colorTone}</strong> &bull; Cỡ calibre: <strong>{traceLot.calibre}</strong> &bull; NSX: {traceLot.manufactureDate}
              </p>
            </div>

            {/* FLOWCHART */}
            <div className="space-y-3 relative pl-5 border-l-2 border-brand ml-2">
              <div className="relative">
                <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-brand ring-4 ring-white" />
                <p className="font-bold text-text-main">1. Nhập kho từ Nhà Cung Cấp</p>
                <p className="text-text-muted">
                  Ngày {traceLot.firstImportDate} &bull; NCC: <strong>{traceLot.supplierName}</strong> &bull; Chứng từ:{' '}
                  <strong className="text-brand font-mono">{traceLot.importDocNumber}</strong>
                </p>
                <p className="text-[11px] text-text-secondary mt-0.5">Số lượng ban đầu: {traceLot.initialImportBoxes} hộp</p>
              </div>

              <div className="relative">
                <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-brand ring-4 ring-white" />
                <p className="font-bold text-text-main">2. Lưu kho tại vị trí Kệ</p>
                <p className="text-text-muted">
                  Vị trí kệ: <strong className="text-text-main font-mono">{traceLot.locationName}</strong> ({traceLot.warehouseName})
                </p>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  Tồn hiện tại: {traceLot.remainingBoxes} hộp ({traceLot.remainingSqm} m²) &bull; Trạng thái: {traceLot.qualityStatus}
                </p>
              </div>

              <div className="relative">
                <span className="absolute -left-[27px] top-0.5 h-3.5 w-3.5 rounded-full bg-border-divider ring-4 ring-white" />
                <p className="font-bold text-text-main">3. Lịch sử xuất giao khách hàng</p>
                <p className="text-text-muted">
                  Đã xuất giao {traceLot.initialImportBoxes - traceLot.remainingBoxes} hộp qua các phiếu xuất bán lẻ
                </p>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
