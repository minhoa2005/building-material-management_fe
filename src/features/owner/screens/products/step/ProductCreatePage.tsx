import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CopyOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { Button, Dialog, message } from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  PackagingLevel,
  TileCategory,
  TileGrade,
  TileMaterial,
  TileProductDetail,
  TileSurface,
} from '@features/owner/ownerTypes';
import {
  ProductBasicInfoCard,
  ProductBatchLotPolicyCard,
  ProductCreateActionsCard,
  ProductGeometryPreviewCard,
  ProductInventoryPriceCard,
  ProductTechnicalSpecsCard,
} from './components';

export const ProductCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const salesPolicy = ownerStore.getSalesPolicy();
  const suppliers = useMemo(() => ownerStore.getSuppliers(), []);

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
  const handleSelectDimensionPreset = useCallback((l: number, w: number, th: number) => {
    setLength(l);
    setWidth(w);
    setThickness(th);
    setErrors((prev) => ({ ...prev, length: '', width: '' }));
    message.info(`Đã áp dụng kích thước chuẩn ${l}×${w} mm (độ dày ${th} mm)`);
  }, []);

  // Auto-generate SKU
  const handleAutoGenerateSku = useCallback(() => {
    const brandPrefix = brand.substring(0, 3).toUpperCase();
    const dimPrefix = length && width ? `${length}${width}` : 'MIX';
    const rand = Math.floor(100 + Math.random() * 900);
    setSku(`GK-${brandPrefix}-${dimPrefix}-${grade}-${rand}`);
    setErrors((prev) => ({ ...prev, sku: '' }));
  }, [brand, length, width, grade]);

  const validate = useCallback((): boolean => {
    const newErrors: Record<string, string> = {};

    if (!sku.trim()) {
      newErrors.sku = 'Mã sản phẩm là bắt buộc (3–30 ký tự).';
    } else if (sku.length < 3 || sku.length > 30) {
      newErrors.sku = 'Mã sản phẩm phải từ 3 đến 30 ký tự.';
    } else {
      const existing = ownerStore
        .getProducts()
        .find((p) => p.sku.toLowerCase() === sku.trim().toLowerCase());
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
  }, [sku, name, length, width, minStockSqm, maxStockSqm, refPrice]);

  const buildProductObject = useCallback((): TileProductDetail => {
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
  }, [
    sku,
    name,
    barcode,
    category,
    description,
    length,
    width,
    thickness,
    surface,
    material,
    grade,
    brand,
    origin,
    oddLotThreshold,
    minStockSqm,
    maxStockSqm,
    refPrice,
    defaultSupplier,
  ]);

  const handleSave = useCallback(
    (target: 'detail' | 'packaging' | 'create-next') => {
      if (!validate()) {
        message.error(
          'Vui lòng kiểm tra lại các trường thông tin bắt buộc còn thiếu hoặc sai định dạng!',
        );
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
    },
    [validate, buildProductObject, navigate],
  );

  // Clone into another grade (A2 or A3)
  const handleCloneOtherGrade = useCallback(
    (targetGrade: TileGrade) => {
      setGrade(targetGrade);
      const prefix = brand.substring(0, 3).toUpperCase();
      const dim = length && width ? `${length}${width}` : '600600';
      setSku(`GK-${prefix}-${dim}-${targetGrade}-${Math.floor(100 + Math.random() * 900)}`);
      if (typeof refPrice === 'number') {
        const discount = targetGrade === 'A2' ? 0.85 : 0.7;
        setRefPrice(Math.round(refPrice * discount));
      }
      message.info(
        `Đã nhân bản thông số sang Loại ${targetGrade}, giá bán đã được tự động điều chỉnh theo chính sách.`,
      );
    },
    [brand, length, width, refPrice],
  );

  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(num);
  }, []);

  const minStockBudget = (Number(minStockSqm) || 0) * (Number(refPrice) || 0);
  const maxStockBudget = (Number(maxStockSqm) || 0) * (Number(refPrice) || 0);
  const boxEstimatedSqm = Math.round(sqmPerPiece * 4 * 100) / 100;
  const boxEstimatedPrice = Math.round(boxEstimatedSqm * (Number(refPrice) || 0));

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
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
                <span className="text-xs text-text-muted">
                  Khai báo danh mục gạch ốp lát toàn hệ thống
                </span>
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
            <ProductBasicInfoCard
              sku={sku}
              onSkuChange={setSku}
              onAutoGenerateSku={handleAutoGenerateSku}
              name={name}
              onNameChange={setName}
              category={category}
              onCategoryChange={setCategory}
              barcode={barcode}
              onBarcodeChange={setBarcode}
              description={description}
              onDescriptionChange={setDescription}
              errors={errors}
            />

            <ProductTechnicalSpecsCard
              length={length}
              onLengthChange={setLength}
              width={width}
              onWidthChange={setWidth}
              thickness={thickness}
              onThicknessChange={setThickness}
              surface={surface}
              onSurfaceChange={setSurface}
              material={material}
              onMaterialChange={setMaterial}
              grade={grade}
              onGradeChange={setGrade}
              brand={brand}
              onBrandChange={setBrand}
              origin={origin}
              onOriginChange={setOrigin}
              defaultSupplier={defaultSupplier}
              onDefaultSupplierChange={setDefaultSupplier}
              waterAbsorption={waterAbsorption}
              onWaterAbsorptionChange={setWaterAbsorption}
              slipResistance={slipResistance}
              onSlipResistanceChange={setSlipResistance}
              suppliers={suppliers}
              errors={errors}
              onSelectDimensionPreset={handleSelectDimensionPreset}
            />

            <ProductBatchLotPolicyCard
              sqmPerPiece={sqmPerPiece}
              length={length}
              width={width}
              oddLotThreshold={oddLotThreshold}
              onOddLotThresholdChange={setOddLotThreshold}
            />

            <ProductInventoryPriceCard
              minStockSqm={minStockSqm}
              onMinStockSqmChange={setMinStockSqm}
              maxStockSqm={maxStockSqm}
              onMaxStockSqmChange={setMaxStockSqm}
              refPrice={refPrice}
              onRefPriceChange={setRefPrice}
              errors={errors}
            />
          </div>

          {/* =====================================================================
              RIGHT COLUMN (4 SPANS) — STICKY SIDEBAR (VISUALIZER + METRICS + ACTIONS)
              ===================================================================== */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
            <ProductGeometryPreviewCard
              length={length}
              width={width}
              thickness={thickness}
              surface={surface}
              material={material}
              grade={grade}
              brand={brand}
              origin={origin}
              sqmPerPiece={sqmPerPiece}
              boxEstimatedSqm={boxEstimatedSqm}
              boxEstimatedPrice={boxEstimatedPrice}
              minStockBudget={minStockBudget}
              maxStockBudget={maxStockBudget}
              formatVND={formatVND}
            />

            <ProductCreateActionsCard
              onSave={handleSave}
              onCancelClick={() => setConfirmCancelOpen(true)}
            />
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
            <span>
              Dữ liệu bạn vừa nhập chưa được lưu. Bạn có chắc chắn muốn rời khỏi trang khai báo này?
            </span>
          </div>
        </Dialog>
      </div>
  );
};
