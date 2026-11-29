import { useMemo, useState } from 'react';
import { message } from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@shared/lib';
import type { TileLot } from '@features/lots/types';
import type { TileProductDetail } from '@features/products/types';
import type { LotFormInitialValues } from './LotFormTypes';
import { formatMetreDimensions } from '@shared/lib/units';

export const getProductBoxSqm = (p?: TileProductDetail | null): number => {
  if (!p) return 1.44;
  const boxPkg = p.packaging?.find(
    (pkg) =>
      pkg.name.toLowerCase() === 'hộp' || pkg.name.toLowerCase() === 'thùng',
  );
  if (boxPkg?.sqm) return boxPkg.sqm;
  if (p.sqmPerPiece && boxPkg?.factor) {
    return Number((p.sqmPerPiece * boxPkg.factor).toFixed(2));
  }
  return 1.44;
};

export interface UseLotFormProps {
  initialValues?: LotFormInitialValues;
  onSuccess: (newLot: TileLot) => void;
  onCancel: () => void;
}

export function useLotForm({ initialValues, onSuccess, onCancel }: UseLotFormProps) {
  const currentUser = getCurrentUser();
  const allProducts = useMemo(
    () => ownerStore.getProducts().filter((p) => p.status === 'active'),
    [],
  );
  const allSuppliers = useMemo(() => ownerStore.getSuppliers(), []);
  const allWarehouses = useMemo(() => ownerStore.getWarehouses(), []);

  // Today in YYYY-MM-DD for date input
  const todayYmd = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  // Form states
  const [productId, setProductId] = useState<string>(
    initialValues?.productId || allProducts[0]?.id || '',
  );
  const [lotNumber, setLotNumber] = useState<string>(
    initialValues?.lotNumber || '',
  );
  const [tone, setTone] = useState<string>(initialValues?.colorTone || '');
  const [calibre, setCalibre] = useState<string>(initialValues?.calibre || '');

  // Manufacture date in YYYY-MM-DD
  const [manufactureDateYmd, setManufactureDateYmd] = useState<string>(() => {
    if (initialValues?.manufactureDate) {
      const parts = initialValues.manufactureDate.split('/');
      if (parts.length === 3) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    }
    return todayYmd;
  });

  const [supplierName, setSupplierName] = useState<string>(
    initialValues?.supplierName || '',
  );
  const [importDocNumber, setImportDocNumber] = useState<string>(
    initialValues?.importDocNumber || '',
  );
  const [warehouseName, setWarehouseName] = useState<string>(
    initialValues?.warehouseName ||
      allWarehouses[0]?.name ||
      'Kho Hà Nội (Kho Tổng)',
  );
  const [notes, setNotes] = useState<string>(initialValues?.notes || '');
  const [grade, setGrade] = useState<'A1' | 'A2' | 'B'>(
    initialValues?.grade || 'A1',
  );
  const [shadeVariation, setShadeVariation] = useState<
    'V1' | 'V2' | 'V3' | 'V4'
  >(initialValues?.shadeVariation || 'V2');
  const [factoryBatchCode, setFactoryBatchCode] = useState<string>(
    initialValues?.factoryBatchCode || '',
  );
  const [initialBoxes, setInitialBoxes] = useState<number>(
    initialValues?.initialBoxes || 0,
  );

  const [submitting, setSubmitting] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);

  // Selected product object
  const selectedProduct = useMemo(
    () => allProducts.find((p) => p.id === productId),
    [allProducts, productId],
  );

  const boxSqm = useMemo(
    () => getProductBoxSqm(selectedProduct),
    [selectedProduct],
  );

  // Existing lots for selected product
  const productLots = useMemo(() => {
    if (!productId) return [];
    return ownerStore.getLots().filter((l) => l.productId === productId);
  }, [productId]);

  // Handle product change
  const handleProductChange = (newProdId: string) => {
    setProductId(newProdId);
    const prod = allProducts.find((p) => p.id === newProdId);
    if (prod && !supplierName) {
      setSupplierName(prod.brand || allSuppliers[0]?.name || '');
    }
  };

  // Generate lot number: SP-YYMMDD-xx
  const handleAutoGenerateLotNumber = () => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yy}${mm}${dd}`;

    let prefix = 'LOT';
    if (selectedProduct) {
      const skuParts = selectedProduct.sku.split('-');
      if (skuParts.length >= 2) {
        prefix = skuParts[1].slice(0, 4).toUpperCase();
      } else {
        prefix = selectedProduct.sku.slice(0, 4).toUpperCase();
      }
    }

    const existingLots = ownerStore.getLots();
    let seq = 1;
    let candidate = `${prefix}-${dateStr}-${String(seq).padStart(2, '0')}`;
    while (
      existingLots.some(
        (l) =>
          l.productId === productId &&
          l.lotNumber.toLowerCase().trim() === candidate.toLowerCase(),
      ) &&
      seq < 99
    ) {
      seq += 1;
      candidate = `${prefix}-${dateStr}-${String(seq).padStart(2, '0')}`;
    }

    setLotNumber(candidate);
    message.success(`Đã tự sinh mã lô: ${candidate}`);
  };

  // Check unique lotNumber per product
  const isDuplicateLotNumber = useMemo(() => {
    if (!productId || !lotNumber.trim()) return false;
    const existingLots = ownerStore.getLots();
    return existingLots.some(
      (l) =>
        l.productId === productId &&
        l.lotNumber.toLowerCase().trim() === lotNumber.toLowerCase().trim(),
    );
  }, [productId, lotNumber]);

  // Non-blocking warning: Same product with different code but SAME Tone + Calibre
  const sameToneCalibreLot = useMemo(() => {
    if (!productId || !tone.trim() || !calibre.trim()) return null;
    const normTone = tone.trim().toLowerCase();
    const normCalibre = calibre.trim().toLowerCase();
    const existingLots = ownerStore.getLots();

    return (
      existingLots.find(
        (l) =>
          l.productId === productId &&
          l.lotNumber.toLowerCase().trim() !== lotNumber.toLowerCase().trim() &&
          l.colorTone.toLowerCase().trim() === normTone &&
          l.calibre.toLowerCase().trim() === normCalibre,
      ) || null
    );
  }, [productId, tone, calibre, lotNumber]);

  // Dirty check for cancel confirmation
  const isDirty = useMemo(() => {
    if (lotNumber.trim()) return true;
    if (tone.trim()) return true;
    if (calibre.trim()) return true;
    if (notes.trim()) return true;
    if (factoryBatchCode.trim()) return true;
    if (manufactureDateYmd !== todayYmd) return true;
    if (supplierName.trim()) return true;
    if (importDocNumber.trim()) return true;
    return false;
  }, [
    lotNumber,
    tone,
    calibre,
    notes,
    factoryBatchCode,
    manufactureDateYmd,
    todayYmd,
    supplierName,
    importDocNumber,
  ]);

  const handleCancelClick = () => {
    if (isDirty) {
      setCancelConfirmOpen(true);
    } else {
      onCancel();
    }
  };

  const handleConfirmCancel = () => {
    setCancelConfirmOpen(false);
    onCancel();
  };

  // Submit form
  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!productId) {
      message.error('Vui lòng chọn sản phẩm gạch.');
      return;
    }

    const trimmedLot = lotNumber.trim();
    if (!trimmedLot) {
      message.error('Vui lòng nhập hoặc tự sinh mã lô hàng.');
      return;
    }

    if (isDuplicateLotNumber) {
      message.error(
        `Mã lô "${trimmedLot}" đã tồn tại cho sản phẩm này. Vui lòng nhập mã lô khác hoặc tự sinh.`,
      );
      return;
    }

    const trimmedTone = tone.trim();
    if (!trimmedTone) {
      message.error('Vui lòng nhập Tone màu của lô (1–20 ký tự).');
      return;
    }
    if (trimmedTone.length > 20) {
      message.error('Tone màu không được vượt quá 20 ký tự.');
      return;
    }

    const trimmedCalibre = calibre.trim();
    if (!trimmedCalibre) {
      message.error('Vui lòng nhập Cỡ kích thước (Calibre) của lô (1–20 ký tự).');
      return;
    }
    if (trimmedCalibre.length > 20) {
      message.error('Cỡ kích thước không được vượt quá 20 ký tự.');
      return;
    }

    if (manufactureDateYmd && manufactureDateYmd > todayYmd) {
      message.error('Ngày sản xuất không được vượt quá ngày hôm nay.');
      return;
    }

    if (notes.trim().length > 500) {
      message.error('Ghi chú không được vượt quá 500 ký tự.');
      return;
    }

    if (!selectedProduct) {
      message.error('Không tìm thấy thông tin sản phẩm đã chọn.');
      return;
    }

    try {
      setSubmitting(true);

      const parts = manufactureDateYmd.split('-');
      const formattedMfgDate =
        parts.length === 3
          ? `${parts[2]}/${parts[1]}/${parts[0]}`
          : initialValues?.manufactureDate || '10/10/2026';

      const now = new Date();
      const currentFormattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
      const currentTimestamp = `${currentFormattedDate} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const nominalSize = selectedProduct.dimensions
        ? formatMetreDimensions(selectedProduct.dimensions.length, selectedProduct.dimensions.width)
        : '0,8 × 0,8 m';

      const resolvedSupplier =
        supplierName.trim() ||
        selectedProduct.brand ||
        allSuppliers[0]?.name ||
        'Công ty Cổ phần Prime Group';

      const resolvedDocCode =
        importDocNumber.trim() ||
        `PN-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

      const newLot: TileLot = {
        id: `lot-${Date.now()}`,
        lotNumber: trimmedLot,
        productId: selectedProduct.id,
        productSku: selectedProduct.sku,
        productName: selectedProduct.name,
        colorTone: trimmedTone,
        calibre: trimmedCalibre,
        manufactureDate: formattedMfgDate,
        firstImportDate: currentFormattedDate,
        initialImportBoxes: initialBoxes || 0,
        remainingBoxes: initialBoxes || 0,
        remainingSqm: Number(((initialBoxes || 0) * boxSqm).toFixed(2)),
        isOddLot: false,
        qualityStatus: 'normal',
        supplierName: resolvedSupplier,
        importDocNumber: resolvedDocCode,
        warehouseName: warehouseName,
        locationName: 'KL-01-01',
        grade: grade,
        nominalSize: nominalSize,
        sqmPerBox: boxSqm,
        weightKgPerBox: 28,
        shadeVariation: shadeVariation,
        factoryBatchCode: factoryBatchCode.trim() || undefined,
        notes: notes.trim() || undefined,
        agingDays: 0,
        historyLogs: [
          {
            id: `h-${Date.now()}`,
            timestamp: currentTimestamp,
            type: 'import',
            docCode: resolvedDocCode,
            description: `Khai báo tạo lô hàng mới: ${trimmedLot} (${trimmedTone}, ${trimmedCalibre})`,
            boxChange: initialBoxes || 0,
            actor: currentUser?.name || 'Thủ kho phụ trách',
          },
        ],
      };

      ownerStore.saveLot(newLot);
      onSuccess(newLot);
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu lô hàng.';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    currentUser,
    allProducts,
    allSuppliers,
    allWarehouses,
    todayYmd,
    productId,
    setProductId,
    handleProductChange,
    lotNumber,
    setLotNumber,
    handleAutoGenerateLotNumber,
    tone,
    setTone,
    calibre,
    setCalibre,
    manufactureDateYmd,
    setManufactureDateYmd,
    supplierName,
    setSupplierName,
    importDocNumber,
    setImportDocNumber,
    warehouseName,
    setWarehouseName,
    notes,
    setNotes,
    grade,
    setGrade,
    shadeVariation,
    setShadeVariation,
    factoryBatchCode,
    setFactoryBatchCode,
    initialBoxes,
    setInitialBoxes,
    submitting,
    cancelConfirmOpen,
    setCancelConfirmOpen,
    selectedProduct,
    boxSqm,
    productLots,
    isDuplicateLotNumber,
    sameToneCalibreLot,
    isDirty,
    handleCancelClick,
    handleConfirmCancel,
    handleSubmit,
  };
}


