import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeftOutlined,
  CalculatorOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  SaveOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import { Button, Card, Dialog, Input, message, Radio, Table, type ColumnsType } from '@shared/ui';
import { ownerStore } from '@features/owner/ownerStore';
import type { PackagingLevel, TileProductDetail } from '@features/owner/ownerTypes';

export const ProductPackagingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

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

  // Update a field in a packaging row
  const updateRow = (index: number, field: keyof PackagingLevel, value: string | number | boolean | undefined) => {
    setLevels((prev) => {
      const copy = [...prev];
      const row = { ...copy[index], [field]: value };

      if (field === 'factor') {
        const factorNum = Number(value) || 1;
        row.sqm = Math.round(factorNum * (product?.sqmPerPiece || 0.36) * 1000) / 1000;
      }

      copy[index] = row;
      return copy;
    });
    setHasChanges(true);
  };

  // Box and Pallet levels
  const boxLevel = levels.find((l) => l.name.toLowerCase().includes('hộp') || l.isDefaultExport);
  const palletLevel = levels.find((l) => l.name.toLowerCase().includes('pallet'));

  // Multi-unit simulation calculation hook (Must be called before any early return)
  const simulationResults = useMemo(() => {
    const reqSqm = Number(testSqmInput) || 0;
    const boxSqm = boxLevel?.sqm || 1.44;
    const boxWeight = boxLevel?.weightKg || 28;
    const palletBoxes = palletLevel && boxLevel && boxLevel.factor > 0 ? Math.floor(palletLevel.factor / boxLevel.factor) : 40;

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

  const sqmPerPiece = product.sqmPerPiece || 0.36;

  // Set default import radio
  const setDefaultImport = (index: number) => {
    setLevels((prev) =>
      prev.map((r, i) => ({
        ...r,
        isDefaultImport: i === index,
      })),
    );
    setHasChanges(true);
  };

  // Set default export radio
  const setDefaultExport = (index: number) => {
    setLevels((prev) =>
      prev.map((r, i) => ({
        ...r,
        isDefaultExport: i === index,
      })),
    );
    setHasChanges(true);
  };

  // Add new packaging level
  const handleAddRow = () => {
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
  };

  // Remove row (not allowed for base unit row 0)
  const handleRemoveRow = (index: number) => {
    if (index === 0) {
      message.error('Đơn vị cơ bản (Viên) là cấp nhỏ nhất, không thể xoá!');
      return;
    }
    setLevels((prev) => prev.filter((_, i) => i !== index));
    setHasChanges(true);
  };

  // Validate rules
  const validate = (): boolean => {
    const boxRow = levels.find((l) => l.name.toLowerCase().includes('hộp') || l.isDefaultExport);
    if (!boxRow) {
      message.error('Phải có cấp đóng gói Hộp và chọn làm đơn vị xuất mặc định (gạch xuất nguyên hộp)!');
      return false;
    }

    if (!boxRow.weightKg || boxRow.weightKg <= 0) {
      message.error('Cấp Hộp bắt buộc phải nhập trọng lượng (kg) để tính tải trọng vị trí và tải xe!');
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
        message.warning('Cảnh báo: Pallet không chứa số lượng Hộp nguyên! Kiểm tra lại hệ số quy đổi.');
      }
    }

    return true;
  };

  const handleSave = () => {
    if (!validate()) return;

    ownerStore.updatePackaging(product.id, levels);
    setHasChanges(false);
    message.success('Đã lưu cấu hình quy cách đóng gói thành công!');
    navigate(`/products/${product.id}`);
  };

  // Preview string
  const previewParts = [];
  if (boxLevel) {
    previewParts.push(`1 ${boxLevel.name} = ${boxLevel.factor} Viên = ${boxLevel.sqm} m²`);
  }
  if (palletLevel && boxLevel && boxLevel.factor > 0) {
    const boxesInPallet = Math.floor(palletLevel.factor / boxLevel.factor);
    previewParts.push(`1 ${palletLevel.name} = ${boxesInPallet} Hộp = ${palletLevel.sqm} m²`);
  }
  const previewText = previewParts.join(' &bull; ');

  const packagingColumns: ColumnsType<PackagingLevel> = [
    {
      title: 'Tên Đơn Vị',
      key: 'name',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="font-bold text-brand">Viên (Cơ bản)</span>
        ) : (
          <Input
            value={row.name}
            onChange={(e) => updateRow(index, 'name', e.target.value)}
            className="w-28"
          />
        );
      },
    },
    {
      title: 'Quy Đổi Về Viên',
      key: 'factor',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="font-mono font-bold text-text-muted">1</span>
        ) : (
          <Input
            type="number"
            value={row.factor}
            onChange={(e) => updateRow(index, 'factor', Number(e.target.value))}
            className="w-24 font-mono font-bold"
          />
        );
      },
    },
    {
      title: 'm²/Đơn Vị (Tự tính)',
      key: 'sqm',
      render: (_, row) => (
        <span className="font-mono font-bold text-brand">{row.sqm} m²</span>
      ),
    },
    {
      title: 'ĐV Nhập Mặc Định',
      key: 'isDefaultImport',
      align: 'center',
      render: (_, row, index) => (
        <Radio
          checked={row.isDefaultImport}
          onChange={() => setDefaultImport(index)}
        />
      ),
    },
    {
      title: 'ĐV Xuất Mặc Định',
      key: 'isDefaultExport',
      align: 'center',
      render: (_, row, index) => (
        <Radio
          checked={row.isDefaultExport}
          onChange={() => setDefaultExport(index)}
        />
      ),
    },
    {
      title: 'Trọng Lượng (kg)',
      key: 'weightKg',
      render: (_, row, index) => {
        const isBase = index === 0;
        return isBase ? (
          <span className="text-text-muted">—</span>
        ) : (
          <Input
            type="number"
            value={row.weightKg || ''}
            onChange={(e) => updateRow(index, 'weightKg', Number(e.target.value))}
            placeholder={row.name === 'Hộp' ? 'Bắt buộc (kg)' : 'kg'}
            className="w-24"
          />
        );
      },
    },
    {
      title: 'Xoá',
      key: 'action',
      align: 'center',
      render: (_, _row, index) => {
        const isBase = index === 0;
        if (isBase) return null;
        return (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRemoveRow(index)}
            className="text-status-error hover:bg-status-error/10 !h-7 !w-7 !p-0"
            leftIcon={<DeleteOutlined />}
            aria-label="Xoá cấp đóng gói"
          />
        );
      },
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Top Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border-divider/60 pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => (hasChanges ? setConfirmCancelOpen(true) : navigate(`/products/${product.id}`))}
            leftIcon={<ArrowLeftOutlined />}
          >
            Quay lại chi tiết
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-brand">
                Quy cách đóng gói
              </span>
              <span className="text-xs text-text-muted">SKU: {product.sku}</span>
            </div>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
              Cấu Hình Quy Cách Đóng Gói &amp; Quy Đổi
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => (hasChanges ? setConfirmCancelOpen(true) : navigate(`/products/${product.id}`))}
          >
            Huỷ bỏ
          </Button>
          <Button
            variant="primary"
            disabled={!hasChanges}
            leftIcon={<SaveOutlined />}
            onClick={handleSave}
          >
            Lưu quy cách đóng gói
          </Button>
        </div>
      </div>

      {/* Thông tin tham chiếu m²/viên */}
      <Card className="border-border-divider bg-bg-neutral-pill/50">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs">
          <div>
            <p className="font-bold text-text-main text-sm">{product.name}</p>
            <p className="text-text-muted mt-0.5">
              Kích thước: {product.dimensions.length}×{product.dimensions.width} mm &bull; Hệ số gốc:{' '}
              <strong className="text-brand">{sqmPerPiece} m²/viên</strong>
            </p>
          </div>
          <div className="bg-white p-2.5 rounded-lg border border-border-divider text-right">
            <span className="text-text-muted block text-[11px]">Đơn vị xuất kho bắt buộc với gạch:</span>
            <span className="font-bold text-brand">HỘP (Xuất nguyên hộp 100%)</span>
          </div>
        </div>
      </Card>

      {/* Bảng cấu hình cấp đóng gói */}
      <Card className="border-border-divider">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-main flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-brand" />
            Bảng Cấp Đóng Gói (Đơn Vị Tính &amp; Hệ Số Quy Đổi Về Viên)
          </h2>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<PlusOutlined />}
            onClick={handleAddRow}
          >
            + Thêm cấp đóng gói
          </Button>
        </div>

        <Table<PackagingLevel>
          columns={packagingColumns}
          dataSource={levels}
          rowKey="id"
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
        />

        {/* Khối xem trước tỉ lệ quy đổi */}
        <div className="mt-4 rounded-lg bg-bg-neutral-pill p-3 border border-border-divider flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <CheckCircleOutlined className="text-brand text-sm" />
            <span className="font-semibold text-text-main">Xem trước tỉ lệ cấp:</span>
            <span
              className="text-brand font-medium"
              dangerouslySetInnerHTML={{ __html: previewText || 'Chưa đủ thông số đóng gói' }}
            />
          </div>
          <span className="text-[11px] text-text-muted">
            Kho chỉ xuất nguyên Hộp để đảm bảo đồng nhất tone và tránh vỡ nứt
          </span>
        </div>
      </Card>

      {/* DYNAMIC CONVERSION SIMULATION & TRUCK PAYLOAD CALCULATOR */}
      <Card className="border-border-divider">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-main mb-4 flex items-center gap-2">
          <CalculatorOutlined className="text-brand" />
          Mô Phỏng Thực Tế: Quy Đổi Số Lượng Đặt Hàng &amp; Tải Trọng Vận Chuyển
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Input column */}
          <div className="p-4 rounded-xl border border-border-divider bg-bg-neutral-pill space-y-3">
            <div>
              <label className="block text-xs font-semibold text-text-main mb-1">
                Nhập diện tích khách cần lát (m²):
              </label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={testSqmInput}
                  onChange={(e) => setTestSqmInput(Number(e.target.value))}
                  className="font-mono text-base font-bold"
                />
                <span className="flex items-center text-xs font-bold text-brand">m²</span>
              </div>
            </div>

            <div className="text-[11px] text-text-muted space-y-1 pt-2 border-t border-border-divider">
              <div>&bull; 1 Hộp = <strong>{boxLevel?.sqm || 1.44} m²</strong> ({boxLevel?.factor || 4} viên)</div>
              <div>&bull; Trọng lượng 1 hộp = <strong>{boxLevel?.weightKg || 28} kg</strong></div>
            </div>
          </div>

          {/* Realtime Output Conversion column */}
          <div className="p-4 rounded-xl border border-border-divider bg-white space-y-2 text-xs">
            <div className="text-[11px] font-bold text-text-muted uppercase">
              Kết quả xuất kho tự động (Nguyên Hộp):
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="p-2 rounded bg-bg-neutral-pill border border-border-divider">
                <span className="text-[11px] text-text-muted block">Số hộp kho cần xuất:</span>
                <span className="text-base font-black text-brand font-mono">
                  {simulationResults.requiredBoxes} hộp
                </span>
              </div>
              <div className="p-2 rounded bg-bg-neutral-pill border border-border-divider">
                <span className="text-[11px] text-text-muted block">Diện tích thực xuất:</span>
                <span className="text-base font-black text-brand font-mono">
                  {simulationResults.actualExportSqm} m²
                </span>
              </div>
            </div>

            <div className="text-[11px] text-text-secondary pt-1">
              Dư <strong>{simulationResults.extraSqm} m²</strong> gạch (kho xuất nguyên hộp để dự phòng cắt chân tường).
            </div>

            <div className="pt-2 border-t border-border-divider text-[11px] flex justify-between">
              <span>Đóng gói vận chuyển:</span>
              <strong className="text-text-main font-mono">
                {simulationResults.fullPallets} Pallet + {simulationResults.oddBoxes} Hộp lẻ
              </strong>
            </div>

            <div className="text-[11px] flex justify-between">
              <span>Tổng khối lượng gạch:</span>
              <strong className="text-text-main font-mono">
                {simulationResults.totalWeightKg.toLocaleString()} kg ({simulationResults.totalWeightTons} tấn)
              </strong>
            </div>
          </div>

          {/* Truck Payload Check column */}
          <div className="p-4 rounded-xl border border-border-divider bg-white space-y-2.5 text-xs">
            <div className="text-[11px] font-bold text-text-muted uppercase flex items-center gap-1.5">
              <TruckOutlined className="text-brand" />
              Khả năng tải trọng của phương tiện:
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
                <span>Xe tải 1.25 tấn:</span>
                {simulationResults.totalWeightTons <= 1.25 ? (
                  <span className="text-status-success font-bold">Vừa tải</span>
                ) : (
                  <span className="text-status-error font-bold">Quá tải ({simulationResults.totalWeightTons}T &gt; 1.25T)</span>
                )}
              </div>

              <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
                <span>Xe tải 2.5 tấn:</span>
                {simulationResults.totalWeightTons <= 2.5 ? (
                  <span className="text-status-success font-bold">
                    Vừa tải ({Math.round((simulationResults.totalWeightTons / 2.5) * 100)}% tải)
                  </span>
                ) : (
                  <span className="text-status-error font-bold">Quá tải</span>
                )}
              </div>

              <div className="flex items-center justify-between p-1.5 rounded bg-bg-neutral-pill">
                <span>Xe tải 5.0 tấn:</span>
                <span className="text-status-success font-bold">
                  Vừa tải ({Math.round((simulationResults.totalWeightTons / 5.0) * 100)}% tải)
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Confirmation Dialog on Cancel */}
      <Dialog
        open={confirmCancelOpen}
        onClose={() => setConfirmCancelOpen(false)}
        title="Xác nhận huỷ thay đổi"
        width={400}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setConfirmCancelOpen(false)}>
              Tiếp tục sửa
            </Button>
            <Button variant="danger" onClick={() => navigate(`/products/${product.id}`)}>
              Rời đi không lưu
            </Button>
          </div>
        }
      >
        <div className="py-2 text-xs text-text-secondary flex items-start gap-2">
          <InfoCircleOutlined className="text-brand text-sm mt-0.5" />
          <span>Bạn có thay đổi chưa lưu trên bảng quy cách đóng gói. Bạn có chắc muốn rời đi?</span>
        </div>
      </Dialog>
    </div>
  );
};
