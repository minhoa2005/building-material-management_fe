import { useState, useMemo, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { message } from '@shared/ui';
import { ownerStore } from '@shared/lib';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';
import type { IssueRequest, IssueRequestLineItem } from '@features/issue-requests/issueRequestTypes';
import type {
  CustomerReturn,
  CustomerReturnReason,
  CustomerReturnCondition,
  ProposedHandling,
} from '@features/customer-returns/customerReturnTypes';

export interface ReturnFormLineItem {
  sourceLineId: string;
  productId: string;
  productSku: string;
  productName: string;
  brand: string;
  lotId?: string;
  lotNumber?: string;
  lotTone?: string;
  issuedBoxes: number;
  previouslyReturnedBoxes: number;
  maxReturnableBoxes: number;
  piecesPerBox: number;
  sqmPerBox: number;
  weightKgPerBox: number;
  // Form fields
  selected: boolean;
  returnBoxes: number;
  returnLoosePieces: number;
  reason: CustomerReturnReason;
  condition: CustomerReturnCondition;
  proposedHandling: ProposedHandling;
  unitPrice: number;
  lineNotes: string;
}

export const useCustomerReturnCreate = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const today = useMemo(() => new Date().toISOString().substring(0, 10), []);

  // Master policy and warehouses
  const salesPolicy = useMemo(() => ownerStore.getSalesPolicy(), []);
  const returnDaysWindow = salesPolicy?.returnDaysWindow || 30;
  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);

  // All eligible source issue requests (only dispatched or delivered)
  const allEligibleRequests = useMemo(() => {
    return issueRequestStore
      .getIssueRequests()
      .filter((r) => r.status === 'dispatched' || r.status === 'delivered');
  }, []);

  // Distinct customer list from eligible requests or preset
  const eligibleCustomers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; phone: string; address: string }>();
    for (const r of allEligibleRequests) {
      if (!map.has(r.customerId || r.customerName)) {
        map.set(r.customerId || r.customerName, {
          id: r.customerId || r.customerName,
          name: r.customerName,
          phone: r.customerPhone,
          address: r.deliveryAddress,
        });
      }
    }
    return Array.from(map.values());
  }, [allEligibleRequests]);

  // Populate line items from source request
  const buildLineItemsFromRequest = useCallback(
    (req: IssueRequest, reason: CustomerReturnReason) => {
      return req.items.map((it: IssueRequestLineItem) => {
        const prevReturned = customerReturnStore.getPreviouslyReturnedBoxes(req.id, it.id);
        const maxReturnable = Math.max(0, it.issueQtyBoxes - prevReturned);
        // Estimate piecesPerBox (default 4, or 3 for 80x80)
        const is8080 = it.productSku.includes('8080');
        const piecesPerBox = is8080 ? 3 : 4;
        const sqmPerBox = it.actualSqm / (it.issueQtyBoxes || 1);
        const weightKgPerBox = it.weightKg / (it.issueQtyBoxes || 1);

        return {
          sourceLineId: it.id,
          productId: it.productId,
          productSku: it.productSku,
          productName: it.productName,
          brand: it.brand,
          lotId: it.assignedLotId || it.allocatedLots?.[0]?.lotId,
          lotNumber: it.assignedLotNumber || it.allocatedLots?.[0]?.lotNumber,
          lotTone: it.assignedLotTone || it.allocatedLots?.[0]?.tone,
          issuedBoxes: it.issueQtyBoxes,
          previouslyReturnedBoxes: prevReturned,
          maxReturnableBoxes: maxReturnable,
          piecesPerBox,
          sqmPerBox,
          weightKgPerBox,
          selected: maxReturnable > 0,
          returnBoxes: maxReturnable > 0 ? 1 : 0,
          returnLoosePieces: 0,
          reason,
          condition: 'intact_unopened' as CustomerReturnCondition,
          proposedHandling: 'restock' as ProposedHandling,
          unitPrice: it.unitPrice,
          lineNotes: '',
        };
      });
    },
    [],
  );

  // Compute prefill target from location.state or query params
  const initialPrefillReq = useMemo(() => {
    const prefillFromState = location.state?.sourceIssueRequest as IssueRequest | undefined;
    const sourceIdParam = searchParams.get('sourceId');
    return (
      prefillFromState ||
      (sourceIdParam ? allEligibleRequests.find((r) => r.id === sourceIdParam) : undefined)
    );
  }, [location.state, searchParams, allEligibleRequests]);

  // Form State: Group 1
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    () => initialPrefillReq?.customerId || initialPrefillReq?.customerName || '',
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    () => initialPrefillReq?.id || '',
  );
  const [returnDate, setReturnDate] = useState<string>(today);
  const [warehouseId, setWarehouseId] = useState<string>(
    () => initialPrefillReq?.warehouseId || '',
  );
  const [mainReason, setMainReason] = useState<CustomerReturnReason>('excess_purchase');
  const [notes, setNotes] = useState<string>('');
  const [photos, setPhotos] = useState<string[]>([]);

  // Form State: Group 2 lines
  const [lineItems, setLineItems] = useState<ReturnFormLineItem[]>(() =>
    initialPrefillReq ? buildLineItemsFromRequest(initialPrefillReq, 'excess_purchase') : [],
  );

  // Feedback & saved record
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedReturn, setSavedReturn] = useState<CustomerReturn | null>(null);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Selected source request object
  const currentSourceRequest = useMemo(() => {
    return allEligibleRequests.find((r) => r.id === selectedRequestId);
  }, [allEligibleRequests, selectedRequestId]);

  // Filter requests when customer is chosen
  const filteredRequests = useMemo(() => {
    if (!selectedCustomerId) return allEligibleRequests;
    return allEligibleRequests.filter(
      (r) => (r.customerId || r.customerName) === selectedCustomerId,
    );
  }, [allEligibleRequests, selectedCustomerId]);

  // Selected customer object
  const currentCustomer = useMemo(() => {
    return eligibleCustomers.find((c) => c.id === selectedCustomerId);
  }, [eligibleCustomers, selectedCustomerId]);

  // Handle source request change
  const handleSelectSourceRequest = useCallback(
    (reqId: string) => {
      setSelectedRequestId(reqId);
      const req = allEligibleRequests.find((r) => r.id === reqId);
      if (req) {
        setSelectedCustomerId(req.customerId || req.customerName);
        setWarehouseId(req.warehouseId);
        setLineItems(buildLineItemsFromRequest(req, mainReason));
      } else {
        setLineItems([]);
      }
    },
    [allEligibleRequests, buildLineItemsFromRequest, mainReason],
  );

  // When mainReason changes, update default reason in line items
  const handleMainReasonChange = (reason: CustomerReturnReason) => {
    setMainReason(reason);
    setLineItems((prev) =>
      prev.map((item) => ({
        ...item,
        reason,
      })),
    );
  };

  // Line item field update helper
  const updateLineItem = (index: number, updates: Partial<ReturnFormLineItem>) => {
    setLineItems((prev) => {
      const next = [...prev];
      const item = { ...next[index], ...updates };

      // Rule: Hư hỏng -> tự động khoá hướng xử lý ở "Chuyển hư hỏng"
      if (item.condition === 'damaged') {
        item.proposedHandling = 'scrap';
      }

      // Rule: Nhập lại khả dụng chỉ chọn được khi "Còn tốt - nguyên hộp" VÀ không có viên lẻ
      if (item.proposedHandling === 'restock') {
        if (item.condition !== 'intact_unopened' || item.returnLoosePieces > 0) {
          item.proposedHandling = 'pending_inspection';
        }
      }

      next[index] = item;
      return next;
    });
  };

  // Return date validation constraints
  const sourceDate = currentSourceRequest?.createdAt.substring(0, 10) || today;
  const maxAllowedPolicyDate = useMemo(() => {
    if (!sourceDate) return today;
    const d = new Date(sourceDate);
    d.setDate(d.getDate() + returnDaysWindow);
    return d.toISOString().substring(0, 10);
  }, [sourceDate, returnDaysWindow, today]);

  const isReturnDateOverdue = returnDate > maxAllowedPolicyDate;
  const isReturnDateBeforeSource = returnDate < sourceDate;

  // Photo handlers
  const handleAddPhoto = (urlOrBase64: string) => {
    if (photos.length >= 5) {
      message.warning('Chỉ được tải lên tối đa 5 hình ảnh hiện trạng.');
      return;
    }
    setPhotos((prev) => [...prev, urlOrBase64]);
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Summary totals calculation
  const totals = useMemo(() => {
    let totalBoxes = 0;
    let totalLoosePieces = 0;
    let totalSqm = 0;
    let totalAmount = 0;
    let totalWeightKg = 0;
    let selectedLineCount = 0;

    for (const line of lineItems) {
      if (!line.selected) continue;
      selectedLineCount += 1;
      totalBoxes += line.returnBoxes;
      totalLoosePieces += line.returnLoosePieces;
      const effectiveBoxes = line.returnBoxes + line.returnLoosePieces / line.piecesPerBox;
      const lineSqm = effectiveBoxes * line.sqmPerBox;
      totalSqm += lineSqm;
      totalAmount += lineSqm * line.unitPrice;
      totalWeightKg += effectiveBoxes * line.weightKgPerBox;
    }

    return {
      selectedLineCount,
      totalBoxes,
      totalLoosePieces,
      totalSqm: Math.round(totalSqm * 100) / 100,
      totalAmount: Math.round(totalAmount),
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
    };
  }, [lineItems]);

  // Validation
  const validateForm = (isSubmittingToWarehouse: boolean): boolean => {
    const errs: Record<string, string> = {};

    if (!selectedCustomerId) {
      errs.customerId = 'Vui lòng chọn khách hàng.';
    }
    if (!selectedRequestId) {
      errs.requestId = 'Vui lòng chọn yêu cầu xuất kho gốc.';
    }
    if (!returnDate) {
      errs.returnDate = 'Vui lòng chọn ngày trả hàng.';
    } else if (returnDate < sourceDate) {
      errs.returnDate = `Ngày trả không thể trước ngày xuất kho (${sourceDate}).`;
    } else if (returnDate > today) {
      errs.returnDate = 'Ngày trả không thể ở tương lai.';
    } else if (returnDate > maxAllowedPolicyDate) {
      errs.returnDate = `Đã vượt quá thời hạn trả hàng (${returnDaysWindow} ngày) theo chính sách bán hàng.`;
    }

    if (!warehouseId) {
      errs.warehouseId = 'Vui lòng chọn kho tiếp nhận lại.';
    }

    // Photo rule: Bắt buộc >= 1 ảnh khi lý do là vỡ / lỗi sản xuất / lệch tone
    const requiresPhoto =
      mainReason === 'broken' ||
      mainReason === 'manufacturing_defect' ||
      mainReason === 'shade_variance';

    if (isSubmittingToWarehouse && requiresPhoto && photos.length === 0) {
      errs.photos =
        'Bắt buộc tải lên ít nhất 1 hình ảnh hiện trạng đối với lý do Vỡ / Lỗi sản xuất / Lệch tone.';
    }

    // Line items validation
    const activeLines = lineItems.filter((it) => it.selected);
    if (activeLines.length === 0) {
      errs.lineItems = 'Cần chọn ít nhất một mặt hàng để lập phiếu trả.';
    } else {
      let hasInvalidQty = false;
      for (const line of activeLines) {
        const totalReqBoxes = line.returnBoxes + line.returnLoosePieces / line.piecesPerBox;
        if (totalReqBoxes <= 0) {
          hasInvalidQty = true;
          errs.lineItems = 'Số lượng trả của mỗi dòng được chọn phải lớn hơn 0.';
          break;
        }
        if (totalReqBoxes > line.maxReturnableBoxes + 0.001) {
          hasInvalidQty = true;
          errs.lineItems = `Số lượng trả của ${line.productSku} vượt quá số lượng còn lại có thể trả (${line.maxReturnableBoxes} hộp).`;
          break;
        }
      }
      if (!hasInvalidQty) {
        delete errs.lineItems;
      }
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // Submit / Save handler
  const handleSave = (targetStatus: 'draft' | 'pending_confirmation') => {
    const isSubmitting = targetStatus === 'pending_confirmation';
    const isValid = validateForm(isSubmitting);
    if (!isValid) {
      message.error('Vui lòng kiểm tra và hoàn thiện các trường dữ liệu còn thiếu!');
      return;
    }

    const warehouseObj = warehouses.find((w) => w.id === warehouseId);
    const activeLines = lineItems.filter((it) => it.selected);

    const saved = customerReturnStore.createCustomerReturn({
      status: targetStatus,
      customerId: selectedCustomerId,
      customerName: currentCustomer?.name || currentSourceRequest?.customerName || '',
      customerPhone: currentCustomer?.phone || currentSourceRequest?.customerPhone || '',
      customerAddress:
        currentCustomer?.address || currentSourceRequest?.deliveryAddress || '',
      sourceIssueRequestId: selectedRequestId,
      sourceIssueRequestCode: currentSourceRequest?.code || '',
      sourceIssueDate: sourceDate,
      returnDate,
      warehouseId,
      warehouseName: warehouseObj?.name || currentSourceRequest?.warehouseName || '',
      mainReason,
      notes: notes.trim() || undefined,
      photos,
      items: activeLines.map((line, idx) => {
        const effectiveBoxes = line.returnBoxes + line.returnLoosePieces / line.piecesPerBox;
        const lineSqm = Math.round(effectiveBoxes * line.sqmPerBox * 100) / 100;
        return {
          id: `ret-line-${Date.now()}-${idx}`,
          sourceLineId: line.sourceLineId,
          productId: line.productId,
          productSku: line.productSku,
          productName: line.productName,
          brand: line.brand,
          lotId: line.lotId,
          lotNumber: line.lotNumber,
          lotTone: line.lotTone,
          issuedBoxes: line.issuedBoxes,
          previouslyReturnedBoxes: line.previouslyReturnedBoxes,
          piecesPerBox: line.piecesPerBox,
          sqmPerBox: line.sqmPerBox,
          returnBoxes: line.returnBoxes,
          returnLoosePieces: line.returnLoosePieces,
          totalReturnBoxes: Math.round(effectiveBoxes * 100) / 100,
          totalReturnSqm: lineSqm,
          reason: line.reason,
          condition: line.condition,
          proposedHandling: line.proposedHandling,
          unitPrice: line.unitPrice,
          totalAmount: Math.round(lineSqm * line.unitPrice),
          lineNotes: line.lineNotes.trim() || undefined,
        };
      }),
      totalBoxes: totals.totalBoxes,
      totalLoosePieces: totals.totalLoosePieces,
      totalSqm: totals.totalSqm,
      totalAmount: totals.totalAmount,
      totalWeightKg: totals.totalWeightKg,
    });

    setSavedReturn(saved);

    if (targetStatus === 'draft') {
      message.success(`Đã lưu nháp phiếu trả hàng ${saved.code}!`);
    } else {
      message.success(
        `Đã gửi phiếu trả hàng ${saved.code} cho thủ kho ${saved.warehouseName} xác nhận!`,
      );
    }
  };

  return {
    today,
    salesPolicy,
    returnDaysWindow,
    warehouses,
    allEligibleRequests,
    eligibleCustomers,
    filteredRequests,
    currentSourceRequest,
    currentCustomer,
    // Group 1 Form State
    selectedCustomerId,
    setSelectedCustomerId,
    selectedRequestId,
    returnDate,
    setReturnDate,
    sourceDate,
    maxAllowedPolicyDate,
    isReturnDateOverdue,
    isReturnDateBeforeSource,
    warehouseId,
    setWarehouseId,
    mainReason,
    handleMainReasonChange,
    notes,
    setNotes,
    photos,
    handleAddPhoto,
    handleRemovePhoto,
    // Group 2 Lines Form State
    lineItems,
    updateLineItem,
    // Actions & Feedback
    errors,
    totals,
    savedReturn,
    printModalOpen,
    setPrintModalOpen,
    cancelConfirmOpen,
    setCancelConfirmOpen,
    handleSelectSourceRequest,
    handleSave,
    navigate,
  };
};

