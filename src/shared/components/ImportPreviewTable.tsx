import React, { useMemo, useState } from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Button, Checkbox, Input, Select, Table, Tag, Tooltip } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { createEmptyImportRow, type ImportRow } from '@shared/lib/excelImport';

export type ImportColumn<K extends string> = {
  key: K;
  title: string;
  required?: boolean;
  width?: number;
  input?: 'text' | 'number' | { options: { value: string; label: string }[] };
};

export type RowIssue = { field?: string; message: string };

export type RowResult = {
  status: 'NEW' | 'EXISTS' | 'ERROR' | 'OK' | 'WARNING';
  errors: RowIssue[];
  warnings?: RowIssue[];
};

export type ImportTableChangeMeta<K extends string> =
  | { type: 'edit'; key: string; field: K }
  | { type: 'add'; key: string }
  | { type: 'delete'; key: string };

export type ImportPreviewTableProps<K extends string> = {
  columns: ImportColumn<K>[];
  rows: ImportRow<K>[];
  resultsByKey?: Record<string, RowResult>;
  onChange: (rows: ImportRow<K>[], meta: ImportTableChangeMeta<K>) => void;
  disabled?: boolean;
  addLabel?: string;
  emptyText?: string;
};

type CellProps<K extends string> = {
  rowKey: string;
  rowNo: number;
  column: ImportColumn<K>;
  value: string;
  errorMsg?: string;
  warningMsg?: string;
  disabled?: boolean;
  onEdit: (rowKey: string, field: K, value: string) => void;
};

const ImportCell = React.memo(function ImportCell<K extends string>({
  rowKey,
  rowNo,
  column,
  value,
  errorMsg,
  warningMsg,
  disabled,
  onEdit,
}: CellProps<K>) {
  const status = errorMsg ? 'error' : warningMsg ? 'warning' : undefined;
  const ariaLabel = `Dòng ${rowNo}, ${column.title}`;
  const isSelect = typeof column.input === 'object' && 'options' in column.input;

  return (
    <div className="w-full min-w-0 space-y-1">
      {isSelect ? (
        <Select
          aria-label={ariaLabel}
          className="w-full"
          size="small"
          showSearch
          allowClear={!column.required}
          optionFilterProp="label"
          status={status}
          disabled={disabled}
          value={value || undefined}
          placeholder="Chọn..."
          options={(column.input as { options: { value: string; label: string }[] }).options}
          onChange={(next) => onEdit(rowKey, column.key, typeof next === 'string' ? next : '')}
        />
      ) : (
        <Input
          aria-label={ariaLabel}
          size="small"
          status={status}
          disabled={disabled}
          className={column.input === 'number' ? 'tabular-nums' : undefined}
          value={value}
          onChange={(e) => onEdit(rowKey, column.key, e.target.value)}
        />
      )}
      {errorMsg && (
        <Tooltip title={errorMsg}>
          <div className="flex min-w-0 items-center gap-1 text-sm text-red-600 leading-snug">
            <ExclamationCircleOutlined aria-hidden="true" className="shrink-0" />
            <span className="truncate">Giá trị không hợp lệ</span>
          </div>
        </Tooltip>
      )}
      {!errorMsg && warningMsg && (
        <Tooltip title={warningMsg}>
          <div className="flex min-w-0 items-center gap-1 text-sm text-amber-700 leading-snug">
            <ExclamationCircleOutlined aria-hidden="true" className="shrink-0" />
            <span className="truncate">Cần kiểm tra lại</span>
          </div>
        </Tooltip>
      )}
    </div>
  );
}) as <K extends string>(props: CellProps<K>) => React.ReactElement;

const STATUS_META: Record<
  RowResult['status'],
  { color: string; label: string; icon: React.ReactNode }
> = {
  NEW: { color: 'success', label: 'Mới', icon: <CheckCircleOutlined aria-hidden="true" /> },
  OK: { color: 'success', label: 'Hợp lệ', icon: <CheckCircleOutlined aria-hidden="true" /> },
  EXISTS: { color: 'processing', label: 'Đã có', icon: <InfoCircleOutlined aria-hidden="true" /> },
  WARNING: { color: 'warning', label: 'Cảnh báo', icon: <ExclamationCircleOutlined aria-hidden="true" /> },
  ERROR: { color: 'error', label: 'Lỗi', icon: <CloseCircleOutlined aria-hidden="true" /> },
};

export function ImportPreviewTable<K extends string>({
  columns,
  rows,
  resultsByKey,
  onChange,
  disabled = false,
  addLabel = 'Thêm dòng',
  emptyText = 'Chưa có dòng dữ liệu. Tải file Excel hoặc bấm Thêm dòng để nhập tay.',
}: ImportPreviewTableProps<K>) {
  const [onlyErrors, setOnlyErrors] = useState(false);

  const columnKeys = useMemo(() => new Set<string>(columns.map((c) => c.key)), [columns]);

  const errorCount = useMemo(() => {
    if (!resultsByKey) return 0;
    return rows.filter((r) => resultsByKey[r._key]?.status === 'ERROR').length;
  }, [rows, resultsByKey]);

  const visibleRows = useMemo(() => {
    if (!onlyErrors || !resultsByKey) return rows;
    return rows.filter((r) => resultsByKey[r._key]?.status === 'ERROR');
  }, [onlyErrors, rows, resultsByKey]);

  const handleCellEdit = React.useCallback(
    (rowKey: string, field: K, value: string) => {
      const nextRows = rows.map((r) =>
        r._key === rowKey
          ? {
              ...r,
              values: {
                ...r.values,
                [field]: value,
              },
            }
          : r,
      );
      onChange(nextRows, { type: 'edit', key: rowKey, field });
    },
    [rows, onChange],
  );

  const handleAddRow = () => {
    const nextRowNo = rows.length > 0 ? Math.max(...rows.map((r) => r.rowNo)) + 1 : 2;
    const created = createEmptyImportRow<K>(nextRowNo);
    onChange([...rows, created], { type: 'add', key: created._key });
  };

  const handleDeleteRow = React.useCallback(
    (rowKey: string) => {
      onChange(
        rows.filter((r) => r._key !== rowKey),
        { type: 'delete', key: rowKey },
      );
    },
    [rows, onChange],
  );

  const tableColumns: ColumnsType<ImportRow<K>> = useMemo(() => {
    const topCell = () => ({ className: 'align-top' });
    const dataCols: ColumnsType<ImportRow<K>> = columns.map((col) => ({
      title: (
        <span>
          {col.title}
          {col.required ? <span className="text-red-600 ml-0.5">*</span> : null}
        </span>
      ),
      key: col.key,
      width: col.width ?? 170,
      onCell: topCell,
      render: (_, record) => {
        const res = resultsByKey?.[record._key];
        const errorMsg = res?.errors
          .filter((e) => e.field === col.key)
          .map((e) => e.message)
          .join('; ');
        const warningMsg = res?.warnings
          ?.filter((w) => w.field === col.key)
          .map((w) => w.message)
          .join('; ');

        return (
          <ImportCell
            rowKey={record._key}
            rowNo={record.rowNo}
            column={col}
            value={record.values[col.key] ?? ''}
            errorMsg={errorMsg || undefined}
            warningMsg={warningMsg || undefined}
            disabled={disabled}
            onEdit={handleCellEdit}
          />
        );
      },
    }));

    return [
      {
        title: 'Dòng',
        key: 'rowNo',
        width: 72,
        align: 'right',
        onCell: topCell,
        render: (_, record) => <span className="tabular-nums text-sm">{record.rowNo}</span>,
      },
      ...dataCols,
      {
        title: 'Trạng thái',
        key: 'status',
        width: 180,
        onCell: topCell,
        render: (_, record) => {
          const res = resultsByKey?.[record._key];
          if (!res) {
            return <Tag>Chưa kiểm tra</Tag>;
          }
          const meta = STATUS_META[res.status];
          const rowLevelErrors = res.errors.filter((e) => !e.field || !columnKeys.has(e.field));
          const rowLevelWarnings = (res.warnings ?? []).filter(
            (w) => !w.field || !columnKeys.has(w.field),
          );
          return (
            <div className="space-y-1">
              <Tag color={meta.color} icon={meta.icon}>
                {meta.label}
              </Tag>
              {rowLevelErrors.map((e, idx) => (
                <div key={idx} className="flex items-start gap-1 text-sm text-red-600 leading-snug">
                  <CloseCircleOutlined aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{e.message}</span>
                </div>
              ))}
              {rowLevelWarnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-1 text-sm text-amber-700 leading-snug">
                  <ExclamationCircleOutlined aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          );
        },
      },
      {
        title: 'Thao tác',
        key: 'actions',
        width: 84,
        align: 'center',
        onCell: topCell,
        render: (_, record) => (
          <Tooltip title="Xóa dòng">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Xóa dòng ${record.rowNo}`}
              disabled={disabled}
              leftIcon={<DeleteOutlined aria-hidden="true" />}
              onClick={() => handleDeleteRow(record._key)}
            />
          </Tooltip>
        ),
      },
    ];
  }, [columns, resultsByKey, disabled, handleCellEdit, handleDeleteRow, columnKeys]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<PlusOutlined aria-hidden="true" />}
            disabled={disabled || rows.length >= 1000}
            onClick={handleAddRow}
          >
            {addLabel}
          </Button>
          <span className="text-sm text-slate-600 tabular-nums">
            Tổng: {rows.length} dòng
            {errorCount > 0 ? ` (${errorCount} dòng lỗi)` : ''}
          </span>
        </div>
        <Checkbox
          checked={onlyErrors}
          disabled={!resultsByKey || errorCount === 0}
          onChange={(e) => setOnlyErrors(e.target.checked)}
        >
          Chỉ hiện dòng lỗi
        </Checkbox>
      </div>

      <Table<ImportRow<K>>
        rowKey="_key"
        size="small"
        keepEmptyColumns
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 20, showSizeChanger: false }}
        dataSource={visibleRows}
        columns={tableColumns}
        locale={{ emptyText }}
      />
    </div>
  );
}
