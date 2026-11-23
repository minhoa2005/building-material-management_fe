import { useId } from 'react';
import { compareDecimal, subDecimal } from '@shared/lib/decimal';
import { Input, Select } from '@shared/ui';
import type { TransferSourceLocation } from './api';
import { sourceQuantityError, sourceQuantityTotal } from './sourceLocations';

type Props = {
  stock: TransferSourceLocation[];
  rows: TransferSourceLocation[];
  baseUnit: string;
  wholeBaseUnits: boolean;
  requestedBase: string | null;
  disabled: boolean;
  onChange: (rows: TransferSourceLocation[]) => void;
};

export function TransferSourceLocations({ stock, rows, baseUnit, wholeBaseUnits, requestedBase, disabled, onChange }: Props) {
  const id = useId();
  const choices = [...stock.filter(row => compareDecimal(row.qtyBase, '0') > 0), ...rows.filter(row =>
    !stock.some(source => source.sourceBalanceId === row.sourceBalanceId && compareDecimal(source.qtyBase, '0') > 0))];
  const total = sourceQuantityTotal(rows);
  const comparison = requestedBase === null ? 0 : compareDecimal(total, requestedBase);

  return (
    <section className="space-y-4" aria-labelledby={`${id}-title`}>
      <div className="space-y-1">
        <h3 id={`${id}-title`} className="m-0 text-sm font-semibold text-text-main">
          {choices.length ? <label htmlFor={id}>Vị trí lấy hàng</label> : 'Vị trí lấy hàng'}
        </h3>
        {choices.length ? (
          <Select<string[]>
            id={id}
            mode="multiple"
            maxCount={100}
            className="w-full"
            disabled={disabled}
            placeholder="Chọn một hoặc nhiều ô"
            optionFilterProp="label"
            value={rows.map(row => row.sourceBalanceId)}
            options={choices.map(row => ({ value: row.sourceBalanceId, label: row.locationCode }))}
            onChange={ids => onChange(ids.flatMap(balanceId => {
              const selected = rows.find(row => row.sourceBalanceId === balanceId);
              const source = choices.find(row => row.sourceBalanceId === balanceId);
              return selected ? [selected] : source ? [{ ...source, qtyBase: '' }] : [];
            }))}
          />
        ) : <p role="status" className="m-0 text-sm text-text-secondary">Lô này không có tồn khả dụng ở vị trí lưu trữ nào.</p>}
      </div>

      {rows.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {rows.map(row => {
            const stockAtLocation = stock.find(source => source.sourceBalanceId === row.sourceBalanceId);
            const inputId = `${id}-${row.sourceBalanceId}`;
            const error = row.qtyBase || !stockAtLocation ? sourceQuantityError(row, stockAtLocation, wholeBaseUnits) : '';
            const available = stockAtLocation && compareDecimal(stockAtLocation.qtyBase, '0') > 0 ? stockAtLocation.qtyBase : '0';
            return (
              <div key={row.sourceBalanceId} className="min-w-0 space-y-1">
                <label htmlFor={inputId} className="block text-sm font-medium text-text-main">
                  Số lượng ô {row.locationCode} ({baseUnit}) <span className="text-text-danger" aria-hidden="true">*</span>
                </label>
                <Input
                  id={inputId}
                  className="tabular-nums"
                  inputMode="decimal"
                  disabled={disabled}
                  value={row.qtyBase}
                  aria-required="true"
                  aria-invalid={!!error}
                  aria-describedby={error ? `${inputId}-stock ${inputId}-error` : `${inputId}-stock`}
                  status={error ? 'error' : undefined}
                  onChange={event => onChange(rows.map(current => current.sourceBalanceId === row.sourceBalanceId
                    ? { ...current, qtyBase: event.target.value } : current))}
                />
                <p id={`${inputId}-stock`} className="m-0 text-sm tabular-nums text-text-secondary">Khả dụng {available} {baseUnit}</p>
                <p id={`${inputId}-error`} aria-live="polite" className="m-0 text-sm text-text-danger">{error}</p>
              </div>
            );
          })}
        </div>
      )}
      {(rows.length > 0 || requestedBase !== null) && (
        <p aria-live="polite" className={`m-0 text-sm tabular-nums ${comparison > 0 ? 'text-text-danger' : 'text-text-main'}`}>
          Tổng phân bổ {total}{requestedBase !== null && ` / ${requestedBase}`} {baseUnit}
          {requestedBase !== null && comparison < 0 && ` · Còn ${subDecimal(requestedBase, total)} ${baseUnit} chưa phân bổ.`}
          {comparison > 0 && ' · Vượt số lượng yêu cầu.'}
        </p>
      )}
    </section>
  );
}
