import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AccountBookOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  AuditOutlined,
  BarChartOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  DownOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FileDoneOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  FilterOutlined,
  InfoCircleOutlined,
  MinusCircleOutlined,
  PieChartOutlined,
  PlusCircleOutlined,
  PlusOutlined,
  PrinterOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  SwapOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  TruckOutlined,
  UpOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  EmptyState,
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
import type { AdjustmentItem, StockAdjustment } from '../ownerTypes';

type AccountingAccount = NonNullable<StockAdjustment['accountingAccount']>;

interface EvidencePhoto {
  id: string;
  title: string;
  description: string;
  tag: string;
  imageUrl?: string;
}

export const AdjustmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [adjustments, setAdjustments] = useState<StockAdjustment[]>(() => ownerStore.getAdjustments());
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [selectedSourceType, setSelectedSourceType] = useState('all');
  const [selectedReasonCategory, setSelectedReasonCategory] = useState('all');
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [lossOnly, setLossOnly] = useState(false);

  // Row selection for batch actions
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftSourceType, setDraftSourceType] = useState('all');
  const [draftReasonCategory, setDraftReasonCategory] = useState('all');
  const [draftSeverity, setDraftSeverity] = useState('all');
  const [draftLossOnly, setDraftLossOnly] = useState(false);

  // Analytics panel toggle
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Inline Review / Approval Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAdjustment, setDrawerAdjustment] = useState<StockAdjustment | null>(null);
  const [drawerTab, setDrawerTab] = useState('items');
  const [drawerAccount, setDrawerAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [drawerNotes, setDrawerNotes] = useState('');

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickAdjustment, setQuickAdjustment] = useState<StockAdjustment | null>(null);
  const [quickAccount, setQuickAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [quickNotes, setQuickNotes] = useState('');

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectAdjustment, setRejectAdjustment] = useState<StockAdjustment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchAccount, setBatchAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [batchNotes, setBatchNotes] = useState('');

  // Print Preview Modal (Biên bản điều chỉnh chuẩn)
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printAdjustment, setPrintAdjustment] = useState<StockAdjustment | null>(null);

  // Evidence Photos Modal
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoList, setPhotoList] = useState<EvidencePhoto[]>([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [photoSlipCode, setPhotoSlipCode] = useState('');

  // Create Manual Adjustment Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const warehouses = ownerStore.getWarehouses();
  const products = ownerStore.getProducts();

  const [createWarehouse, setCreateWarehouse] = useState(warehouses[0]?.name || 'Kho Hà Nội (Kho Tổng)');
  const [createZone, setCreateZone] = useState('Khu K1 (Gạch lát nền)');
  const [createSourceType, setCreateSourceType] = useState<StockAdjustment['sourceDocType']>('defect_note');
  const [createSourceDoc, setCreateSourceDoc] = useState('BBHL-2026-8801');
  const [createCreatedBy, setCreateCreatedBy] = useState('Nguyễn Văn Hùng (Thủ kho Hà Nội)');
  const [createDepartment, setCreateDepartment] = useState('Ban Quản trị Kho Tổng');
  const [createReasonCat, setCreateReasonCat] = useState<NonNullable<StockAdjustment['reasonCategory']>>('forklift_breakage');
  const [createNotes, setCreateNotes] = useState('');

  // Line items state for create modal
  const [newItemSku, setNewItemSku] = useState(products[0]?.sku || 'GK-PRI-8080-A1');
  const [newItemLot, setNewItemLot] = useState('LOT-202610-A01');
  const [newItemTone, setNewItemTone] = useState('B08');
  const [newItemCalibre, setNewItemCalibre] = useState('C2');
  const [newItemLocation, setNewItemLocation] = useState('K1-A-01-05');
  const [newItemBookQty, setNewItemBookQty] = useState('50');
  const [newItemActualQty, setNewItemActualQty] = useState('46');
  const [newItemReason, setNewItemReason] = useState('Vỡ góc 4 hộp do va chạm xe nâng khi xếp dỡ');

  const refreshList = () => {
    setAdjustments([...ownerStore.getAdjustments()]);
  };

  const handleResetMockData = () => {
    const list = ownerStore.resetAdjustments();
    setAdjustments(list);
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu 6 phiếu điều chỉnh tồn kho chi tiết!');
  };

  const warehouseOptions = useMemo(() => {
    return Array.from(new Set(adjustments.map((a) => a.warehouseName)));
  }, [adjustments]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (selectedSourceType !== 'all') count++;
    if (selectedReasonCategory !== 'all') count++;
    if (selectedSeverity !== 'all') count++;
    if (lossOnly) count++;
    return count;
  }, [selectedWarehouse, selectedSourceType, selectedReasonCategory, selectedSeverity, lossOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'pending';

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftSourceType(selectedSourceType);
    setDraftReasonCategory(selectedReasonCategory);
    setDraftSeverity(selectedSeverity);
    setDraftLossOnly(lossOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedWarehouse(draftWarehouse);
    setSelectedSourceType(draftSourceType);
    setSelectedReasonCategory(draftReasonCategory);
    setSelectedSeverity(draftSeverity);
    setLossOnly(draftLossOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setSelectedReasonCategory('all');
    setSelectedSeverity('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftSourceType('all');
    setDraftReasonCategory('all');
    setDraftSeverity('all');
    setDraftLossOnly(false);
    setActiveTab('pending');
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setSelectedReasonCategory('all');
    setSelectedSeverity('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftSourceType('all');
    setDraftReasonCategory('all');
    setDraftSeverity('all');
    setDraftLossOnly(false);
  };

  // Filtered List
  const filtered = useMemo(() => {
    return adjustments.filter((item) => {
      // Tab filter
      if (activeTab === 'pending' && item.status !== 'pending') return false;
      if (activeTab === 'applied' && item.status !== 'applied') return false;
      if (activeTab === 'rejected' && item.status !== 'rejected') return false;
      if (activeTab === 'loss_only' && item.totalImpactValue >= 0) return false;
      if (activeTab === 'stocktake_source' && item.sourceDocType !== 'stocktake') return false;
      if (activeTab === 'transfer_source' && item.sourceDocType !== 'transfer_discrepancy') return false;

      // Dropdown filters
      if (selectedWarehouse !== 'all' && item.warehouseName !== selectedWarehouse) return false;
      if (selectedSourceType !== 'all' && item.sourceDocType !== selectedSourceType) return false;
      if (selectedReasonCategory !== 'all' && item.reasonCategory !== selectedReasonCategory) return false;
      if (selectedSeverity !== 'all' && item.severity !== selectedSeverity) return false;
      if (lossOnly && item.totalImpactValue >= 0) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = item.code.toLowerCase().includes(q);
        const matchSource = item.sourceDoc.toLowerCase().includes(q);
        const matchWh = item.warehouseName.toLowerCase().includes(q);
        const matchNotes = (item.notes || '').toLowerCase().includes(q);
        const matchStaff = (item.createdBy || '').toLowerCase().includes(q);
        const matchDept = (item.department || '').toLowerCase().includes(q);
        const matchItems = item.items?.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.productSku.toLowerCase().includes(q) ||
            i.lotNumber.toLowerCase().includes(q) ||
            (i.reason || '').toLowerCase().includes(q) ||
            (i.locationCode || '').toLowerCase().includes(q),
        );
        if (!matchCode && !matchSource && !matchWh && !matchNotes && !matchStaff && !matchDept && !matchItems) return false;
      }

      return true;
    });
  }, [adjustments, activeTab, selectedWarehouse, selectedSourceType, selectedReasonCategory, selectedSeverity, lossOnly, searchQuery]);

  // Aggregate Stats
  const stats = useMemo(() => {
    const pendingList = adjustments.filter((a) => a.status === 'pending');
    const pendingCount = pendingList.length;
    const pendingLossValue = pendingList
      .filter((a) => a.totalImpactValue < 0)
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const pendingNetSqm = pendingList.reduce((sum, a) => sum + (a.totalImpactSqm || 0), 0);

    const appliedCount = adjustments.filter((a) => a.status === 'applied').length;
    const rejectedCount = adjustments.filter((a) => a.status === 'rejected').length;
    const lossCount = adjustments.filter((a) => a.totalImpactValue < 0).length;

    const stocktakeSourceCount = adjustments.filter((a) => a.sourceDocType === 'stocktake').length;
    const transferSourceCount = adjustments.filter((a) => a.sourceDocType === 'transfer_discrepancy').length;

    // Reason category breakdown
    const forkliftLoss = adjustments
      .filter((a) => a.reasonCategory === 'forklift_breakage')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const moistureLoss = adjustments
      .filter((a) => a.reasonCategory === 'moisture_damage')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const transitLoss = adjustments
      .filter((a) => a.reasonCategory === 'transit_loss')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const countLoss = adjustments
      .filter((a) => a.reasonCategory === 'count_error')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const toleranceLoss = adjustments
      .filter((a) => a.reasonCategory === 'normal_tolerance')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);

    const totalDamageValue = forkliftLoss + moistureLoss + transitLoss + countLoss + toleranceLoss || 1;

    return {
      pendingCount,
      pendingLossValue,
      pendingNetSqm,
      appliedCount,
      rejectedCount,
      lossCount,
      stocktakeSourceCount,
      transferSourceCount,
      forkliftLoss,
      moistureLoss,
      transitLoss,
      countLoss,
      toleranceLoss,
      totalDamageValue,
    };
  }, [adjustments]);

  // Handlers for Drawer & Actions
  const handleOpenDrawer = (item: StockAdjustment) => {
    setDrawerAdjustment(item);
    setDrawerTab('items');
    setDrawerAccount((item.accountingAccount as AccountingAccount) || 'Hao hụt định mức');
    setDrawerNotes(item.approvalNotes || '');
    setDrawerOpen(true);
  };

  const handleOpenQuickApprove = (item: StockAdjustment) => {
    setQuickAdjustment(item);
    setQuickAccount((item.accountingAccount as AccountingAccount) || 'Hao hụt định mức');
    setQuickNotes('');
    setQuickApproveModalOpen(true);
  };

  const handleConfirmQuickApprove = () => {
    if (!quickAdjustment) return;
    ownerStore.approveAdjustment(quickAdjustment.id, quickAccount, quickNotes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${quickAdjustment.code} và định khoản vào TK [${quickAccount}]!`);
    setQuickApproveModalOpen(false);
    refreshList();
  };

  const handleOpenReject = (item: StockAdjustment) => {
    setRejectAdjustment(item);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = () => {
    if (!rejectAdjustment) return;
    if (!rejectionReason.trim()) {
      message.error('Vui lòng nhập lý do từ chối phiếu điều chỉnh!');
      return;
    }
    ownerStore.rejectAdjustment(rejectAdjustment.id, rejectionReason.trim());
    message.warning(`Đã từ chối phiếu điều chỉnh ${rejectAdjustment.code}!`);
    setRejectModalOpen(false);
    if (drawerAdjustment?.id === rejectAdjustment.id) {
      setDrawerOpen(false);
    }
    refreshList();
  };

  const handleBatchApprove = () => {
    if (selectedRowKeys.length === 0) return;
    ownerStore.batchApproveAdjustments(
      selectedRowKeys as string[],
      batchAccount,
      batchNotes.trim() || undefined,
    );
    message.success(`Đã phê duyệt ${selectedRowKeys.length} phiếu điều chỉnh và định khoản vào TK [${batchAccount}]!`);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    refreshList();
  };

  const handleDrawerConfirmApprove = () => {
    if (!drawerAdjustment) return;
    ownerStore.approveAdjustment(drawerAdjustment.id, drawerAccount, drawerNotes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${drawerAdjustment.code} và đồng bộ thẻ kho thành công!`);
    setDrawerOpen(false);
    refreshList();
  };

  const handleOpenPrintModal = (item: StockAdjustment) => {
    setPrintAdjustment(item);
    setPrintModalOpen(true);
  };

  const handleOpenPhotoModal = (photos: EvidencePhoto[], slipCode: string) => {
    if (!photos || photos.length === 0) {
      message.info('Phiếu này chưa đính kèm ảnh hiện trường.');
      return;
    }
    setPhotoList(photos);
    setPhotoIndex(0);
    setPhotoSlipCode(slipCode);
    setPhotoModalOpen(true);
  };

  const handleCreateAdjustmentSubmit = () => {
    const selProd = products.find((p) => p.sku === newItemSku) || products[0];
    const bQty = parseInt(newItemBookQty, 10) || 0;
    const aQty = parseInt(newItemActualQty, 10) || 0;
    const dQty = aQty - bQty;
    const sqmPerBox = selProd?.packaging?.[0]?.sqm || 1.44;
    const diffSqm = Math.round(dQty * sqmPerBox * 100) / 100;
    const costPrice = Math.round((selProd?.refPrice || 250000) * sqmPerBox);
    const impactVal = dQty * costPrice;

    const newItem: AdjustmentItem = {
      id: `adj-i-new-${Date.now().toString().slice(-4)}`,
      productSku: selProd.sku,
      productName: selProd.name,
      lotNumber: newItemLot.trim() || 'LOT-202610-A01',
      colorTone: newItemTone.trim() || 'B08',
      calibre: newItemCalibre.trim() || 'C2',
      locationCode: newItemLocation.trim() || 'K1-A-01-05',
      sqmPerBox,
      bookQty: bQty,
      actualQty: aQty,
      diffQty: dQty,
      diffSqm,
      costPrice,
      impactValue: impactVal,
      diffHistory90d: 'Phát sinh mới',
      reason: newItemReason.trim() || 'Hao hụt ghi nhận tại chỗ',
    };

    const newAdjustment = ownerStore.createAdjustment({
      sourceDoc: createSourceDoc.trim() || 'BB-2026-OCT-01',
      sourceDocType: createSourceType,
      warehouseName: createWarehouse,
      warehouseZone: createZone.trim() || 'Toàn kho',
      totalIncreaseQty: dQty > 0 ? dQty : 0,
      totalDecreaseQty: dQty < 0 ? Math.abs(dQty) : 0,
      totalImpactValue: impactVal,
      totalImpactSqm: diffSqm,
      notes: createNotes.trim() || `Lập biên bản bởi ${createCreatedBy}`,
      createdBy: createCreatedBy.trim(),
      department: createDepartment.trim(),
      reasonCategory: createReasonCat,
      severity: Math.abs(impactVal) >= 2000000 ? 'critical' : Math.abs(impactVal) >= 500000 ? 'medium' : 'low',
      evidencePhotos: [
        {
          id: `ev-new-${Date.now().toString().slice(-4)}`,
          title: `Biên bản hiện trường ${selProd.sku}`,
          description: newItemReason.trim() || 'Ảnh chụp kiện gạch nứt vỡ bốc xếp',
          tag: 'Ảnh hiện trường',
        },
      ],
      items: [newItem],
    });

    message.success(`Đã lập thành công phiếu điều chỉnh ${newAdjustment.code}! Đang chờ duyệt.`);
    setCreateModalOpen(false);
    refreshList();
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  // Helper source doc badge
  const renderSourceDocBadge = (type: StockAdjustment['sourceDocType']) => {
    switch (type) {
      case 'stocktake':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
            <AuditOutlined className="text-[10px]" /> Kiểm kê định kỳ
          </span>
        );
      case 'transfer_discrepancy':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
            <SwapOutlined className="text-[10px]" /> Lệch chuyển kho
          </span>
        );
      case 'defect_note':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Biên bản hàng hỏng
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
            <FileDoneOutlined className="text-[10px]" /> Điều chỉnh thủ công
          </span>
        );
    }
  };

  // Helper reason category badge with Ant Design icons
  const renderReasonBadge = (category?: StockAdjustment['reasonCategory']) => {
    switch (category) {
      case 'forklift_breakage':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Vỡ do xe nâng
          </span>
        );
      case 'moisture_damage':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Ẩm ướt rạn men
          </span>
        );
      case 'transit_loss':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
            <TruckOutlined className="text-[10px]" /> Sự cố xe tải
          </span>
        );
      case 'count_error':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
            <AuditOutlined className="text-[10px]" /> Sai số kiểm đếm
          </span>
        );
      case 'normal_tolerance':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
            <CheckCircleOutlined className="text-[10px]" /> Định mức ≤ 1.5%
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-muted bg-bg-neutral">
            <InfoCircleOutlined className="text-[10px]" /> Chưa phân loại
          </span>
        );
    }
  };

  // Helper severity badge with Ant Design icons
  const renderSeverityBadge = (val: number, sev?: StockAdjustment['severity']) => {
    if (val > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
          <PlusCircleOutlined className="text-[10px]" /> Thừa tồn (+)
        </span>
      );
    }
    if (sev === 'critical' || Math.abs(val) >= 2000000) {
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold bg-status-error/10 text-status-error border border-status-error/20">
          <ExclamationCircleOutlined className="text-[10px]" /> Thất thoát cao
        </span>
      );
    }
    if (sev === 'medium' || Math.abs(val) >= 500000) {
      return (
        <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
          <InfoCircleOutlined className="text-[10px]" /> Mức trung bình
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-muted bg-bg-neutral">
        <CheckCircleOutlined className="text-[10px]" /> Mức nhẹ
      </span>
    );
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
              onClick={() => handleOpenDrawer(r)}
              className="!p-0 !h-auto font-mono font-bold text-brand hover:underline text-sm"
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
                className="!p-0 !h-auto font-mono text-xs text-brand font-semibold hover:underline"
              >
                {r.sourceDoc}
              </Button>
            ) : r.sourceDocType === 'transfer_discrepancy' ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('/transfers')}
                className="!p-0 !h-auto font-mono text-xs text-brand font-semibold hover:underline"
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
              onClick={() => handleOpenPhotoModal(r.evidencePhotos || [], r.code)}
              className="!p-0 !h-auto text-[11px] text-brand flex items-center gap-1 font-semibold hover:underline"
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
            onClick={() => handleOpenDrawer(r)}
            className="text-xs"
            leftIcon={<EyeOutlined />}
          >
            {r.status === 'pending' ? 'Duyệt' : 'Xem'}
          </Button>
          {r.status === 'pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleOpenQuickApprove(r)}
              className="text-xs border-brand text-brand hover:bg-brand-light"
              leftIcon={<ThunderboltOutlined />}
            >
              Duyệt nhanh
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenPrintModal(r)}
            className="text-xs text-text-muted hover:text-brand !px-1.5"
            title="Xem và in biên bản điều chỉnh"
          >
            <PrinterOutlined className="text-sm" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/adjustments/${r.id}`)}
            className="text-xs text-text-muted hover:text-brand !px-1.5"
            title="Mở toàn trang chi tiết"
            rightIcon={<ArrowRightOutlined className="text-[10px]" />}
          >
            Chi tiết
          </Button>
        </div>
      ),
    },
  ];

  // Drawer items table columns
  const drawerItemColumns: ColumnsType<AdjustmentItem> = [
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
    <div className="w-full max-w-full space-y-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      {/* 1. Header Section */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-1">
        <div className="space-y-1.5 max-w-2xl xl:max-w-3xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <AuditOutlined /> Quản lý tồn kho gạch • Cân đối thẻ kho
            </span>
            <span className="text-xs font-semibold text-text-muted">
              Phê duyệt chênh lệch & hạch toán chi phí
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Điều Chỉnh Tồn Kho (Stock Adjustments)
          </h1>
          <p className="text-xs text-text-secondary leading-relaxed">
            Cân đối số dư sổ sách và thực tế do hao hụt định mức, nứt vỡ khi bốc dỡ/vận chuyển, hoặc sai số kiểm kê định kỳ. Phê duyệt sẽ ghi thẻ kho và định khoản kế toán ngay lập tức.
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 pt-1 flex-wrap">
          <Button
            variant="primary"
            size="md"
            leftIcon={<PlusOutlined />}
            onClick={() => setCreateModalOpen(true)}
            className="font-bold text-xs shadow-xs"
          >
            Lập phiếu điều chỉnh
          </Button>

          <Button
            variant="outline"
            size="md"
            leftIcon={<ReloadOutlined />}
            onClick={handleResetMockData}
            className="text-xs font-semibold"
          >
            Dữ liệu mẫu
          </Button>

          {selectedRowKeys.length > 0 && (
            <Button
              variant="primary"
              size="md"
              onClick={() => setBatchModalOpen(true)}
              className="font-bold text-xs shadow-xs"
              leftIcon={<CheckCircleOutlined />}
            >
              Duyệt {selectedRowKeys.length} phiếu đã chọn
            </Button>
          )}

          <Button
            variant="outline"
            size="md"
            onClick={refreshList}
            leftIcon={<SyncOutlined />}
            className="text-xs text-text-secondary"
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* 2. Interactive KPI Metric Cards Strip (5 Cards) - 60-30-10 Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Pending Count */}
        <div
          onClick={() => setActiveTab('pending')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand uppercase tracking-wider">
              Chờ Duyệt Cân Đối
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu phát sinh</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Cần Store Owner chọn TK chi phí
          </div>
        </div>

        {/* Card 2: Pending Loss Value (Single status accent) */}
        <div
          onClick={() => setActiveTab('loss_only')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-status-error ${
            activeTab === 'loss_only'
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider">
              Giảm Tồn Chờ Duyệt
            </span>
            <span className="rounded-full bg-status-error/10 p-2 text-status-error">
              <WarningOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-status-error font-mono">
              {formatVND(stats.pendingLossValue)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-status-error truncate font-medium">
            Ảnh hưởng trực tiếp kết quả KD
          </div>
        </div>

        {/* Card 3: Net Area Impact */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tác Động m² Ròng
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <SwapOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main font-mono">
              {stats.pendingNetSqm > 0 ? `+${stats.pendingNetSqm.toFixed(2)}` : stats.pendingNetSqm.toFixed(2)}
            </span>
            <span className="text-xs text-text-muted">m² quy đổi</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Quy chuẩn theo diện tích lát nền
          </div>
        </div>

        {/* Card 4: Applied Count */}
        <div
          onClick={() => setActiveTab('applied')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'applied'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Đã Vào Thẻ Kho
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.appliedCount}</span>
            <span className="text-xs text-text-muted">phiếu hoàn tất</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Đã đồng bộ sang sổ cái kế toán
          </div>
        </div>

        {/* Card 5: Sources Breakdown */}
        <div
          onClick={() => setActiveTab('stocktake_source')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'stocktake_source' || activeTab === 'transfer_source'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Nguồn Phát Sinh
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <AuditOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-text-main">
              {stats.stocktakeSourceCount} <span className="text-xs font-normal text-text-muted">KK</span> • {stats.transferSourceCount} <span className="text-xs font-normal text-text-muted">CK</span>
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Từ đợt kiểm kê & chuyển kho
          </div>
        </div>
      </div>

      {/* Analytics Breakdown Toggle & Panel */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowAnalytics(!showAnalytics)}
            className="text-xs font-semibold text-brand flex items-center gap-1.5 !px-2"
          >
            <BarChartOutlined />
            {showAnalytics ? 'Thu gọn phân tích nguyên nhân hao hụt' : 'Xem phân tích nguyên nhân & phân bổ hao hụt'}
            {showAnalytics ? <UpOutlined className="text-[10px]" /> : <DownOutlined className="text-[10px]" />}
          </Button>

          <span className="text-[11px] text-text-muted">
            Tỷ lệ hao hụt trung bình toàn hệ thống: <strong className="text-brand font-bold font-mono">0.28%</strong> (Định mức cho phép: 1.5%)
          </span>
        </div>

        {showAnalytics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-bg-neutral/40 p-4 rounded-xl border border-border-divider">
            {/* Analytics 1: Nguyên nhân */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <PieChartOutlined className="text-brand text-xs" />
                Cơ Cấu Nguyên Nhân Hao Hụt
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Vỡ do xe nâng xếp hàng:</span>
                  <strong className="text-status-error font-mono">{formatVND(stats.forkliftLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Ẩm mốc dột mái / Chân tường:</span>
                  <strong className="text-status-error font-mono">{formatVND(stats.moistureLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Sự cố xe tải trung chuyển:</span>
                  <strong className="text-text-main font-mono">{formatVND(stats.transitLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Hao hụt tự nhiên định mức:</span>
                  <strong className="text-text-secondary font-mono">{formatVND(stats.toleranceLoss)}</strong>
                </div>
              </div>
            </div>

            {/* Analytics 2: Phân bổ theo kho */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <ShopOutlined className="text-brand text-xs" />
                Phân Bổ Hao Hụt Theo Kho
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Hà Nội (Kho Tổng):</span>
                  <strong className="text-brand font-mono">4.742.400 đ (58%)</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Đông Anh:</span>
                  <strong className="text-brand font-mono">1.881.600 đ (23%)</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Long Biên:</span>
                  <strong className="text-brand font-mono">1.356.000 đ (19%)</strong>
                </div>
              </div>
            </div>

            {/* Analytics 3: Top SKU rủi ro */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <AppstoreOutlined className="text-brand text-xs" />
                Mặt Hàng Lệch Nhiều Nhất
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div>
                  <div className="font-semibold text-text-main truncate">GK-PRI-8080-A1 (Prime 80x80)</div>
                  <div className="text-[10px] text-text-muted flex justify-between">
                    <span>Lệch -6 hộp (-11.52 m²)</span>
                    <span className="text-status-error font-mono font-bold">-2.822.400 đ</span>
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-text-main truncate">GK-CAT-6012-P03 (Catalan 60x120)</div>
                  <div className="text-[10px] text-text-muted flex justify-between">
                    <span>Lệch -5 hộp (-7.2 m²)</span>
                    <span className="text-status-error font-mono font-bold">-1.920.000 đ</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Analytics 4: Thẩm định định mức */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1.5 text-xs">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <SafetyCertificateOutlined className="text-brand text-xs" />
                Đánh Giá An Toàn Tồn Kho
              </span>
              <p className="text-[11px] text-text-secondary leading-relaxed">
                Toàn bộ các phiếu giảm tồn hiện tại đều có căn cứ biên bản kiểm kê hoặc sự cố vận tải. Tỷ lệ hao hụt nằm trong hạn mức trích lập dự phòng của Store Owner.
              </p>
              <div className="pt-1 text-[11px] text-brand font-bold flex items-center gap-1">
                <CheckCircleOutlined /> Được phép hạch toán TK 632 / TK 811
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Main Table Card with Search, Filter Drawer, and Tabs */}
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
                className="text-text-muted hover:text-status-error text-xs font-medium !px-2"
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
                onChange={setSearchQuery}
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
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {selectedWarehouse}
              </Tag>
            )}
            {selectedSourceType !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedSourceType('all')}
                className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
              >
                Nguồn: {selectedSourceType === 'stocktake' ? 'Kiểm kê định kỳ' : selectedSourceType === 'transfer_discrepancy' ? 'Lệch chuyển kho' : selectedSourceType === 'defect_note' ? 'Hàng hỏng' : 'Thủ công'}
              </Tag>
            )}
            {selectedReasonCategory !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedReasonCategory('all')}
                className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
              >
                Nguyên nhân: {selectedReasonCategory === 'forklift_breakage' ? 'Vỡ do xe nâng' : selectedReasonCategory === 'moisture_damage' ? 'Ẩm ướt rạn men' : selectedReasonCategory === 'transit_loss' ? 'Sự cố xe tải' : selectedReasonCategory === 'count_error' ? 'Sai số kiểm đếm' : 'Hao hụt định mức'}
              </Tag>
            )}
            {selectedSeverity !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedSeverity('all')}
                className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
              >
                Mức độ: {selectedSeverity === 'critical' ? 'Thất thoát cao' : selectedSeverity === 'medium' ? 'Trung bình' : 'Nhẹ'}
              </Tag>
            )}
            {lossOnly && (
              <Tag
                closable
                onClose={() => setLossOnly(false)}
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
            onChange={(k) => setActiveTab(k)}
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
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              disabled: record.status !== 'pending',
            }),
          }}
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
                        onClick={() => handleOpenPhotoModal(record.evidencePhotos || [], record.code)}
                        className="text-xs"
                        leftIcon={<CameraOutlined />}
                      >
                        Xem {record.evidencePhotos.length} ảnh hiện trường
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenPrintModal(record)}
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
                    columns={drawerItemColumns}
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
      </Card>

      {/* 4. Advanced Search Drawer */}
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
              className="w-full !h-10"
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
              className="w-full !h-10"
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
              className="w-full !h-10"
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
              className="w-full !h-10"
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

      {/* 5. 680px Inline Review / Approval Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerAdjustment ? (
            <div className="flex items-center gap-2">
              <FileTextOutlined className="text-brand text-base" />
              <span className="font-mono text-base font-black text-brand">
                {drawerAdjustment.code}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-bold rounded ${
                  drawerAdjustment.status === 'pending'
                    ? 'bg-brand-light text-brand'
                    : drawerAdjustment.status === 'applied' || drawerAdjustment.status === 'approved'
                    ? 'bg-bg-neutral text-brand border border-border-divider'
                    : 'bg-status-error/10 text-status-error'
                }`}
              >
                {drawerAdjustment.status === 'pending'
                  ? 'Chờ duyệt'
                  : drawerAdjustment.status === 'applied' || drawerAdjustment.status === 'approved'
                  ? 'Đã áp dụng thẻ kho'
                  : 'Từ chối'}
              </span>
            </div>
          ) : (
            'Chi tiết phiếu điều chỉnh'
          )
        }
        width={680}
        footer={
          drawerAdjustment && drawerAdjustment.status === 'pending' ? (
            <div className="flex items-center justify-between py-2 border-t border-border-divider">
              <Button
                variant="danger-outline"
                size="sm"
                onClick={() => handleOpenReject(drawerAdjustment)}
                leftIcon={<CloseCircleOutlined />}
              >
                Từ chối phiếu
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenPrintModal(drawerAdjustment)}
                  leftIcon={<PrinterOutlined />}
                >
                  In biên bản
                </Button>
                <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)} leftIcon={<CloseOutlined />}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleDrawerConfirmApprove}
                  leftIcon={<CheckCircleOutlined />}
                  className="font-bold"
                >
                  Duyệt & Cập nhật thẻ kho
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-between items-center py-2 border-t border-border-divider">
              {drawerAdjustment && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenPrintModal(drawerAdjustment)}
                  leftIcon={<PrinterOutlined />}
                >
                  In biên bản
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)} leftIcon={<CloseOutlined />}>
                Đóng
              </Button>
            </div>
          )
        }
      >
        {drawerAdjustment && (
          <div className="space-y-4">
            {/* Context Summary Banner */}
            <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-text-main text-sm">
                    Kho: {drawerAdjustment.warehouseName}
                  </div>
                  <div className="text-xs text-text-secondary mt-0.5">
                    Phân khu: <strong className="text-text-main">{drawerAdjustment.warehouseZone || 'Toàn kho'}</strong>
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    Chứng từ nguồn: <strong className="font-mono text-brand">{drawerAdjustment.sourceDoc}</strong> • Ngày tạo: {drawerAdjustment.createdAt}
                  </div>
                  {drawerAdjustment.createdBy && (
                    <div className="text-xs text-text-muted mt-0.5">
                      Người đề xuất: <strong className="text-text-main">{drawerAdjustment.createdBy}</strong>
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-xs text-text-muted uppercase">Tác động tài chính ròng</div>
                  <div className={`text-lg font-mono font-black ${drawerAdjustment.totalImpactValue < 0 ? 'text-status-error' : 'text-brand'}`}>
                    {formatVND(drawerAdjustment.totalImpactValue)}
                  </div>
                  <div className="text-[11px] text-text-secondary font-mono">
                    {drawerAdjustment.totalImpactSqm} m² ({drawerAdjustment.totalIncreaseQty - drawerAdjustment.totalDecreaseQty} hộp)
                  </div>
                </div>
              </div>

              {drawerAdjustment.notes && (
                <div className="text-xs bg-white p-2 rounded border border-border-divider text-text-secondary">
                  <strong>Ghi chú từ hiện trường:</strong> {drawerAdjustment.notes}
                </div>
              )}
            </div>

            {/* Drawer Tabs */}
            <Tabs
              activeKey={drawerTab}
              onChange={(k) => setDrawerTab(k)}
              items={[
                {
                  key: 'items',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AppstoreOutlined /> Dòng gạch ({drawerAdjustment.items?.length || 0})
                    </span>
                  ),
                },
                {
                  key: 'evidence',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <CameraOutlined /> Ảnh hiện trường ({drawerAdjustment.evidencePhotos?.length || 0})
                    </span>
                  ),
                },
                {
                  key: 'accounting',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AccountBookOutlined /> Định khoản kế toán
                    </span>
                  ),
                },
                {
                  key: 'source',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <FileTextOutlined /> Chứng từ nguồn
                    </span>
                  ),
                },
                {
                  key: 'audit',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AuditOutlined /> Nhật ký phê duyệt
                    </span>
                  ),
                },
              ]}
            />

            {/* Tab 1: Items Table */}
            {drawerTab === 'items' && (
              <div className="space-y-3">
                <Table<AdjustmentItem>
                  columns={drawerItemColumns}
                  dataSource={drawerAdjustment.items || []}
                  rowKey="id"
                  pagination={false}
                />
              </div>
            )}

            {/* Tab 2: Evidence Photos */}
            {drawerTab === 'evidence' && (
              <div className="space-y-3 text-xs">
                {drawerAdjustment.evidencePhotos && drawerAdjustment.evidencePhotos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {drawerAdjustment.evidencePhotos.map((photo, pIdx) => (
                      <div
                        key={photo.id || pIdx}
                        className="p-3 bg-white rounded-xl border border-border-divider space-y-2 hover:border-brand cursor-pointer transition-all"
                        onClick={() => handleOpenPhotoModal(drawerAdjustment.evidencePhotos || [], drawerAdjustment.code)}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-text-main">{photo.title}</span>
                          <span className="bg-status-error/10 text-status-error text-[10px] font-semibold px-1.5 py-0.5 rounded">
                            {photo.tag}
                          </span>
                        </div>
                        <div className="h-32 bg-bg-neutral rounded-lg flex items-center justify-center border border-border-divider/50">
                          <div className="text-center text-text-muted">
                            <CameraOutlined className="text-2xl text-brand mb-1 block mx-auto" />
                            <span className="text-[11px]">Bấm để xem ảnh phóng to</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-text-secondary leading-relaxed">
                          {photo.description}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-text-muted bg-bg-neutral/40 rounded-xl border border-border-divider">
                    Chưa có ảnh chụp biên bản hiện trường cho phiếu điều chỉnh này.
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Accounting Entries */}
            {drawerTab === 'accounting' && (
              <div className="space-y-4 text-xs">
                <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3.5 space-y-1">
                  <div className="font-bold text-xs text-brand flex items-center gap-1.5">
                    <AuditOutlined /> Quy tắc kế toán phân bổ chi phí tồn kho gạch
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed">
                    Khi Store Owner duyệt phiếu, hệ thống tự động ghi sổ tài khoản chi phí tương ứng và giảm trực tiếp số dư giá trị hàng hoá gạch ốp lát trên Bảng cân đối thử.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-border-divider bg-bg-neutral/40 space-y-2">
                  <div className="font-bold text-text-main text-xs uppercase">
                    Bút toán định khoản tự động dự kiến:
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                      <div>
                        <strong className="text-brand">Nợ TK 632 / 811</strong>: Chi phí hao hụt / Hỏng hàng tồn kho
                      </div>
                      <span className="font-mono font-bold text-status-error">
                        {formatVND(Math.abs(drawerAdjustment.totalImpactValue))}
                      </span>
                    </div>
                    <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                      <div>
                        <strong className="text-text-main">Có TK 1561</strong>: Giảm giá vốn hàng gạch ốp lát tại kho
                      </div>
                      <span className="font-mono font-bold text-status-error">
                        {formatVND(Math.abs(drawerAdjustment.totalImpactValue))}
                      </span>
                    </div>
                  </div>
                </div>

                {drawerAdjustment.status === 'pending' ? (
                  <div className="space-y-3 p-3.5 rounded-xl border border-border-brand/30 bg-brand-light/20">
                    <div>
                      <label className="block text-xs font-bold text-text-main mb-1">
                        Lựa chọn tài khoản chi phí hạch toán <span className="text-status-error">*</span>:
                      </label>
                      <Select
                        value={drawerAccount}
                        onChange={(v) => setDrawerAccount(v as AccountingAccount)}
                        options={[
                          {
                            value: 'Hao hụt định mức',
                            label: 'Hao hụt định mức (Vỡ vụn tự nhiên ≤ 1.5% - Ghi nhận TK 632 Giá vốn)',
                          },
                          {
                            value: 'Mất mát',
                            label: 'Mất mát tài sản kho (Thiếu hàng không rõ lý do - Tạm treo TK 1388 quy trách nhiệm)',
                          },
                          {
                            value: 'Hư hỏng',
                            label: 'Hư hỏng nứt vỡ bốc xếp/ẩm mốc (Ghi nhận TK 811 Chi phí khác)',
                          },
                          {
                            value: 'Sai lệch nhập liệu',
                            label: 'Sai lệch nhập liệu (Điều chỉnh trực tiếp giá trị tồn kho TK 1561)',
                          },
                        ]}
                        className="w-full"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-text-main mb-1">
                        Ghi chú quyết định của Store Owner:
                      </label>
                      <Input.TextArea
                        value={drawerNotes}
                        onChange={(e) => setDrawerNotes(e.target.value)}
                        placeholder="VD: Hao hụt nứt vỡ nằm trong tỷ lệ cho phép của quý..."
                        rows={2}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-white rounded-xl border border-border-divider space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-text-muted">Tài khoản đã hạch toán:</span>
                      <strong className="text-brand font-semibold">{drawerAdjustment.accountingAccount || 'Chưa định khoản'}</strong>
                    </div>
                    {drawerAdjustment.approvedBy && (
                      <div className="flex justify-between">
                        <span className="text-text-muted">Người phê duyệt:</span>
                        <strong className="text-text-main">{drawerAdjustment.approvedBy} ({drawerAdjustment.approvalDate})</strong>
                      </div>
                    )}
                    {drawerAdjustment.approvalNotes && (
                      <div className="flex justify-between">
                        <span className="text-text-muted">Ghi chú duyệt:</span>
                        <span className="text-text-secondary">{drawerAdjustment.approvalNotes}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab 4: Source Document */}
            {drawerTab === 'source' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Loại chứng từ nguồn:</span>
                    <strong className="text-text-main">
                      {drawerAdjustment.sourceDocType === 'stocktake'
                        ? 'Đợt kiểm kê định kỳ'
                        : drawerAdjustment.sourceDocType === 'transfer_discrepancy'
                        ? 'Biên bản chênh lệch chuyển kho'
                        : drawerAdjustment.sourceDocType === 'defect_note'
                        ? 'Biên bản kiểm tra hàng lỗi'
                        : 'Biên bản điều chỉnh kiểm đếm'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Mã chứng từ:</span>
                    <span className="font-mono font-bold text-brand">{drawerAdjustment.sourceDoc}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Kho áp dụng:</span>
                    <span className="font-semibold text-text-main">{drawerAdjustment.warehouseName}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Người khởi tạo:</span>
                    <span className="text-text-main">{drawerAdjustment.createdBy || 'Thủ kho'}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border-divider bg-white text-xs space-y-1">
                  <div className="font-semibold text-text-main">Ghi nhận từ nhân sự kho:</div>
                  <p className="text-text-secondary">
                    {drawerAdjustment.notes || 'Không có ghi nhận bổ sung từ nhân viên lập biên bản.'}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 5: Audit Trail */}
            {drawerTab === 'audit' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    <strong>Tạo yêu cầu điều chỉnh:</strong>
                    <span className="text-text-muted">{drawerAdjustment.createdAt}</span>
                  </div>
                  <p className="text-text-secondary pl-4">
                    Khởi tạo từ chứng từ nguồn {drawerAdjustment.sourceDoc} tại {drawerAdjustment.warehouseName} bởi {drawerAdjustment.createdBy || 'nhân viên kho'}.
                  </p>
                </div>

                {drawerAdjustment.approvalDate && (
                  <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-brand" />
                      <strong>Đã phê duyệt & hạch toán thẻ kho:</strong>
                      <span className="text-text-muted">{drawerAdjustment.approvalDate}</span>
                    </div>
                    <p className="text-text-secondary pl-4">
                      Phê duyệt bởi: <strong>{drawerAdjustment.approvedBy}</strong> • Tài khoản: {drawerAdjustment.accountingAccount}
                    </p>
                  </div>
                )}

                {drawerAdjustment.rejectionReason && (
                  <div className="p-3 bg-status-error/5 rounded-xl border border-status-error/20 space-y-2 text-status-error">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-status-error" />
                      <strong>Đã từ chối phiếu điều chỉnh:</strong>
                    </div>
                    <p className="pl-4">
                      Lý do: <strong>{drawerAdjustment.rejectionReason}</strong>
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* 6. Quick Approve Modal */}
      <Dialog
        open={quickApproveModalOpen}
        onClose={() => setQuickApproveModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <ThunderboltOutlined className="text-brand" />
            Duyệt nhanh phiếu điều chỉnh tồn kho
          </span>
        }
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setQuickApproveModalOpen(false)} leftIcon={<CloseOutlined />}>
              Huỷ
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmQuickApprove} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt
            </Button>
          </div>
        }
      >
        {quickAdjustment && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Bạn đang phê duyệt phiếu <strong className="font-mono text-brand">{quickAdjustment.code}</strong> với tác động tài chính{' '}
              <strong className="text-status-error font-mono">{formatVND(quickAdjustment.totalImpactValue)}</strong> ({quickAdjustment.totalImpactSqm} m²).
            </p>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Tài khoản hạch toán chi phí <span className="text-status-error">*</span>:
              </label>
              <Select
                value={quickAccount}
                onChange={(v) => setQuickAccount(v as AccountingAccount)}
                options={[
                  { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho (vỡ vụn tự nhiên ≤ 1.5%)' },
                  { value: 'Mất mát', label: 'Mất mát tài sản (tạm treo TK 1388)' },
                  { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ do bốc dỡ kho' },
                  { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu kiểm đếm' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú (tuỳ chọn):</label>
              <Input.TextArea
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="Ghi chú phê duyệt..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* 7. Reject Modal */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <CloseCircleOutlined className="text-status-error" />
            Từ chối yêu cầu điều chỉnh tồn kho
          </span>
        }
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setRejectModalOpen(false)} leftIcon={<CloseOutlined />}>
              Huỷ
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmReject} leftIcon={<CloseCircleOutlined />}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        {rejectAdjustment && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Từ chối phiếu <strong className="font-mono text-brand">{rejectAdjustment.code}</strong> sẽ giữ nguyên số dư tồn kho sổ sách và yêu cầu thủ kho kiểm tra lại hiện trường.
            </p>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do từ chối <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="VD: Số lượng hao hụt vượt dung sai, yêu cầu kiểm đếm lại pallet tầng 2..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* 8. Batch Approve Modal */}
      <Dialog
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <AuditOutlined className="text-brand" />
            Duyệt đồng loạt {selectedRowKeys.length} phiếu điều chỉnh
          </span>
        }
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setBatchModalOpen(false)} leftIcon={<CloseOutlined />}>
              Huỷ
            </Button>
            <Button variant="primary" size="sm" onClick={handleBatchApprove} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt đồng loạt
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3 space-y-1">
            <div className="font-bold text-xs text-brand flex items-center gap-1.5">
              <AuditOutlined /> Xác nhận phê duyệt {selectedRowKeys.length} phiếu điều chỉnh
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Toàn bộ các phiếu được chọn sẽ chuyển sang trạng thái Đã áp dụng, trừ tồn kho và hạch toán vào tài khoản chi phí đã chọn.
            </p>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Phân bổ vào tài khoản chi phí <span className="text-status-error">*</span>:
            </label>
            <Select
              value={batchAccount}
              onChange={(v) => setBatchAccount(v as AccountingAccount)}
              options={[
                { value: 'Hao hụt định mức', label: 'Hao hụt định mức (Tỷ lệ cho phép ≤ 1.5%)' },
                { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ trong lưu kho và bốc dỡ' },
                { value: 'Mất mát', label: 'Mất mát hàng hoá kho' },
                { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu ban đầu' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú đợt duyệt:</label>
            <Input.TextArea
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="VD: Duyệt cân đối sau đợt kiểm kê định kỳ tháng 10..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* 9. Create Manual Adjustment Modal */}
      <Dialog
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <PlusCircleOutlined className="text-brand" />
            Lập phiếu điều chỉnh tồn kho mới (Manual Adjustment)
          </span>
        }
        width={680}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setCreateModalOpen(false)} leftIcon={<CloseOutlined />}>
              Huỷ
            </Button>
            <Button variant="primary" size="sm" onClick={handleCreateAdjustmentSubmit} leftIcon={<PlusCircleOutlined />}>
              Lập phiếu & Gửi phê duyệt
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2 text-xs max-h-[75vh] overflow-y-auto pr-1">
          <div className="rounded-xl border border-border-brand/40 bg-brand-light/30 p-3 space-y-1">
            <div className="font-bold text-xs text-brand flex items-center gap-1.5">
              <AuditOutlined /> Quy trình lập phiếu điều chỉnh tồn kho
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              Phiếu sau khi lập sẽ ở trạng thái Chờ duyệt. Store Owner cần xem xét và chỉ định tài khoản hạch toán chi phí (TK 632 / TK 811) trước khi ghi thẻ kho.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Kho hàng phát sinh *:</label>
              <Select
                value={createWarehouse}
                onChange={(v) => setCreateWarehouse(v as string)}
                options={warehouses.map((w) => ({ value: w.name, label: w.name }))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Phân khu kệ kho:</label>
              <Input
                value={createZone}
                onChange={(e) => setCreateZone(e.target.value)}
                placeholder="VD: Khu K1 (Gạch lát nền)"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Loại chứng từ nguồn:</label>
              <Select
                value={createSourceType}
                onChange={(v) => setCreateSourceType(v as StockAdjustment['sourceDocType'])}
                options={[
                  { value: 'defect_note', label: 'Biên bản hàng vỡ tại kho (Defect Note)' },
                  { value: 'stocktake', label: 'Đợt kiểm kê phát sinh (Stocktake)' },
                  { value: 'transfer_discrepancy', label: 'Biên bản lệch chuyển kho (Transfer Discrepancy)' },
                  { value: 'manual', label: 'Điều chỉnh kiểm đếm đột xuất (Manual)' },
                ]}
                className="w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Mã chứng từ tham chiếu:</label>
              <Input
                value={createSourceDoc}
                onChange={(e) => setCreateSourceDoc(e.target.value)}
                placeholder="VD: BBHL-2026-1005"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">Người lập biên bản:</label>
              <Input
                value={createCreatedBy}
                onChange={(e) => setCreateCreatedBy(e.target.value)}
                placeholder="Họ tên nhân viên lập"
              />
            </div>
            <div>
              <label className="block font-semibold text-text-main mb-1">Bộ phận công tác:</label>
              <Input
                value={createDepartment}
                onChange={(e) => setCreateDepartment(e.target.value)}
                placeholder="VD: Tổ Quản lý Kho Tổng"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Nhóm nguyên nhân chính *:</label>
            <Select
              value={createReasonCat}
              onChange={(v) => setCreateReasonCat(v as NonNullable<StockAdjustment['reasonCategory']>)}
              options={[
                { value: 'forklift_breakage', label: 'Vỡ do xe nâng va chạm bốc xếp' },
                { value: 'moisture_damage', label: 'Ẩm ướt rạn men / dột kho / ngấm sàn' },
                { value: 'transit_loss', label: 'Sự cố xe tải trung chuyển đổ vỡ' },
                { value: 'count_error', label: 'Sai sót kiểm đếm nhập xuất kho' },
                { value: 'normal_tolerance', label: 'Hao hụt tự nhiên trong định mức (≤ 1.5%)' },
              ]}
              className="w-full"
            />
          </div>

          {/* Dòng sản phẩm gạch chi tiết */}
          <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-3">
            <span className="font-bold text-text-main text-xs uppercase block">
              Dòng Gạch Điều Chỉnh
            </span>

            <div>
              <label className="block font-semibold text-text-muted mb-1">Sản phẩm gạch:</label>
              <Select
                value={newItemSku}
                onChange={(v) => setNewItemSku(v as string)}
                options={products.map((p) => ({
                  value: p.sku,
                  label: `${p.name} (${p.sku})`,
                }))}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block font-semibold text-text-muted mb-1">Lô sản xuất:</label>
                <Input
                  value={newItemLot}
                  onChange={(e) => setNewItemLot(e.target.value)}
                  placeholder="Lô hàng"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-muted mb-1">Tone màu:</label>
                <Input
                  value={newItemTone}
                  onChange={(e) => setNewItemTone(e.target.value)}
                  placeholder="VD: B08"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-muted mb-1">Calibre:</label>
                <Input
                  value={newItemCalibre}
                  onChange={(e) => setNewItemCalibre(e.target.value)}
                  placeholder="VD: C2"
                />
              </div>
              <div>
                <label className="block font-semibold text-text-muted mb-1">Vị trí kệ:</label>
                <Input
                  value={newItemLocation}
                  onChange={(e) => setNewItemLocation(e.target.value)}
                  placeholder="K1-A-01"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-text-muted mb-1">Tồn sổ sách (hộp):</label>
                <Input
                  type="number"
                  value={newItemBookQty}
                  onChange={(e) => setNewItemBookQty(e.target.value)}
                />
              </div>
              <div>
                <label className="block font-semibold text-text-muted mb-1">Tồn thực tế kiểm đếm (hộp):</label>
                <Input
                  type="number"
                  value={newItemActualQty}
                  onChange={(e) => setNewItemActualQty(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-text-muted mb-1">Lý do chi tiết dòng hàng:</label>
              <Input
                value={newItemReason}
                onChange={(e) => setNewItemReason(e.target.value)}
                placeholder="VD: Vỡ 4 hộp do va chạm góc kệ khi nâng hàng"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú hiện trường bổ sung:</label>
            <Input.TextArea
              value={createNotes}
              onChange={(e) => setCreateNotes(e.target.value)}
              placeholder="Ghi chú thêm về điều kiện kho bãi hoặc hiện trường..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* 10. Print Preview Modal (Biên bản chuẩn ERP Ceratile) */}
      <Dialog
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <PrinterOutlined className="text-brand" />
            Mẫu in Biên Bản Điều Chỉnh Tồn Kho & Xử Lý Hao Hụt
          </span>
        }
        width={780}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-[11px] text-text-muted">
              Định dạng chuẩn A4 - In trực tiếp hoặc xuất PDF
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPrintModalOpen(false)} leftIcon={<CloseOutlined />}>
                Đóng
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<FilePdfOutlined />}
                onClick={() => message.info('Đang kết xuất tệp PDF biên bản điều chỉnh...')}
              >
                Xuất PDF
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<PrinterOutlined />}
                onClick={() => {
                  window.print();
                }}
              >
                In biên bản ngay
              </Button>
            </div>
          </div>
        }
      >
        {printAdjustment && (
          <div className="p-6 bg-white border border-border-divider rounded-xl space-y-5 text-xs text-text-main max-h-[75vh] overflow-y-auto">
            {/* Header Document */}
            <div className="flex justify-between items-start pb-4 border-b border-border-divider">
              <div>
                <div className="font-bold text-sm tracking-wide text-brand uppercase">
                  CÔNG TY CỔ PHẦN GẠCH MEN & VLXD CERATILE
                </div>
                <div className="text-[11px] text-text-muted mt-0.5">
                  Hệ thống Quản lý Kho Thông minh (Ceratile WMS)
                </div>
                <div className="text-[11px] text-text-secondary mt-0.5">
                  Kho: {printAdjustment.warehouseName} ({printAdjustment.warehouseZone || 'Toàn kho'})
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold font-mono text-sm text-brand">{printAdjustment.code}</div>
                <div className="text-[11px] text-text-muted mt-0.5">Ngày lập: {printAdjustment.createdAt}</div>
                <div className="text-[11px] text-text-muted">Căn cứ: {printAdjustment.sourceDoc}</div>
              </div>
            </div>

            {/* Title */}
            <div className="text-center space-y-1 py-1">
              <h2 className="text-base font-black uppercase text-brand">
                BIÊN BẢN ĐIỀU CHỈNH TỒN KHO & XỬ LÝ HAO HỤT
              </h2>
              <p className="text-[11px] text-text-muted italic">
                (Kèm theo Biên bản kiểm kê / Giám định hàng hóa số {printAdjustment.sourceDoc})
              </p>
            </div>

            {/* Context Info Table */}
            <div className="grid grid-cols-2 gap-4 p-3 bg-bg-neutral/40 rounded-lg border border-border-divider text-xs">
              <div>
                <div><strong>Người đề xuất:</strong> {printAdjustment.createdBy || 'Thủ kho phụ trách'}</div>
                <div className="mt-1"><strong>Bộ phận:</strong> {printAdjustment.department || 'Ban Quản trị Kho'}</div>
                <div className="mt-1"><strong>Lý do chung:</strong> {printAdjustment.notes || 'Cân đối thẻ kho'}</div>
              </div>
              <div>
                <div><strong>Trạng thái:</strong> {printAdjustment.status === 'applied' ? 'Đã phê duyệt ghi sổ' : 'Chờ Store Owner phê duyệt'}</div>
                <div className="mt-1"><strong>Tài khoản chi phí:</strong> {printAdjustment.accountingAccount || 'Chờ chỉ định'}</div>
                <div className="mt-1"><strong>Tổng trị giá lệch:</strong> <span className="font-mono font-bold text-status-error">{formatVND(printAdjustment.totalImpactValue)}</span></div>
              </div>
            </div>

            {/* Items Table */}
            <div className="space-y-2">
              <span className="font-bold text-xs uppercase text-text-main block">
                BẢNG KÊ CHI TIẾT DÒNG GẠCH ĐIỀU CHỈNH:
              </span>
              <Table<AdjustmentItem>
                columns={[
                  {
                    title: 'STT',
                    key: 'index',
                    width: 45,
                    render: (_, __, idx) => <span className="text-center font-mono block">{idx + 1}</span>,
                  },
                  {
                    title: 'Mã & Tên Gạch',
                    key: 'prod',
                    render: (_, item) => (
                      <div>
                        <div className="font-bold text-xs">{item.productName}</div>
                        <div className="text-[10px] text-text-muted font-mono">SKU: {item.productSku}</div>
                      </div>
                    ),
                  },
                  {
                    title: 'Lô / Tone / Cal',
                    key: 'lotTone',
                    width: 110,
                    render: (_, item) => (
                      <div className="text-[11px] font-mono">
                        <div>Lô: {item.lotNumber}</div>
                        <div>T:{item.colorTone} / C:{item.calibre}</div>
                      </div>
                    ),
                  },
                  {
                    title: 'Vị trí kệ',
                    dataIndex: 'locationCode',
                    key: 'locationCode',
                    width: 85,
                    render: (loc) => <span className="font-mono text-xs">{loc || '-'}</span>,
                  },
                  {
                    title: 'Sổ sách',
                    dataIndex: 'bookQty',
                    key: 'bookQty',
                    width: 75,
                    render: (v) => <span className="font-mono text-xs">{v} hộp</span>,
                  },
                  {
                    title: 'Thực tế',
                    dataIndex: 'actualQty',
                    key: 'actualQty',
                    width: 75,
                    render: (v) => <span className="font-mono text-xs font-bold text-brand">{v} hộp</span>,
                  },
                  {
                    title: 'Chênh lệch',
                    dataIndex: 'diffQty',
                    key: 'diffQty',
                    width: 90,
                    render: (v, item) => (
                      <div className="text-xs font-mono font-bold">
                        <span className={v < 0 ? 'text-status-error' : 'text-brand'}>
                          {v > 0 ? `+${v}` : v} hộp
                        </span>
                        <div className="text-[10px] font-normal text-text-muted">
                          ({item.diffSqm} m²)
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: 'Thành tiền',
                    dataIndex: 'impactValue',
                    key: 'impactValue',
                    width: 105,
                    render: (val) => (
                      <span className={`font-mono text-xs font-bold ${val < 0 ? 'text-status-error' : 'text-brand'}`}>
                        {formatVND(val)}
                      </span>
                    ),
                  },
                ]}
                dataSource={printAdjustment.items || []}
                rowKey="id"
                pagination={false}
                size="small"
              />
            </div>

            {/* Accounting Entry */}
            <div className="p-3 rounded-lg border border-border-divider/70 bg-bg-neutral/30 space-y-1">
              <span className="font-bold text-text-main text-xs uppercase block">Định Khoản Sổ Cái:</span>
              <div className="flex justify-between font-mono text-xs">
                <span>Nợ TK 632 / 811 (Chi phí hao hụt hàng tồn kho):</span>
                <span className="font-bold text-status-error">{formatVND(Math.abs(printAdjustment.totalImpactValue))}</span>
              </div>
              <div className="flex justify-between font-mono text-xs">
                <span>Có TK 1561 (Giảm giá vốn kho gạch ốp lát):</span>
                <span className="font-bold text-status-error">{formatVND(Math.abs(printAdjustment.totalImpactValue))}</span>
              </div>
            </div>

            {/* Signature Block */}
            <div className="grid grid-cols-4 gap-4 text-center pt-6 pb-4">
              <div>
                <strong className="block text-xs uppercase text-text-main">Người Lập Biên Bản</strong>
                <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
                <div className="h-14" />
                <span className="text-xs font-semibold text-text-secondary">{printAdjustment.createdBy || 'Nguyễn Văn Hùng'}</span>
              </div>
              <div>
                <strong className="block text-xs uppercase text-text-main">Thủ Kho Phụ Trách</strong>
                <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
                <div className="h-14" />
                <span className="text-xs font-semibold text-text-secondary">Trần Tuấn Anh</span>
              </div>
              <div>
                <strong className="block text-xs uppercase text-text-main">Kế Toán Kho</strong>
                <span className="text-[10px] text-text-muted">(Ký & ghi rõ họ tên)</span>
                <div className="h-14" />
                <span className="text-xs font-semibold text-text-secondary">Lê Thị Mai</span>
              </div>
              <div>
                <strong className="block text-xs uppercase text-brand">Store Owner Phê Duyệt</strong>
                <span className="text-[10px] text-text-muted">(Ký duyệt & đóng dấu)</span>
                <div className="h-14" />
                <span className="text-xs font-bold text-brand">Chủ Cửa Hàng</span>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* 11. Evidence Photo Preview Dialog */}
      <Dialog
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <CameraOutlined className="text-brand" />
            Ảnh chụp hiện trường biên bản - Phiếu {photoSlipCode}
          </span>
        }
        width={560}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-xs text-text-muted">
              Ảnh {photoIndex + 1} / {photoList.length}
            </span>
            <div className="flex gap-2">
              {photoList.length > 1 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={photoIndex === 0}
                    onClick={() => setPhotoIndex(photoIndex - 1)}
                    leftIcon={<ArrowLeftOutlined />}
                  >
                    Ảnh trước
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={photoIndex === photoList.length - 1}
                    onClick={() => setPhotoIndex(photoIndex + 1)}
                    rightIcon={<ArrowRightOutlined />}
                  >
                    Ảnh kế tiếp
                  </Button>
                </>
              )}
              <Button variant="outline" size="sm" onClick={() => setPhotoModalOpen(false)} leftIcon={<CloseOutlined />}>
                Đóng
              </Button>
            </div>
          </div>
        }
      >
        {photoList[photoIndex] && (
          <div className="space-y-3 py-2 text-xs">
            <div className="h-64 bg-bg-neutral/70 rounded-xl border border-border-divider flex flex-col items-center justify-center p-4">
              <CameraOutlined className="text-4xl text-brand mb-2" />
              <div className="text-sm font-bold text-text-main text-center">
                {photoList[photoIndex].title}
              </div>
              <div className="mt-1">
                <span className="bg-status-error/10 text-status-error text-xs font-semibold px-2 py-0.5 rounded">
                  {photoList[photoIndex].tag}
                </span>
              </div>
            </div>

            <div className="p-3 bg-white rounded-lg border border-border-divider text-xs space-y-1">
              <strong className="text-text-main">Mô tả chi tiết giám định:</strong>
              <p className="text-text-secondary leading-relaxed">
                {photoList[photoIndex].description}
              </p>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};
