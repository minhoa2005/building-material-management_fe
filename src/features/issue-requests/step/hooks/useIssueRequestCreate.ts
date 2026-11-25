import { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { message } from '@shared/ui';
import { ownerStore } from '@shared/lib';
import { issueRequestStore, CUSTOMER_PRESETS } from '@features/issue-requests/issueRequestStore';
import type { IssueRequest, IssueRequestLineItem } from '@features/issue-requests/issueRequestTypes';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';

export interface LineStockStatus {
  totalAvailSqm: number;
  totalAvailBoxes: number;
  largestLotSqm: number;
  largestLotNumber?: string;
  largestLotTone?: string;
  isOverStock: boolean;
  overStockDiff: number;
  isMultiLotNeeded: boolean;
  assignedLotAvailSqm?: number;
}

const ISSUE_REQUEST_RULES = { suggestedLossRate: 0, allowOverStockOrder: false } as const;

const getTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const isWarehouseMatch = (lotWarehouseName?: string, targetWarehouseName?: string): boolean => {
  if (!lotWarehouseName || !targetWarehouseName) return false;
  if (lotWarehouseName === targetWarehouseName) return true;
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/\s*\(kho tổng\)/gi, '')
      .trim();
  return clean(lotWarehouseName) === clean(targetWarehouseName);
};

export const useIssueRequestCreate = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Master data
  const products = useMemo(() => ownerStore.getProducts().filter((p) => p.status === 'active'), []);
  const lots = useMemo(() => ownerStore.getLots(), []);
  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  // Fixed rules for this mock screen: the configurable sales policy was removed on 25/11/2026 (scope LI-10).
  const salesPolicy = ISSUE_REQUEST_RULES;

  // Helper to compute line calculations
  const computeLineCalculations = useCallback(
    (
      product: TileProductDetail,
      unit: 'sqm' | 'box',
      requiredQty: number,
      lossRate: number,
    ) => {
      const boxPkg = product.packaging.find((p) => p.name === 'Hộp');
      const sqmPerBox = boxPkg?.sqm || 1.44;
      const weightPerBox = boxPkg?.weightKg || 25;

      const { issueQtyBoxes, actualSqm } = (() => {
        if (unit === 'box') {
          const boxes = Math.max(1, Math.round(requiredQty));
          return {
            issueQtyBoxes: boxes,
            actualSqm: Math.round(boxes * sqmPerBox * 100) / 100,
          };
        }
        const withLoss = requiredQty * (1 + (lossRate || 0) / 100);
        const boxes = Math.max(1, Math.ceil(withLoss / sqmPerBox));
        return {
          issueQtyBoxes: boxes,
          actualSqm: Math.round(boxes * sqmPerBox * 100) / 100,
        };
      })();

      const unitPrice = product.refPrice;
      const totalAmount = Math.round(actualSqm * unitPrice);
      const weightKg = Math.round(issueQtyBoxes * weightPerBox);

      return {
        issueQtyBoxes,
        actualSqm,
        totalAmount,
        weightKg,
        unitPrice,
      };
    },
    [],
  );

  // Compute initial form data from location state and search params
  const initialData = useMemo(() => {
    const navState = location.state as {
      replicateFrom?: IssueRequest;
      additionalFrom?: {
        productId: string;
        lotId?: string;
        customerName?: string;
        customerPhone?: string;
        deliveryAddress?: string;
      };
    } | null;

    const initCustomerId = 'cust-01';
    let initCustomerName = CUSTOMER_PRESETS[0].name;
    let initCustomerPhone = CUSTOMER_PRESETS[0].phone;
    let initDeliveryAddress = CUSTOMER_PRESETS[0].address;
    let initWarehouseId = warehouses[0]?.id || 'wh-01';
    let initPriority: 'normal' | 'urgent' = 'normal';
    let initDeliveryMethod: 'delivery' | 'pickup' = 'delivery';
    let initGeneralNotes = '';
    const initItems: IssueRequestLineItem[] = [];

    const defaultLoss = salesPolicy.suggestedLossRate ?? 5;

    const createLine = (
      prod: TileProductDetail,
      index: number,
      assignedLotId?: string,
    ): IssueRequestLineItem => {
      const calc = computeLineCalculations(prod, 'sqm', 50, defaultLoss);
      return {
        id: `line-init-${prod.id}-${index}`,
        productId: prod.id,
        productSku: prod.sku,
        productName: prod.name,
        brand: prod.brand,
        unit: 'sqm',
        requiredQty: 50,
        lossRate: defaultLoss,
        assignedLotId,
        ...calc,
      };
    };

    if (navState?.replicateFrom) {
      const src = navState.replicateFrom;
      initCustomerName = src.customerName;
      initCustomerPhone = src.customerPhone;
      initDeliveryAddress = src.deliveryAddress;
      initWarehouseId = src.warehouseId;
      initPriority = src.priority;
      initDeliveryMethod = src.deliveryMethod;
      initGeneralNotes = src.notes ? `[Tạo lại từ ${src.code}] ${src.notes}` : `Tạo lại từ ${src.code}`;
      src.items.forEach((it, idx) => {
        initItems.push({
          ...it,
          id: `line-replicate-${it.productId}-${idx}`,
        });
      });
    } else if (navState?.additionalFrom) {
      const add = navState.additionalFrom;
      if (add.customerName) initCustomerName = add.customerName;
      if (add.customerPhone) initCustomerPhone = add.customerPhone;
      if (add.deliveryAddress) initDeliveryAddress = add.deliveryAddress;
      const prod = products.find((p) => p.id === add.productId);
      if (prod) {
        initItems.push(createLine(prod, 0, add.lotId));
      }
    } else {
      // Query params
      const pId = searchParams.get('productId');
      if (pId) {
        const prod = products.find((p) => p.id === pId);
        if (prod) initItems.push(createLine(prod, 0));
      }

      const pIds = searchParams.get('productIds');
      if (pIds) {
        const ids = pIds.split(',').filter(Boolean);
        ids.forEach((id, idx) => {
          const prod = products.find((p) => p.id === id);
          if (prod && !initItems.some((i) => i.productId === prod.id)) {
            initItems.push(createLine(prod, idx));
          }
        });
      }
    }

    return {
      initCustomerId,
      initCustomerName,
      initCustomerPhone,
      initDeliveryAddress,
      initWarehouseId,
      initPriority,
      initDeliveryMethod,
      initGeneralNotes,
      initItems,
    };
  }, [
    location.state,
    searchParams,
    products,
    warehouses,
    salesPolicy.suggestedLossRate,
    computeLineCalculations,
  ]);

  // Form Group 1: Customer & Delivery State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(() => initialData.initCustomerId);
  const [customerName, setCustomerName] = useState<string>(() => initialData.initCustomerName);
  const [customerPhone, setCustomerPhone] = useState<string>(() => initialData.initCustomerPhone);
  const [deliveryAddress, setDeliveryAddress] = useState<string>(() => initialData.initDeliveryAddress);
  const [isCustomCustomer, setIsCustomCustomer] = useState<boolean>(false);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>(
    () => initialData.initWarehouseId,
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(getTodayString);
  const [priority, setPriority] = useState<'normal' | 'urgent'>(() => initialData.initPriority);
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>(
    () => initialData.initDeliveryMethod,
  );
  const [generalNotes, setGeneralNotes] = useState<string>(() => initialData.initGeneralNotes);

  // Form Group 2: Lines State
  const [items, setItems] = useState<IssueRequestLineItem[]>(() => initialData.initItems);
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [formErrors, setFormErrors] = useState<{
    customerName?: string;
    customerPhone?: string;
    deliveryAddress?: string;
    deliveryDate?: string;
  }>({});

  // Selected warehouse object
  const currentWarehouse = useMemo(
    () => warehouses.find((w) => w.id === selectedWarehouseId) || warehouses[0],
    [warehouses, selectedWarehouseId],
  );

  // Add line by product ID
  const addLineItem = useCallback(
    (product: TileProductDetail) => {
      if (items.some((i) => i.productId === product.id)) {
        message.warning(`Sản phẩm ${product.sku} đã có trong danh sách!`);
        return;
      }

      const defaultLoss = salesPolicy.suggestedLossRate ?? 5;
      const defaultQty = 50;
      const calc = computeLineCalculations(product, 'sqm', defaultQty, defaultLoss);

      const newLine: IssueRequestLineItem = {
        id: `line-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        brand: product.brand,
        unit: 'sqm',
        requiredQty: defaultQty,
        lossRate: defaultLoss,
        ...calc,
      };

      setItems((prev) => [...prev, newLine]);
      setIsDirty(true);
    },
    [items, salesPolicy.suggestedLossRate, computeLineCalculations],
  );

  // Remove line item
  const removeLineItem = useCallback((lineId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== lineId));
    setIsDirty(true);
  }, []);

  // Update line item
  const updateLineItem = useCallback(
    (lineId: string, patch: Partial<IssueRequestLineItem>) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== lineId) return item;

          const updated = { ...item, ...patch };
          const prod = products.find((p) => p.id === updated.productId);
          if (!prod) return updated;

          if (
            patch.requiredQty !== undefined ||
            patch.unit !== undefined ||
            patch.lossRate !== undefined
          ) {
            const calc = computeLineCalculations(
              prod,
              updated.unit,
              updated.requiredQty,
              updated.unit === 'box' ? 0 : updated.lossRate,
            );
            return {
              ...updated,
              ...calc,
            };
          }

          return updated;
        }),
      );
      setIsDirty(true);
    },
    [products, computeLineCalculations],
  );

  // Barcode search / scan
  const handleBarcodeSearch = useCallback(
    (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;

      const found = products.find(
        (p) =>
          p.barcode === trimmed ||
          p.sku.toLowerCase() === trimmed.toLowerCase(),
      );

      if (found) {
        addLineItem(found);
        setBarcodeInput('');
        message.success(`Đã thêm sản phẩm: ${found.name} (${found.sku})`);
      } else {
        message.warning(`Không tìm thấy sản phẩm có mã barcode hoặc SKU: "${trimmed}"`);
      }
    },
    [products, addLineItem],
  );

  // Customer preset selection
  const handleSelectCustomer = useCallback((custId: string) => {
    if (custId === 'new') {
      setIsCustomCustomer(true);
      setSelectedCustomerId('new');
      setCustomerName('');
      setCustomerPhone('');
      setDeliveryAddress('');
    } else {
      const found = CUSTOMER_PRESETS.find((c) => c.id === custId);
      if (found) {
        setIsCustomCustomer(false);
        setSelectedCustomerId(found.id);
        setCustomerName(found.name);
        setCustomerPhone(found.phone);
        setDeliveryAddress(found.address);
      }
    }
    setIsDirty(true);
  }, []);

  // Calculate stock status for each line in the current warehouse
  const getLineStockStatus = useCallback(
    (line: IssueRequestLineItem): LineStockStatus => {
      const warehouseName = currentWarehouse?.name || 'Kho Hà Nội (Kho Tổng)';
      const prodLots = lots.filter(
        (l) =>
          l.productId === line.productId &&
          isWarehouseMatch(l.warehouseName, warehouseName) &&
          l.qualityStatus !== 'quarantine',
      );

      const availableBoxes = (l: TileLot) =>
        Math.max(0, l.remainingBoxes - (l.reservedBoxes ?? 0));
      const sqmPerBox = (l: TileLot) =>
        l.sqmPerBox ?? (l.remainingBoxes ? l.remainingSqm / l.remainingBoxes : 1.44);

      let totalAvailBoxes = 0;
      let totalAvailSqm = 0;
      let largestLotSqm = 0;
      let largestLotNumber: string | undefined;
      let largestLotTone: string | undefined;

      prodLots.forEach((l) => {
        const availB = availableBoxes(l);
        const availS = Math.round(availB * sqmPerBox(l) * 100) / 100;
        totalAvailBoxes += availB;
        totalAvailSqm += availS;

        if (availS > largestLotSqm) {
          largestLotSqm = availS;
          largestLotNumber = l.lotNumber;
          largestLotTone = l.colorTone;
        }
      });

      totalAvailSqm = Math.round(totalAvailSqm * 100) / 100;

      let isOverStock = false;
      let overStockDiff = 0;
      let isMultiLotNeeded = false;
      let assignedLotAvailSqm: number | undefined;

      if (line.assignedLotId) {
        const assignedLot = prodLots.find((l) => l.id === line.assignedLotId);
        if (assignedLot) {
          const availS = Math.round(availableBoxes(assignedLot) * sqmPerBox(assignedLot) * 100) / 100;
          assignedLotAvailSqm = availS;
          if (line.actualSqm > availS) {
            isOverStock = true;
            overStockDiff = Math.round((line.actualSqm - availS) * 100) / 100;
          }
        } else {
          isOverStock = true;
          overStockDiff = line.actualSqm;
        }
      } else {
        if (line.actualSqm > totalAvailSqm) {
          isOverStock = true;
          overStockDiff = Math.round((line.actualSqm - totalAvailSqm) * 100) / 100;
        } else if (line.actualSqm > largestLotSqm) {
          isMultiLotNeeded = true;
        }
      }

      return {
        totalAvailSqm,
        totalAvailBoxes,
        largestLotSqm,
        largestLotNumber,
        largestLotTone,
        isOverStock,
        overStockDiff,
        isMultiLotNeeded,
        assignedLotAvailSqm,
      };
    },
    [currentWarehouse, lots],
  );

  // Suggest warehouse that has enough same-tone lots for the most lines
  const suggestedWarehouse = useMemo(() => {
    if (items.length === 0 || warehouses.length === 0) return undefined;

    let bestWarehouse = warehouses[0];
    let maxLinesCovered = -1;

    warehouses.forEach((w) => {
      let linesCovered = 0;
      items.forEach((item) => {
        const prodLots = lots.filter(
          (l) =>
            l.productId === item.productId &&
            isWarehouseMatch(l.warehouseName, w.name) &&
            l.qualityStatus !== 'quarantine',
        );
        const hasSufficientSingleLot = prodLots.some((l) => {
          const availBoxes = Math.max(0, l.remainingBoxes - (l.reservedBoxes ?? 0));
          const sqmBox = l.sqmPerBox ?? (l.remainingBoxes ? l.remainingSqm / l.remainingBoxes : 1.44);
          return availBoxes * sqmBox >= item.actualSqm;
        });
        if (hasSufficientSingleLot) {
          linesCovered++;
        }
      });

      if (linesCovered > maxLinesCovered) {
        maxLinesCovered = linesCovered;
        bestWarehouse = w;
      }
    });

    return {
      warehouse: bestWarehouse,
      coveredCount: maxLinesCovered,
      totalCount: items.length,
    };
  }, [items, warehouses, lots]);

  // Overall totals
  const totals = useMemo(() => {
    const totalLines = items.length;
    const totalBoxes = items.reduce((sum, i) => sum + i.issueQtyBoxes, 0);
    const totalSqm = Math.round(items.reduce((sum, i) => sum + i.actualSqm, 0) * 100) / 100;
    const totalWeightKg = items.reduce((sum, i) => sum + i.weightKg, 0);
    const totalAmount = items.reduce((sum, i) => sum + i.totalAmount, 0);

    return {
      totalLines,
      totalBoxes,
      totalSqm,
      totalWeightKg,
      totalAmount,
    };
  }, [items]);

  // Validation
  const validateForm = useCallback(
    (isSubmitting: boolean) => {
      const newErrors: {
        customerName?: string;
        customerPhone?: string;
        deliveryAddress?: string;
        deliveryDate?: string;
      } = {};

      if (!customerName.trim()) {
        newErrors.customerName = 'Vui lòng nhập tên khách hàng';
      }

      const phoneRegex = /^[0-9]{10,11}$/;
      if (!phoneRegex.test(customerPhone.trim().replace(/\s/g, ''))) {
        newErrors.customerPhone = 'Số điện thoại khách hàng phải gồm 10 đến 11 chữ số';
      }

      if (!deliveryAddress.trim()) {
        newErrors.deliveryAddress = 'Vui lòng nhập địa chỉ giao hàng hoặc công trình';
      } else if (deliveryAddress.trim().length > 255) {
        newErrors.deliveryAddress = 'Địa chỉ giao hàng không được vượt quá 255 ký tự';
      }

      if (isSubmitting) {
        const today = getTodayString();
        if (deliveryDate < today) {
          newErrors.deliveryDate = 'Ngày giao mong muốn không được trước ngày hôm nay';
        }
      }

      if (Object.keys(newErrors).length > 0) {
        setFormErrors(newErrors);
        message.error('Vui lòng kiểm tra và sửa các thông tin chưa hợp lệ bên dưới.');
        return false;
      }

      setFormErrors({});

      if (items.length === 0) {
        message.error('Vui lòng thêm ít nhất 1 dòng sản phẩm vào yêu cầu xuất kho!');
        return false;
      }

      for (let idx = 0; idx < items.length; idx++) {
        const item = items[idx];
        if (item.requiredQty <= 0) {
          message.error(`Dòng ${idx + 1} (${item.productSku}): Số lượng cần phải lớn hơn 0!`);
          return false;
        }
      }

      if (isSubmitting) {
        // Check stock rules on submit
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const stock = getLineStockStatus(item);

          if (stock.isOverStock && !salesPolicy.allowOverStockOrder) {
            message.error(
              `Dòng ${idx + 1} (${item.productSku}): Số lượng xuất (${item.actualSqm} m²) vượt quá tồn khả dụng (${stock.totalAvailSqm} m²). Chính sách bán hàng hiện tại không cho phép đặt vượt tồn!`,
            );
            return false;
          }

          if (stock.isMultiLotNeeded && !item.acceptMultiLot) {
            message.error(
              `Dòng ${idx + 1} (${item.productSku}): Không có lô đơn lẻ nào đủ ${item.actualSqm} m² (lô lớn nhất: ${stock.largestLotSqm} m²). Vui lòng tích chọn "Khách đồng ý nhận khác lô" trước khi gửi!`,
            );
            return false;
          }
        }
      }

      return true;
    },
    [
      customerName,
      customerPhone,
      deliveryAddress,
      items,
      deliveryDate,
      salesPolicy.allowOverStockOrder,
      getLineStockStatus,
    ],
  );

  // Save Draft
  const handleSaveDraft = useCallback(() => {
    if (!validateForm(false)) return;

    const requestData = {
      customerId: isCustomCustomer ? undefined : selectedCustomerId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      warehouseId: currentWarehouse.id,
      warehouseName: currentWarehouse.name,
      deliveryDate,
      priority,
      deliveryMethod,
      notes: generalNotes.trim(),
      status: 'draft' as const,
      items,
      ...totals,
    };

    const saved = issueRequestStore.createIssueRequest(requestData);
    message.success(`Đã lưu nháp yêu cầu xuất kho thành công (Mã: ${saved.code})`);
    setIsDirty(false);
    navigate('/issue-requests');
  }, [
    validateForm,
    isCustomCustomer,
    selectedCustomerId,
    customerName,
    customerPhone,
    deliveryAddress,
    currentWarehouse,
    deliveryDate,
    priority,
    deliveryMethod,
    generalNotes,
    items,
    totals,
    navigate,
  ]);

  // Submit Request (Chờ xuất kho)
  const handleSubmitRequest = useCallback(() => {
    if (!validateForm(true)) return;

    const requestData = {
      customerId: isCustomCustomer ? undefined : selectedCustomerId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryAddress: deliveryAddress.trim(),
      warehouseId: currentWarehouse.id,
      warehouseName: currentWarehouse.name,
      deliveryDate,
      priority,
      deliveryMethod,
      notes: generalNotes.trim(),
      status: 'pending' as const, // Chờ xuất kho
      items,
      ...totals,
    };

    const created = issueRequestStore.createIssueRequest(requestData);
    message.success(`Đã gửi yêu cầu xuất kho thành công! Mã: ${created.code}`);
    setIsDirty(false);
    navigate('/issue-requests');
  }, [
    validateForm,
    isCustomCustomer,
    selectedCustomerId,
    customerName,
    customerPhone,
    deliveryAddress,
    currentWarehouse,
    deliveryDate,
    priority,
    deliveryMethod,
    generalNotes,
    items,
    totals,
    navigate,
  ]);

  return {
    products,
    lots,
    warehouses,
    salesPolicy,
    // Customer
    selectedCustomerId,
    customerName,
    setCustomerName: (v: string) => {
      setCustomerName(v);
      if (formErrors.customerName) setFormErrors((prev) => ({ ...prev, customerName: undefined }));
    },
    customerPhone,
    setCustomerPhone: (v: string) => {
      setCustomerPhone(v);
      if (formErrors.customerPhone) setFormErrors((prev) => ({ ...prev, customerPhone: undefined }));
    },
    deliveryAddress,
    setDeliveryAddress: (v: string) => {
      setDeliveryAddress(v);
      if (formErrors.deliveryAddress) setFormErrors((prev) => ({ ...prev, deliveryAddress: undefined }));
    },
    isCustomCustomer,
    handleSelectCustomer,
    formErrors,
    // Warehouse & delivery
    selectedWarehouseId,
    setSelectedWarehouseId,
    currentWarehouse,
    suggestedWarehouse,
    deliveryDate,
    setDeliveryDate: (v: string) => {
      setDeliveryDate(v);
      if (formErrors.deliveryDate) setFormErrors((prev) => ({ ...prev, deliveryDate: undefined }));
    },
    priority,
    setPriority,
    deliveryMethod,
    setDeliveryMethod,
    generalNotes,
    setGeneralNotes,
    // Lines
    items,
    addLineItem,
    removeLineItem,
    updateLineItem,
    barcodeInput,
    setBarcodeInput,
    handleBarcodeSearch,
    getLineStockStatus,
    // Totals
    totals,
    // Actions
    isDirty,
    handleSaveDraft,
    handleSubmitRequest,
  };
};


