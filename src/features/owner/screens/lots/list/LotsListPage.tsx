import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AppstoreOutlined,
  BarcodeOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FieldTimeOutlined,
  HistoryOutlined,
  InboxOutlined,
  PercentageOutlined,
  PlusOutlined,
  PrinterOutlined,
  QrcodeOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  Input,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
  Timeline,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileLot } from '@features/owner/ownerTypes';

export const LotsListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const salesPolicy = ownerStore.getSalesPolicy();

  // Load lots
  const [lots, setLots] = useState<TileLot[]>(() => ownerStore.getLots());

  // Quick segment filter tab
  const [quickFilter, setQuickFilter] = useState<'all' | 'available' | 'odd' | 'aging' | 'quarantine'>('all');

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

  // ==========================================
  // BARCODE & LABEL CREATOR (TRÌNH TẠO TEM)
  // ==========================================
  const [createLabelModalOpen, setCreateLabelModalOpen] = useState(false);
  const [labelSourceMode, setLabelSourceMode] = useState<'existing' | 'new'>('existing');
  const [selectedLotForLabel, setSelectedLotForLabel] = useState<string>('');
  const [labelType, setLabelType] = useState<'pallet' | 'box' | 'odd_lot' | 'quarantine'>('pallet');
  const [labelProductName, setLabelProductName] = useState('');
  const [labelProductSku, setLabelProductSku] = useState('');
  const [labelLotNumber, setLabelLotNumber] = useState('');
  const [labelFactoryBatchCode, setLabelFactoryBatchCode] = useState('');
  const [labelColorTone, setLabelColorTone] = useState('');
  const [labelHexColor, setLabelHexColor] = useState('#E8D8C8');
  const [labelCalibre, setLabelCalibre] = useState('');
  const [labelActualSizeMm, setLabelActualSizeMm] = useState('');
  const [labelToleranceMm, setLabelToleranceMm] = useState<number>(-1.0);
  const [labelGrade, setLabelGrade] = useState<'A1' | 'A2' | 'B'>('A1');
  const [labelSupplierName, setLabelSupplierName] = useState('');
  const [labelNominalSize, setLabelNominalSize] = useState('800x800 mm');
  const [labelSqmPerBox, setLabelSqmPerBox] = useState<number>(1.44);
  const [labelWeightKg, setLabelWeightKg] = useState<number>(32);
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

  const handleOpenAdvancedSearch = () => {
    setDraftQuality(selectedQuality);
    setDraftShade(selectedShade);
    setDraftGrade(selectedGrade);
    setDraftBrand(selectedBrand);
    setDraftInStockOnly(inStockOnly);
    setDraftOddOnly(oddOnly);
    setDraftAgingOnly(agingOnly);
    setDraftDamagedOnly(damagedOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedQuality(draftQuality);
    setSelectedShade(draftShade);
    setSelectedGrade(draftGrade);
    setSelectedBrand(draftBrand);
    setInStockOnly(draftInStockOnly);
    setOddOnly(draftOddOnly);
    setAgingOnly(draftAgingOnly);
    setDamagedOnly(draftDamagedOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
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
  };

  const clearAdvancedFilters = () => {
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
  };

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
  ]);

  // Handlers for Drawer & Modals
  const handleOpenDetail = (lot: TileLot) => {
    setDetailLot(lot);
    setDetailDrawerOpen(true);
  };

  const handleOpenEdit = (lot: TileLot) => {
    setSelectedLot(lot);
    setEditTone(lot.colorTone);
    setEditCalibre(lot.calibre);
    setEditQualityStatus(lot.qualityStatus);
    setEditReason(lot.quarantineReason || lot.toneChangeReason || '');
    setEditLotModalOpen(true);
  };

  // Populate label generator fields from a lot
  const applyLotToLabelState = (lot: TileLot) => {
    setSelectedLotForLabel(lot.id);
    setLabelProductName(lot.productName);
    setLabelProductSku(lot.productSku);
    setLabelLotNumber(lot.lotNumber);
    setLabelFactoryBatchCode(lot.factoryBatchCode || '#M-STD');
    setLabelColorTone(lot.colorTone);
    setLabelHexColor(lot.hexColor || '#E8D8C8');
    setLabelCalibre(lot.calibre);
    setLabelActualSizeMm(lot.actualSizeMm || '799x799 mm');
    setLabelToleranceMm(lot.dimensionToleranceMm ?? -1.0);
    setLabelGrade(lot.grade || 'A1');
    setLabelSupplierName(lot.supplierName);
    setLabelNominalSize(lot.nominalSize || '800x800 mm');
    setLabelSqmPerBox(lot.sqmPerBox || 1.44);
    setLabelWeightKg(lot.weightKgPerBox || 32);
    setLabelLocationName(lot.locationName || 'Kệ A1-02');
    setLabelType(lot.qualityStatus === 'quarantine' ? 'quarantine' : lot.isOddLot ? 'odd_lot' : 'pallet');
    setLabelCopies(1);
  };

  // Open Label Creator from header (Tạo tem mới)
  const handleOpenCreateLabel = () => {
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
      setLabelToleranceMm(-1.0);
      setLabelGrade('A1');
      setLabelSupplierName('Tập đoàn Prime Group');
      setLabelNominalSize('800x800 mm');
      setLabelSqmPerBox(1.92);
      setLabelWeightKg(34);
      setLabelLocationName('Kệ A1-01');
      setLabelType('pallet');
      setLabelCopies(1);
    }
    setCreateLabelModalOpen(true);
  };

  // Open Label Creator prefilled for a specific lot
  const handleOpenCreateLabelForLot = (lot: TileLot) => {
    setLabelSourceMode('existing');
    applyLotToLabelState(lot);
    setCreateLabelModalOpen(true);
  };

  // Handle print action from label creator
  const handlePrintLabels = () => {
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
        dimensionToleranceMm: labelToleranceMm,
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
        weightKgPerBox: labelWeightKg,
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
  };

  const handleToggleQuarantineInDrawer = (lot: TileLot) => {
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
        `Đã chuyển lô ${updated.lotNumber} sang trạng thái Phong toả! Tồn kho đã bị chặn xuất bán.`,
      );
    } else {
      message.success(`Đã cập nhật thông tin lô ${updated.lotNumber}`);
    }
  };

  // Columns definition
  const columns: ColumnsType<TileLot> = [
    {
      title: 'Mã Lô & Mẻ Nung',
      dataIndex: 'lotNumber',
      key: 'lotNumber',
      fixed: 'left',
      width: 175,
      render: (code: string, record) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              onClick={() => handleOpenDetail(record)}
              className="font-mono font-bold text-brand hover:underline cursor-pointer text-sm"
              title="Nhấn để xem hồ sơ chi tiết kỹ thuật của lô"
            >
              {code}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {record.factoryBatchCode && (
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-bg-neutral-pill text-text-secondary border border-border-divider">
                {record.factoryBatchCode}
              </span>
            )}
            {record.fifoPriority && (
              <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-brand-light text-brand">
                FIFO #{record.fifoPriority}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Sản Phẩm & Phẩm Cấp',
      key: 'product',
      width: 230,
      render: (_, record) => (
        <div className="space-y-0.5">
          <span
            onClick={() => handleOpenDetail(record)}
            className="font-semibold text-text-main hover:text-brand cursor-pointer block leading-snug line-clamp-2"
          >
            {record.productName}
          </span>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-mono text-text-muted">{record.productSku}</span>
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-status-success/10 text-status-success border border-status-success/30">
              {record.grade || 'A1'}
            </span>
            {record.nominalSize && (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-bg-neutral-pill text-text-secondary">
                {record.nominalSize}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Tone Màu & Sắc Độ',
      dataIndex: 'colorTone',
      key: 'colorTone',
      width: 190,
      render: (tone: string, record) => {
        const hex = record.hexColor || '#E8D8C8';
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-border-standard shadow-xs shrink-0"
                style={{ backgroundColor: hex }}
                title={`Mã màu đại diện: ${hex}`}
              />
              <span className="font-semibold text-text-main text-xs">{tone}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-medium px-1.5 py-0.2 rounded border bg-bg-neutral-pill text-text-secondary border-border-divider font-mono">
                Độ biến màu: {record.shadeVariation || 'V2'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Cỡ Gạch & Dung Sai',
      key: 'calibre',
      width: 170,
      render: (_, record) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-text-main text-xs">{record.calibre}</span>
          </div>
          <div className="text-[11px] text-text-muted font-mono">
            Thực tế: <strong className="text-text-main">{record.actualSizeMm || 'Chuẩn'}</strong>
          </div>
          {record.dimensionToleranceMm !== undefined && (
            <div className="text-[10px] text-text-secondary">
              Dung sai: <span className="font-mono font-medium">{record.dimensionToleranceMm > 0 ? `+${record.dimensionToleranceMm}` : record.dimensionToleranceMm} mm</span>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Ngày Nhập & Tuổi Kho',
      dataIndex: 'firstImportDate',
      key: 'firstImportDate',
      width: 160,
      sorter: (a, b) => a.firstImportDate.localeCompare(b.firstImportDate),
      defaultSortOrder: 'ascend',
      render: (date: string, record) => {
        const days = record.agingDays || 15;
        const isLongAging = days >= 90;
        return (
          <div className="space-y-1">
            <span className="text-xs font-mono text-text-main block">{date}</span>
            <div className="flex items-center gap-1">
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded flex items-center gap-1 ${
                  isLongAging
                    ? 'bg-brand-light text-brand border border-border-brand/30'
                    : 'bg-bg-neutral-pill text-text-muted border border-border-divider'
                }`}
              >
                <ClockCircleOutlined className="text-[9px]" /> {days} ngày
              </span>
              {isLongAging && (
                <span className="text-[9px] font-bold text-brand">Ưu tiên FIFO</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Tồn Kho & Khả Dụng',
      key: 'stock',
      width: 200,
      render: (_, record) => {
        const isOdd = record.isOddLot || record.remainingSqm < salesPolicy.defaultOddLotThreshold;
        const reserved = record.reservedBoxes || 0;
        const availableBoxes = Math.max(0, record.remainingBoxes - reserved);
        const availableSqm = Number((availableBoxes * (record.sqmPerBox || 1.44)).toFixed(1));
        const total = Math.max(record.initialImportBoxes, record.remainingBoxes);
        const percent = total > 0 ? Math.round((record.remainingBoxes / total) * 100) : 0;

        return (
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-1">
              <span className="font-bold text-text-main font-mono text-xs">
                {record.remainingBoxes} hộp ({record.remainingSqm} m²)
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full bg-bg-neutral-pill rounded-full h-1.5 overflow-hidden border border-border-divider">
              <div
                className={`h-full rounded-full ${
                  record.qualityStatus === 'quarantine'
                    ? 'bg-status-error'
                    : 'bg-brand'
                }`}
                style={{ width: `${Math.min(100, Math.max(8, percent))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-text-muted">
              <span>Khả dụng: <strong className="text-status-success font-mono">{availableBoxes} h</strong> ({availableSqm}m²)</span>
              {reserved > 0 && (
                <span className="text-text-secondary font-mono text-[10px]">Giữ: {reserved}h</span>
              )}
            </div>

            {isOdd && (
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-brand-light text-brand border border-border-brand/30">
                  <PercentageOutlined className="text-[9px]" /> Lô lẻ &lt;{salesPolicy.defaultOddLotThreshold}m² (-{record.salesDiscountSuggested || 15}%)
                </span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Chất Lượng KCS',
      dataIndex: 'qualityStatus',
      key: 'qualityStatus',
      width: 150,
      render: (status: 'normal' | 'monitoring' | 'quarantine', record) => {
        if (status === 'quarantine') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
                <ExclamationCircleOutlined /> Phong toả
              </span>
              <span className="block text-[10px] text-status-error font-medium line-clamp-1" title={record.quarantineReason}>
                {record.quarantineReason || 'Chặn xuất bán'}
              </span>
            </div>
          );
        }
        if (status === 'monitoring') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-bg-neutral-pill text-text-secondary border border-border-divider">
                <ClockCircleOutlined /> Theo dõi tồn
              </span>
              <span className="block text-[10px] text-text-muted">
                Kiểm tra định kỳ
              </span>
            </div>
          );
        }
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success border border-status-success/30">
              <CheckCircleOutlined /> Đạt KCS A1
            </span>
            {record.inspectorName && (
              <span className="block text-[10px] text-text-muted line-clamp-1" title={record.inspectorName}>
                {record.inspectorName}
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Kho & Pallet Vị Trí',
      key: 'location',
      width: 170,
      render: (_, record) => (
        <div className="space-y-0.5 text-xs">
          <span className="text-text-muted block">{record.warehouseName}</span>
          <div className="flex items-center gap-1.5">
            <strong className="text-text-main font-mono bg-bg-neutral-pill px-1.5 py-0.2 rounded border border-border-divider text-[11px]">
              {record.locationName}
            </strong>
            {record.palletsCount !== undefined && (
              <span className="text-[11px] text-text-secondary font-mono">
                {record.palletsCount} Pallet
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 250,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<EyeOutlined />}
            onClick={() => handleOpenDetail(record)}
            className="!px-2 text-brand hover:bg-brand-light"
          >
            Chi tiết
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<EditOutlined />}
            onClick={() => handleOpenEdit(record)}
            className="!px-2"
          >
            Sửa
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<BarcodeOutlined />}
            onClick={() => handleOpenCreateLabelForLot(record)}
            className="!px-2 text-text-main hover:text-brand font-medium"
            title="Tạo và in tem mã vạch cho lô này"
          >
            In tem
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<HistoryOutlined />}
            onClick={() => {
              setTraceLot(record);
              setTraceModalOpen(true);
            }}
            className="!px-2 text-text-muted"
            title="Truy xuất nguồn gốc xuất nhập"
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
              <SafetyCertificateOutlined /> Quản lý Lô Hàng &amp; Phân Loại Kỹ Thuật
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
            variant="primary"
            leftIcon={<BarcodeOutlined />}
            onClick={handleOpenCreateLabel}
          >
            Tạo tem mã vạch
          </Button>
        </div>
      </div>

      {/* KPI METRIC STRIP (5 Interactive Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Tổng số Lô */}
        <div
          onClick={() => setQuickFilter('all')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'all'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng số Lô lưu kho</span>
            <InboxOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalLots}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            {stats.totalBoxes.toLocaleString()} hộp ({stats.totalSqmInLots.toLocaleString()} m²)
          </div>
        </div>

        {/* Card 2: Lô khả dụng */}
        <div
          onClick={() => setQuickFilter('available')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'available'
              ? 'border-status-success bg-status-success/5 ring-2 ring-status-success/20'
              : 'border-border-divider bg-white hover:border-status-success/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-success uppercase">Khả dụng xuất bán</span>
            <CheckCircleOutlined className="text-status-success text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.availableLots}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Sẵn sàng: <strong className="text-status-success font-mono">{stats.availableSqm} m²</strong>
          </div>
        </div>

        {/* Card 3: Lô lẻ cần xả */}
        <div
          onClick={() => setQuickFilter('odd')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'odd'
              ? 'border-brand bg-brand-light/30 ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-main uppercase">Lô lẻ cần xả</span>
            <PercentageOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.oddLotsCount}</span>
            <span className="text-xs text-text-muted">lô lẻ (&lt;{salesPolicy.defaultOddLotThreshold}m²)</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary font-medium">
            Gợi ý giảm giá -15% đến -25%
          </div>
        </div>

        {/* Card 4: Lô lưu kho lâu > 90 ngày */}
        <div
          onClick={() => setQuickFilter('aging')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'aging'
              ? 'border-brand bg-brand-light/30 ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-main uppercase">Tồn lâu &gt; 90 ngày</span>
            <FieldTimeOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.agingCount}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Cần xả FIFO tránh lệch tone
          </div>
        </div>

        {/* Card 5: Lô phong toả KCS */}
        <div
          onClick={() => setQuickFilter('quarantine')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'quarantine'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <ExclamationCircleOutlined /> Phong toả (KCS)
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.quarantineCount}</span>
            <span className="text-xs text-text-muted">lô chặn xuất</span>
          </div>
          <div className="mt-1 text-[11px] text-status-error font-medium">
            Chờ xử lý nghiệm thu lại
          </div>
        </div>
      </div>

      {/* Quick Filter Segment Tabs */}
      <div className="flex items-center gap-1 p-1 bg-bg-neutral-pill rounded-xl border border-border-divider w-full sm:w-max overflow-x-auto">
        <Button
          variant={quickFilter === 'all' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setQuickFilter('all')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Tất cả lô ({stats.totalLots})
        </Button>
        <Button
          variant={quickFilter === 'available' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setQuickFilter('available')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Khả dụng xuất ({stats.availableLots})
        </Button>
        <Button
          variant={quickFilter === 'odd' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setQuickFilter('odd')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Lô lẻ cần xả ({stats.oddLotsCount})
        </Button>
        <Button
          variant={quickFilter === 'aging' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setQuickFilter('aging')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Tồn kho &gt; 90 ngày ({stats.agingCount})
        </Button>
        <Button
          variant={quickFilter === 'quarantine' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setQuickFilter('quarantine')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap text-status-error hover:!text-status-error"
        >
          Phong toả / KCS ({stats.quarantineCount})
        </Button>
      </div>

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
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Bộ lọc nâng cao Lô gạch &amp; Thông số kỹ thuật"
        width={440}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Trạng thái chất lượng KCS
            </label>
            <Select
              value={draftQuality}
              onChange={(val) => setDraftQuality(val as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái chất lượng' },
                { value: 'normal', label: 'Bình thường (Đạt chuẩn KCS, cho xuất bán)' },
                { value: 'monitoring', label: 'Theo dõi (> 90 ngày / Nghi vấn)' },
                { value: 'quarantine', label: 'Phong toả (Chặn xuất bán hoàn toàn)' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-text-muted">
                Độ biến màu (Shade)
              </label>
              <Select
                value={draftShade}
                onChange={(val) => setDraftShade(val as string)}
                options={[
                  { value: 'all', label: 'Tất cả (V1 - V4)' },
                  { value: 'V1', label: 'V1: Đồng nhất' },
                  { value: 'V2', label: 'V2: Biến đổi nhẹ' },
                  { value: 'V3', label: 'V3: Vân tự nhiên' },
                  { value: 'V4', label: 'V4: Biến đổi mạnh' },
                ]}
                className="w-full"
              />
            </div>
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-text-muted">
                Phẩm cấp gạch
              </label>
              <Select
                value={draftGrade}
                onChange={(val) => setDraftGrade(val as string)}
                options={[
                  { value: 'all', label: 'Tất cả phẩm cấp' },
                  { value: 'A1', label: 'A1 (Loại 1 - Xuất sắc)' },
                  { value: 'A2', label: 'A2 (Loại 2 - Có tì vết)' },
                  { value: 'B', label: 'B (Hàng thứ phẩm)' },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhà sản xuất / Thương hiệu
            </label>
            <Select
              value={draftBrand}
              onChange={(val) => setDraftBrand(val as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà sản xuất' },
                { value: 'Prime', label: 'Tập đoàn Prime Group' },
                { value: 'Viglacera', label: 'Tổng công ty Viglacera' },
                { value: 'Taicera', label: 'Gạch Taicera' },
                { value: 'Đồng Tâm', label: 'Gạch Đồng Tâm' },
                { value: 'Catalan', label: 'Catalan Ceramics' },
                { value: 'Eurotile', label: 'Eurotile Kiệt tác' },
              ]}
              className="w-full"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Tiêu chí lọc tồn kho &amp; Luân chuyển
            </label>
            <div className="space-y-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <div>
                <Checkbox
                  checked={draftInStockOnly}
                  onChange={(e) => setDraftInStockOnly(e.target.checked)}
                >
                  <span className="text-xs font-medium text-text-main">
                    Chỉ hiện lô còn tồn kho (&gt; 0 hộp)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftOddOnly}
                  onChange={(e) => setDraftOddOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-text-main">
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
                    Lô tồn kho lâu (&gt; 90 ngày) - Ưu tiên FIFO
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

      {/* Main Table */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<TileLot>
          columns={columns}
          dataSource={filteredLots}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showTotal: (t) => `Tổng cộng ${t} lô gạch trong hệ thống`,
          }}
          scroll={{ x: 1550 }}
        />
      </Card>

      {/* LOT DETAIL DRAWER (620px Comprehensive Industrial Tile Spec) */}
      <Drawer
        open={detailDrawerOpen}
        onClose={() => setDetailDrawerOpen(false)}
        width={620}
        title={
          detailLot ? (
            <div className="flex items-center justify-between gap-3 w-full pr-6">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-black text-brand">
                    {detailLot.lotNumber}
                  </span>
                  {detailLot.factoryBatchCode && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-bg-neutral-pill text-text-secondary border border-border-divider">
                      {detailLot.factoryBatchCode}
                    </span>
                  )}
                  {detailLot.qualityStatus === 'quarantine' ? (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-status-error/10 text-status-error border border-status-error/30">
                      Phong toả
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-status-success/10 text-status-success border border-status-success/30">
                      Đạt KCS A1
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-text-main line-clamp-1">
                  {detailLot.productName}
                </div>
              </div>
            </div>
          ) : (
            'Chi tiết lô hàng'
          )
        }
        footer={
          detailLot && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<BarcodeOutlined />}
                  onClick={() => {
                    handleOpenCreateLabelForLot(detailLot);
                  }}
                >
                  Tạo &amp; In tem
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<EditOutlined />}
                  onClick={() => {
                    handleOpenEdit(detailLot);
                  }}
                >
                  Chỉnh sửa
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={detailLot.qualityStatus === 'quarantine' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => handleToggleQuarantineInDrawer(detailLot)}
                  className={
                    detailLot.qualityStatus === 'quarantine'
                      ? '!bg-status-success hover:!bg-status-success/90 !border-status-success text-white'
                      : 'text-status-error hover:!text-status-error border-status-error/40'
                  }
                >
                  {detailLot.qualityStatus === 'quarantine'
                    ? 'Giải toả KCS (Mở xuất bán)'
                    : 'Phong toả lô (Quarantine)'}
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDetailDrawerOpen(false)}>
                  Đóng
                </Button>
              </div>
            </div>
          )
        }
      >
        {detailLot && (
          <div className="space-y-4 text-xs">
            {/* Top Status Box if Quarantine or Odd Lot */}
            {detailLot.qualityStatus === 'quarantine' && (
              <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-status-error flex items-center gap-1.5">
                  <WarningOutlined />
                  Lô hàng đang bị PHONG TOẢ (Quarantine)
                </div>
                <div className="text-[11px] text-text-secondary leading-relaxed">
                  <p className="mt-0.5">
                    Lý do: <strong>{detailLot.quarantineReason || 'Chưa cập nhật lý do cụ thể'}</strong>
                  </p>
                  <p className="mt-0.5 text-text-muted">
                    Toàn bộ tồn kho của lô này đã bị khóa trên hệ thống bán hàng và xuất kho để tránh rủi ro khiếu nại công trình.
                  </p>
                </div>
              </div>
            )}

            {(detailLot.isOddLot || detailLot.remainingSqm < salesPolicy.defaultOddLotThreshold) && (
              <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-brand flex items-center gap-1.5">
                  <ShopOutlined />
                  Lô lẻ còn {detailLot.remainingSqm} m² (dưới ngưỡng {salesPolicy.defaultOddLotThreshold} m²)
                </div>
                <p className="text-[11px] text-text-secondary leading-relaxed">
                  Đề xuất áp dụng chiết khấu thanh lý {detailLot.salesDiscountSuggested || 15}% để bán trọn vẹn và giải phóng vị trí kệ lưu trữ.
                </p>
              </div>
            )}

            {/* TABBED DETAILS */}
            <Tabs
              defaultActiveKey="specs"
              items={[
                {
                  key: 'specs',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AppstoreOutlined /> Thông Số Kỹ Thuật & Cỡ/Tone
                    </span>
                  ),
                  children: (
                    <div className="space-y-4 pt-2">
                      {/* Tone & Shade Block */}
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                        <div className="flex items-center justify-between border-b border-border-divider pb-2">
                          <span className="font-bold text-text-main text-sm flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-border-standard shadow-xs"
                              style={{ backgroundColor: detailLot.hexColor || '#E8D8C8' }}
                            />
                            Tone Màu &amp; Sắc Độ Gạch
                          </span>
                          <span className="text-xs font-mono font-semibold text-brand">
                            {detailLot.hexColor || '#E8D8C8'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-text-muted block text-[11px]">Tên Tone màu:</span>
                            <span className="font-bold text-text-main text-sm">{detailLot.colorTone}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Độ biến thiên sắc độ:</span>
                            <span className="font-bold text-brand text-sm">
                              Cấp {detailLot.shadeVariation || 'V2'} -{' '}
                              {detailLot.shadeVariation === 'V1'
                                ? 'Đồng nhất màu'
                                : detailLot.shadeVariation === 'V2'
                                  ? 'Biến đổi nhẹ'
                                  : detailLot.shadeVariation === 'V3'
                                    ? 'Vân tự nhiên ngẫu nhiên'
                                    : 'Biến đổi sắc độ tự do'}
                            </span>
                          </div>
                        </div>

                        <p className="text-[11px] text-text-secondary bg-bg-neutral-pill p-2 rounded-lg border border-border-divider">
                          Khuyến cáo thợ ốp lát: Trộn đều các hộp gạch từ 3-4 thùng khác nhau trong cùng lô này khi thi công để đảm bảo tính hài hòa tự nhiên trên toàn bộ bề mặt.
                        </p>
                      </div>

                      {/* Calibre & Dimensions Table */}
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                        <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                          Kích Thước Calibre &amp; Dung Sai Thực Tế
                        </span>

                        <div className="grid grid-cols-3 gap-3">
                          <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                            <span className="text-text-muted block text-[10px] uppercase font-semibold">Cỡ gạch (Calibre)</span>
                            <span className="font-bold text-text-main text-sm mt-0.5 block">{detailLot.calibre}</span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                            <span className="text-text-muted block text-[10px] uppercase font-semibold">Kích thước đo KCS</span>
                            <span className="font-bold text-brand font-mono text-sm mt-0.5 block">
                              {detailLot.actualSizeMm || '799x799 mm'}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-bg-neutral/40 border border-border-divider">
                            <span className="text-text-muted block text-[10px] uppercase font-semibold">Dung sai hình học</span>
                            <span className="font-bold text-text-main font-mono text-sm mt-0.5 block">
                              {detailLot.dimensionToleranceMm ? `${detailLot.dimensionToleranceMm > 0 ? `+${detailLot.dimensionToleranceMm}` : detailLot.dimensionToleranceMm} mm` : '±0.5 mm'}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
                          <div>
                            <span className="text-text-muted block text-[11px]">Kích thước danh nghĩa:</span>
                            <span className="font-semibold text-text-main">{detailLot.nominalSize || '800x800 mm'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Bề mặt men:</span>
                            <span className="font-semibold text-text-main">{detailLot.surface || 'Men Matt'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Chất liệu xương:</span>
                            <span className="font-semibold text-text-main">{detailLot.material || 'Porcelain'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Packaging Specifications */}
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                        <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                          Quy Cách Đóng Gói &amp; Trọng Lượng
                        </span>

                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <span className="text-text-muted block text-[11px]">Định mức diện tích:</span>
                            <span className="font-bold text-text-main">{detailLot.sqmPerBox || 1.44} m²/hộp</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Khối lượng hộp:</span>
                            <span className="font-bold text-text-main">{detailLot.weightKgPerBox || 32} kg/hộp</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Quy cách pallet:</span>
                            <span className="font-bold text-text-main">{detailLot.boxesPerPallet || 32} hộp/pallet</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'stock',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <ShopOutlined /> Tồn Kho & Kệ Pallet
                    </span>
                  ),
                  children: (
                    <div className="space-y-4 pt-2">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border-divider p-3.5 bg-white shadow-xs">
                          <span className="text-[11px] font-semibold text-text-muted uppercase">Tồn kho thực tế</span>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="text-2xl font-black text-brand">{detailLot.remainingBoxes}</span>
                            <span className="text-xs text-text-muted">hộp ({detailLot.remainingSqm} m²)</span>
                          </div>
                          <span className="text-[11px] text-text-secondary mt-1 block">
                            Số lượng nhập đầu: {detailLot.initialImportBoxes} hộp
                          </span>
                        </div>

                        <div className="rounded-xl border border-border-divider p-3.5 bg-white shadow-xs">
                          <span className="text-[11px] font-semibold text-status-success uppercase">Khả dụng xuất bán</span>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="text-2xl font-black text-status-success">
                              {Math.max(0, detailLot.remainingBoxes - (detailLot.reservedBoxes || 0))}
                            </span>
                            <span className="text-xs text-text-muted">hộp</span>
                          </div>
                          <span className="text-[11px] text-text-secondary mt-1 block">
                            Đang đặt trước / giữ hàng: <strong className="text-brand font-mono">{detailLot.reservedBoxes || 0} hộp</strong>
                          </span>
                        </div>
                      </div>

                      {/* Pallet Rack Location */}
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-2">
                        <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                          Vị Trí Kệ Kho &amp; Quản Lý Pallet
                        </span>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <span className="text-text-muted block text-[11px]">Kho lưu trữ:</span>
                            <span className="font-bold text-text-main text-xs">{detailLot.warehouseName}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Vị trí dãy / Kệ:</span>
                            <span className="font-bold text-brand font-mono text-xs">{detailLot.locationName}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Số lượng Pallet nguyên:</span>
                            <span className="font-bold text-text-main text-xs">
                              {detailLot.palletsCount || 1} Pallet ({detailLot.boxesPerPallet || 32} hộp/pallet)
                            </span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Thứ tự ưu tiên FIFO:</span>
                            <span className="font-bold text-brand text-xs">Ưu tiên #{detailLot.fifoPriority || 1}</span>
                          </div>
                        </div>
                      </div>

                      {/* Odd Lot Clearance Suggestion */}
                      {(detailLot.isOddLot || detailLot.remainingSqm < salesPolicy.defaultOddLotThreshold) && (
                        <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-4 space-y-2">
                          <span className="font-bold text-brand text-sm flex items-center gap-1.5">
                            <PercentageOutlined /> Chính sách xả kho lô lẻ
                          </span>
                          <p className="text-xs text-text-secondary">
                            Lô hàng này có diện tích còn lại dưới {salesPolicy.defaultOddLotThreshold} m². Hệ thống tự động kích hoạt mức chiết khấu <strong>{detailLot.salesDiscountSuggested || 15}%</strong> để nhân viên kinh doanh chào bán kèm đơn công trình lớn.
                          </p>
                          <div className="pt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              icon={<PercentageOutlined />}
                              onClick={() => message.success(`Đã phát thông báo chào xả lô lẻ ${detailLot.lotNumber} với chiết khấu -${detailLot.salesDiscountSuggested || 15}%!`)}
                            >
                              Phát thông báo chào bán lô lẻ
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'trace',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <ClockCircleOutlined /> Truy Vết & Lịch Sử Luân Chuyển
                    </span>
                  ),
                  children: (
                    <div className="space-y-4 pt-2">
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs">
                        <span className="font-bold text-text-main text-sm block mb-3">
                          Nhật Ký Luân Chuyển Lô Hàng ({detailLot.lotNumber})
                        </span>

                        <Timeline
                          items={(detailLot.historyLogs || [
                            {
                              id: 'log-1',
                              timestamp: `${detailLot.firstImportDate} 08:30`,
                              type: 'import',
                              docCode: detailLot.importDocNumber,
                              description: `Nhập kho từ nhà máy ${detailLot.supplierName}. Số lượng ban đầu: ${detailLot.initialImportBoxes} hộp.`,
                              boxChange: detailLot.initialImportBoxes,
                              actor: 'Nguyễn Văn Minh (Thủ kho)',
                            },
                          ]).map((log) => ({
                            color: log.type === 'quarantine' ? '#cf1322' : '#11025e',
                            children: (
                              <div className="space-y-0.5 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-text-main">
                                    {log.type === 'import'
                                      ? 'Nhập kho ban đầu'
                                      : log.type === 'export'
                                        ? 'Xuất giao hàng'
                                        : log.type === 'quarantine'
                                          ? 'Phong toả kiểm tra'
                                          : 'Điều chuyển kệ'}
                                  </span>
                                  <span className="text-[11px] font-mono text-text-muted">{log.timestamp}</span>
                                </div>
                                <p className="text-text-secondary">{log.description}</p>
                                <div className="flex items-center gap-2 pt-0.5 text-[11px] text-text-muted">
                                  <span>Chứng từ: <strong className="font-mono text-brand">{log.docCode}</strong></span>
                                  <span>&bull;</span>
                                  <span>Người thực hiện: {log.actor}</span>
                                </div>
                              </div>
                            ),
                          }))}
                        />
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'kcs',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <SafetyCertificateOutlined /> Nghiệm Thu KCS & Phong Toả
                    </span>
                  ),
                  children: (
                    <div className="space-y-4 pt-2">
                      <div className="rounded-xl border border-border-divider p-4 bg-white shadow-xs space-y-3">
                        <span className="font-bold text-text-main text-sm block border-b border-border-divider pb-2">
                          Hồ Sơ Nghiệm Thu Kỹ Thuật (KCS)
                        </span>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <span className="text-text-muted block text-[11px]">Chuyên viên KCS nghiệm thu:</span>
                            <span className="font-bold text-text-main">{detailLot.inspectorName || 'Lê Văn Tiến (KCS Trưởng)'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Ngày nghiệm thu:</span>
                            <span className="font-mono font-bold text-text-main">{detailLot.inspectionDate || detailLot.firstImportDate}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Tiêu chuẩn áp dụng:</span>
                            <span className="font-semibold text-brand">TCVN 7745:2007 / ISO 13006</span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-[11px]">Phẩm cấp phân loại:</span>
                            <span className="font-bold text-status-success">{detailLot.grade || 'Loại A1 (Xuất sắc)'}</span>
                          </div>
                        </div>

                        {/* Criteria Grid */}
                        <div className="pt-2 border-t border-border-divider space-y-2">
                          <span className="font-semibold text-text-main text-xs block">Kết quả đo kiểm 4 chỉ tiêu cốt lõi:</span>
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                              <span>1. Sai số kích thước dài/rộng:</span>
                              <strong className="text-status-success font-mono">ĐẠT (±0.2%)</strong>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                              <span>2. Độ cong vênh mặt gạch:</span>
                              <strong className="text-status-success font-mono">ĐẠT (&lt; 0.1mm)</strong>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                              <span>3. Độ hút nước (E):</span>
                              <strong className="text-status-success font-mono">ĐẠT (E &lt; 0.5%)</strong>
                            </div>
                            <div className="flex items-center justify-between p-2 rounded bg-bg-neutral/40 border border-border-divider">
                              <span>4. Độ đồng đều men màu:</span>
                              <strong className="text-status-success font-mono">ĐẠT ({detailLot.shadeVariation || 'V2'})</strong>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>
        )}
      </Drawer>

      {/* ======================================================== */}
      {/* TRÌNH TẠO & CẤU HÌNH IN TEM MÃ VẠCH (LABEL CREATOR MODAL) */}
      {/* ======================================================== */}
      <Dialog
        open={createLabelModalOpen}
        onClose={() => setCreateLabelModalOpen(false)}
        title="Trình Tạo &amp; Cấu Hình Tem Mã Vạch Gạch Ốp Lát"
        width={960}
        footer={
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-divider">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  message.info('Đã tải file nhãn tem định dạng ZPL / PDF cho máy in mã vạch chuyên dụng!');
                }}
              >
                Tải file ZPL/PDF
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  message.success(`Đã in thử 1 bản mẫu ${labelType.toUpperCase()}! Vui lòng kiểm tra máy in tem.`);
                }}
              >
                In thử 1 bản
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setCreateLabelModalOpen(false)}>
                Đóng
              </Button>
              <Button
                variant="primary"
                leftIcon={<PrinterOutlined />}
                onClick={handlePrintLabels}
              >
                {labelSourceMode === 'new' && labelSaveToLots
                  ? `Lưu Lô & In ${labelCopies} Tem`
                  : `Gửi Lệnh In (${labelCopies} Tem)`}
              </Button>
            </div>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 py-2 text-xs">
          {/* CỘT TRÁI (7 PHẦN): FORM THIẾT LẬP THÔNG SỐ TEM */}
          <div className="md:col-span-6 space-y-4 max-h-[72vh] overflow-y-auto pr-2">
            {/* 1. Chọn nguồn dữ liệu */}
            <div className="bg-bg-neutral-pill p-3 rounded-xl border border-border-divider space-y-2">
              <span className="font-bold text-text-main text-xs block">1. Nguồn Dữ Liệu Tạo Tem:</span>
              <div className="flex items-center gap-2">
                <Button
                  variant={labelSourceMode === 'existing' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setLabelSourceMode('existing')}
                  className="rounded-lg !text-xs !py-1 flex-1"
                >
                  Chọn từ Lô có sẵn
                </Button>
                <Button
                  variant={labelSourceMode === 'new' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setLabelSourceMode('new')}
                  className="rounded-lg !text-xs !py-1 flex-1"
                >
                  <PlusOutlined /> Tạo tem Lô mới nhập
                </Button>
              </div>

              {labelSourceMode === 'existing' && (
                <div className="pt-1">
                  <Select
                    value={selectedLotForLabel}
                    onChange={(val) => {
                      const found = lots.find((l) => l.id === val);
                      if (found) applyLotToLabelState(found);
                    }}
                    options={lots.map((l) => ({
                      value: l.id,
                      label: `${l.lotNumber} - ${l.productName} (${l.colorTone})`,
                    }))}
                    className="w-full !h-9 text-xs"
                  />
                </div>
              )}
            </div>

            {/* 2. Chọn loại tem */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-text-main">
                2. Chọn Quy Cách &amp; Loại Tem In:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div
                  onClick={() => {
                    setLabelType('pallet');
                    setLabelCopies(1);
                  }}
                  className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                    labelType === 'pallet'
                      ? 'border-brand bg-brand-light/30 ring-1 ring-brand text-brand font-bold'
                      : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                  }`}
                >
                  <span className="block text-xs">Tem Pallet (Khổ A5)</span>
                  <span className="block text-[10px] text-text-muted mt-0.5">Dán pallet nguyên kiện</span>
                </div>

                <div
                  onClick={() => {
                    setLabelType('box');
                    setLabelCopies(32);
                  }}
                  className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                    labelType === 'box'
                      ? 'border-brand bg-brand-light/30 ring-1 ring-brand text-brand font-bold'
                      : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                  }`}
                >
                  <span className="block text-xs">Tem Thùng (100x75 mm)</span>
                  <span className="block text-[10px] text-text-muted mt-0.5">Dán từng hộp gạch</span>
                </div>

                <div
                  onClick={() => {
                    setLabelType('odd_lot');
                    setLabelCopies(10);
                  }}
                  className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                    labelType === 'odd_lot'
                      ? 'border-brand bg-brand-light ring-1 ring-brand text-brand-dark font-bold'
                      : 'border-border-divider bg-white text-text-main hover:border-brand/40'
                  }`}
                >
                  <span className="block text-xs">Tem Lô Lẻ (Thanh Lý)</span>
                  <span className="block text-[10px] text-text-muted mt-0.5">Tag giảm giá xả kho</span>
                </div>

                <div
                  onClick={() => {
                    setLabelType('quarantine');
                    setLabelCopies(1);
                  }}
                  className={`cursor-pointer rounded-lg border p-2.5 transition-all text-center ${
                    labelType === 'quarantine'
                      ? 'border-status-error bg-status-error/10 ring-1 ring-status-error text-status-error font-bold'
                      : 'border-border-divider bg-white text-text-main hover:border-status-error/40'
                  }`}
                >
                  <span className="block text-xs">Tem Phong Toả KCS</span>
                  <span className="block text-[10px] text-text-muted mt-0.5">Cảnh báo chặn xuất kho</span>
                </div>
              </div>
            </div>

            {/* 3. Thông số sản phẩm & Tone/Cỡ */}
            <div className="space-y-3 pt-1 border-t border-border-divider">
              <div>
                <label className="block font-semibold text-text-main mb-1">Tên sản phẩm gạch:</label>
                <Input
                  value={labelProductName}
                  onChange={(e) => setLabelProductName(e.target.value)}
                  placeholder="VD: Gạch Lát Nền Prime Khắc Kim 80x80"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-text-main mb-1">Mã SKU:</label>
                  <Input
                    value={labelProductSku}
                    onChange={(e) => setLabelProductSku(e.target.value)}
                    placeholder="VD: GK-PRI-8080-A1"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-main mb-1">Nhà máy sản xuất:</label>
                  <Input
                    value={labelSupplierName}
                    onChange={(e) => setLabelSupplierName(e.target.value)}
                    placeholder="VD: Tập đoàn Prime Group"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-text-main mb-1">Mã Lô (Lot Number):</label>
                  <Input
                    value={labelLotNumber}
                    onChange={(e) => setLabelLotNumber(e.target.value)}
                    placeholder="VD: LOT-PRI-202610-A01"
                    className="font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-main mb-1">Mẻ nung nhà máy:</label>
                  <Input
                    value={labelFactoryBatchCode}
                    onChange={(e) => setLabelFactoryBatchCode(e.target.value)}
                    placeholder="VD: #M-PR-9988"
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-text-main mb-1">Tone màu gạch:</label>
                  <Input
                    value={labelColorTone}
                    onChange={(e) => setLabelColorTone(e.target.value)}
                    placeholder="VD: Tone A1 (Trắng Khói)"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-main mb-1">Cỡ gạch (Calibre):</label>
                  <Input
                    value={labelCalibre}
                    onChange={(e) => setLabelCalibre(e.target.value)}
                    placeholder="VD: Cỡ 01 (799x799 mm)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-text-main mb-1">Phẩm cấp:</label>
                  <Select
                    value={labelGrade}
                    onChange={(val) => setLabelGrade(val as 'A1' | 'A2' | 'B')}
                    options={[
                      { value: 'A1', label: 'A1 (Loại 1)' },
                      { value: 'A2', label: 'A2 (Loại 2)' },
                      { value: 'B', label: 'B (Thứ phẩm)' },
                    ]}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-main mb-1">Kích thước đo mm:</label>
                  <Input
                    value={labelActualSizeMm}
                    onChange={(e) => setLabelActualSizeMm(e.target.value)}
                    placeholder="799x799 mm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-text-main mb-1">Vị trí kệ kho:</label>
                  <Input
                    value={labelLocationName}
                    onChange={(e) => setLabelLocationName(e.target.value)}
                    placeholder="Kệ A1-02"
                  />
                </div>
              </div>
            </div>

            {/* 4. Tùy chọn in & số lượng bản in */}
            <div className="space-y-2 pt-2 border-t border-border-divider">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-text-main">Số lượng tem cần in:</label>
                <div className="flex items-center gap-1.5 w-32">
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={labelCopies}
                    onChange={(e) => setLabelCopies(parseInt(e.target.value, 10) || 1)}
                    className="!text-right !font-mono !font-bold"
                  />
                  <span className="text-text-muted">bản</span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <Checkbox
                  checked={labelIncludeQr}
                  onChange={(e) => setLabelIncludeQr(e.target.checked)}
                >
                  <span className="text-xs text-text-main">
                    In kèm mã QR Code truy xuất nguồn gốc mẻ nung
                  </span>
                </Checkbox>
                <Checkbox
                  checked={labelIncludeSpecs}
                  onChange={(e) => setLabelIncludeSpecs(e.target.checked)}
                >
                  <span className="text-xs text-text-main">
                    In thông số quy cách đóng gói (m²/hộp &amp; kg/hộp)
                  </span>
                </Checkbox>
                <Checkbox
                  checked={labelIncludeWorkerNote}
                  onChange={(e) => setLabelIncludeWorkerNote(e.target.checked)}
                >
                  <span className="text-xs text-text-secondary">
                    In khuyến cáo kỹ thuật thợ ốp lát (Trộn đều 3-4 thùng)
                  </span>
                </Checkbox>
              </div>

              {labelSourceMode === 'new' && (
                <div className="bg-brand-light/30 p-2.5 rounded-lg border border-border-brand/40 space-y-2 mt-2">
                  <Checkbox
                    checked={labelSaveToLots}
                    onChange={(e) => setLabelSaveToLots(e.target.checked)}
                  >
                    <span className="text-xs font-bold text-brand">
                      Đồng thời lưu lô mới này vào hệ thống Quản lý lô kho
                    </span>
                  </Checkbox>
                  {labelSaveToLots && (
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="text-text-muted">Số lượng hộp nhập kho ban đầu:</span>
                      <div className="w-24">
                        <Input
                          type="number"
                          min={1}
                          value={labelInitialBoxes}
                          onChange={(e) => setLabelInitialBoxes(parseInt(e.target.value, 10) || 1)}
                          className="!text-right !font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* CỘT PHẢI (5 PHẦN): BẢN XEM TRƯỚC TRỰC TIẾP THỜI GIAN THỰC (LIVE PREVIEW) */}
          <div className="md:col-span-6 bg-bg-neutral/40 rounded-xl p-4 border border-border-divider flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2 border-b border-border-divider/60">
                <span className="font-bold text-text-main text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <EyeOutlined className="text-brand" /> Bản xem trước tem in thực tế
                </span>
                <span className="font-mono text-[11px] text-text-muted">
                  {labelType === 'pallet'
                    ? 'Khổ A5 (148x210mm)'
                    : labelType === 'box'
                      ? 'Khổ 100x75mm'
                      : labelType === 'odd_lot'
                        ? 'Khổ 80x50mm'
                        : 'Khổ 100x75mm'}
                </span>
              </div>

              {/* KHUNG TEM MÔ PHỎNG DYNAMIC THEO LOẠI */}
              <div className="mt-3 bg-white border-2 border-text-main rounded-xl p-4 shadow-sm text-text-main space-y-3">
                {/* 1. Header tem */}
                <div
                  className={`flex items-start justify-between border-b-2 pb-2.5 ${
                    labelType === 'quarantine'
                      ? 'border-status-error bg-status-error/10 -m-4 p-4 rounded-t-lg'
                      : 'border-text-main'
                  }`}
                >
                  <div>
                    <h4 className="font-black text-sm uppercase tracking-wide leading-tight">
                      {labelSupplierName || 'NHÀ MÁY GẠCH ỐP LÁT'}
                    </h4>
                    <p className="text-[10px] text-text-secondary mt-0.5">TIÊU CHUẨN ISO 13006 / TCVN 7745</p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded font-mono ${
                        labelType === 'quarantine'
                          ? 'bg-status-error text-white'
                          : labelType === 'odd_lot'
                            ? 'bg-brand text-white'
                            : 'bg-black text-white'
                      }`}
                    >
                      {labelType === 'pallet'
                        ? 'PALLET LABEL'
                        : labelType === 'box'
                          ? 'BOX LABEL'
                          : labelType === 'odd_lot'
                            ? 'LÔ LẺ XẢ KHO'
                            : 'PHONG TOẢ KCS'}
                    </span>
                    <p className="text-[9px] text-text-muted font-mono mt-0.5">
                      NSX: {new Date().toLocaleDateString('vi-VN')}
                    </p>
                  </div>
                </div>

                {/* 2. Banner đặc biệt nếu là lô lẻ hoặc phong toả */}
                {labelType === 'odd_lot' && (
                  <div className="bg-brand-light border border-border-brand/40 rounded p-1.5 text-center text-brand font-bold text-xs">
                    TEM LÔ LẺ THANH LÝ &bull; CHIẾT KHẤU ĐẶC BIỆT -20%
                  </div>
                )}

                {labelType === 'quarantine' && (
                  <div className="bg-status-error/10 border border-status-error/40 rounded p-1.5 text-center text-status-error font-bold text-xs">
                    CHẶN XUẤT BÁN &bull; ĐANG KIỂM ĐỊNH LẠI
                  </div>
                )}

                {/* 3. Tên sản phẩm & SKU */}
                <div>
                  <span className="text-[10px] text-text-muted block font-semibold uppercase">
                    Sản phẩm &amp; Mã SKU:
                  </span>
                  <h3 className="text-base font-black leading-snug text-text-main">
                    {labelProductName || 'Gạch Lát Nền'}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5 text-xs font-mono">
                    <span>SKU: <strong>{labelProductSku || 'GK-SKU'}</strong></span>
                    <span>&bull;</span>
                    <span>Mẻ nung: <strong>{labelFactoryBatchCode || '#M-STD'}</strong></span>
                  </div>
                </div>

                {/* 4. 3 Ô THÔNG TIN CỐT LÕI (TONE - CỠ - PHẨM CẤP) */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                    <span className="text-[9px] font-black uppercase text-text-secondary block">TONE MÀU</span>
                    <div className="flex items-center justify-center gap-1 mt-0.5">
                      <span
                        className="w-3 h-3 rounded-full border border-gray-400 shrink-0"
                        style={{ backgroundColor: labelHexColor }}
                      />
                      <span className="text-sm font-black text-brand truncate">
                        {labelColorTone || 'Tone A1'}
                      </span>
                    </div>
                  </div>

                  <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                    <span className="text-[9px] font-black uppercase text-text-secondary block">CỠ (CALIBRE)</span>
                    <span className="text-sm font-black text-text-main block mt-0.5 truncate">
                      {labelCalibre || 'Cỡ 01'}
                    </span>
                    <span className="text-[9px] font-mono text-text-muted block">
                      {labelActualSizeMm || '799x799'}
                    </span>
                  </div>

                  <div className="border-2 border-text-main rounded-lg p-2 text-center bg-gray-50">
                    <span className="text-[9px] font-black uppercase text-text-secondary block">PHẨM CẤP</span>
                    <span className="text-sm font-black text-status-success block mt-0.5">
                      {labelGrade || 'A1'}
                    </span>
                    <span className="text-[9px] text-text-muted block">Loại 1 TCVN</span>
                  </div>
                </div>

                {/* 5. Barcode & QR Code Layout */}
                <div className="border border-border-standard rounded-lg p-2.5 bg-white flex items-center justify-between gap-3">
                  <div className="flex-1 text-center space-y-1">
                    {/* SVG barcode simulation */}
                    <div className="flex justify-center items-center h-10 gap-[2px] overflow-hidden">
                      {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 3, 1, 2, 4].map(
                        (w, idx) => (
                          <div key={idx} className="bg-black h-full" style={{ width: `${w}px` }} />
                        ),
                      )}
                    </div>
                    <span className="font-mono font-bold tracking-widest text-[11px] block">
                      *{labelLotNumber || 'LOT-PREVIEW'}*
                    </span>
                  </div>

                  {labelIncludeQr && (
                    <div className="shrink-0 p-1.5 border border-border-divider rounded bg-gray-50 text-center">
                      <QrcodeOutlined className="text-3xl text-text-main block" />
                      <span className="text-[8px] font-mono text-text-muted block mt-0.5">SCAN QR</span>
                    </div>
                  )}
                </div>

                {/* 6. Footer specs */}
                {labelIncludeSpecs && (
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] text-text-secondary border-t border-border-divider pt-2">
                    <div>Kích thước: <strong>{labelNominalSize}</strong></div>
                    <div>Quy cách: <strong>{labelSqmPerBox} m²/hộp</strong></div>
                    <div>Vị trí: <strong className="font-mono">{labelLocationName}</strong></div>
                  </div>
                )}

                {labelIncludeWorkerNote && (
                  <p className="text-[9px] text-text-muted bg-gray-50 p-1.5 rounded border border-gray-200">
                    Khuyến cáo thợ ốp lát: Trộn đều gạch từ 3-4 thùng trong cùng lô khi thi công để màu sắc và mạch ron hài hòa.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-3 text-center text-[11px] text-text-muted">
              Định dạng tem tương thích máy in mã vạch Zebra, Godex, Xprinter khổ decal cuộn &amp; giấy A5.
            </div>
          </div>
        </div>
      </Dialog>

      {/* EDIT LOT MODAL */}
      <Dialog
        open={editLotModalOpen}
        onClose={() => setEditLotModalOpen(false)}
        title="Cập Nhật Thông Tin Tone, Cỡ &amp; Trạng Thái Lô"
        width={520}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setEditLotModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleSaveEditLot}>
              Lưu Thay Đổi
            </Button>
          </div>
        }
      >
        {selectedLot && (
          <div className="space-y-4 py-2 text-xs">
            <div className="bg-bg-neutral-pill p-3 rounded-lg border border-border-divider">
              <p className="font-bold text-text-main">{selectedLot.productName}</p>
              <p className="text-text-muted font-mono mt-0.5">
                Mã lô: <strong>{selectedLot.lotNumber}</strong> &bull; Tồn: {selectedLot.remainingBoxes} hộp ({selectedLot.remainingSqm} m²)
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
                  { value: 'normal', label: 'Bình thường (Đạt KCS, cho phép xuất bán)' },
                  { value: 'monitoring', label: 'Theo dõi (Cảnh báo khi nhân viên kinh doanh chọn)' },
                  { value: 'quarantine', label: 'Phong toả (Khóa xuất bán, chờ xử lý)' },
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
                placeholder="VD: Kiểm tra phát hiện mẻ cạnh hàng loạt; đính chính sai sót tone trên vỏ thùng nhà máy..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* TRACEABILITY MODAL */}
      <Dialog
        open={traceModalOpen}
        onClose={() => setTraceModalOpen(false)}
        title="Truy Xuất Nguồn Gốc Lô Gạch &amp; Luồng Luân Chuyển"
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
                  Đã xuất giao {Math.max(0, traceLot.initialImportBoxes - traceLot.remainingBoxes)} hộp qua các phiếu xuất bán lẻ
                </p>
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
