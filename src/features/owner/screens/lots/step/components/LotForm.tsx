import React, { useMemo, useState } from 'react';
import {
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  SaveOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Dialog,
  Form,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { TileLot, TileProductDetail } from '@features/owner/ownerTypes';

const { Text } = Typography;

const getProductBoxSqm = (p?: TileProductDetail | null): number => {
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

export interface LotFormInitialValues {
  productId?: string;
  productSku?: string;
  productName?: string;
  lotNumber?: string;
  colorTone?: string;
  calibre?: string;
  manufactureDate?: string; // DD/MM/YYYY
  supplierName?: string;
  importDocNumber?: string;
  warehouseName?: string;
  notes?: string;
  grade?: 'A1' | 'A2' | 'B';
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4';
  factoryBatchCode?: string;
  initialBoxes?: number;
}

export interface LotFormProps {
  initialValues?: LotFormInitialValues;
  onSuccess: (newLot: TileLot) => void;
  onCancel: () => void;
  isModal?: boolean;
}

export const LotForm: React.FC<LotFormProps> = ({
  initialValues,
  onSuccess,
  onCancel,
  isModal = false,
}) => {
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

  // Handle product change
  const handleProductChange = (newProdId: string) => {
    setProductId(newProdId);
    const prod = allProducts.find((p) => p.id === newProdId);
    if (prod) {
      if (!supplierName) {
        setSupplierName(prod.brand || allSuppliers[0]?.name || '');
      }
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
      // Create short prefix from SKU (e.g. GK-PRI-8080-A1 -> PRI or PR80)
      const skuParts = selectedProduct.sku.split('-');
      if (skuParts.length >= 2) {
        prefix = skuParts[1].slice(0, 4).toUpperCase();
      } else {
        prefix = selectedProduct.sku.slice(0, 4).toUpperCase();
      }
    }

    const existingLots = ownerStore.getLots();
    // Find unique sequence number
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

      // Convert YYYY-MM-DD to DD/MM/YYYY
      const parts = manufactureDateYmd.split('-');
      const formattedMfgDate =
        parts.length === 3
          ? `${parts[2]}/${parts[1]}/${parts[0]}`
          : initialValues?.manufactureDate || '10/10/2026';

      const now = new Date();
      const currentFormattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
      const currentTimestamp = `${currentFormattedDate} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const nominalSize = selectedProduct.dimensions
        ? `${selectedProduct.dimensions.length}x${selectedProduct.dimensions.width} mm`
        : '800x800 mm';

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
            description: `Khai báo tạo lô hàng mới: ${trimmedLot} (${trimmedTone} • ${trimmedCalibre})`,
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

  return (
    <div className='w-full'>
      <Card
        className={`border-gray-200 shadow-2xs ${
          isModal ? '!border-0 !p-0 !shadow-none' : ''
        }`}
      >
        <form onSubmit={handleSubmit} className='space-y-5'>
          {/* Form instructions notice */}
          <Alert
            type='info'
            showIcon
            icon={<InfoCircleOutlined />}
            title='Nguyên tắc quản lý lô gạch ốp lát (Tone & Cỡ)'
            description='Mỗi lô hàng đặc trưng bởi Mã lô, Tone màu sắc độ và Cỡ kích thước (Calibre) theo mẻ nung thực tế của nhà máy để chống lệch màu khi thi công.'
            className='border-indigo-100 bg-indigo-50/70 text-xs'
          />

          {/* 1. Sản phẩm * */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-800'>
                  Sản phẩm gạch *
                </span>
              }
              className='!mb-1'
            >
              <Select
                showSearch
                placeholder='Chọn sản phẩm đang kinh doanh...'
                value={productId || undefined}
                onChange={handleProductChange}
                filterOption={(input, option) =>
                  String(option?.label || '')
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
                options={allProducts.map((p) => ({
                  value: p.id,
                  label: `${p.sku} - ${p.name} (${p.brand} • ${p.category})`,
                }))}
                className='w-full'
              />
            </Form.Item>
            {selectedProduct && (
              <div className='flex flex-wrap items-center gap-2 pt-1 text-xs text-gray-600'>
                <Tag color='geekblue' className='font-medium'>
                  SKU: {selectedProduct.sku}
                </Tag>
                <Tag color='purple'>Hãng: {selectedProduct.brand}</Tag>
                <Tag color='cyan'>
                  Quy cách: {selectedProduct.dimensions?.length}x
                  {selectedProduct.dimensions?.width} mm
                </Tag>
                <span className='text-indigo-900'>
                  Định mức: <strong>{boxSqm}</strong>{' '}
                  m²/hộp
                </span>
              </div>
            )}
          </div>

          {/* 2. Mã lô * with Auto Generate Button */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-800'>
                  Mã lô hàng * (In trên bao bì vỏ hộp)
                </span>
              }
              className='!mb-1'
            >
              <div className='flex gap-2'>
                <Input
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder='VD: LOT-PR-261011-01, BATCH-9921...'
                  className='flex-1'
                />
                <Button
                  type='default'
                  icon={<ThunderboltOutlined />}
                  onClick={handleAutoGenerateLotNumber}
                  className='!border-indigo-300 !text-indigo-700 hover:!border-indigo-600'
                >
                  Tự sinh
                </Button>
              </div>
            </Form.Item>
            {isDuplicateLotNumber ? (
              <div className='flex items-center gap-1 pt-1 text-xs font-medium text-red-600'>
                <ExclamationCircleOutlined />
                <span>
                  Mã lô "{lotNumber}" đã tồn tại cho sản phẩm này. Vui lòng nhập
                  mã khác hoặc bấm Tự sinh.
                </span>
              </div>
            ) : (
              <span className='text-[11px] text-gray-500'>
                Định dạng tự sinh chuẩn: <code>SP-YYMMDD-xx</code>. Mã lô phải
                duy nhất trong phạm vi sản phẩm.
              </span>
            )}
          </div>

          {/* 3. Tone & Cỡ */}
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {/* Tone */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Tone màu * (1–20 ký tự)
                  </span>
                }
                className='!mb-1'
              >
                <Input
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  maxLength={20}
                  placeholder='VD: B08, Tone A2, Vàng Kem...'
                  className='w-full'
                />
              </Form.Item>
              <div className='flex items-center justify-between text-[11px] text-gray-500'>
                <span>Mã tone in trên vỏ hộp</span>
                <span>{tone.length}/20</span>
              </div>
            </div>

            {/* Cỡ / Calibre */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Cỡ kích thước (Calibre) * (1–20 ký tự)
                  </span>
                }
                className='!mb-1'
              >
                <Input
                  value={calibre}
                  onChange={(e) => setCalibre(e.target.value)}
                  maxLength={20}
                  placeholder='VD: C2, Cỡ 01, 799x799...'
                  className='w-full'
                />
              </Form.Item>
              <div className='flex items-center justify-between text-[11px] text-gray-500'>
                <span>Mã cỡ chuẩn KCS nhà máy</span>
                <span>{calibre.length}/20</span>
              </div>
            </div>
          </div>

          {/* NON-BLOCKING WARNING: Same product with SAME Tone + Cỡ */}
          {sameToneCalibreLot && (
            <Alert
              type='warning'
              showIcon
              icon={<ExclamationCircleOutlined />}
              title='Cảnh báo: Có thể cùng màu sắc với lô đã có'
              description={
                <div>
                  Sản phẩm này đã có lô{' '}
                  <strong className='text-amber-900'>
                    "{sameToneCalibreLot.lotNumber}"
                  </strong>{' '}
                  có cùng Tone{' '}
                  <strong className='text-amber-900'>
                    "{sameToneCalibreLot.colorTone}"
                  </strong>{' '}
                  và Cỡ{' '}
                  <strong className='text-amber-900'>
                    "{sameToneCalibreLot.calibre}"
                  </strong>
                  . Hai lô này có thể lát liền kề được nhưng cần kiểm tra mẫu
                  thực tế (vẫn cho phép tạo riêng).
                </div>
              }
              className='border-amber-200 bg-amber-50/70 text-xs'
            />
          )}

          {/* 4. Ngày sản xuất & Nhà cung cấp */}
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {/* Ngày sản xuất <= hôm nay */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Ngày sản xuất (≤ hôm nay)
                  </span>
                }
                className='!mb-1'
              >
                <Input
                  type='date'
                  max={todayYmd}
                  value={manufactureDateYmd}
                  onChange={(e) => setManufactureDateYmd(e.target.value)}
                  className='w-full'
                />
              </Form.Item>
              <span className='text-[11px] text-gray-500'>
                Ngày xuất xưởng tại nhà máy
              </span>
            </div>

            {/* Nhà cung cấp */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Nhà cung cấp
                  </span>
                }
                className='!mb-1'
              >
                <Select
                  showSearch
                  placeholder='Chọn hoặc chọn nhà cung cấp...'
                  value={supplierName || undefined}
                  onChange={(val) => setSupplierName(val)}
                  filterOption={(input, option) =>
                    String(option?.label || '')
                      .toLowerCase()
                      .includes(input.toLowerCase())
                  }
                  options={allSuppliers.map((s) => ({
                    value: s.name,
                    label: `${s.name} (${s.code})`,
                  }))}
                  className='w-full'
                />
              </Form.Item>
              <span className='text-[11px] text-gray-500'>
                Đơn vị sản xuất / phân phối
              </span>
            </div>
          </div>

          {/* 5. Phiếu nhập nguồn & Kho lưu trữ */}
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            {/* Phiếu nhập nguồn (auto filled when opened from receipt) */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Phiếu nhập nguồn
                  </span>
                }
                className='!mb-1'
              >
                <Input
                  value={importDocNumber}
                  onChange={(e) => setImportDocNumber(e.target.value)}
                  placeholder='VD: PN-2026-0088...'
                  className='w-full'
                />
              </Form.Item>
              <span className='text-[11px] text-gray-500'>
                Tự động điền khi tạo từ màn hình phiếu nhập
              </span>
            </div>

            {/* Kho lưu trữ */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Kho lưu trữ mặc định
                  </span>
                }
                className='!mb-1'
              >
                <Select
                  value={warehouseName}
                  onChange={(val) => setWarehouseName(val)}
                  options={allWarehouses.map((w) => ({
                    value: w.name,
                    label: w.name,
                  }))}
                  className='w-full'
                />
              </Form.Item>
              <span className='text-[11px] text-gray-500'>
                Kho tiếp nhận lô hàng
              </span>
            </div>
          </div>

          {/* 6. Phẩm cấp, Mã mẻ nung, Độ biến sắc */}
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
            {/* Phẩm cấp */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Phẩm cấp kiểm định
                  </span>
                }
                className='!mb-1'
              >
                <Select
                  value={grade}
                  onChange={(val) => setGrade(val as 'A1' | 'A2' | 'B')}
                  options={[
                    { value: 'A1', label: 'Loại 1 (A1 - Chuẩn cao cấp)' },
                    { value: 'A2', label: 'Loại 2 (A2 - Tiêu chuẩn)' },
                    { value: 'B', label: 'Loại B (Thứ phẩm)' },
                  ]}
                  className='w-full'
                />
              </Form.Item>
            </div>

            {/* Mã mẻ nung */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Mã mẻ nung lò
                  </span>
                }
                className='!mb-1'
              >
                <Input
                  value={factoryBatchCode}
                  onChange={(e) => setFactoryBatchCode(e.target.value)}
                  placeholder='VD: #M-PR-9921...'
                  className='w-full'
                />
              </Form.Item>
            </div>

            {/* Độ biến sắc */}
            <div>
              <Form.Item
                label={
                  <span className='text-xs font-semibold text-gray-800'>
                    Độ biến sắc (Shade)
                  </span>
                }
                className='!mb-1'
              >
                <Select
                  value={shadeVariation}
                  onChange={(val) =>
                    setShadeVariation(val as 'V1' | 'V2' | 'V3' | 'V4')
                  }
                  options={[
                    { value: 'V1', label: 'V1 (Đồng đều sắc)' },
                    { value: 'V2', label: 'V2 (Biến đổi nhẹ)' },
                    { value: 'V3', label: 'V3 (Biến đổi trung bình)' },
                    { value: 'V4', label: 'V4 (Biến đổi ấn tượng)' },
                  ]}
                  className='w-full'
                />
              </Form.Item>
            </div>
          </div>

          {/* 7. Số lượng hộp ban đầu (nếu có) */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-800'>
                  Số lượng nhập ban đầu (hộp)
                </span>
              }
              className='!mb-1'
            >
              <Input
                type='number'
                min={0}
                value={initialBoxes || ''}
                onChange={(e) => setInitialBoxes(Number(e.target.value))}
                placeholder='Nhập số hộp ban đầu (có thể cập nhật sau khi kiểm hàng)...'
                className='w-full'
              />
            </Form.Item>
            {initialBoxes > 0 && selectedProduct && (
              <span className='text-[11px] font-medium text-indigo-700'>
                Quy đổi:~{' '}
                {(initialBoxes * boxSqm).toLocaleString('vi-VN')} m²
              </span>
            )}
          </div>

          {/* 8. Ghi chú (<= 500 ký tự) */}
          <div>
            <Form.Item
              label={
                <span className='text-xs font-semibold text-gray-800'>
                  Ghi chú (Tối đa 500 ký tự)
                </span>
              }
              className='!mb-1'
            >
              <Input.TextArea
                rows={3}
                maxLength={500}
                showCount
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder='Ghi chú về tình trạng đóng gói, lưu ý khi bốc dỡ hoặc ghép tone...'
                className='w-full'
              />
            </Form.Item>
          </div>

          {/* Form Actions Footer */}
          <div className='flex items-center justify-between border-t border-gray-100 pt-4'>
            <div className='text-xs text-gray-500'>
              <Text type='secondary'>
                * Các trường bắt buộc phải điền đầy đủ
              </Text>
            </div>
            <Space>
              <Button onClick={handleCancelClick} disabled={submitting}>
                Huỷ
              </Button>
              <Button
                type='primary'
                htmlType='submit'
                loading={submitting}
                icon={<SaveOutlined />}
                disabled={isDuplicateLotNumber}
                className='!border-[#11025e] !bg-[#11025e] text-white hover:!bg-[#1c0880]'
              >
                Lưu lô hàng
              </Button>
            </Space>
          </div>
        </form>
      </Card>

      {/* Confirmation Dialog on Cancel when form is dirty */}
      <Dialog
        open={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        title='Xác nhận huỷ thao tác'
        footer={
          <div className='flex justify-end gap-2'>
            <Button onClick={() => setCancelConfirmOpen(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            <Button type='primary' danger onClick={handleConfirmCancel}>
              Xác nhận huỷ
            </Button>
          </div>
        }
      >
        <p className='text-sm text-gray-700'>
          Bạn có chắc chắn muốn huỷ tạo lô hàng? Mọi thông tin bạn đã nhập sẽ
          không được lưu.
        </p>
      </Dialog>
    </div>
  );
};
