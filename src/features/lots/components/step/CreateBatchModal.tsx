import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState } from 'react';
import {
  AppstoreAddOutlined,
  AuditOutlined,
  CheckCircleOutlined,
  CloseOutlined,
  DropboxOutlined,
  NumberOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import {
  Button,
  Dialog,
  Input,
  Select,
  Tag,
  message,
} from '@shared/ui';
import type { TileProduct } from '@features/products/types';

export const DIMENSION_PRESETS = [
  {
    dimensions: '800x800 mm',
    label: '800x800 mm, Gạch lát nền lớn (3 viên/hộp, 1.92 m²)',
    packaging: '3 viên/hộp, 1.92 m²',
    m2PerBox: 1.92,
    pcsPerBox: 3,
    approxWeightKg: 48,
  },
  {
    dimensions: '600x600 mm',
    label: '600x600 mm, Gạch lát tiêu chuẩn (4 viên/hộp, 1.44 m²)',
    packaging: '4 viên/hộp, 1.44 m²',
    m2PerBox: 1.44,
    pcsPerBox: 4,
    approxWeightKg: 32,
  },
  {
    dimensions: '300x600 mm',
    label: '300x600 mm, Gạch ốp tường vệ sinh/bếp (8 viên/hộp, 1.44 m²)',
    packaging: '8 viên/hộp, 1.44 m²',
    m2PerBox: 1.44,
    pcsPerBox: 8,
    approxWeightKg: 29,
  },
  {
    dimensions: '300x300 mm',
    label: '300x300 mm, Gạch chống trơn ban công (11 viên/hộp, 0.99 m²)',
    packaging: '11 viên/hộp, 0.99 m²',
    m2PerBox: 0.99,
    pcsPerBox: 11,
    approxWeightKg: 18,
  },
  {
    dimensions: '600x1200 mm',
    label: '600x1200 mm, Gạch Porcelain Slab đại bản (2 viên/hộp, 1.44 m²)',
    packaging: '2 viên/hộp, 1.44 m²',
    m2PerBox: 1.44,
    pcsPerBox: 2,
    approxWeightKg: 38,
  },
  {
    dimensions: '150x800 mm',
    label: '150x800 mm, Gạch thanh vân gỗ xương cá (8 viên/hộp, 0.96 m²)',
    packaging: '8 viên/hộp, 0.96 m²',
    m2PerBox: 0.96,
    pcsPerBox: 8,
    approxWeightKg: 21,
  },
];

export interface CreateBatchModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (newProduct: TileProduct) => void;
  existingProducts?: TileProduct[];
}

export const CreateBatchModal: React.FC<CreateBatchModalProps> = ({
  open,
  onClose,
  onSuccess,
  existingProducts = [],
}) => {
  const {name: packagingName} = usePackagingUnit();

  // Mode: Nhập mẻ lô mới cho sản phẩm có sẵn OR Khai báo mặt hàng gạch mới + Lô đầu tiên
  const [mode, setMode] = useState<'existing_product' | 'new_product'>('existing_product');

  const defaultBaseProd = existingProducts.length > 0 ? existingProducts[0] : null;

  // Selected base product for existing mode
  const [selectedProductId, setSelectedProductId] = useState<string>(defaultBaseProd?.id || '');

  // Product & Specs Fields
  const [productName, setProductName] = useState(defaultBaseProd?.name || '');
  const [sku, setSku] = useState(defaultBaseProd?.sku || '');
  const [brand, setBrand] = useState<'Prime' | 'Viglacera' | 'Taicera' | 'Đồng Tâm'>(defaultBaseProd?.brand || 'Prime');
  const [category, setCategory] = useState(defaultBaseProd?.category || 'Gạch lát nền cao cấp');
  const [dimensionPresetIndex, setDimensionPresetIndex] = useState(0);

  // Batch Specific Fields (Quản lý số lô & tone màu)
  const [batchNumber, setBatchNumber] = useState('Lô B10');
  const [colorTone, setColorTone] = useState(defaultBaseProd?.colorTone || 'Tone Vàng Kem (A2)');
  const [shadeVariation, setShadeVariation] = useState<'V1' | 'V2' | 'V3' | 'V4'>('V1');
  const [calibre, setCalibre] = useState('Calibre 0 (Chuẩn)');
  const [manufactureDate, setManufactureDate] = useState('28/09/2026');

  // Quantity & Conversion
  const [boxesQty, setBoxesQty] = useState<number>(500);
  const [areaM2, setAreaM2] = useState<number>(960);
  const [lastEditedQtyUnit, setLastEditedQtyUnit] = useState<'boxes' | 'm2'>('boxes');

  // Pricing & Shelf location
  const [warehouseLocation, setWarehouseLocation] = useState(defaultBaseProd?.warehouseLocation || 'Kệ K1-A01 (Kho Chính)');
  const [importPriceAvg, setImportPriceAvg] = useState<number>(defaultBaseProd?.importPriceAvg || 175000);
  const [sellingPrice, setSellingPrice] = useState<number>(defaultBaseProd?.sellingPrice || 245000);
  const [supplierName, setSupplierName] = useState('Công ty CP Prime Group (Vĩnh Phúc)');
  const [qualityGrade, setQualityGrade] = useState('Loại 1 (AA - Đạt chuẩn)');
  const [importDocNumber, setImportDocNumber] = useState('PNK-2026-168');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<{
    productName?: string;
    batchNumber?: string;
    colorTone?: string;
    areaM2?: string;
  }>({});

  // Selected preset helper
  const currentPreset = DIMENSION_PRESETS[dimensionPresetIndex] || DIMENSION_PRESETS[0];

  const populateFromExistingProduct = (prod: TileProduct) => {
    setProductName(prod.name);
    setSku(prod.sku);
    setBrand(prod.brand);
    setCategory(prod.category);
    setWarehouseLocation(prod.warehouseLocation || 'Kệ K1-A01 (Kho Chính)');
    setImportPriceAvg(prod.importPriceAvg);
    setSellingPrice(prod.sellingPrice);

    // Find preset index matching dimensions
    const matchIdx = DIMENSION_PRESETS.findIndex((p) => prod.dimensions.includes(p.dimensions.split(' ')[0]));
    const safeIdx = matchIdx !== -1 ? matchIdx : 0;
    setDimensionPresetIndex(safeIdx);

    // Auto suggest next batch number
    const baseCode = prod.batchNumber.replace(/[0-9]/g, '') || 'Lô B';
    const numPart = parseInt(prod.batchNumber.replace(/[^0-9]/g, '') || '1', 10);
    const nextBatch = `${baseCode}${String(numPart + 1).padStart(2, '0')}`;
    setBatchNumber(nextBatch);
    setColorTone(prod.colorTone || 'Tone Tiêu Chuẩn (A1)');

    // Recalculate m2 for default 500 boxes
    const preset = DIMENSION_PRESETS[safeIdx];
    const computedM2 = Number((500 * preset.m2PerBox).toFixed(2));
    setBoxesQty(500);
    setAreaM2(computedM2);
  };

  const handleSelectExistingProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = existingProducts.find((p) => p.id === prodId);
    if (prod) {
      populateFromExistingProduct(prod);
    }
  };

  const handleBoxesChange = (valStr: string) => {
    const val = parseFloat(valStr) || 0;
    setBoxesQty(val);
    setLastEditedQtyUnit('boxes');
    const computedM2 = Number((val * currentPreset.m2PerBox).toFixed(2));
    setAreaM2(computedM2);
  };

  const handleAreaChange = (valStr: string) => {
    const val = parseFloat(valStr) || 0;
    setAreaM2(val);
    setLastEditedQtyUnit('m2');
    const computedBoxes = Math.round(val / currentPreset.m2PerBox);
    setBoxesQty(computedBoxes);
  };

  const handleDimensionChange = (presetIdx: number) => {
    setDimensionPresetIndex(presetIdx);
    const preset = DIMENSION_PRESETS[presetIdx];
    if (lastEditedQtyUnit === 'boxes') {
      const computedM2 = Number((boxesQty * preset.m2PerBox).toFixed(2));
      setAreaM2(computedM2);
    } else {
      const computedBoxes = Math.round(areaM2 / preset.m2PerBox);
      setBoxesQty(computedBoxes);
    }
  };

  const handleGenerateBatchCode = () => {
    const brandPrefix = brand === 'Prime' ? 'B' : brand === 'Viglacera' ? 'V' : brand === 'Taicera' ? 'T' : 'D';
    const randomNum = Math.floor(10 + Math.random() * 89);
    setBatchNumber(`Lô ${brandPrefix}${randomNum}`);
    message.info(`Đã sinh số lô tự động: Lô ${brandPrefix}${randomNum}`);
  };

  const handleSubmit = () => {
    const newErrors: {
      productName?: string;
      batchNumber?: string;
      colorTone?: string;
      areaM2?: string;
    } = {};

    if (!productName.trim()) {
      newErrors.productName = 'Vui lòng nhập tên mặt hàng gạch';
    }
    if (!batchNumber.trim()) {
      newErrors.batchNumber = 'Vui lòng nhập số lô hàng (Batch Number)';
    }
    if (!colorTone.trim()) {
      newErrors.colorTone = 'Vui lòng nhập mã màu / tone sắc độ cho lô gạch';
    }
    if (areaM2 <= 0) {
      newErrors.areaM2 = 'Số lượng nhập kho phải lớn hơn 0 m²';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      message.error('Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    setErrors({});

    const generatedSku =
      mode === 'new_product'
        ? `GK-${brand.substring(0, 3).toUpperCase()}-${currentPreset.dimensions.split('x')[0] || '8080'}-${Math.floor(10 + Math.random() * 90)}`
        : sku || `GK-${brand.substring(0, 3).toUpperCase()}-LOT-${Math.floor(100 + Math.random() * 900)}`;

    const newProduct: TileProduct = {
      id: `prod-${Date.now()}`,
      sku: generatedSku,
      name: productName.trim(),
      brand,
      category,
      dimensions: currentPreset.dimensions,
      packaging: currentPreset.packaging.replace('viên/hộp', `viên/${packagingName.toLocaleLowerCase('vi')}`),
      batchNumber: batchNumber.trim(),
      colorTone: colorTone.trim(),
      manufactureDate,
      warehouseLocation,
      importPriceAvg: Number(importPriceAvg) || 150000,
      sellingPrice: Number(sellingPrice) || 200000,
      stockQty: areaM2,
      availableQty: areaM2, // Mới nhập kho nên tồn khả dụng = tồn thực tế
      reservedQty: 0,
      status: 'available',
      shadeVariation,
      calibre,
      supplierName,
      qualityGrade,
      totalBoxes: boxesQty,
      importDocNumber,
      notes,
    };

    onSuccess(newProduct);
  };

  const totalLotValue = areaM2 * importPriceAvg;
  const estimatedGrossProfitMargin =
    sellingPrice > importPriceAvg
      ? (((sellingPrice - importPriceAvg) / sellingPrice) * 100).toFixed(1)
      : '0.0';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Tạo Lô Hàng & Lập Phiếu Nhập Kho Theo Lô Mới"
      icon={<DropboxOutlined />}
      width={780}
      footer={[
        <Button key="cancel" variant="outline" onClick={onClose} leftIcon={<CloseOutlined />}>
          Hủy Bỏ
        </Button>,
        <Button
          key="submit"
          variant="primary"
          leftIcon={<CheckCircleOutlined />}
          onClick={handleSubmit}
        >
          Xác Nhận Nhập Kho Lô Mới
        </Button>,
      ]}
    >
      <div className="space-y-4 py-2 text-xs">
        {/* Info Notification */}
        <div className="rounded-xl border border-border-divider bg-bg-app p-3 space-y-1 text-xs">
          <div className="font-bold text-text-main flex items-center gap-2">
            <AuditOutlined className="text-brand" />
            Kiểm soát Số Lô &amp; Mã Màu (Tone Shade)
          </div>
          <p className="text-text-secondary leading-relaxed text-(length:--font-size-sm)">
            Quản lý chặt chẽ mã màu và kích thước vi sai (Calibre) theo từng lô nhập, ngăn chặn rủi ro lệch màu khi xuất bán.
          </p>
        </div>

        {/* Mode Selector */}
        <div className="rounded-md border border-border-divider bg-bg-app p-3">
          <label className="block font-bold text-text-main mb-2">
            Phương Thức Khai Báo Lô Hàng:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Button
              variant="ghost"
              onClick={() => setMode('existing_product')}
              className={`h-auto! flex! items-center! justify-start! gap-3! rounded-md! border p-3! text-left transition-colors ${
                mode === 'existing_product'
                  ? '!border-brand !bg-bg-card shadow-xs ring-1 ring-brand font-semibold text-brand-dark'
                  : 'border-border-divider! bg-bg-card! hover:bg-bg-app! text-text-secondary'
              }`}
            >
              <AppstoreAddOutlined className="text-base text-brand shrink-0" />
              <div className="text-left">
                <div className="font-bold text-text-main">Nhập thêm Lô mới cho mẫu gạch đã có</div>
              </div>
            </Button>

            <Button
              variant="ghost"
              onClick={() => {
                setMode('new_product');
                setProductName('');
                setSku('');
                setBatchNumber('Lô M01');
                setColorTone('Tone Sáng (T1)');
              }}
              className={`h-auto! flex! items-center! justify-start! gap-3! rounded-md! border p-3! text-left transition-colors ${
                mode === 'new_product'
                  ? '!border-brand !bg-bg-card shadow-xs ring-1 ring-brand font-semibold text-brand-dark'
                  : 'border-border-divider! bg-bg-card! hover:bg-bg-app! text-text-secondary'
              }`}
            >
              <ShopOutlined className="text-base text-brand shrink-0" />
              <div className="text-left">
                <div className="font-bold text-text-main">Khai báo mẫu gạch mới &amp; Tạo lô đầu</div>
              </div>
            </Button>
          </div>
        </div>

        {/* Section 1: Product Specifications */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-border-divider pb-2">
            <span className="font-bold text-text-main flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-bg-surface text-text-main text-(length:--font-size-sm) font-bold">
                1
              </span>
              Thông Tin Mẫu Gạch &amp; Quy Cách Đóng Gói
            </span>
            <Tag className="bg-bg-surface text-text-secondary border-border-divider font-medium">{brand}</Tag>
          </div>

          {mode === 'existing_product' ? (
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Chọn Mặt Hàng Gạch Đang Có Trong Danh Mục:
              </label>
              <Select
                className="w-full"
                value={selectedProductId}
                onChange={(val) => handleSelectExistingProduct(val as string)}
                options={existingProducts.map((p) => ({
                  value: p.id,
                  label: `${p.name} [${p.brand} - ${p.dimensions}] - Hiện có: ${p.batchNumber} (${p.stockQty} m²)`,
                }))}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-text-main mb-1">
                  Tên Mặt Hàng Gạch <span className="text-status-danger">*</span>
                </label>
                <Input
                  value={productName}
                  status={errors.productName ? 'error' : undefined}
                  onChange={(e) => {
                    setProductName(e.target.value);
                    if (errors.productName) setErrors((prev) => ({ ...prev, productName: undefined }));
                  }}
                  placeholder="VD: Gạch Lát Nền Prime Khắc Kim Bóng Kiếng 80x80"
                />
                {errors.productName && (
                  <span className="text-status-danger text-xs mt-1 block">{errors.productName}</span>
                )}
              </div>

              <div>
                <label className="block font-semibold text-text-main mb-1">
                  Thương Hiệu / Nhà Sản Xuất
                </label>
                <Select
                  className="w-full"
                  value={brand}
                  onChange={(val) => setBrand(val as 'Prime' | 'Viglacera' | 'Taicera' | 'Đồng Tâm')}
                  options={[
                    { value: 'Prime', label: 'Prime Group' },
                    { value: 'Viglacera', label: 'Viglacera' },
                    { value: 'Taicera', label: 'Taicera' },
                    { value: 'Đồng Tâm', label: 'Đồng Tâm' },
                  ]}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Kích Thước &amp; Quy Cách Tiêu Chuẩn:
              </label>
              <Select
                className="w-full"
                value={dimensionPresetIndex}
                onChange={(val) => handleDimensionChange(Number(val))}
                options={DIMENSION_PRESETS.map((p, idx) => ({
                  value: idx,
                  label: p.label.replace('viên/hộp', `viên/${packagingName.toLocaleLowerCase('vi')}`),
                }))}
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Phân Loại Danh Mục / Ứng Dụng:
              </label>
              <Select
                className="w-full"
                value={category}
                onChange={(val) => setCategory(val as string)}
                options={[
                  { value: 'Gạch lát nền cao cấp', label: 'Gạch lát nền phòng khách / sảnh lớn' },
                  { value: 'Gạch ốp tường vệ sinh', label: 'Gạch ốp tường phòng tắm & bếp' },
                  { value: 'Gạch ngoại thất & sân vườn', label: 'Gạch lát sân vườn chống trơn' },
                  { value: 'Gạch giả gỗ', label: 'Gạch thanh giả gỗ tự nhiên' },
                  { value: 'Gạch Porcelain Slab', label: 'Gạch đại bản khổ lớn trang trí' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Batch and Tone Shade (Core Tile Domain) */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-border-divider pb-2">
            <span className="font-bold text-text-main flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-light text-brand text-(length:--font-size-sm) font-bold">
                2
              </span>
              Thông Số Kỹ Thuật Lô Hàng &amp; Tone Sắc Độ (Trọng Tâm Nghiệp Vụ)
            </span>
            <span className="text-(length:--font-size-sm) text-text-muted">Quản lý lô &amp; sắc độ</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-text-main">
                  Số Lô Hàng (Lot/Batch) <span className="text-status-danger">*</span>
                </label>
                <Button
                  variant="link"
                  size="sm"
                  onClick={handleGenerateBatchCode}
                  className="h-auto! min-h-0! p-0! text-(length:--font-size-sm) text-brand hover:underline font-medium"
                >
                  Sinh mã
                </Button>
              </div>
              <Input
                value={batchNumber}
                status={errors.batchNumber ? 'error' : undefined}
                onChange={(e) => {
                  setBatchNumber(e.target.value);
                  if (errors.batchNumber) setErrors((prev) => ({ ...prev, batchNumber: undefined }));
                }}
                placeholder="VD: Lô B10"
                prefix={<NumberOutlined className="text-text-muted" />}
              />
              {errors.batchNumber && (
                <span className="text-status-danger text-xs mt-1 block">{errors.batchNumber}</span>
              )}
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Mã Màu &amp; Tone Sắc Độ <span className="text-status-danger">*</span>
              </label>
              <Input
                value={colorTone}
                status={errors.colorTone ? 'error' : undefined}
                onChange={(e) => {
                  setColorTone(e.target.value);
                  if (errors.colorTone) setErrors((prev) => ({ ...prev, colorTone: undefined }));
                }}
                placeholder="VD: Tone Vàng Kem (A2)"
              />
              {errors.colorTone && (
                <span className="text-status-danger text-xs mt-1 block">{errors.colorTone}</span>
              )}
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Độ Biến Thiên Màu (Shade)
              </label>
              <Select
                className="w-full"
                value={shadeVariation}
                onChange={(val) => setShadeVariation(val as 'V1' | 'V2' | 'V3' | 'V4')}
                options={[
                  { value: 'V1', label: 'V1 - Đồng nhất hoàn hảo' },
                  { value: 'V2', label: 'V2 - Biến đổi nhẹ tinh tế' },
                  { value: 'V3', label: 'V3 - Biến đổi trung bình (Vân đá)' },
                  { value: 'V4', label: 'V4 - Biến đổi ngẫu nhiên từng viên' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Kích Thước Vi Sai (Calibre)
              </label>
              <Select
                className="w-full"
                value={calibre}
                onChange={(val) => setCalibre(val as string)}
                options={[
                  { value: 'Calibre 0 (Chuẩn)', label: 'Calibre 0 (Kích thước chuẩn danh định)' },
                  { value: 'Calibre 1 (+0.5mm)', label: 'Calibre 1 (Dương vi sai +0.5 mm)' },
                  { value: 'Calibre 2 (-0.5mm)', label: 'Calibre 2 (Âm vi sai -0.5 mm)' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Ngày Dập Mẻ Sản Xuất
              </label>
              <Input
                value={manufactureDate}
                onChange={(e) => setManufactureDate(e.target.value)}
                placeholder="DD/MM/YYYY"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Phẩm Cấp Kiểm Đếm
              </label>
              <Select
                className="w-full"
                value={qualityGrade}
                onChange={(val) => setQualityGrade(val as string)}
                options={[
                  { value: 'Loại 1 (AA - Đạt chuẩn)', label: 'Hàng Loại 1 (AA - Nguyên palet)' },
                  { value: 'Loại 2 (A - Kinh tế)', label: 'Hàng Loại 2 (A - Bán thanh lý)' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Quantity & Smart Area Conversion */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-border-divider pb-2">
            <span className="font-bold text-text-main flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-light text-brand text-(length:--font-size-sm) font-bold">
                3
              </span>
              Khối Lượng Nhập Kho &amp; Quy Đổi Hộp ⟷ m² Tự Động
            </span>
            <span className="text-(length:--font-size-sm) text-brand font-semibold">
              Hệ số: 1 {packagingName.toLocaleLowerCase('vi')} = {currentPreset.m2PerBox} m²
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-md bg-bg-app p-3 border border-border-divider">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-text-main">
                  Nhập theo số {packagingName.toLocaleLowerCase('vi')}
                </label>
                <Tag className="bg-brand-light text-brand border-border-brand/30 font-mono text-(length:--font-size-sm)">{currentPreset.pcsPerBox} viên/{packagingName.toLocaleLowerCase('vi')}</Tag>
              </div>
              <Input
                type="number"
                value={boxesQty}
                onChange={(e) => handleBoxesChange(e.target.value)}
                suffix={packagingName}
                className="text-base font-bold"
              />
              <span className="mt-1 block text-(length:--font-size-sm) text-text-muted">
                Ước tính tải trọng: {((boxesQty * currentPreset.approxWeightKg) / 1000).toFixed(1)} tấn
              </span>
            </div>

            <div className="rounded-md bg-bg-app p-3 border border-border-divider">
              <div className="flex items-center justify-between mb-1">
                <label className="font-semibold text-text-main">
                  Hoặc Nhập Theo Diện Tích (m²)
                </label>
                <Tag className="bg-brand-light text-brand border-border-brand/30 font-medium text-(length:--font-size-sm)">Đơn vị quản lý bán</Tag>
              </div>
              <Input
                type="number"
                value={areaM2}
                status={errors.areaM2 ? 'error' : undefined}
                onChange={(e) => {
                  handleAreaChange(e.target.value);
                  if (errors.areaM2) setErrors((prev) => ({ ...prev, areaM2: undefined }));
                }}
                suffix="m²"
                className="text-base font-bold text-brand-dark"
              />
              {errors.areaM2 && (
                <span className="text-status-danger text-xs mt-1 block">{errors.areaM2}</span>
              )}
              <span className="mt-1 block text-(length:--font-size-sm) text-text-muted">
                Tồn thực tế &amp; tồn khả dụng khởi tạo sẽ là {areaM2.toLocaleString('vi-VN')} m²
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Location, Pricing & Supplier */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-border-divider pb-2">
            <span className="font-bold text-text-main flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-bg-surface text-text-main text-(length:--font-size-sm) font-bold">
                4
              </span>
              Vị Trí Kệ Kho, Giá Vốn Bình Quân &amp; Chứng Từ Nhập
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Vị Trí Kệ Lưu Kho
              </label>
              <Select
                className="w-full"
                value={warehouseLocation}
                onChange={(val) => setWarehouseLocation(val as string)}
                options={[
                  { value: 'Kệ K1-A01 (Kho Chính)', label: 'Kệ K1-A01 (Kho Chính)' },
                  { value: 'Kệ K1-A02 (Kho Chính)', label: 'Kệ K1-A02 (Kho Chính)' },
                  { value: 'Kệ K2-B01 (Kho Chính)', label: 'Kệ K2-B01 (Kho Chính)' },
                  { value: 'Kệ K2-B05 (Kho Chính)', label: 'Kệ K2-B05 (Kho Chính)' },
                  { value: 'Kệ K3-C01 (Kho Phụ 2)', label: 'Kệ K3-C01 (Kho Phụ 2)' },
                  { value: 'Bãi Lưu Ngoài Trời A', label: 'Bãi Lưu Ngoài Trời A' },
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Giá Vốn Nhập Kho (đ/m²)
              </label>
              <Input
                type="number"
                value={importPriceAvg}
                onChange={(e) => setImportPriceAvg(parseFloat(e.target.value) || 0)}
                suffix="đ/m²"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Giá Bán Niêm Yết (đ/m²)
              </label>
              <Input
                type="number"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(parseFloat(e.target.value) || 0)}
                suffix="đ/m²"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Nhà Cung Cấp / Nhà Máy Xuất Xưởng
              </label>
              <Input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Tên nhà cung cấp"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Số Chứng Từ / Mã Phiếu Nhập
              </label>
              <Input
                value={importDocNumber}
                onChange={(e) => setImportDocNumber(e.target.value)}
                placeholder="VD: PNK-2026-118"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Ghi Chú Kiểm Đếm / Tình Trạng Hàng
            </label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="VD: Giao bằng xe tải 29C-455.12, hàng kiểm tra không mẻ góc, bao bì nguyên vẹn."
            />
          </div>
        </div>

        {/* Summary Metric Ribbon */}
        <div className="rounded-md bg-bg-app border border-border-divider p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-text-muted">Tổng diện tích lô nhập:</span>
            <div className="font-bold text-text-main text-sm">
              {areaM2.toLocaleString('vi-VN')} m² ({boxesQty.toLocaleString('vi-VN')} {packagingName.toLocaleLowerCase('vi')})
            </div>
          </div>

          <div>
            <span className="text-text-muted">Tổng giá trị mẻ hàng nhập:</span>
            <div className="font-bold text-text-main text-sm">
              {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalLotValue)}
            </div>
          </div>

          <div>
            <span className="text-text-muted">Biên lợi nhuận dự kiến:</span>
            <div className="font-bold text-brand font-mono text-sm">
              +{estimatedGrossProfitMargin}%
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
};
