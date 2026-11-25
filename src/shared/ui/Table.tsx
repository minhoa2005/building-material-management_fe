import {
  Table as AntTable,
  type TableProps as AntTableProps,
  type TableColumnsType as AntTableColumnsType,
  type TablePaginationConfig as AntTablePaginationConfig,
} from 'antd';
import type { TableRowSelection as AntTableRowSelection } from 'antd/es/table/interface';
import clsx from 'clsx';

export type TablePaginationConfig = AntTablePaginationConfig;
export type TableRowSelection<T = unknown> = AntTableRowSelection<T>;

/**
 * Kiểu dữ liệu định nghĩa danh sách các cột trong bảng (ColumnsType).
 */
export type ColumnsType<T = unknown> = AntTableColumnsType<T>;

/**
 * Định nghĩa các cột của bảng (TableColumnsType).
 */
export type TableColumnsType<T = unknown> = AntTableColumnsType<T>;

/**
 * Props của component Table.
 */
export type TableProps<T = unknown> = AntTableProps<T>;

const ACTION_TITLES = new Set(['Thao tác', 'Hành động']);
const ACTION_KEYS = new Set(['action', 'actions', 'operation', 'operations']);
const isBlank = (value: unknown) => value == null || value === '' || value === '—';

/**
 * Shared table rules (UX review 25/11/2026):
 * - the actions column ("Thao tác") stays pinned on the right, so it is visible without horizontal scrolling;
 * - a plain data column (dataIndex, no custom render) that is empty on every row of a non-empty page is hidden.
 * A column that sets `fixed` itself, or a table that passes `keepEmptyColumns`, is left as it is.
 */
export function arrangeColumns<T>(columns: AntTableColumnsType<T> | undefined, rows: readonly T[] | undefined, keepEmptyColumns = false) {
  if (!columns) return columns;
  return columns
    .filter((column) => {
      const dataIndex = (column as { dataIndex?: unknown }).dataIndex;
      if (keepEmptyColumns || !rows?.length || typeof dataIndex !== 'string' || (column as { render?: unknown }).render) return true;
      return rows.some((row) => !isBlank((row as Record<string, unknown>)[dataIndex]));
    })
    .map((column) => {
      const title = typeof column.title === 'string' ? column.title : '';
      const key = String(column.key ?? '');
      return column.fixed === undefined && (ACTION_TITLES.has(title) || ACTION_KEYS.has(key)) ? { ...column, fixed: 'right' as const } : column;
    });
}

function InternalTable<T extends object = Record<string, unknown>>({
  className,
  size = 'small',
  bordered = true,
  scroll,
  columns,
  dataSource,
  keepEmptyColumns,
  ...props
}: TableProps<T> & { keepEmptyColumns?: boolean }) {
  return (
    <AntTable<T> size={size} bordered={bordered} className={clsx('w-full', className)} scroll={{ x: 'max-content', ...scroll }}
      columns={arrangeColumns(columns, dataSource, keepEmptyColumns)} dataSource={dataSource} {...props} />
  );
}

/**
 * Bảng dữ liệu cơ sở (Table):
 * Bọc Ant Design Table, mặc định kích cỡ 'small', có đường viền (bordered = true) và rộng 100%.
 * Tích hợp sẵn `Table.Summary`, `Table.Column`, `Table.SELECTION_COLUMN`,...
 */
export const Table = Object.assign(InternalTable, {
  Summary: AntTable.Summary,
  Column: AntTable.Column,
  ColumnGroup: AntTable.ColumnGroup,
  EXPAND_COLUMN: AntTable.EXPAND_COLUMN,
  SELECTION_COLUMN: AntTable.SELECTION_COLUMN,
  SELECTION_ALL: AntTable.SELECTION_ALL,
  SELECTION_INVERT: AntTable.SELECTION_INVERT,
  SELECTION_NONE: AntTable.SELECTION_NONE,
});
