import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '@shared/hooks';
import { message } from '@shared/ui';

import { inventoryStore } from '@features/inventory/inventoryStore';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';
import type {
  AllocatedLotItem,
  IssueRequest,
  IssueRequestLineItem,
} from '@features/issue-requests/issueRequestTypes';

export function useIssueRequestPicking(requestId?: string) {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const [reloadKey, setReloadKey] = useState(0);

  const request: IssueRequest | null = useMemo(() => {
    if (!requestId) return null;
    return issueRequestStore.getIssueRequestById(requestId) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, reloadKey]);

  const [editedLines, setEditedLines] = useState<IssueRequestLineItem[] | null>(null);

  const lines: IssueRequestLineItem[] = useMemo(() => {
    if (editedLines !== null) return editedLines;
    return request?.items ? (JSON.parse(JSON.stringify(request.items)) as IssueRequestLineItem[]) : [];
  }, [editedLines, request]);

  const setLines = useCallback(
    (updater: React.SetStateAction<IssueRequestLineItem[]>) => {
      setEditedLines((prev) => {
        const current =
          prev !== null
            ? prev
            : request?.items
              ? JSON.parse(JSON.stringify(request.items))
              : [];
        if (typeof updater === 'function') {
          return updater(current);
        }
        return updater;
      });
    },
    [request],
  );

  const [pickerNameInput, setPickerNameInput] = useState<string | null>(null);
  const pickerName = useMemo(() => {
    if (pickerNameInput !== null) return pickerNameInput;
    return (
      request?.pickerName ||
      (currentUser?.name ? `${currentUser.name} (Thủ kho)` : 'Thủ kho phụ trách')
    );
  }, [pickerNameInput, request, currentUser]);

  const setPickerName = useCallback((val: string) => {
    setPickerNameInput(val);
  }, []);

  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isConfirmDispatchModalOpen, setIsConfirmDispatchModalOpen] = useState(false);
  const [isDeliveryConfirmModalOpen, setIsDeliveryConfirmModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printType, setPrintType] = useState<'picking' | 'dispatch'>('picking');
  const [deliveryPhoto, setDeliveryPhoto] = useState<string>('');

  const loadRequest = useCallback(() => {
    setReloadKey((k) => k + 1);
    setEditedLines(null);
    setPickerNameInput(null);
  }, []);

  // Auto-suggest lots for a single line item
  const autoSuggestLotsForLine = useCallback(
    (line: IssueRequestLineItem): IssueRequestLineItem => {
      if (!request) return line;

      const availableLots = inventoryStore.getAvailableLotsForProduct(
        line.productSku,
        request.warehouseName,
      );

      const requiredBoxes = line.issueQtyBoxes;
      let newAllocations: AllocatedLotItem[] = [];

      // 1. Specified lot from Sales (bắt buộc dùng)
      if (line.assignedLotNumber || line.assignedLotId) {
        const matchingLot = availableLots.find(
          (l) =>
            l.lotNumber === line.assignedLotNumber ||
            l.lotId === line.assignedLotId,
        );

        if (matchingLot) {
          if (matchingLot.boxes >= requiredBoxes) {
            newAllocations = [
              {
                lotId: matchingLot.lotId,
                lotNumber: matchingLot.lotNumber,
                tone: matchingLot.colorTone,
                calibre: matchingLot.calibre,
                nominalSize: matchingLot.nominalSize,
                locationCode: matchingLot.locationCode,
                availableBoxes: matchingLot.boxes,
                boxes: requiredBoxes,
                actualPickedBoxes: requiredBoxes,
              },
            ];
          } else if (line.acceptMultiLot) {
            // Take all available in specified lot, then find other lots
            newAllocations.push({
              lotId: matchingLot.lotId,
              lotNumber: matchingLot.lotNumber,
              tone: matchingLot.colorTone,
              calibre: matchingLot.calibre,
              nominalSize: matchingLot.nominalSize,
              locationCode: matchingLot.locationCode,
              availableBoxes: matchingLot.boxes,
              boxes: matchingLot.boxes,
              actualPickedBoxes: matchingLot.boxes,
            });

            let remainingBoxes = requiredBoxes - matchingLot.boxes;
            const otherLots = availableLots
              .filter((l) => l.lotNumber !== matchingLot.lotNumber)
              .sort((a, b) => b.boxes - a.boxes);

            for (const other of otherLots) {
              if (remainingBoxes <= 0) break;
              const allocateBoxes = Math.min(other.boxes, remainingBoxes);
              newAllocations.push({
                lotId: other.lotId,
                lotNumber: other.lotNumber,
                tone: other.colorTone,
                calibre: other.calibre,
                nominalSize: other.nominalSize,
                locationCode: other.locationCode,
                availableBoxes: other.boxes,
                boxes: allocateBoxes,
                actualPickedBoxes: allocateBoxes,
              });
              remainingBoxes -= allocateBoxes;
            }
          } else {
            // Cannot combine lots
            newAllocations = [
              {
                lotId: matchingLot.lotId,
                lotNumber: matchingLot.lotNumber,
                tone: matchingLot.colorTone,
                calibre: matchingLot.calibre,
                nominalSize: matchingLot.nominalSize,
                locationCode: matchingLot.locationCode,
                availableBoxes: matchingLot.boxes,
                boxes: matchingLot.boxes,
                actualPickedBoxes: matchingLot.boxes,
              },
            ];
          }
        }
      } else {
        // 2. Không có lô chỉ định: Tìm lô NHỎ NHẤT mà đủ một mình
        const singleLotsEnough = availableLots
          .filter((l) => l.boxes >= requiredBoxes)
          .sort((a, b) => a.boxes - b.boxes); // sort ascending by boxes

        if (singleLotsEnough.length > 0) {
          const bestLot = singleLotsEnough[0];
          newAllocations = [
            {
              lotId: bestLot.lotId,
              lotNumber: bestLot.lotNumber,
              tone: bestLot.colorTone,
              calibre: bestLot.calibre,
              nominalSize: bestLot.nominalSize,
              locationCode: bestLot.locationCode,
              availableBoxes: bestLot.boxes,
              boxes: requiredBoxes,
              actualPickedBoxes: requiredBoxes,
            },
          ];
        } else if (line.acceptMultiLot) {
          // 3. Ghép nhiều lô khi cho phép
          let remainingBoxes = requiredBoxes;
          const sortedLots = [...availableLots].sort((a, b) => b.boxes - a.boxes);

          for (const lot of sortedLots) {
            if (remainingBoxes <= 0) break;
            const allocateBoxes = Math.min(lot.boxes, remainingBoxes);
            newAllocations.push({
              lotId: lot.lotId,
              lotNumber: lot.lotNumber,
              tone: lot.colorTone,
              calibre: lot.calibre,
              nominalSize: lot.nominalSize,
              locationCode: lot.locationCode,
              availableBoxes: lot.boxes,
              boxes: allocateBoxes,
              actualPickedBoxes: allocateBoxes,
            });
            remainingBoxes -= allocateBoxes;
          }
        }
      }

      const totalAssigned = newAllocations.reduce((sum, item) => sum + item.boxes, 0);
      const totalPicked = newAllocations.reduce(
        (sum, item) => sum + (item.actualPickedBoxes ?? item.boxes),
        0,
      );

      return {
        ...line,
        allocatedLots: newAllocations,
        actualPickedBoxes: totalPicked,
        differenceBoxes: totalPicked - line.issueQtyBoxes,
        discrepancyReason:
          totalAssigned < line.issueQtyBoxes && !line.acceptMultiLot
            ? 'Thiếu hàng tại vị trí'
            : undefined,
        discrepancyNote:
          totalAssigned < line.issueQtyBoxes && !line.acceptMultiLot
            ? 'Không đủ tồn cùng lô một mình, cần Trả về Sales'
            : undefined,
      };
    },
    [request],
  );

  // Auto suggest for all lines
  const handleAutoSuggestAll = useCallback(() => {
    setLines((prevLines) => prevLines.map((line) => autoSuggestLotsForLine(line)));
    message.success(
      'Đã tự động gợi ý phân bổ lô theo quy tắc ưu tiên tối ưu cho tất cả các dòng.',
    );
  }, [autoSuggestLotsForLine, setLines]);

  // Auto suggest for one line
  const handleAutoSuggestLine = useCallback(
    (lineId: string) => {
      setLines((prevLines) =>
        prevLines.map((line) =>
          line.id === lineId ? autoSuggestLotsForLine(line) : line,
        ),
      );
      message.info('Đã tự động tính toán phân bổ lô tối ưu cho dòng sản phẩm này.');
    },
    [autoSuggestLotsForLine, setLines],
  );

  // Add allocation row to a line
  const handleAddAllocationRow = useCallback(
    (lineId: string) => {
      if (!request) return;
      setLines((prevLines) =>
        prevLines.map((line) => {
          if (line.id !== lineId) return line;
          const availableLots = inventoryStore.getAvailableLotsForProduct(
            line.productSku,
            request.warehouseName,
          );
          const currentLots = line.allocatedLots || [];
          const existingLotNumbers = new Set(currentLots.map((l) => l.lotNumber));
          const nextLot = availableLots.find((l) => !existingLotNumbers.has(l.lotNumber));

          if (!nextLot) {
            message.warning('Không còn lô hàng khả dụng nào khác cho sản phẩm này trong kho.');
            return line;
          }

          const currentTotal = currentLots.reduce((acc, curr) => acc + curr.boxes, 0);
          const remainingNeeded = Math.max(0, line.issueQtyBoxes - currentTotal);
          const initialBoxes = Math.min(nextLot.boxes, remainingNeeded || 1);

          const newAllocated: AllocatedLotItem = {
            lotId: nextLot.lotId,
            lotNumber: nextLot.lotNumber,
            tone: nextLot.colorTone,
            calibre: nextLot.calibre,
            nominalSize: nextLot.nominalSize,
            locationCode: nextLot.locationCode,
            availableBoxes: nextLot.boxes,
            boxes: initialBoxes,
            actualPickedBoxes: initialBoxes,
          };

          const updatedAllocated = [...currentLots, newAllocated];
          const totalPicked = updatedAllocated.reduce(
            (sum, item) => sum + (item.actualPickedBoxes ?? item.boxes),
            0,
          );

          return {
            ...line,
            allocatedLots: updatedAllocated,
            actualPickedBoxes: totalPicked,
            differenceBoxes: totalPicked - line.issueQtyBoxes,
          };
        }),
      );
    },
    [request, setLines],
  );

  // Remove allocation row
  const handleRemoveAllocationRow = useCallback(
    (lineId: string, lotIndex: number) => {
      setLines((prevLines) =>
        prevLines.map((line) => {
          if (line.id !== lineId) return line;
          const currentLots = line.allocatedLots || [];
          const updatedAllocated = currentLots.filter((_, idx) => idx !== lotIndex);
          const totalPicked = updatedAllocated.reduce(
            (sum, item) => sum + (item.actualPickedBoxes ?? item.boxes),
            0,
          );
          return {
            ...line,
            allocatedLots: updatedAllocated,
            actualPickedBoxes: totalPicked,
            differenceBoxes: totalPicked - line.issueQtyBoxes,
          };
        }),
      );
    },
    [setLines],
  );

  // Update allocation field
  const handleUpdateAllocationField = useCallback(
    (
      lineId: string,
      lotIndex: number,
      field: keyof AllocatedLotItem,
      value: unknown,
    ) => {
      if (!request) return;
      setLines((prevLines) =>
        prevLines.map((line) => {
          if (line.id !== lineId) return line;
          const currentLots = [...(line.allocatedLots || [])];
          if (!currentLots[lotIndex]) return line;

          let updatedLot = { ...currentLots[lotIndex], [field]: value };

          // If lot changed, update specifications and available boxes
          if (field === 'lotNumber') {
            const availableLots = inventoryStore.getAvailableLotsForProduct(
              line.productSku,
              request.warehouseName,
            );
            const found = availableLots.find((l) => l.lotNumber === value);
            if (found) {
              updatedLot = {
                ...updatedLot,
                lotId: found.lotId,
                lotNumber: found.lotNumber,
                tone: found.colorTone,
                calibre: found.calibre,
                nominalSize: found.nominalSize,
                locationCode: found.locationCode,
                availableBoxes: found.boxes,
                boxes: Math.min(updatedLot.boxes, found.boxes),
                actualPickedBoxes: Math.min(
                  updatedLot.actualPickedBoxes ?? updatedLot.boxes,
                  found.boxes,
                ),
              };
            }
          }

          // If boxes changed, update actualPickedBoxes if needed
          if (field === 'boxes') {
            const numVal = Math.max(0, Number(value) || 0);
            updatedLot.boxes = numVal;
            if (
              updatedLot.actualPickedBoxes === undefined ||
              updatedLot.actualPickedBoxes > numVal
            ) {
              updatedLot.actualPickedBoxes = numVal;
            }
          }

          if (field === 'actualPickedBoxes') {
            const numVal = Math.max(0, Number(value) || 0);
            updatedLot.actualPickedBoxes = Math.min(updatedLot.boxes, numVal);
          }

          currentLots[lotIndex] = updatedLot;
          const totalPicked = currentLots.reduce(
            (sum, item) => sum + (item.actualPickedBoxes ?? item.boxes),
            0,
          );

          return {
            ...line,
            allocatedLots: currentLots,
            actualPickedBoxes: totalPicked,
            differenceBoxes: totalPicked - line.issueQtyBoxes,
          };
        }),
      );
    },
    [request, setLines],
  );

  // Statistics & validations
  const stats = useMemo(() => {
    let assignedLinesCount = 0;
    let totalAssignedBoxes = 0;
    let totalPickedBoxes = 0;
    let totalRequiredBoxes = 0;
    let hasInsufficientLine = false;
    let hasMissingDiscrepancyReason = false;
    let totalBreakageBoxes = 0;

    for (const line of lines) {
      totalRequiredBoxes += line.issueQtyBoxes;
      const lots: AllocatedLotItem[] = line.allocatedLots ?? [];
      const lineAssigned = lots.reduce((sum: number, l: AllocatedLotItem) => sum + l.boxes, 0);
      const linePicked = lots.reduce(
        (sum: number, l: AllocatedLotItem) => sum + (l.actualPickedBoxes ?? l.boxes),
        0,
      );

      totalAssignedBoxes += lineAssigned;
      totalPickedBoxes += linePicked;

      if (lineAssigned >= line.issueQtyBoxes) {
        assignedLinesCount += 1;
      } else {
        hasInsufficientLine = true;
      }

      // Check discrepancy validation
      for (const lot of lots) {
        const picked = lot.actualPickedBoxes ?? lot.boxes;
        if (picked < lot.boxes) {
          if (!lot.discrepancyReason) {
            hasMissingDiscrepancyReason = true;
          }
          if (lot.discrepancyReason === 'Vỡ khi bốc xếp') {
            totalBreakageBoxes += lot.boxes - picked;
          }
        }
      }
    }

    const totalLines = lines.length;
    const progressPercent =
      totalRequiredBoxes > 0
        ? Math.min(100, Math.round((totalAssignedBoxes / totalRequiredBoxes) * 100))
        : 0;

    const isFullyAssigned =
      totalLines > 0 && assignedLinesCount === totalLines && !hasInsufficientLine;

    return {
      totalLines,
      assignedLinesCount,
      totalAssignedBoxes,
      totalPickedBoxes,
      totalRequiredBoxes,
      progressPercent,
      isFullyAssigned,
      hasInsufficientLine,
      hasMissingDiscrepancyReason,
      totalBreakageBoxes,
    };
  }, [lines]);

  // Actions
  const handleSaveAllocation = useCallback(() => {
    if (!request) return;
    try {
      issueRequestStore.savePickingAllocation(request.id, lines, pickerName);
      message.success('Đã lưu phân bổ gán lô soạn hàng thành công (chuyển sang giữ chỗ).');
      loadRequest();
    } catch (err) {
      message.error((err as Error).message || 'Không thể lưu gán lô.');
    }
  }, [request, lines, pickerName, loadRequest]);

  const handleReturnToSales = useCallback(
    (reason: string) => {
      if (!request) return;
      if (!reason.trim()) {
        message.error('Vui lòng nhập lý do trả yêu cầu về Sales.');
        return;
      }
      try {
        issueRequestStore.returnToSales(request.id, reason.trim());
        message.success(
          'Đã trả yêu cầu xuất kho về Sales thành công. Toàn bộ giữ chỗ đã được giải phóng.',
        );
        setIsReturnModalOpen(false);
        navigate('/issue-requests');
      } catch (err) {
        message.error((err as Error).message || 'Không thể trả về Sales.');
      }
    },
    [request, navigate],
  );

  const handleConfirmDispatch = useCallback(() => {
    if (!request) return;
    if (!stats.isFullyAssigned) {
      message.error('Chưa gán đủ số lượng cho toàn bộ các dòng sản phẩm.');
      return;
    }
    if (stats.hasMissingDiscrepancyReason) {
      message.error(
        'Vui lòng chọn lý do chênh lệch cho các lô có SL thực xuất nhỏ hơn SL gán.',
      );
      return;
    }

    try {
      const updated = issueRequestStore.confirmDispatch(
        request.id,
        lines,
        pickerName,
        deliveryPhoto,
      );
      if (updated?.status === 'delivered') {
        message.success(
          'Xác nhận hoàn tất xuất kho thành công (Khách tự lấy hàng trực tiếp tại bãi).',
        );
      } else {
        message.success(
          'Xác nhận xuất kho thành công. Hàng hoá đã được bàn giao vận chuyển.',
        );
      }
      setIsConfirmDispatchModalOpen(false);
      loadRequest();
    } catch (err) {
      message.error((err as Error).message || 'Không thể xác nhận xuất kho.');
    }
  }, [request, stats, lines, pickerName, deliveryPhoto, loadRequest]);

  const handleConfirmDelivered = useCallback(() => {
    if (!request) return;
    try {
      issueRequestStore.confirmDelivered(request.id, deliveryPhoto);
      message.success('Xác nhận giao hàng thành công.');
      setIsDeliveryConfirmModalOpen(false);
      loadRequest();
    } catch (err) {
      message.error((err as Error).message || 'Không thể xác nhận giao hàng.');
    }
  }, [request, deliveryPhoto, loadRequest]);

  return {
    request,
    lines,
    pickerName,
    setPickerName,
    stats,
    isReturnModalOpen,
    setIsReturnModalOpen,
    isConfirmDispatchModalOpen,
    setIsConfirmDispatchModalOpen,
    isDeliveryConfirmModalOpen,
    setIsDeliveryConfirmModalOpen,
    isPrintModalOpen,
    setIsPrintModalOpen,
    printType,
    setPrintType,
    deliveryPhoto,
    setDeliveryPhoto,
    handleAutoSuggestAll,
    handleAutoSuggestLine,
    handleAddAllocationRow,
    handleRemoveAllocationRow,
    handleUpdateAllocationField,
    handleSaveAllocation,
    handleReturnToSales,
    handleConfirmDispatch,
    handleConfirmDelivered,
  };
}


