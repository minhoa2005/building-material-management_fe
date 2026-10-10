import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, message } from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type { PackagingLevel, TileProductDetail } from '@features/owner/ownerTypes';
import {
  PackagingCancelDialog,
  PackagingHeader,
  PackagingSimulationCard,
  PackagingTableCard,
} from './components/packaging';

export const ProductPackagingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // Role detection
  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('tile_erp_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const userRole = currentUser?.role || 'owner';
  const isAuthorized = userRole === 'owner' || userRole === 'admin';

  const [product] = useState<TileProductDetail | undefined>(() => {
    return id ? ownerStore.getProductById(id) : undefined;
  });

  const [levels, setLevels] = useState<PackagingLevel[]>(() => {
    return product?.packaging ? JSON.parse(JSON.stringify(product.packaging)) : [];
  });

  const [hasChanges, setHasChanges] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  // Dynamic simulation calculator state
  const [testSqmInput, setTestSqmInput] = useState<number>(85);

  const sqmPerPiece = product?.sqmPerPiece || 0.36;

  // Update a field in a packaging row
  const updateRow = useCallback(
    (
      index: number,
      field: keyof PackagingLevel,
      value: string | number | boolean | undefined,
    ) => {
      setLevels((prev) => {
        const copy = [...prev];
        const row = { ...copy[index], [field]: value };

        if (field === 'factor') {
          const factorNum = Number(value) || 1;
          row.sqm = Math.round(factorNum * sqmPerPiece * 1000) / 1000;
        }

        copy[index] = row;
        return copy;
      });
      setHasChanges(true);
    },
    [sqmPerPiece],
  );

  // Box and Pallet levels
  const boxLevel = useMemo(
    () => levels.find((l) => l.name.toLowerCase().includes('hộp') || l.isDefaultExport),
    [levels],
  );

  const palletLevel = useMemo(
    () => levels.find((l) => l.name.toLowerCase().includes('pallet')),
    [levels],
  );

  // Multi-unit simulation calculation hook
  const simulationResults = useMemo(() => {
    const reqSqm = Number(testSqmInput) || 0;
    const boxSqm = boxLevel?.sqm || 1.44;
    const boxWeight = boxLevel?.weightKg || 28;
    const palletBoxes =
      palletLevel && boxLevel && boxLevel.factor > 0
        ? Math.floor(palletLevel.factor / boxLevel.factor)
        : 40;

    const requiredBoxes = boxSqm > 0 ? Math.ceil(reqSqm / boxSqm) : 0;
    const actualExportSqm = Math.round(requiredBoxes * boxSqm * 100) / 100;
    const extraSqm = Math.round((actualExportSqm - reqSqm) * 100) / 100;
    const totalWeightKg = requiredBoxes * boxWeight;
    const totalWeightTons = Math.round((totalWeightKg / 1000) * 100) / 100;

    const fullPallets = palletBoxes > 0 ? Math.floor(requiredBoxes / palletBoxes) : 0;
    const oddBoxes = palletBoxes > 0 ? requiredBoxes % palletBoxes : requiredBoxes;

    return {
      reqSqm,
      requiredBoxes,
      actualExportSqm,
      extraSqm,
      totalWeightKg,
      totalWeightTons,
      fullPallets,
      oddBoxes,
    };
  }, [testSqmInput, boxLevel, palletLevel]);

  // Set default import radio
  const setDefaultImport = useCallback((index: number) => {
    setLevels((prev) =>
      prev.map((r, i) => ({
        ...r,
        isDefaultImport: i === index,
      })),
    );
    setHasChanges(true);
  }, []);

  // Set default export radio
  const setDefaultExport = useCallback((index: number) => {
    setLevels((prev) =>
      prev.map((r, i) => ({
        ...r,
        isDefaultExport: i === index,
      })),
    );
    setHasChanges(true);
  }, []);

  // Add new packaging level
  const handleAddRow = useCallback(() => {
    const newRow: PackagingLevel = {
      id: `pkg-${Date.now()}`,
      name: 'Thùng gỗ',
      factor: 384,
      sqm: Math.round(384 * sqmPerPiece * 1000) / 1000,
      isDefaultImport: false,
      isDefaultExport: false,
      weightKg: 2500,
    };
    setLevels((prev) => [...prev, newRow]);
    setHasChanges(true);
  }, [sqmPerPiece]);

  // Remove row (not allowed for base unit row 0)
  const handleRemoveRow = useCallback((index: number) => {
    if (index === 0) {
      message.error('Đơn vị cơ bản (Viên) là cấp nhỏ nhất, không thể xoá!');
      return;
    }
    setLevels((prev) => prev.filter((_, i) => i !== index));
    setHasChanges(true);
  }, []);

  // Validate rules
  const validate = useCallback((): boolean => {
    const boxRow = levels.find((l) => l.name.toLowerCase().includes('hộp') || l.isDefaultExport);
    if (!boxRow) {
      message.error(
        'Phải có cấp đóng gói Hộp và chọn làm đơn vị xuất mặc định (gạch xuất nguyên hộp)!',
      );
      return false;
    }

    if (!boxRow.weightKg || boxRow.weightKg <= 0) {
      message.error(
        'Cấp Hộp bắt buộc phải nhập trọng lượng (kg) để tính tải trọng vị trí và tải xe!',
      );
      return false;
    }

    const hasExport = levels.some((l) => l.isDefaultExport);
    if (!hasExport) {
      message.error('Vui lòng chọn 1 đơn vị xuất mặc định!');
      return false;
    }

    // Check pallet divisible by box
    const palletRow = levels.find((l) => l.name.toLowerCase().includes('pallet'));
    if (palletRow && boxRow && boxRow.factor > 0) {
      if (palletRow.factor % boxRow.factor !== 0) {
        message.warning(
          'Cảnh báo: Pallet không chứa số lượng Hộp nguyên! Kiểm tra lại hệ số quy đổi.',
        );
      }
    }

    return true;
  }, [levels]);

  const handleSave = useCallback(() => {
    if (!product) return;
    if (!validate()) return;

    ownerStore.updatePackaging(product.id, levels);
    setHasChanges(false);
    message.success('Đã lưu cấu hình quy cách đóng gói thành công!');
    navigate(`/products/${product.id}`);
  }, [product, validate, levels, navigate]);

  // Preview string
  const previewText = useMemo(() => {
    const previewParts = [];
    if (boxLevel) {
      previewParts.push(`1 ${boxLevel.name} = ${boxLevel.factor} Viên = ${boxLevel.sqm} m²`);
    }
    if (palletLevel && boxLevel && boxLevel.factor > 0) {
      const boxesInPallet = Math.floor(palletLevel.factor / boxLevel.factor);
      previewParts.push(`1 ${palletLevel.name} = ${boxesInPallet} Hộp = ${palletLevel.sqm} m²`);
    }
    return previewParts.join(' &bull; ');
  }, [boxLevel, palletLevel]);

  // Permission Guard
  if (!isAuthorized) {
    return (
      <div className="w-full p-12 text-center">
        <h2 className="text-lg font-bold text-status-error mb-2">403 - Không có quyền truy cập</h2>
        <p className="text-xs text-text-muted mb-4">
          Chỉ Ban điều hành hoặc Quản trị viên mới được cấu hình quy cách đóng gói sản phẩm.
        </p>
        <Button variant="primary" onClick={() => navigate('/products')}>
          Về danh sách sản phẩm
        </Button>
      </div>
    );
  }

  // If product not found
  if (!product) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-bold text-text-main mb-2">Không tìm thấy sản phẩm</h2>
        <Button variant="primary" onClick={() => navigate('/products')}>
          Về danh sách sản phẩm
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
        {/* Top Header */}
        <PackagingHeader
          product={product}
          hasChanges={hasChanges}
          onBack={() =>
            hasChanges ? setConfirmCancelOpen(true) : navigate(`/products/${product.id}`)
          }
          onSave={handleSave}
        />

        {/* Bảng cấu hình cấp đóng gói */}
        <PackagingTableCard
          product={product}
          levels={levels}
          onUpdateRow={updateRow}
          onSetDefaultImport={setDefaultImport}
          onSetDefaultExport={setDefaultExport}
          onAddRow={handleAddRow}
          onRemoveRow={handleRemoveRow}
          previewText={previewText}
        />

        {/* DYNAMIC CONVERSION SIMULATION & TRUCK PAYLOAD CALCULATOR */}
        <PackagingSimulationCard
          testSqmInput={testSqmInput}
          onTestSqmInputChange={setTestSqmInput}
          boxLevel={boxLevel}
          simulationResults={simulationResults}
        />

        {/* Confirmation Dialog on Cancel */}
        <PackagingCancelDialog
          open={confirmCancelOpen}
          onClose={() => setConfirmCancelOpen(false)}
          onConfirm={() => navigate(`/products/${product.id}`)}
        />
      </div>
  );
};
