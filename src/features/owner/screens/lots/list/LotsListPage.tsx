import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BarcodeOutlined,
  DownloadOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  SearchFilterInput,
  Tag,
  message,
} from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileLot } from '@features/owner/ownerTypes';
import {
  LotsKpiStrip,
  LotsSearchDrawer,
  LotsTableCard,
  LotDetailDrawer,
  LotEditModal,
  LotTraceabilityModal,
  LotBarcodeLabelModal,
  type QuickLotFilter,
  type LabelType,
  type LabelSourceMode,
} from './components';

export const LotsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const salesPolicy = ownerStore.getSalesPolicy();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = currentRole === 'warehouse';

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = ownerStore.getWarehouses().find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId]);

  // Load lots
  const [lots, setLots] = useState<TileLot[]>(() => ownerStore.getLots());

  // Quick segment filter tab
  const [quickFilter, setQuickFilter] = useState<QuickLotFilter>('all');

  // Search query
  const [searchQuery, setSearchQuery] = useState('');

  // Filter state
  const [selectedQuality, setSelectedQuality] = useState<string>('all');
  const [selectedShade, setSelectedShade] = useState<string>('all');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [oddOnly, setOddOnly] = useState<boolean>(() => searchParams.get('oddOnly') === 'true');
  const [inStockOnly, setInStockOnly] = useState<boolean>(true);
  const [agingOnly, setAgingOnly] = useState<boolean>(() => searchParams.get('aging') === 'true');
  const [damagedOnly, setDamagedOnly] = useState<boolean>(() => searchParams.get('damaged') === 'true');

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftQuality, setDraftQuality] = useState<string>('all');
  const [draftShade, setDraftShade] = useState<string>('all');
  const [draftGrade, setDraftGrade] = useState<string>('all');
  const [draftBrand, setDraftBrand] = useState<string>('all');
  const [draftInStockOnly, setDraftInStockOnly] = useState<boolean>(true);
  const [draftOddOnly, setDraftOddOnly] = useState<boolean>(false);
  const [draftAgingOnly, setDraftAgingOnly] = useState<boolean>(false);
  const [draftDamagedOnly, setDraftDamagedOnly] = useState<boolean>(false);

  // Modals & Drawers state
  const [detailDrawerOpen, setDetailDrawerOpen] = useState(false);
  const [detailLot, setDetailLot] = useState<TileLot | null>(null);

  // EDIT LOT MODAL
  const [editLotModalOpen, setEditLotModalOpen] = useState(false);
  const [selectedLot, setSelectedLot] = useState<TileLot | null>(null);
  const [editTone, setEditTone] = useState('');
  const [editCalibre, setEditCalibre] = useState('');
  const [editQualityStatus, setEditQualityStatus] = useState<'normal' | 'monitoring' | 'quarantine'>('normal');
  const [editReason, setEditReason] = useState('');

  // TRACEABILITY MODAL
  const [traceModalOpen, setTraceModalOpen] = useState(false);
  const [traceLot, setTraceLot] = useState<TileLot | null>(null);

  // BARCODE & LABEL CREATOR
  const [createLabelModalOpen, setCreateLabelModalOpen] = useState(false);
  const [labelSourceMode, setLabelSourceMode] = useState<LabelSourceMode>('existing');
  const [selectedLotForLabel, setSelectedLotForLabel] = useState<string>('');
  const [labelType, setLabelType] = useState<LabelType>('pallet');
  const [labelProductName, setLabelProductName] = useState('');
  const [labelProductSku, setLabelProductSku] = useState('');
  const [labelLotNumber, setLabelLotNumber] = useState('');
  const [labelFactoryBatchCode, setLabelFactoryBatchCode] = useState('');
  const [labelColorTone, setLabelColorTone] = useState('');
  const [labelHexColor, setLabelHexColor] = useState('#E8D8C8');
  const [labelCalibre, setLabelCalibre] = useState('');
  const [labelActualSizeMm, setLabelActualSizeMm] = useState('');
  const [labelGrade, setLabelGrade] = useState<'A1' | 'A2' | 'B'>('A1');
  const [labelSupplierName, setLabelSupplierName] = useState('');
  const [labelNominalSize, setLabelNominalSize] = useState('800x800 mm');
  const [labelSqmPerBox, setLabelSqmPerBox] = useState<number>(1.44);
  const [labelLocationName, setLabelLocationName] = useState('Kệ A1-02');
  const [labelCopies, setLabelCopies] = useState<number>(1);
  const [labelIncludeQr, setLabelIncludeQr] = useState<boolean>(true);
  const [labelIncludeSpecs, setLabelIncludeSpecs] = useState<boolean>(true);
  const [labelIncludeWorkerNote, setLabelIncludeWorkerNote] = useState<boolean>(true);
  const [labelSaveToLots, setLabelSaveToLots] = useState<boolean>(false);
  const [labelInitialBoxes, setLabelInitialBoxes] = useState<number>(100);

  // Advanced search active filters count
  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedQuality !== 'all') count++;
    if (selectedShade !== 'all') count++;
    if (selectedGrade !== 'all') count++;
    if (selectedBrand !== 'all') count++;
    if (!inStockOnly) count++;
    if (oddOnly) count++;
    if (agingOnly) count++;
    if (damagedOnly) count++;
    return count;
  }, [selectedQuality, selectedShade, selectedGrade, selectedBrand, inStockOnly, oddOnly, agingOnly, damagedOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || quickFilter !== 'all';

  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftQuality(selectedQuality);
    setDraftShade(selectedShade);
    setDraftGrade(selectedGrade);
    setDraftBrand(selectedBrand);
    setDraftInStockOnly(inStockOnly);
    setDraftOddOnly(oddOnly);
    setDraftAgingOnly(agingOnly);
    setDraftDamagedOnly(damagedOnly);
    setAdvancedSearchOpen(true);
  }, [selectedQuality, selectedShade, selectedGrade, selectedBrand, inStockOnly, oddOnly, agingOnly, damagedOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setSelectedQuality(draftQuality);
    setSelectedShade(draftShade);
    setSelectedGrade(draftGrade);
    setSelectedBrand(draftBrand);
    setInStockOnly(draftInStockOnly);
    setOddOnly(draftOddOnly);
    setAgingOnly(draftAgingOnly);
    setDamagedOnly(draftDamagedOnly);
    setAdvancedSearchOpen(false);
  }, [draftQuality, draftShade, draftGrade, draftBrand, draftInStockOnly, draftOddOnly, draftAgingOnly, draftDamagedOnly]);

  const clearAllFilters = useCallback(() => {
    setQuickFilter('all');
    setSearchQuery('');
    setSelectedQuality('all');
    setSelectedShade('all');
    setSelectedGrade('all');
    setSelectedBrand('all');
    setInStockOnly(true);
    setOddOnly(false);
    setAgingOnly(false);
    setDamagedOnly(false);
    setDraftQuality('all');
    setDraftShade('all');
    setDraftGrade('all');
    setDraftBrand('all');
    setDraftInStockOnly(true);
    setDraftOddOnly(false);
    setDraftAgingOnly(false);
    setDraftDamagedOnly(false);
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setSelectedQuality('all');
    setSelectedShade('all');
    setSelectedGrade('all');
    setSelectedBrand('all');
    setInStockOnly(true);
    setOddOnly(false);
    setAgingOnly(false);
    setDamagedOnly(false);
    setDraftQuality('all');
    setDraftShade('all');
    setDraftGrade('all');
    setDraftBrand('all');
    setDraftInStockOnly(true);
    setDraftOddOnly(false);
    setDraftAgingOnly(false);
    setDraftDamagedOnly(false);
  }, []);

  // Aggregate metrics
  const stats = useMemo(() => {
    const totalLots = lots.length;
    const totalBoxes = lots.reduce((acc, l) => acc + l.remainingBoxes, 0);
    const totalSqmInLots = Number(lots.reduce((acc, l) => acc + l.remainingSqm, 0).toFixed(1));
    const availableLots = lots.filter(
      (l) => l.qualityStatus === 'normal' && l.remainingBoxes > 0,
    ).length;
    const availableSqm = Number(
      lots
        .filter((l) => l.qualityStatus === 'normal' && l.remainingBoxes > 0)
        .reduce((acc, l) => acc + (l.remainingBoxes - (l.reservedBoxes || 0)) * (l.sqmPerBox || 1.44), 0)
        .toFixed(1),
    );
    const oddLotsCount = lots.filter(
      (l) => l.isOddLot || l.remainingSqm < salesPolicy.defaultOddLotThreshold,
    ).length;
    const quarantineCount = lots.filter((l) => l.qualityStatus === 'quarantine').length;
    const agingCount = lots.filter(
      (l) => (l.agingDays || 0) >= 90 || l.qualityStatus === 'monitoring',
    ).length;

    return {
      totalLots,
      totalBoxes,
      totalSqmInLots,
      availableLots,
      availableSqm,
      oddLotsCount,
      quarantineCount,
      agingCount,
    };
  }, [lots, salesPolicy]);

  // Filtered lots
  const filteredLots = useMemo(() => {
    return lots.filter((lot) => {
      // 1. Quick tab filter
      if (quickFilter === 'available') {
        if (lot.qualityStatus !== 'normal' || lot.remainingBoxes <= 0) return false;
      } else if (quickFilter === 'odd') {
        if (!lot.isOddLot && lot.remainingSqm >= salesPolicy.defaultOddLotThreshold) return false;
      } else if (quickFilter === 'aging') {
        if ((lot.agingDays || 0) < 90 && lot.qualityStatus !== 'monitoring') return false;
      } else if (quickFilter === 'quarantine') {
        if (lot.qualityStatus !== 'quarantine') return false;
      }

      // 2. Search query (lot code, batch code, SKU, name, tone, calibre, warehouse)
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const matchLot = lot.lotNumber.toLowerCase().includes(q);
        const matchBatch = (lot.factoryBatchCode || '').toLowerCase().includes(q);
        const matchSku = lot.productSku.toLowerCase().includes(q);
        const matchName = lot.productName.toLowerCase().includes(q);
        const matchTone = lot.colorTone.toLowerCase().includes(q);
        const matchCalibre = lot.calibre.toLowerCase().includes(q);
        const matchSupplier = lot.supplierName.toLowerCase().includes(q);
        if (
          !matchLot &&
          !matchBatch &&
          !matchSku &&
          !matchName &&
          !matchTone &&
          !matchCalibre &&
          !matchSupplier
        ) {
          return false;
        }
      }

      // 3. Quality filter
      if (selectedQuality !== 'all' && lot.qualityStatus !== selectedQuality) return false;

      // 4. Shade variation
      if (selectedShade !== 'all' && lot.shadeVariation !== selectedShade) return false;

      // 5. Grade
      if (selectedGrade !== 'all' && lot.grade !== selectedGrade) return false;

      // 6. Brand / Supplier
      if (selectedBrand !== 'all' && !lot.supplierName.toLowerCase().includes(selectedBrand.toLowerCase())) {
        return false;
      }

      // 7. Checkbox criteria
      if (oddOnly && !lot.isOddLot && lot.remainingSqm >= salesPolicy.defaultOddLotThreshold) {
        return false;
      }

      if (inStockOnly && lot.remainingBoxes <= 0) return false;

      if (agingOnly && (lot.agingDays || 0) < 90 && lot.qualityStatus !== 'monitoring') {
        return false;
      }

      if (damagedOnly && lot.qualityStatus !== 'quarantine') return false;

      // 8. Filter by assigned warehouse for warehouse staff
      if (
        isWarehouse &&
        assignedWarehouseName &&
        !lot.warehouseName.toLowerCase().includes(assignedWarehouseName.toLowerCase()) &&
        !assignedWarehouseName.toLowerCase().includes(lot.warehouseName.toLowerCase())
      ) {
        return false;
      }

      return true;
    });
  }, [
    lots,
    quickFilter,
    searchQuery,
    selectedQuality,
    selectedShade,
    selectedGrade,
    selectedBrand,
    oddOnly,
    inStockOnly,
    agingOnly,
    damagedOnly,
    salesPolicy,
    isWarehouse,
    assignedWarehouseName,
  ]);

  // Handlers for Drawer & Modals
  const handleOpenDetail = useCallback((lot: TileLot) => {
    setDetailLot(lot);
    setDetailDrawerOpen(true);
  }, []);

  const handleOpenEdit = useCallback((lot: TileLot) => {
    setSelectedLot(lot);
    setEditTone(lot.colorTone);
    setEditCalibre(lot.calibre);
    setEditQualityStatus(lot.qualityStatus);
    setEditReason(lot.quarantineReason || lot.toneChangeReason || '');
    setEditLotModalOpen(true);
  }, []);

  // Populate label generator fields from a lot
  const applyLotToLabelState = useCallback((lot: TileLot) => {
    setSelectedLotForLabel(lot.id);
    setLabelProductName(lot.productName);
    setLabelProductSku(lot.productSku);
    setLabelLotNumber(lot.lotNumber);
    setLabelFactoryBatchCode(lot.factoryBatchCode || '#M-STD');
    setLabelColorTone(lot.colorTone);
    setLabelHexColor(lot.hexColor || '#E8D8C8');
    setLabelCalibre(lot.calibre);
    setLabelActualSizeMm(lot.actualSizeMm || '799x799 mm');
    setLabelGrade(lot.grade || 'A1');
    setLabelSupplierName(lot.supplierName);
    setLabelNominalSize(lot.nominalSize || '800x800 mm');
    setLabelSqmPerBox(lot.sqmPerBox || 1.44);
    setLabelLocationName(lot.locationName || 'Kệ A1-02');
    setLabelType(lot.qualityStatus === 'quarantine' ? 'quarantine' : lot.isOddLot ? 'odd_lot' : 'pallet');
    setLabelCopies(1);
  }, []);

  // Open Label Creator from header (Tạo tem mới)
  const handleOpenCreateLabel = useCallback(() => {
    setLabelSourceMode('existing');
    if (lots.length > 0) {
      applyLotToLabelState(lots[0]);
    } else {
      setLabelSourceMode('new');
      setLabelProductName('Gạch Lát Nền Prime 80x80 Khắc Kim');
      setLabelProductSku('GK-PRI-8080-A1');
      setLabelLotNumber(`LOT-PRI-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}-N01`);
      setLabelFactoryBatchCode('#M-PR-9988');
      setLabelColorTone('Tone A1 (Trắng Khói)');
      setLabelHexColor('#E8D8C8');
      setLabelCalibre('Cỡ 01 (799x799 mm)');
      setLabelActualSizeMm('799x799 mm');
      setLabelGrade('A1');
      setLabelSupplierName('Tập đoàn Prime Group');
      setLabelNominalSize('800x800 mm');
      setLabelSqmPerBox(1.92);
      setLabelLocationName('Kệ A1-01');
      setLabelType('pallet');
      setLabelCopies(1);
    }
    setCreateLabelModalOpen(true);
  }, [lots, applyLotToLabelState]);

  // Open Label Creator prefilled for a specific lot
  const handleOpenCreateLabelForLot = useCallback((lot: TileLot) => {
    setLabelSourceMode('existing');
    applyLotToLabelState(lot);
    setCreateLabelModalOpen(true);
  }, [applyLotToLabelState]);

  // Handle print action from label creator
  const handlePrintLabels = useCallback(() => {
    if (!labelLotNumber.trim()) {
      message.error('Mã lô hàng không được để trống!');
      return;
    }

    if (labelSourceMode === 'new' && labelSaveToLots) {
      const newLot: TileLot = {
        id: `lot-custom-${Date.now()}`,
        lotNumber: labelLotNumber.trim(),
        productId: `prod-custom-${Date.now()}`,
        productSku: labelProductSku.trim() || 'GK-CUSTOM',
        productName: labelProductName.trim() || 'Gạch Ốp Lát Mới',
        colorTone: labelColorTone.trim() || 'Tone A1',
        hexColor: labelHexColor,
        calibre: labelCalibre.trim() || 'Cỡ 01',
        actualSizeMm: labelActualSizeMm.trim() || '799x799 mm',
        dimensionToleranceMm: -1.0,
        grade: labelGrade,
        manufactureDate: new Date().toISOString().split('T')[0],
        firstImportDate: new Date().toISOString().split('T')[0],
        initialImportBoxes: labelInitialBoxes,
        remainingBoxes: labelInitialBoxes,
        remainingSqm: Number((labelInitialBoxes * labelSqmPerBox).toFixed(1)),
        isOddLot: labelType === 'odd_lot',
        qualityStatus: labelType === 'quarantine' ? 'quarantine' : 'normal',
        supplierName: labelSupplierName.trim() || 'Nhà máy cung ứng',
        importDocNumber: `NK-${Date.now().toString().slice(-6)}`,
        warehouseName: 'Kho Hà Nội (Kho Tổng)',
        locationName: labelLocationName.trim() || 'Kệ A1-01',
        factoryBatchCode: labelFactoryBatchCode.trim() || '#M-NEW',
        nominalSize: labelNominalSize,
        sqmPerBox: labelSqmPerBox,
        weightKgPerBox: 32,
        shadeVariation: 'V2',
        agingDays: 1,
        fifoPriority: lots.length + 1,
      };

      ownerStore.saveLot(newLot);
      setLots(ownerStore.getLots());
      message.success(`Đã lưu lô mới ${newLot.lotNumber} vào danh sách và gửi lệnh in ${labelCopies} tem!`);
    } else {
      message.success(
        `Đã gửi lệnh in ${labelCopies} bản ${
          labelType === 'pallet'
            ? 'Tem Pallet (A5)'
            : labelType === 'box'
              ? 'Tem Thùng (100x75)'
              : labelType === 'odd_lot'
                ? 'Tem Lô lẻ'
                : 'Tem Phong toả KCS'
        } cho lô ${labelLotNumber}!`,
      );
    }

    setCreateLabelModalOpen(false);
  }, [
    labelLotNumber,
    labelSourceMode,
    labelSaveToLots,
    labelProductSku,
    labelProductName,
    labelColorTone,
    labelHexColor,
    labelCalibre,
    labelActualSizeMm,
    labelGrade,
    labelInitialBoxes,
    labelSqmPerBox,
    labelType,
    labelSupplierName,
    labelLocationName,
    labelFactoryBatchCode,
    labelNominalSize,
    lots.length,
    labelCopies,
  ]);

  const handleToggleQuarantineInDrawer = useCallback((lot: TileLot) => {
    const isQuarantine = lot.qualityStatus === 'quarantine';
    const newStatus = isQuarantine ? 'normal' : 'quarantine';
    const reasonPrompt = isQuarantine
      ? 'Đã xử lý đạt chuẩn KCS tái thẩm định'
      : 'Phát hiện nghi vấn lệch sắc độ / nứt vỡ';

    const updated: TileLot = {
      ...lot,
      qualityStatus: newStatus,
      quarantineReason: newStatus === 'quarantine' ? reasonPrompt : undefined,
    };

    ownerStore.saveLot(updated);
    const refreshed = ownerStore.getLots();
    setLots(refreshed);
    setDetailLot(updated);

    if (newStatus === 'quarantine') {
      message.warning(`Đã chuyển lô ${lot.lotNumber} sang trạng thái Phong toả.`);
    } else {
      message.success(`Đã giải toả lô ${lot.lotNumber}, trở về trạng thái Đạt chuẩn KCS.`);
    }
  }, []);

  const handleSaveEditLot = useCallback(() => {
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
        `Đã chuyển lô ${updated.lotNumber} sang trạng thái Phong toả! Tồn kho đã bị chặn xuất bán.`,
      );
    } else {
      message.success(`Đã cập nhật thông tin lô ${updated.lotNumber}`);
    }
  }, [selectedLot, editTone, editCalibre, editQualityStatus, editReason]);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
                <SafetyCertificateOutlined /> Quản lý Lô Hàng & Phân Loại Kỹ Thuật
              </span>
              <span className="text-xs text-text-muted">Kiểm soát Tone màu &bull; Kích thước Calibre &bull; Xuất kho FIFO</span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
              Danh Sách Lô Gạch (Tone - Cỡ - KCS)
            </h1>
            <p className="text-xs text-text-secondary">
              Kiểm soát độ biến thiên sắc độ (V1-V4), dung sai kích thước thực tế (calibre mm), đề xuất chiết khấu xả lô lẻ &lt;10m², tạo và in tem mã vạch pallet/thùng đạt chuẩn KCS.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              leftIcon={<DownloadOutlined />}
              onClick={() => message.success('Đã xuất báo cáo danh sách lô gạch ra Excel thành công!')}
            >
              Xuất Excel
            </Button>
            <Button
              variant="outline"
              leftIcon={<BarcodeOutlined />}
              onClick={handleOpenCreateLabel}
            >
              Tạo tem mã vạch
            </Button>
            {(isWarehouse || currentRole === 'owner') && (
              <Button
                variant="primary"
                leftIcon={<PlusOutlined />}
                onClick={() => navigate('/lots/create')}
              >
                + Tạo lô
              </Button>
            )}
          </div>
        </div>

        {/* KPI METRIC STRIP (5 Interactive Cards) */}
        <LotsKpiStrip
          stats={stats}
          quickFilter={quickFilter}
          onSelectFilter={setQuickFilter}
          oddLotThreshold={salesPolicy.defaultOddLotThreshold}
        />

        {/* Filter Card & Standard Search Input */}
        <Card className="border-border-divider">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-text-muted whitespace-nowrap">
                  Hiển thị <strong className="text-brand font-bold">{filteredLots.length}</strong> / {lots.length} lô gạch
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
                <div className="w-full sm:w-[420px]">
                  <SearchFilterInput
                    placeholder="Mã lô, mẻ nung, mã SP, tên gạch, tone, cỡ..."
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
            {(activeAdvancedCount > 0 || quickFilter !== 'all') && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-divider/50">
                <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>

                {quickFilter !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setQuickFilter('all')}
                    className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5 font-semibold"
                  >
                    Nhóm: {
                      quickFilter === 'available'
                        ? 'Khả dụng xuất bán'
                        : quickFilter === 'odd'
                          ? 'Lô lẻ cần xả'
                          : quickFilter === 'aging'
                            ? 'Tồn kho > 90 ngày'
                            : 'Phong toả KCS'
                    }
                  </Tag>
                )}

                {selectedQuality !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedQuality('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Chất lượng: {selectedQuality === 'normal' ? 'Bình thường' : selectedQuality === 'monitoring' ? 'Theo dõi' : 'Phong toả'}
                  </Tag>
                )}

                {selectedShade !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedShade('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Biến màu: {selectedShade}
                  </Tag>
                )}

                {selectedGrade !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedGrade('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Phẩm cấp: {selectedGrade}
                  </Tag>
                )}

                {selectedBrand !== 'all' && (
                  <Tag
                    closable
                    onClose={() => setSelectedBrand('all')}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Thương hiệu: {selectedBrand}
                  </Tag>
                )}

                {!inStockOnly && (
                  <Tag
                    closable
                    onClose={() => setInStockOnly(true)}
                    className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                  >
                    Bao gồm hết tồn (0 hộp)
                  </Tag>
                )}

                {oddOnly && (
                  <Tag
                    closable
                    onClose={() => setOddOnly(false)}
                    className="rounded-full bg-brand-light border-border-brand/30 text-brand text-[11px] px-2.5 py-0.5 font-semibold"
                  >
                    Lô lẻ (&lt;{salesPolicy.defaultOddLotThreshold} m²)
                  </Tag>
                )}

                {agingOnly && (
                  <Tag
                    closable
                    onClose={() => setAgingOnly(false)}
                    className="rounded-full bg-brand-light border-border-brand/30 text-brand text-[11px] px-2.5 py-0.5 font-semibold"
                  >
                    Tồn kho &gt; 90 ngày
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
        <LotsSearchDrawer
          open={advancedSearchOpen}
          onClose={() => setAdvancedSearchOpen(false)}
          onApply={handleApplyAdvancedSearch}
          onReset={clearAdvancedFilters}
          draftQuality={draftQuality}
          setDraftQuality={setDraftQuality}
          draftShade={draftShade}
          setDraftShade={setDraftShade}
          draftGrade={draftGrade}
          setDraftGrade={setDraftGrade}
          draftBrand={draftBrand}
          setDraftBrand={setDraftBrand}
          draftInStockOnly={draftInStockOnly}
          setDraftInStockOnly={setDraftInStockOnly}
          draftOddOnly={draftOddOnly}
          setDraftOddOnly={setDraftOddOnly}
          draftAgingOnly={draftAgingOnly}
          setDraftAgingOnly={setDraftAgingOnly}
          draftDamagedOnly={draftDamagedOnly}
          setDraftDamagedOnly={setDraftDamagedOnly}
          oddLotThreshold={salesPolicy.defaultOddLotThreshold}
        />

        {/* Main Table Card */}
        <LotsTableCard
          filteredLots={filteredLots}
          totalLotsCount={lots.length}
          onOpenDetail={handleOpenDetail}
          onOpenEdit={handleOpenEdit}
          onOpenCreateLabelForLot={handleOpenCreateLabelForLot}
          onOpenTraceModal={(lot) => {
            setTraceLot(lot);
            setTraceModalOpen(true);
          }}
          oddLotThreshold={salesPolicy.defaultOddLotThreshold}
          canEdit={!isWarehouse}
        />

        {/* LOT DETAIL DRAWER */}
        <LotDetailDrawer
          open={detailDrawerOpen}
          onClose={() => setDetailDrawerOpen(false)}
          detailLot={detailLot}
          oddLotThreshold={salesPolicy.defaultOddLotThreshold}
          onOpenLabelModal={handleOpenCreateLabelForLot}
          onOpenEditModal={handleOpenEdit}
          onToggleQuarantine={handleToggleQuarantineInDrawer}
          canEdit={!isWarehouse}
        />

        {/* TRÌNH TẠO & CẤU HÌNH IN TEM MÃ VẠCH (LABEL CREATOR MODAL) */}
        <LotBarcodeLabelModal
          open={createLabelModalOpen}
          onClose={() => setCreateLabelModalOpen(false)}
          lots={lots}
          labelSourceMode={labelSourceMode}
          setLabelSourceMode={setLabelSourceMode}
          selectedLotForLabel={selectedLotForLabel}
          onSelectLotForLabel={(lotId) => {
            const found = lots.find((l) => l.id === lotId);
            if (found) applyLotToLabelState(found);
          }}
          labelType={labelType}
          setLabelType={setLabelType}
          labelProductName={labelProductName}
          setLabelProductName={setLabelProductName}
          labelProductSku={labelProductSku}
          setLabelProductSku={setLabelProductSku}
          labelLotNumber={labelLotNumber}
          setLabelLotNumber={setLabelLotNumber}
          labelFactoryBatchCode={labelFactoryBatchCode}
          setLabelFactoryBatchCode={setLabelFactoryBatchCode}
          labelColorTone={labelColorTone}
          setLabelColorTone={setLabelColorTone}
          labelHexColor={labelHexColor}
          labelCalibre={labelCalibre}
          setLabelCalibre={setLabelCalibre}
          labelActualSizeMm={labelActualSizeMm}
          setLabelActualSizeMm={setLabelActualSizeMm}
          labelGrade={labelGrade}
          setLabelGrade={setLabelGrade}
          labelSupplierName={labelSupplierName}
          setLabelSupplierName={setLabelSupplierName}
          labelNominalSize={labelNominalSize}
          labelSqmPerBox={labelSqmPerBox}
          labelLocationName={labelLocationName}
          setLabelLocationName={setLabelLocationName}
          labelCopies={labelCopies}
          setLabelCopies={setLabelCopies}
          labelIncludeQr={labelIncludeQr}
          setLabelIncludeQr={setLabelIncludeQr}
          labelIncludeSpecs={labelIncludeSpecs}
          setLabelIncludeSpecs={setLabelIncludeSpecs}
          labelIncludeWorkerNote={labelIncludeWorkerNote}
          setLabelIncludeWorkerNote={setLabelIncludeWorkerNote}
          labelSaveToLots={labelSaveToLots}
          setLabelSaveToLots={setLabelSaveToLots}
          labelInitialBoxes={labelInitialBoxes}
          setLabelInitialBoxes={setLabelInitialBoxes}
          onPrint={handlePrintLabels}
        />

        {/* EDIT LOT MODAL */}
        <LotEditModal
          open={editLotModalOpen}
          onClose={() => setEditLotModalOpen(false)}
          selectedLot={selectedLot}
          editTone={editTone}
          setEditTone={setEditTone}
          editCalibre={editCalibre}
          setEditCalibre={setEditCalibre}
          editQualityStatus={editQualityStatus}
          setEditQualityStatus={setEditQualityStatus}
          editReason={editReason}
          setEditReason={setEditReason}
          onSave={handleSaveEditLot}
        />

        {/* TRACEABILITY MODAL */}
        <LotTraceabilityModal
          open={traceModalOpen}
          onClose={() => setTraceModalOpen(false)}
          traceLot={traceLot}
        />
      </div>
  );
};
