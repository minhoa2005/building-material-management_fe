import type { StocktakeAudit, StocktakeItem } from '@features/stocktakes/types';
import type { AdjustmentItem } from '@features/adjustments/types';
import type { StocktakeDetailMetrics } from './types';

export function calculateStocktakeMetrics(audit: StocktakeAudit | null): StocktakeDetailMetrics {
  if (!audit?.items) {
    return {
      totalLines: 0,
      countedLines: 0,
      uncountedLines: 0,
      discrepancyLines: 0,
      matchedLines: 0,
      progressPercent: 0,
      totalBookBoxes: 0,
      totalActualBoxes: 0,
      totalDiffBoxes: 0,
      totalDiffSqm: 0,
      totalDiffValue: 0,
      accuracyRatePercent: 100,
    };
  }

  const items = audit.items;
  const totalLines = items.length;
  let countedLines = 0;
  let discrepancyLines = 0;
  let matchedLines = 0;
  let totalBookBoxes = 0;
  let totalActualBoxes = 0;
  let totalDiffBoxes = 0;
  let totalDiffSqm = 0;
  let totalDiffValue = 0;

  for (const item of items) {
    totalBookBoxes += item.bookBoxes || 0;
    const isCounted =
      item.count1Boxes !== undefined ||
      item.count2Boxes !== undefined ||
      audit.status === 'completed' ||
      audit.status === 'counted';

    if (isCounted) {
      countedLines++;
      totalActualBoxes += item.finalActualBoxes || 0;
      totalDiffBoxes += item.diffBoxes || 0;
      totalDiffSqm += item.diffSqm || 0;
      totalDiffValue += item.diffValue || 0;

      if (item.diffBoxes === 0) {
        matchedLines++;
      } else {
        discrepancyLines++;
      }
    }
  }

  const uncountedLines = totalLines - countedLines;
  const progressPercent = totalLines > 0 ? Math.round((countedLines / totalLines) * 100) : 0;
  const calculatedAccuracy =
    countedLines > 0 ? Number(((matchedLines / countedLines) * 100).toFixed(1)) : 100;
  const accuracyRatePercent = audit.accuracyRatePercent ?? calculatedAccuracy;

  return {
    totalLines,
    countedLines,
    uncountedLines,
    discrepancyLines,
    matchedLines,
    progressPercent,
    totalBookBoxes,
    totalActualBoxes,
    totalDiffBoxes,
    totalDiffSqm: Number(totalDiffSqm.toFixed(2)),
    totalDiffValue,
    accuracyRatePercent,
  };
}

export function buildAdjustmentPayload(audit: StocktakeAudit, creatorName: string) {
  const diffItems = (audit.items || []).filter((i) => i.diffBoxes !== 0);

  let totalIncreaseQty = 0;
  let totalDecreaseQty = 0;
  let totalImpactValue = 0;
  let totalImpactSqm = 0;

  const adjustmentItems: AdjustmentItem[] = diffItems.map((item) => {
    const isOver = item.diffBoxes > 0;
    if (isOver) {
      totalIncreaseQty += item.diffBoxes;
    } else {
      totalDecreaseQty += Math.abs(item.diffBoxes);
    }
    totalImpactValue += item.diffValue;
    totalImpactSqm += item.diffSqm;

    return {
      id: `adj-line-${item.id}`,
      productSku: item.productSku,
      productName: item.productName,
      lotNumber: item.lotNumber,
      colorTone: item.colorTone,
      calibre: item.calibre,
      sqmPerBox: item.sqmPerBox,
      locationCode: item.locationCode,
      bookQty: item.bookBoxes,
      actualQty: item.finalActualBoxes,
      diffQty: item.diffBoxes,
      diffSqm: item.diffSqm,
      costPrice: item.costPrice,
      impactValue: item.diffValue,
      diffHistory90d: 'Lệch 0 lần',
      reason: item.defectReason || 'Chênh lệch kiểm kê',
    };
  });

  return {
    sourceDoc: audit.code,
    sourceDocType: 'stocktake' as const,
    warehouseName: audit.warehouseName,
    totalIncreaseQty,
    totalDecreaseQty,
    totalImpactValue,
    totalImpactSqm: Number(totalImpactSqm.toFixed(2)),
    createdBy: creatorName,
    items: adjustmentItems,
  };
}

export function calculateItemCountUpdate(
  item: StocktakeItem,
  update: import('./types').StocktakeCountItemUpdate,
  activeRound: import('./types').StocktakeRound,
  userName: string,
): StocktakeItem {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;

  const count1B = update.count1Boxes !== undefined ? update.count1Boxes : item.count1Boxes;
  const count1P = update.count1Pieces !== undefined ? update.count1Pieces : item.count1Pieces || 0;
  const count2B = update.count2Boxes !== undefined ? update.count2Boxes : item.count2Boxes;
  const count2P = update.count2Pieces !== undefined ? update.count2Pieces : item.count2Pieces || 0;

  const effectiveCountBoxes =
    activeRound === 'round2' && count2B !== undefined ? count2B : (count1B ?? item.bookBoxes);
  const effectiveCountPieces =
    activeRound === 'round2' && count2B !== undefined ? count2P : count1P;

  const piecesPerBox = item.piecesPerBox || 4;
  const extraBoxesFromPieces = Math.floor(effectiveCountPieces / piecesPerBox);
  const finalActualBoxes = effectiveCountBoxes + extraBoxesFromPieces;
  const finalActualPieces = effectiveCountPieces % piecesPerBox;

  const diffBoxes = finalActualBoxes - item.bookBoxes;
  const sqmPerBox = item.sqmPerBox || 1.44;
  const diffSqm = Number((diffBoxes * sqmPerBox).toFixed(2));
  const diffValue = diffBoxes * item.costPrice;
  const status = diffBoxes === 0 ? 'matched' : diffBoxes > 0 ? 'over' : 'short';

  return {
    ...item,
    count1Boxes: count1B,
    count1Pieces: count1P,
    count2Boxes: count2B,
    count2Pieces: count2P,
    finalActualBoxes,
    finalActualPieces,
    diffBoxes,
    diffSqm,
    diffValue,
    status: status as 'matched' | 'over' | 'short',
    defectReason: update.defectReason !== undefined ? update.defectReason : item.defectReason,
    countedBy: userName,
    countedAt: timeStr,
  };
}

