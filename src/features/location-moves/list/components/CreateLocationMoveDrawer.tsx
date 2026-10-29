import React, { useState } from 'react';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Card,
  Drawer,
  Form,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  message,
} from '@shared/ui';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { locationMoveStore } from '@features/location-moves/locationMoveStore';
import { ownerStore } from '@shared/lib';
import type {
  LocationMove,
  LocationMoveReason,
} from '@features/location-moves/locationMoveTypes';
import type { WarehouseLocation } from '@features/warehouses/types';

const { Text, Title } = Typography;

export interface PrefillMoveData {
  warehouseId?: string;
  fromLocationId?: string;
  fromLocationCode?: string;
  productId?: string;
  productSku?: string;
  lotNumber?: string;
  lotId?: string;
  boxes?: number;
}

export interface CreateLocationMoveDrawerProps {
  open: boolean;
  prefill?: PrefillMoveData | null;
  onClose: () => void;
  onSuccess: (newMove: LocationMove) => void;
}

interface MoveLineDraft {
  id: string;
  balanceId: string;
  productId: string;
  productSku: string;
  productName: string;
  grade: 'A1' | 'A2' | 'A3';
  sqmPerBox: number;
  piecesPerBox: number;
  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;
  fromLocationId: string;
  fromLocationCode: string;
  fromLocationName?: string;
  availableBoxes: number;
  quantityBoxes: number;
  quantitySqm: number;
  toLocationId: string;
  toLocationCode: string;
  toLocationName?: string;
  lineNotes?: string;
}

const REASONS: LocationMoveReason[] = [
  'Tối ưu lấy hàng',
  'Gom lô lẻ',
  'Dọn vị trí',
  'Cách ly hàng lỗi',
  'Khác',
];

interface CreateLocationMoveFormProps {
  prefill?: PrefillMoveData | null;
  onClose: () => void;
  onSuccess: (newMove: LocationMove) => void;
}

const CreateLocationMoveForm: React.FC<CreateLocationMoveFormProps> = ({
  prefill,
  onClose,
  onSuccess,
}) => {
  const currentUser = getCurrentUser();
  const currentRole = useCurrentRole();

  const [warehouseId, setWarehouseId] = useState<string>(() => {
    return (
      prefill?.warehouseId ||
      (currentRole === 'warehouse' && currentUser?.warehouseId
        ? currentUser.warehouseId
        : 'wh-01')
    );
  });

  const [reason, setReason] = useState<LocationMoveReason>('Tối ưu lấy hàng');
  const [assignedTo, setAssignedTo] = useState<string>('');
  const [generalNotes, setGeneralNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const [lines, setLines] = useState<MoveLineDraft[]>(() => {
    const defaultWh =
      prefill?.warehouseId ||
      (currentRole === 'warehouse' && currentUser?.warehouseId
        ? currentUser.warehouseId
        : 'wh-01');

    if (prefill) {
      const matchingBalance = inventoryStore.getBalances(defaultWh).find((b) => {
        if (prefill.lotId && b.lotId === prefill.lotId) return true;
        if (prefill.fromLocationCode && b.locationCode === prefill.fromLocationCode) {
          if (prefill.productSku && b.productSku === prefill.productSku) return true;
          return true;
        }
        if (prefill.productId && b.productId === prefill.productId) return true;
        return false;
      });

      if (matchingBalance) {
        const qty =
          prefill.boxes && prefill.boxes <= matchingBalance.boxes
            ? prefill.boxes
            : Math.min(10, matchingBalance.boxes);

        return [
          {
            id: `line-${Date.now()}`,
            balanceId: matchingBalance.id,
            productId: matchingBalance.productId,
            productSku: matchingBalance.productSku,
            productName: matchingBalance.productName,
            grade: (matchingBalance.grade as 'A1' | 'A2' | 'A3') || 'A1',
            sqmPerBox: matchingBalance.sqmPerBox,
            piecesPerBox: matchingBalance.piecesPerBox,
            lotId: matchingBalance.lotId,
            lotNumber: matchingBalance.lotNumber,
            colorTone: matchingBalance.colorTone,
            calibre: matchingBalance.calibre,
            fromLocationId: matchingBalance.locationId,
            fromLocationCode: matchingBalance.locationCode,
            fromLocationName: matchingBalance.locationName,
            availableBoxes: matchingBalance.boxes,
            quantityBoxes: qty,
            quantitySqm: Number((qty * matchingBalance.sqmPerBox).toFixed(2)),
            toLocationId: '',
            toLocationCode: '',
            lineNotes: '',
          },
        ];
      }
    }

    return [
      {
        id: `line-${Date.now()}`,
        balanceId: '',
        productId: '',
        productSku: '',
        productName: '',
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: '',
        lotNumber: '',
        colorTone: '',
        calibre: '',
        fromLocationId: '',
        fromLocationCode: '',
        availableBoxes: 0,
        quantityBoxes: 0,
        quantitySqm: 0,
        toLocationId: '',
        toLocationCode: '',
        lineNotes: '',
      },
    ];
  });

  // Available inventory balances for the selected warehouse
  const allBalances = inventoryStore
    .getBalances(warehouseId)
    .filter((b) => b.boxes > 0 && b.status === 'available');

  // Available locations for the selected warehouse
  const allLocations = ownerStore
    .getLocations()
    .filter((l) => l.warehouseId === warehouseId);

  const handleWarehouseChange = (newWhId: string) => {
    setWarehouseId(newWhId);
    setLines([
      {
        id: `line-${Date.now()}`,
        balanceId: '',
        productId: '',
        productSku: '',
        productName: '',
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: '',
        lotNumber: '',
        colorTone: '',
        calibre: '',
        fromLocationId: '',
        fromLocationCode: '',
        availableBoxes: 0,
        quantityBoxes: 0,
        quantitySqm: 0,
        toLocationId: '',
        toLocationCode: '',
        lineNotes: '',
      },
    ]);
  };

  const handleSelectBalance = (lineId: string, balanceId: string) => {
    const bal = allBalances.find((b) => b.id === balanceId);
    if (!bal) return;

    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const initialQty = Math.min(10, bal.boxes);
        return {
          ...line,
          balanceId: bal.id,
          productId: bal.productId,
          productSku: bal.productSku,
          productName: bal.productName,
          grade: (bal.grade as 'A1' | 'A2' | 'A3') || 'A1',
          sqmPerBox: bal.sqmPerBox,
          piecesPerBox: bal.piecesPerBox,
          lotId: bal.lotId,
          lotNumber: bal.lotNumber,
          colorTone: bal.colorTone,
          calibre: bal.calibre,
          fromLocationId: bal.locationId,
          fromLocationCode: bal.locationCode,
          fromLocationName: bal.locationName,
          availableBoxes: bal.boxes,
          quantityBoxes: initialQty,
          quantitySqm: Number((initialQty * bal.sqmPerBox).toFixed(2)),
          toLocationId: line.toLocationId === bal.locationId ? '' : line.toLocationId,
          toLocationCode:
            line.toLocationCode === bal.locationCode ? '' : line.toLocationCode,
        };
      }),
    );
  };

  const handleQuantityChange = (lineId: string, boxes: number) => {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        const safeBoxes = Math.max(0, boxes);
        return {
          ...line,
          quantityBoxes: safeBoxes,
          quantitySqm: Number((safeBoxes * line.sqmPerBox).toFixed(2)),
        };
      }),
    );
  };

  const handleSelectToLocation = (lineId: string, toLocId: string) => {
    const loc = allLocations.find((l) => l.id === toLocId);
    if (!loc) return;

    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) return line;
        return {
          ...line,
          toLocationId: loc.id,
          toLocationCode: loc.code,
          toLocationName: loc.zone,
        };
      }),
    );
  };

  const handleAddLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${prev.length + 1}`,
        balanceId: '',
        productId: '',
        productSku: '',
        productName: '',
        grade: 'A1',
        sqmPerBox: 1.44,
        piecesPerBox: 4,
        lotId: '',
        lotNumber: '',
        colorTone: '',
        calibre: '',
        fromLocationId: '',
        fromLocationCode: '',
        availableBoxes: 0,
        quantityBoxes: 0,
        quantitySqm: 0,
        toLocationId: '',
        toLocationCode: '',
        lineNotes: '',
      },
    ]);
  };

  const handleRemoveLine = (lineId: string) => {
    if (lines.length <= 1) {
      message.warning('Phiếu chuyển vị trí phải có ít nhất 1 dòng mặt hàng.');
      return;
    }
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const totalBoxes = lines.reduce((sum, l) => sum + (l.quantityBoxes || 0), 0);
  const totalSqm = Number(
    lines.reduce((sum, l) => sum + (l.quantitySqm || 0), 0).toFixed(2),
  );

  const validateTargetLocation = (
    line: MoveLineDraft,
    targetLoc: WarehouseLocation,
  ): { valid: boolean; reason?: string } => {
    if (
      targetLoc.id === line.fromLocationId ||
      targetLoc.code === line.fromLocationCode
    ) {
      return { valid: false, reason: 'Vị trí đích không được trùng vị trí nguồn.' };
    }
    if (targetLoc.status !== 'active') {
      return {
        valid: false,
        reason: `Vị trí đang ở trạng thái "${targetLoc.status}".`,
      };
    }
    if (targetLoc.allowMixLots === false && line.lotId) {
      const existingOtherLots = inventoryStore
        .getBalances(warehouseId)
        .filter(
          (b) =>
            (b.locationId === targetLoc.id || b.locationCode === targetLoc.code) &&
            b.boxes > 0 &&
            b.lotId !== line.lotId,
        );
      if (existingOtherLots.length > 0) {
        return {
          valid: false,
          reason: `Vị trí không cho phép trộn lô (${existingOtherLots[0].lotNumber} đang có ở đây - tránh lệch tone gạch).`,
        };
      }
    }
    return { valid: true };
  };

  const handleSubmit = () => {
    if (!warehouseId) {
      message.error('Vui lòng chọn kho thực hiện chuyển vị trí.');
      return;
    }
    if (!reason) {
      message.error('Vui lòng chọn lý do chuyển vị trí.');
      return;
    }

    if (lines.length === 0) {
      message.error('Vui lòng thêm ít nhất một dòng mặt hàng cần chuyển.');
      return;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.balanceId) {
        message.error(`Dòng ${i + 1}: Vui lòng chọn sản phẩm / lô tại vị trí nguồn.`);
        return;
      }
      if (line.quantityBoxes <= 0) {
        message.error(`Dòng ${i + 1}: Số lượng chuyển phải lớn hơn 0.`);
        return;
      }
      if (line.quantityBoxes > line.availableBoxes) {
        message.error(
          `Dòng ${i + 1}: Số lượng chuyển (${line.quantityBoxes} hộp) vượt quá tồn khả dụng tại nguồn (${line.availableBoxes} hộp).`,
        );
        return;
      }
      if (!line.toLocationId) {
        message.error(`Dòng ${i + 1}: Vui lòng chọn vị trí đích.`);
        return;
      }

      const targetLoc = allLocations.find((l) => l.id === line.toLocationId);
      if (targetLoc) {
        const valRes = validateTargetLocation(line, targetLoc);
        if (!valRes.valid) {
          message.error(`Dòng ${i + 1}: Vị trí đích không hợp lệ (${valRes.reason}).`);
          return;
        }
      }
    }

    try {
      setSubmitting(true);
      const whName =
        warehouseId === 'wh-01'
          ? 'Kho Hà Nội (Kho Tổng)'
          : warehouseId === 'wh-02'
          ? 'Kho TP.HCM (Kho CN)'
          : 'Kho Đà Nẵng (Kho CN)';

      const newMove = locationMoveStore.create({
        warehouseId,
        warehouseName: whName,
        reason,
        creator: currentUser?.name || 'Lê Văn Thắng',
        creatorRole:
          currentUser?.roleTitle ||
          (currentRole === 'owner' ? 'Chủ cửa hàng' : 'Thủ kho phụ trách'),
        assignedTo: assignedTo || currentUser?.name || 'Nguyễn Văn An',
        notes: generalNotes,
        items: lines.map((l) => ({
          productId: l.productId,
          productSku: l.productSku,
          productName: l.productName,
          grade: l.grade,
          sqmPerBox: l.sqmPerBox,
          piecesPerBox: l.piecesPerBox,
          lotId: l.lotId,
          lotNumber: l.lotNumber,
          colorTone: l.colorTone,
          calibre: l.calibre,
          fromLocationId: l.fromLocationId,
          fromLocationCode: l.fromLocationCode,
          fromLocationName: l.fromLocationName,
          toLocationId: l.toLocationId,
          toLocationCode: l.toLocationCode,
          toLocationName: l.toLocationName,
          quantityBoxes: l.quantityBoxes,
          quantitySqm: l.quantitySqm,
          notes: l.lineNotes,
        })),
      });

      message.success(`Tạo thành công phiếu chuyển vị trí ${newMove.code}!`);
      onSuccess(newMove);
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi tạo phiếu chuyển vị trí.';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className='space-y-6 pb-6'>
      {/* Info notice */}
      <Alert
        title='Quy tắc luân chuyển vị trí kệ hàng'
        description='Vị trí đích phải đang hoạt động và tuân thủ quy tắc tone gạch (vị trí cấm trộn lô chỉ nhận đúng lô đang có). Khi xác nhận hoàn tất, số dư kệ nguồn sẽ tự động chuyển sang kệ đích.'
        type='info'
        showIcon
        icon={<InfoCircleOutlined />}
        className='border-indigo-100 bg-indigo-50/60'
      />

      {/* 1. Header Information */}
      <Card
        title={<span className='text-sm font-bold text-gray-800'>1. Thông Tin Phiếu Chuyển</span>}
        className='border-gray-100 shadow-2xs'
      >
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          {/* Kho */}
          <Form.Item
            label={<span className='text-xs font-semibold text-gray-700'>Kho thực hiện *</span>}
            className='mb-2!'
          >
            <Select
              value={warehouseId}
              onChange={handleWarehouseChange}
              disabled={
                currentRole === 'warehouse' && Boolean(currentUser?.warehouseId)
              }
              options={[
                { value: 'wh-01', label: 'Kho Hà Nội (Kho Tổng)' },
                { value: 'wh-02', label: 'Kho TP.HCM (Kho CN)' },
                { value: 'wh-03', label: 'Kho Đà Nẵng (Kho CN)' },
              ]}
              className='w-full'
            />
          </Form.Item>

          {/* Lý do chuyển */}
          <Form.Item
            label={<span className='text-xs font-semibold text-gray-700'>Lý do chuyển vị trí *</span>}
            className='mb-2!'
          >
            <Select
              value={reason}
              onChange={(val) => setReason(val as LocationMoveReason)}
              options={REASONS.map((r) => ({ value: r, label: r }))}
              className='w-full'
            />
          </Form.Item>

          {/* Người nhận việc */}
          <Form.Item
            label={<span className='text-xs font-semibold text-gray-700'>Người nhận việc / xe nâng</span>}
            className='mb-2!'
          >
            <Input
              placeholder='Nhập tên nhân viên nhận lệnh di dời...'
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
            />
          </Form.Item>

          {/* Ghi chú chung */}
          <Form.Item
            label={<span className='text-xs font-semibold text-gray-700'>Ghi chú phiếu</span>}
            className='mb-2!'
          >
            <Input
              placeholder='Ghi chú chung về ca làm việc, pallet...'
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
            />
          </Form.Item>
        </div>
      </Card>

      {/* 2. Dynamic Movement Lines */}
      <div className='space-y-4'>
        <div className='flex items-center justify-between'>
          <Title level={5} className='mb-0! text-gray-800'>
            2. Danh Sách Tuyến Chuyển Hàng ({lines.length} dòng)
          </Title>
          <Button
            type='dashed'
            icon={<PlusOutlined />}
            onClick={handleAddLine}
            className='border-indigo-300! text-indigo-700! hover:border-indigo-600!'
          >
            Thêm dòng hàng
          </Button>
        </div>

        <div className='space-y-4'>
          {lines.map((line, idx) => {
            const selectedBal = allBalances.find((b) => b.id === line.balanceId);
            const targetLocation = allLocations.find((l) => l.id === line.toLocationId);
            const targetValidation = targetLocation
              ? validateTargetLocation(line, targetLocation)
              : null;

            return (
              <Card
                key={line.id}
                className='relative border border-indigo-100 bg-white shadow-2xs'
                title={
                  <div className='flex items-center justify-between text-xs'>
                    <span className='font-bold text-indigo-900'>Dòng {idx + 1}</span>
                    {lines.length > 1 && (
                      <Button
                        type='text'
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => handleRemoveLine(line.id)}
                        className='h-7! px-2!'
                      >
                        Xoá dòng
                      </Button>
                    )}
                  </div>
                }
              >
                <div className='space-y-4'>
                  {/* Select Source Balance */}
                  <div>
                    <Form.Item
                      label={
                        <span className='text-xs font-semibold text-gray-700'>
                          Sản phẩm / Lô / Vị trí nguồn *
                        </span>
                      }
                      className='mb-1!'
                    >
                      <Select
                        showSearch
                        placeholder='Chọn sản phẩm & vị trí nguồn đang có tồn...'
                        value={line.balanceId || undefined}
                        onChange={(val) => handleSelectBalance(line.id, val)}
                        filterOption={(input, option) =>
                          String(option?.label || '')
                            .toLowerCase()
                            .includes(input.toLowerCase())
                        }
                        options={allBalances.map((b) => ({
                          value: b.id,
                          label: `[${b.locationCode}] ${b.productSku} - ${b.productName} (Lô: ${b.lotNumber} | Tone: ${b.colorTone} | Tồn: ${b.boxes} hộp)`,
                        }))}
                        className='w-full'
                      />
                    </Form.Item>

                    {selectedBal && (
                      <div className='flex flex-wrap items-center gap-2 pt-1 text-xs text-gray-600'>
                        <Tag color='geekblue' className='font-medium'>
                          Vị trí nguồn: {selectedBal.locationCode}
                        </Tag>
                        <Tag color='purple'>Lô: {selectedBal.lotNumber}</Tag>
                        <Tag color='cyan'>Tone: {selectedBal.colorTone}</Tag>
                        <Tag color='blue'>Calibre: {selectedBal.calibre}</Tag>
                        <span className='font-medium text-indigo-900'>
                          Tồn khả dụng: <span className='font-bold'>{selectedBal.boxes}</span>{' '}
                          hộp (~{selectedBal.sqm} m²)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Quantity & Destination */}
                  <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                    {/* Quantity Boxes */}
                    <div>
                      <Form.Item
                        label={
                          <span className='text-xs font-semibold text-gray-700'>
                            Số lượng chuyển (hộp) *
                          </span>
                        }
                        className='mb-1!'
                      >
                        <Input
                          type='number'
                          min={1}
                          max={line.availableBoxes || 99999}
                          value={line.quantityBoxes || ''}
                          onChange={(e) =>
                            handleQuantityChange(line.id, Number(e.target.value))
                          }
                          placeholder='Nhập số hộp...'
                          className='w-full'
                        />
                      </Form.Item>
                      {line.quantityBoxes > 0 && (
                        <div className='pt-1 text-xs font-medium text-indigo-700'>
                          Quy đổi: ~{line.quantitySqm} m² ({line.sqmPerBox} m²/hộp)
                        </div>
                      )}
                      {line.quantityBoxes > line.availableBoxes && (
                        <div className='pt-1 text-xs font-semibold text-red-500'>
                          Vượt quá số lượng tồn khả dụng ({line.availableBoxes} hộp)!
                        </div>
                      )}
                    </div>

                    {/* Destination Location */}
                    <div>
                      <Form.Item
                        label={
                          <span className='text-xs font-semibold text-gray-700'>
                            Vị trí đích đến *
                          </span>
                        }
                        className='mb-1!'
                      >
                        <Select
                          showSearch
                          placeholder='Chọn vị trí kệ đích...'
                          value={line.toLocationId || undefined}
                          onChange={(val) => handleSelectToLocation(line.id, val)}
                          filterOption={(input, option) =>
                            String(option?.label || '')
                              .toLowerCase()
                              .includes(input.toLowerCase())
                          }
                          options={allLocations
                            .filter(
                              (loc) =>
                                loc.id !== line.fromLocationId &&
                                loc.code !== line.fromLocationCode,
                            )
                            .map((loc) => ({
                              value: loc.id,
                              label: `${loc.code} - ${loc.zone} (${loc.capacityPallets} pallets | ${loc.allowMixLots ? 'Cho trộn lô' : 'Không trộn lô'})`,
                            }))}
                          className='w-full'
                        />
                      </Form.Item>

                      {targetLocation && (
                        <div className='pt-1'>
                          {targetValidation && !targetValidation.valid ? (
                            <div className='flex items-center gap-1 text-xs font-medium text-red-600'>
                              <ExclamationCircleOutlined />
                              <span>{targetValidation.reason}</span>
                            </div>
                          ) : (
                            <div className='flex items-center gap-1.5 text-xs text-green-700'>
                              <CheckCircleOutlined />
                              <span>
                                Vị trí đích hợp lệ (
                                {targetLocation.allowMixLots
                                  ? 'Cho trộn lô'
                                  : 'Đảm bảo tone gạch'}
                                ).
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Line Notes */}
                  <div>
                    <Input
                      placeholder='Ghi chú dòng di dời (ví dụ: xếp tầng 2, kiểm tra vỏ hộp móp...)'
                      value={line.lineNotes || ''}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, lineNotes: e.target.value } : l,
                          ),
                        )
                      }
                      className='text-xs'
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* 3. Summary Card */}
      <Card className='border-indigo-200 bg-indigo-50/50 shadow-2xs'>
        <div className='flex items-center justify-between'>
          <div className='space-y-0.5'>
            <Text strong className='text-gray-900'>
              Tóm tắt kế hoạch di dời vị trí
            </Text>
            <div className='text-xs text-gray-600'>
              {lines.length} tuyến di chuyển • Kho:{' '}
              {warehouseId === 'wh-01'
                ? 'Kho Hà Nội'
                : warehouseId === 'wh-02'
                ? 'Kho TP.HCM'
                : 'Kho Đà Nẵng'}
            </div>
          </div>

          <div className='text-right'>
            <div className='text-lg font-bold text-indigo-950'>
              {totalBoxes.toLocaleString('vi-VN')} hộp
            </div>
            <div className='text-xs font-semibold text-indigo-700'>
              ~{totalSqm.toLocaleString('vi-VN')} m²
            </div>
          </div>
        </div>
      </Card>

      {/* Drawer Action Buttons Footer */}
      <div className='flex items-center justify-between border-t border-gray-100 pt-4'>
        <div className='text-xs text-gray-500'>
          Tổng cộng: <span className='font-bold text-indigo-900'>{totalBoxes} hộp</span> (~
          <span className='font-semibold text-indigo-700'>{totalSqm} m²</span>)
        </div>
        <Space>
          <Button onClick={onClose} disabled={submitting}>
            Huỷ
          </Button>
          <Button
            type='primary'
            loading={submitting}
            onClick={handleSubmit}
            className='border-[#11025e]! bg-[#11025e]! text-white hover:bg-[#1c0880]!'
          >
            Tạo phiếu chuyển vị trí
          </Button>
        </Space>
      </div>
    </div>
  );
};

export const CreateLocationMoveDrawer: React.FC<CreateLocationMoveDrawerProps> = ({
  open,
  prefill,
  onClose,
  onSuccess,
}) => {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={760}
      title={
        <div className='flex items-center gap-2'>
          <PlusOutlined className='text-indigo-700' />
          <span className='font-bold text-gray-900'>
            Tạo Phiếu Chuyển Vị Trí Trong Kho (UC-57)
          </span>
        </div>
      }
      destroyOnClose
    >
      {open ? (
        <CreateLocationMoveForm
          key={
            prefill
              ? `${prefill.fromLocationId || ''}-${prefill.productId || ''}-${prefill.lotId || ''}`
              : 'clean-form'
          }
          prefill={prefill}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      ) : null}
    </Drawer>
  );
};


