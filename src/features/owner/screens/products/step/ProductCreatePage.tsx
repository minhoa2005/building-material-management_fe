import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  FileDoneOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  SaveOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, Select, message } from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  PackagingLevel,
  TileCategory,
  TileGrade,
  TileMaterial,
  TileProductDetail,
  TileSurface,
} from '@features/owner/ownerTypes';

export const ProductCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const salesPolicy = ownerStore.getSalesPolicy();
  const suppliers = ownerStore.getSuppliers();

  // Form State
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState<TileCategory>('Gạch lát nền');
  const [description, setDescription] = useState('');
  const [length, setLength] = useState<number | ''>(600);
  const [width, setWidth] = useState<number | ''>(600);
  const [thickness, setThickness] = useState<number | ''>(9.5);
  const [surface, setSurface] = useState<TileSurface>('Bóng');
  const [material, setMaterial] = useState<TileMaterial>('Porcelain');
  const [grade, setGrade] = useState<TileGrade>('A1');
  const [brand, setBrand] = useState('Prime');
  const [origin, setOrigin] = useState('Việt Nam');
  const [waterAbsorption, setWaterAbsorption] = useState('E ≤ 0.5% (Tiêu chuẩn ISO 13006)');
  const [slipResistance, setSlipResistance] = useState('R9 (Chống trơn thông thường)');
  const [oddLotThreshold, setOddLotThreshold] = useState<number>(
    salesPolicy.defaultOddLotThreshold || 10,
  );
  const [minStockSqm, setMinStockSqm] = useState<number | ''>(500);
  const [maxStockSqm, setMaxStockSqm] = useState<number | ''>(2500);
  const [refPrice, setRefPrice] = useState<number | ''>(220000);
  const [defaultSupplier, setDefaultSupplier] = useState(
    suppliers[0]?.name || 'Công ty Cổ phần Prime Group',
  );

  // Errors state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  // Calculate sqm per piece automatically: D * R / 1,000,000
  const sqmPerPiece = useMemo(() => {
    if (typeof length === 'number' && typeof width === 'number' && length > 0 && width > 0) {
      return Math.round(((length * width) / 1000000) * 10000) / 10000;
    }
    return 0;
  }, [length, width]);

  // Dimension presets handler
  const handleSelectDimensionPreset = (l: number, w: number, th: number) => {
    setLength(l);
    setWidth(w);
    setThickness(th);
    setErrors((prev) => ({ ...prev, length: '', width: '' }));
    message.info(`Đã áp dụng kích thước chuẩn ${l}×${w} mm (độ dày ${th} mm)`);
  };

  // Auto-generate SKU
  const handleAutoGenerateSku = () => {
    const brandPrefix = brand.substring(0, 3).toUpperCase();
    const dimPrefix = length && width ? `${length}${width}` : 'MIX';
    const rand = Math.floor(100 + Math.random() * 900);
    setSku(`GK-${brandPrefix}-${dimPrefix}-${grade}-${rand}`);
    setErrors((prev) => ({ ...prev, sku: '' }));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!sku.trim()) {
      newErrors.sku = 'Mã sản phẩm là bắt buộc (3–30 ký tự).';
    } else if (sku.length < 3 || sku.length > 30) {
      newErrors.sku = 'Mã sản phẩm phải từ 3 đến 30 ký tự.';
    } else {
      const existing = ownerStore.getProducts().find((p) => p.sku.toLowerCase() === sku.trim().toLowerCase());
      if (existing) {
        newErrors.sku = `Mã sản phẩm đã tồn tại cho ${existing.name}.`;
      }
    }

    if (!name.trim()) {
      newErrors.name = 'Tên mẫu sản phẩm là bắt buộc (2–200 ký tự).';
    } else if (name.length < 2 || name.length > 200) {
      newErrors.name = 'Tên mẫu sản phẩm phải từ 2 đến 200 ký tự.';
    }

    if (typeof length !== 'number' || length <= 0) {
      newErrors.length = 'Chiều dài phải là số nguyên > 0 (mm).';
    }
    if (typeof width !== 'number' || width <= 0) {
      newErrors.width = 'Chiều rộng phải là số nguyên > 0 (mm).';
    }

    if (typeof minStockSqm === 'number' && typeof maxStockSqm === 'number') {
      if (maxStockSqm <= minStockSqm) {
        newErrors.maxStockSqm = 'Tồn tối đa phải lớn hơn tồn tối thiểu.';
      }
    }

    if (typeof refPrice !== 'number' || refPrice < 0) {
      newErrors.refPrice = 'Giá bán tham chiếu phải ≥ 0 đ/m².';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const buildProductObject = (): TileProductDetail => {
    const len = typeof length === 'number' ? length : 600;
    const wid = typeof width === 'number' ? width : 600;
    const sqm = Math.round(((len * wid) / 1000000) * 10000) / 10000;

    const defaultPackaging: PackagingLevel[] = [
      {
        id: `pkg-${Date.now()}-1`,
        name: 'Viên',
        factor: 1,
        sqm: sqm,
        isDefaultImport: false,
        isDefaultExport: false,
      },
      {
        id: `pkg-${Date.now()}-2`,
        name: 'Hộp',
        factor: 4,
        sqm: Math.round(sqm * 4 * 100) / 100,
        isDefaultImport: false,
        isDefaultExport: true,
        weightKg: 28,
      },
      {
        id: `pkg-${Date.now()}-3`,
        name: 'Pallet',
        factor: 160,
        sqm: Math.round(sqm * 160 * 100) / 100,
        isDefaultImport: true,
        isDefaultExport: false,
        weightKg: 1150,
      },
    ];

    return {
      id: `prod-${Date.now()}`,
      sku: sku.trim(),
      name: name.trim(),
      barcode: barcode.trim() || undefined,
      category,
      description: description.trim() || undefined,
      dimensions: {
        length: len,
        width: wid,
        thickness: typeof thickness === 'number' ? thickness : undefined,
      },
      surface,
      material,
      grade,
      brand,
      origin,
      baseUnit: 'Viên',
      sqmPerPiece: sqm,
      isLotManaged: true,
      oddLotThreshold: Number(oddLotThreshold) || 10,
      minStockSqm: Number(minStockSqm) || 0,
      maxStockSqm: Number(maxStockSqm) || 1000,
      refPrice: Number(refPrice) || 0,
      defaultSupplier,
      status: 'active',
      packaging: defaultPackaging,
      currentStockSqm: 0,
      currentBoxes: 0,
      createdAt: new Date().toLocaleDateString('vi-VN'),
    };
  };

  const handleSave = (target: 'detail' | 'packaging' | 'create-next') => {
    if (!validate()) {
      message.error('Vui lòng kiểm tra lại các trường thông tin bắt buộc còn thiếu hoặc sai định dạng!');
      return;
    }

    const newProd = buildProductObject();
    ownerStore.saveProduct(newProd);

    if (target === 'detail') {
      message.success(`Đã tạo thành công sản phẩm SKU: ${newProd.sku}`);
      navigate(`/products/${newProd.id}`);
    } else if (target === 'packaging') {
      message.success(`Đã tạo sản phẩm! Tiếp tục cấu hình quy cách đóng gói.`);
      navigate(`/products/${newProd.id}/packaging`);
    } else if (target === 'create-next') {
      message.success(`Đã lưu ${newProd.sku}. Sẵn sàng tạo sản phẩm tiếp theo.`);
      setSku('');
      setName('');
      setBarcode('');
      setDescription('');
      setErrors({});
    }
  };

  // Clone into another grade (A2 or A3)
  const handleCloneOtherGrade = (targetGrade: TileGrade) => {
    setGrade(targetGrade);
    const prefix = brand.substring(0, 3).toUpperCase();
    const dim = length && width ? `${length}${width}` : '600600';
    setSku(`GK-${prefix}-${dim}-${targetGrade}-${Math.floor(100 + Math.random() * 900)}`);
    if (typeof refPrice === 'number') {
      const discount = targetGrade === 'A2' ? 0.85 : 0.7;
      setRefPrice(Math.round(refPrice * discount));
    }
    message.info(`Đã nhân bản thông số sang Loại ${targetGrade}, giá bán đã được tự động điều chỉnh theo chính sách.`);
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(num);
  };

  const minStockBudget = (Number(minStockSqm) || 0) * (Number(refPrice) || 0);
  const maxStockBudget = (Number(maxStockSqm) || 0) * (Number(refPrice) || 0);
  const boxEstimatedSqm = Math.round(sqmPerPiece * 4 * 100) / 100;
  const boxEstimatedPrice = Math.round(boxEstimatedSqm * (Number(refPrice) || 0));

  return (
    <div className="w-full space-y-6 p-6">
      {/* =========================================================================
          TOP BANNER & BREADCRUMB
          ========================================================================= */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmCancelOpen(true)}
            leftIcon={<ArrowLeftOutlined />}
          >
            Quay lại
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
                Tạo sản phẩm mới
              </span>
              <span className="text-xs text-text-muted">Khai báo danh mục gạch ốp lát toàn hệ thống</span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
              Khai Báo Sản Phẩm Mới (Master SKU)
            </h1>
          </div>
        </div>

        {/* Nút nhân bản nhanh cho loại 2/3 */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<CopyOutlined />}
            onClick={() => handleCloneOtherGrade('A2')}
          >
            Nhân bản sang Loại 2 (A2)
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<CopyOutlined />}
            onClick={() => handleCloneOtherGrade('A3')}
          >
            Nhân bản sang Loại 3 (A3)
          </Button>
        </div>
      </div>

      {/* =========================================================================
          MAIN 2-COLUMN FULL-WIDTH GRID
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* =====================================================================
            LEFT COLUMN (8 SPANS) — FORM INPUTS & FIELD GROUPS
            ===================================================================== */}
        <div className="lg:col-span-8 space-y-6">
          {/* NHÓM 1 — THÔNG TIN CƠ BẢN */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Nhóm 1: Thông Tin Cơ Bản &amp; Định Danh SKU
              </h2>
              <span className="text-[11px] text-text-muted">Định danh chuẩn toàn chuỗi WMSD</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Mã SP */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Mã sản phẩm (SKU) <span className="text-status-error">*</span>
                </label>
                <div className="flex gap-2">
                  <Input
                    value={sku}
                    onChange={(e) => {
                      setSku(e.target.value.toUpperCase());
                      setErrors((prev) => ({ ...prev, sku: '' }));
                    }}
                    placeholder="VD: GK-PRI-600600-A1-01"
                    className={`font-mono font-bold ${errors.sku ? 'border-status-error' : ''}`}
                  />
                  <Button
                    variant="outline"
                    leftIcon={<ThunderboltOutlined />}
                    onClick={handleAutoGenerateSku}
                    title="Tự động sinh mã SKU theo chuẩn ngành gạch"
                    className="shrink-0"
                  >
                    Tự sinh
                  </Button>
                </div>
                {errors.sku && <p className="mt-1 text-xs text-status-error">{errors.sku}</p>}
                <span className="text-[10px] text-text-muted mt-0.5 block">Quy tắc: GK-[Hãng]-[Kích thước]-[Phẩm cấp]-[Số ngẫu nhiên]</span>
              </div>

              {/* Tên mẫu */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Tên mẫu sản phẩm <span className="text-status-error">*</span>
                </label>
                <Input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="VD: Gạch Lát Nền Prime Khắc Kim Bóng Kiếng"
                  className={errors.name ? 'border-status-error' : ''}
                />
                {errors.name && <p className="mt-1 text-xs text-status-error">{errors.name}</p>}
              </div>

              {/* Nhóm hàng */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Nhóm hàng <span className="text-status-error">*</span>
                </label>
                <Select
                  value={category}
                  onChange={(val) => setCategory(val as TileCategory)}
                  options={[
                    { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                    { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                    { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                    { value: 'Gạch trang trí', label: 'Gạch trang trí' },
                  ]}
                  className="w-full"
                />
              </div>

              {/* Mã vạch */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Mã vạch (Barcode EAN-13)
                </label>
                <Input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="VD: 8935001234567 (tuỳ chọn)"
                  className="font-mono"
                />
                <span className="text-[10px] text-text-muted mt-0.5 block">Hỗ trợ máy quét mã vạch không dây cầm tay</span>
              </div>

              {/* Mô tả */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Mô tả chi tiết / Ghi chú kỹ thuật thi công
                </label>
                <Input.TextArea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="VD: Men vi tinh siêu bóng chống trầy xước, dùng cho phòng khách lớn và sảnh khách sạn. Đề xuất thợ dùng ke nêm 1.5mm..."
                  rows={2}
                />
              </div>
            </div>
          </Card>

          {/* NHÓM 2 — THUỘC TÍNH KỸ THUẬT & KÍCH THƯỚC */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 border-b border-border-divider/50 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Nhóm 2: Thuộc Tính Kỹ Thuật &amp; Kích Thước Gạch
              </h2>
              {/* Dimension Presets */}
              <div className="mt-2 sm:mt-0 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-text-muted font-medium">Chọn nhanh:</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectDimensionPreset(300, 300, 8)}
                  className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
                >
                  300×300
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectDimensionPreset(300, 600, 9)}
                  className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
                >
                  300×600
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectDimensionPreset(600, 600, 9.5)}
                  className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
                >
                  600×600
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectDimensionPreset(800, 800, 10.5)}
                  className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
                >
                  800×800
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectDimensionPreset(600, 1200, 11)}
                  className="!h-6 !min-h-0 !px-2 text-[11px] font-semibold"
                >
                  600×1200
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {/* Chiều dài mm */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Chiều dài (mm) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={length}
                  onChange={(e) => setLength(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 600"
                  className={errors.length ? 'border-status-error font-mono' : 'font-mono'}
                />
                {errors.length && <p className="mt-1 text-xs text-status-error">{errors.length}</p>}
              </div>

              {/* Chiều rộng mm */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Chiều rộng (mm) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={width}
                  onChange={(e) => setWidth(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 600"
                  className={errors.width ? 'border-status-error font-mono' : 'font-mono'}
                />
                {errors.width && <p className="mt-1 text-xs text-status-error">{errors.width}</p>}
              </div>

              {/* Độ dày mm */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Độ dày (mm)
                </label>
                <Input
                  type="number"
                  value={thickness}
                  onChange={(e) => setThickness(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 9.5"
                  className="font-mono"
                />
              </div>

              {/* Bề mặt */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Bề mặt men <span className="text-status-error">*</span>
                </label>
                <Select
                  value={surface}
                  onChange={(val) => setSurface(val as TileSurface)}
                  options={[
                    { value: 'Bóng', label: 'Bóng (Polished / Glossy)' },
                    { value: 'Mờ', label: 'Mờ (Matt mịn)' },
                    { value: 'Nhám', label: 'Nhám (Anti-slip / Sần)' },
                    { value: 'Khác', label: 'Khác (Men vi tinh)' },
                  ]}
                  className="w-full"
                />
              </div>

              {/* Chất liệu xương gạch */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Chất liệu xương gạch <span className="text-status-error">*</span>
                </label>
                <Select
                  value={material}
                  onChange={(val) => setMaterial(val as TileMaterial)}
                  options={[
                    { value: 'Ceramic', label: 'Ceramic (Xương đỏ)' },
                    { value: 'Porcelain', label: 'Porcelain (Bán sứ)' },
                    { value: 'Granite', label: 'Granite (Đồng chất)' },
                    { value: 'Khác', label: 'Khác' },
                  ]}
                  className="w-full"
                />
              </div>

              {/* Phân loại - SKU riêng */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Phân loại phẩm cấp <span className="text-status-error">*</span>
                </label>
                <Select
                  value={grade}
                  onChange={(val) => setGrade(val as TileGrade)}
                  options={[
                    { value: 'A1', label: 'Loại 1 (A1 - Cao cấp nhất)' },
                    { value: 'A2', label: 'Loại 2 (A2 - Lỗi men nhẹ)' },
                    { value: 'A3', label: 'Loại 3 (A3 - Loại công trình)' },
                  ]}
                  className="w-full"
                />
              </div>

              {/* Thương hiệu */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Thương hiệu
                </label>
                <Input value={brand} onChange={(e) => setBrand(e.target.value)} />
              </div>

              {/* Xuất xứ */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Xuất xứ
                </label>
                <Input value={origin} onChange={(e) => setOrigin(e.target.value)} />
              </div>

              {/* Nhà cung cấp mặc định */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Nhà cung cấp chính
                </label>
                <Select
                  value={defaultSupplier}
                  onChange={(val) => setDefaultSupplier(val as string)}
                  options={suppliers.map((s) => ({ value: s.name, label: s.name }))}
                  className="w-full"
                />
              </div>

              {/* Độ hút nước */}
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Độ hút nước E (%)
                </label>
                <Input
                  value={waterAbsorption}
                  onChange={(e) => setWaterAbsorption(e.target.value)}
                  placeholder="VD: E ≤ 0.5%"
                />
              </div>

              {/* Khả năng chống trượt */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Chỉ số chống trơn trượt (DIN 51130)
                </label>
                <Input
                  value={slipResistance}
                  onChange={(e) => setSlipResistance(e.target.value)}
                  placeholder="VD: R9 cho phòng khách, R11 cho ngoại thất..."
                />
              </div>
            </div>
          </Card>

          {/* NHÓM 3 — ĐƠN VỊ & QUẢN LÝ LÔ */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Nhóm 3: Đơn Vị Tính &amp; Ngưỡng Cảnh Báo Lô Lẻ
              </h2>
              <span className="text-[11px] text-text-muted">Chuẩn hóa quản trị theo Lô = Tone + Cỡ</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  ĐVT cơ bản của hệ thống
                </label>
                <Input value="Viên" disabled className="bg-bg-neutral-pill font-bold" />
                <span className="text-[11px] text-text-muted mt-0.5 block">Cố định cấp nguyên tử là Viên</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Hệ số diện tích (m²/viên)
                </label>
                <Input
                  value={sqmPerPiece ? `${sqmPerPiece} m²/viên` : '—'}
                  disabled
                  className="bg-bg-neutral-pill font-mono font-bold text-brand"
                />
                <span className="text-[11px] text-text-muted mt-0.5 block">
                  Tự tính: {length || 0} × {width || 0} ÷ 1.000.000
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Ngưỡng cảnh báo lô lẻ (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={oddLotThreshold}
                  onChange={(e) => setOddLotThreshold(Number(e.target.value))}
                  className="font-mono font-bold"
                />
                <span className="text-[11px] text-text-muted mt-0.5 block">Mặc định kế thừa từ chính sách bán hàng</span>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-bg-neutral-pill p-3 border border-border-divider/80 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-2">
              <div className="flex items-center gap-2">
                <CheckCircleOutlined className="text-brand text-sm shrink-0" />
                <div>
                  <span className="font-semibold text-text-main">Quy tắc quản lý lô gạch: </span>
                  <span className="text-text-secondary">
                    Lô hàng = <strong>Tone màu</strong> + <strong>Cỡ kích thước thực (Calibre)</strong>
                  </span>
                </div>
              </div>
              <span className="text-text-muted text-[11px] shrink-0">
                Kho nghiêm cấm xuất lẫn lô trên cùng 1 đơn hàng
              </span>
            </div>
          </Card>

          {/* NHÓM 4 — NGƯỠNG TỒN & GIÁ BÁN */}
          <Card className="border-border-divider shadow-xs">
            <div className="flex items-center justify-between mb-4 border-b border-border-divider/50 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-brand" />
                Nhóm 4: Ngưỡng Tồn An Toàn &amp; Giá Bán Tham Chiếu
              </h2>
              <span className="text-[11px] text-text-muted">Cơ sở tính toán cho Bảng điều hành &amp; Cảnh báo</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Tồn tối thiểu an toàn (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={minStockSqm}
                  onChange={(e) => setMinStockSqm(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 500"
                  className={errors.minStockSqm ? 'border-status-error font-mono' : 'font-mono'}
                />
                {errors.minStockSqm && <p className="mt-1 text-xs text-status-error">{errors.minStockSqm}</p>}
                <span className="text-[11px] text-text-muted mt-0.5 block">Dưới ngưỡng này hệ thống kích hoạt cảnh báo bổ sung</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Tồn tối đa sức chứa (m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={maxStockSqm}
                  onChange={(e) => setMaxStockSqm(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 2500"
                  className={errors.maxStockSqm ? 'border-status-error font-mono' : 'font-mono'}
                />
                {errors.maxStockSqm && <p className="mt-1 text-xs text-status-error">{errors.maxStockSqm}</p>}
                <span className="text-[11px] text-text-muted mt-0.5 block">Tránh nhập vượt quá sức chứa chịu tải của vị trí kệ</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-main mb-1">
                  Giá bán tham chiếu (đ/m²) <span className="text-status-error">*</span>
                </label>
                <Input
                  type="number"
                  value={refPrice}
                  onChange={(e) => setRefPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="VD: 220000"
                  className={errors.refPrice ? 'border-status-error font-mono font-bold text-brand' : 'font-mono font-bold text-brand'}
                />
                {errors.refPrice && <p className="mt-1 text-xs text-status-error">{errors.refPrice}</p>}
                <span className="text-[11px] text-text-muted mt-0.5 block">Giá cơ sở cho bảng báo giá bán lẻ và xuất kho</span>
              </div>
            </div>
          </Card>
        </div>

        {/* =====================================================================
            RIGHT COLUMN (4 SPANS) — STICKY SIDEBAR (VISUALIZER + METRICS + ACTIONS)
            ===================================================================== */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
          {/* CARD 1: MÔ PHỎNG HÌNH HỌC & TỶ LỆ THỰC TẾ */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Mô Phỏng Hình Học &amp; Tỷ Lệ Viên Gạch
            </span>

            {/* Visualizer Box */}
            <div className="h-44 rounded-xl bg-bg-neutral-pill/60 border border-border-divider flex items-center justify-center p-3 relative shadow-inner">
              {typeof length === 'number' && typeof width === 'number' && length > 0 && width > 0 ? (
                <div
                  className="border-2 border-brand bg-brand-light/40 rounded flex flex-col items-center justify-center transition-all duration-300 relative shadow-xs"
                  style={{
                    width: `${Math.min(180, Math.max(70, Math.round((width / Math.max(length, width)) * 160)))}px`,
                    height: `${Math.min(140, Math.max(60, Math.round((length / Math.max(length, width)) * 130)))}px`,
                  }}
                >
                  <span className="font-mono text-xs font-black text-brand">
                    {length}×{width} mm
                  </span>
                  <span className="text-[11px] font-bold text-brand/80 mt-0.5">
                    {sqmPerPiece} m²
                  </span>
                </div>
              ) : (
                <span className="text-xs text-text-muted">Nhập kích thước để xem tỷ lệ hình học</span>
              )}
              <span className="absolute bottom-1.5 right-2.5 text-[10px] font-bold text-text-muted bg-white px-1.5 py-0.5 rounded border border-border-divider/50">
                Độ dày: {thickness || '—'} mm
              </span>
            </div>

            {/* Spec Tag Badges */}
            <div className="mt-3.5 space-y-2 text-xs divide-y divide-border-divider/40">
              <div className="flex justify-between pt-1">
                <span className="text-text-muted">Bề mặt men:</span>
                <strong className="text-text-main">{surface}</strong>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-text-muted">Xương gạch:</span>
                <strong className="text-text-main">{material}</strong>
              </div>
              <div className="flex justify-between pt-1.5 items-center">
                <span className="text-text-muted">Phân loại phẩm cấp:</span>
                <span className="px-2 py-0.5 rounded font-black bg-brand text-white text-[11px]">
                  Loại {grade}
                </span>
              </div>
              <div className="flex justify-between pt-1.5">
                <span className="text-text-muted">Thương hiệu / Xuất xứ:</span>
                <strong className="text-text-main">{brand} ({origin})</strong>
              </div>
            </div>

            {/* Conversion Breakdown */}
            <div className="mt-3.5 pt-3 border-t border-border-divider text-[11px] space-y-1.5 text-text-secondary bg-bg-neutral-pill/60 p-2.5 rounded-lg">
              <div className="font-bold text-text-main flex items-center justify-between">
                <span>Ước tính quy cách bao bì:</span>
                <span className="text-brand font-mono font-bold">1 hộp = 4 viên</span>
              </div>
              <div className="flex justify-between">
                <span>&bull; 1 viên gạch:</span>
                <strong className="text-text-main">{sqmPerPiece} m²</strong>
              </div>
              <div className="flex justify-between">
                <span>&bull; 1 hộp (4 viên):</span>
                <strong className="text-text-main">{boxEstimatedSqm} m² (~28 kg)</strong>
              </div>
              <div className="flex justify-between">
                <span>&bull; 1 pallet (40 hộp):</span>
                <strong className="text-text-main">{Math.round(boxEstimatedSqm * 40 * 100) / 100} m² (~1.15 tấn)</strong>
              </div>
            </div>
          </Card>

          {/* CARD 2: DỰ TOÁN NGÂN SÁCH TỒN KHO & ĐƠN GIÁ HỘP */}
          <Card className="border-border-divider shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-text-main flex items-center gap-1.5 mb-3">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Dự Toán Ngân Sách Tồn Kho &amp; Giá Thành
            </span>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-bg-neutral-pill/80 border border-border-divider/60 flex justify-between items-center">
                <div>
                  <span className="text-[10px] text-text-muted uppercase font-bold block">Giá bán theo hộp (4 viên)</span>
                  <span className="text-sm font-black text-brand font-mono">{formatVND(boxEstimatedPrice)}</span>
                </div>
                <span className="text-[10px] text-text-secondary">/{boxEstimatedSqm} m²</span>
              </div>

              <div className="flex justify-between text-[11px] pt-1">
                <span className="text-text-muted">Vốn tồn kho an toàn (Min):</span>
                <strong className="text-text-main font-mono">{formatVND(minStockBudget)}</strong>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-text-muted">Vốn tồn kho tối đa (Max):</span>
                <strong className="text-text-main font-mono">{formatVND(maxStockBudget)}</strong>
              </div>
            </div>
          </Card>

          {/* CARD 3: TRUNG TÂM THAO TÁC LƯU & XUẤT */}
          <Card className="border-brand/30 bg-white shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-brand flex items-center gap-1.5 mb-3">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Trung Tâm Thao Tác Lưu Dữ Liệu
            </span>

            <div className="space-y-2.5">
              <Button
                variant="primary"
                onClick={() => handleSave('packaging')}
                leftIcon={<FileDoneOutlined />}
                rightIcon={<ArrowRightOutlined />}
                className="w-full !justify-center py-2.5 font-bold shadow-xs"
              >
                Lưu &amp; Cấu hình quy cách đóng gói
              </Button>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleSave('detail')}
                  leftIcon={<SaveOutlined />}
                  className="w-full !justify-center text-xs"
                >
                  Lưu (Xem chi tiết)
                </Button>
                <Button
                  variant="outline"
                  onClick={() => handleSave('create-next')}
                  leftIcon={<PlusOutlined />}
                  className="w-full !justify-center text-xs"
                >
                  Lưu &amp; Tạo tiếp
                </Button>
              </div>

              <Button
                variant="ghost"
                onClick={() => setConfirmCancelOpen(true)}
                className="w-full !justify-center text-xs text-text-muted hover:text-status-error"
              >
                Huỷ bỏ &amp; Quay lại danh sách
              </Button>
            </div>
          </Card>

          {/* CARD 4: QUY TẮC ERP NGÀNH GẠCH */}
          <div className="rounded-xl border border-border-divider/70 bg-bg-neutral-pill/50 p-3.5 text-[11px] space-y-1.5 text-text-secondary">
            <div className="font-bold text-text-main flex items-center gap-1.5">
              <InfoCircleOutlined className="text-brand" />
              Quy Chuẩn ERP Gạch Ốp Lát (WMSD):
            </div>
            <p>&bull; Mỗi phẩm cấp (Loại 1, Loại 2, Loại 3) là **1 SKU riêng biệt**, giá bán riêng, tuyệt đối không gộp tồn chung.</p>
            <p>&bull; Gạch không có hạn sử dụng (HSD); quản trị chặt theo Lô sản xuất = Tone màu + Cỡ kích thước.</p>
          </div>
        </div>
      </div>

      {/* Confirmation Modal when canceling with edits */}
      <Dialog
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        title="Xác nhận rời khỏi trang"
        width={420}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>
              Tiếp tục chỉnh sửa
            </Button>
            <Button variant="danger" onClick={() => navigate('/products')}>
              Rời khỏi trang
            </Button>
          </div>
        }
      >
        <div className="py-2 text-xs text-text-secondary flex items-start gap-2">
          <InfoCircleOutlined className="text-brand text-sm mt-0.5" />
          <span>Dữ liệu bạn vừa nhập chưa được lưu. Bạn có chắc chắn muốn rời khỏi trang khai báo này?</span>
        </div>
      </Dialog>
    </div>
  );
};
