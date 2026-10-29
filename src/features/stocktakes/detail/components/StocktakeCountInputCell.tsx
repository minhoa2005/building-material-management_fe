import React from 'react';
import { Input } from '@shared/ui';
import type { StocktakeItem } from '@features/stocktakes/types';
import type { StocktakeCountItemUpdate, StocktakeRound } from './types';

interface StocktakeCountInputCellProps {
  record: StocktakeItem;
  activeRound: StocktakeRound;
  isReadOnly: boolean;
  onUpdateCount: (itemId: string, update: StocktakeCountItemUpdate) => void;
}

export const StocktakeCountInputCell: React.FC<StocktakeCountInputCellProps> = ({
  record,
  activeRound,
  isReadOnly,
  onUpdateCount,
}) => {
  const currentBoxes =
    activeRound === 'round1'
      ? record.count1Boxes
      : record.count2Boxes !== undefined
        ? record.count2Boxes
        : record.count1Boxes;

  const currentPieces =
    activeRound === 'round1' ? record.count1Pieces || 0 : record.count2Pieces || 0;

  if (isReadOnly) {
    return (
      <div className="text-xs">
        <span className="font-bold text-slate-800">{record.finalActualBoxes} hộp</span>
        {record.finalActualPieces ? (
          <span className="text-slate-500 ml-1">+{record.finalActualPieces} viên</span>
        ) : null}
        <div className="text-[11px] text-slate-400">
          {Number(((record.finalActualBoxes || 0) * (record.sqmPerBox || 1.44)).toFixed(2))} m²
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <div className="w-20">
        <Input
          type="number"
          size="small"
          placeholder="Hộp"
          value={currentBoxes !== undefined ? String(currentBoxes) : ''}
          onChange={(e) => {
            const val = e.target.value === '' ? undefined : Number(e.target.value);
            onUpdateCount(record.id, {
              [activeRound === 'round1' ? 'count1Boxes' : 'count2Boxes']: val,
            });
          }}
          className="text-xs font-mono font-semibold"
        />
      </div>
      <span className="text-[11px] text-slate-400">h</span>
      <div className="w-16">
        <Input
          type="number"
          size="small"
          placeholder="Viên lẻ"
          value={currentPieces ? String(currentPieces) : ''}
          onChange={(e) => {
            const val = e.target.value === '' ? 0 : Number(e.target.value);
            onUpdateCount(record.id, {
              [activeRound === 'round1' ? 'count1Pieces' : 'count2Pieces']: val,
            });
          }}
          className="text-xs font-mono"
        />
      </div>
      <span className="text-[11px] text-slate-400">v</span>
    </div>
  );
};

