import React from 'react';
import { Table as AntdTable, type TableProps, type TableColumnsType } from 'antd';

export type { TableProps, TableColumnsType };

export function Table<RecordType extends object = object>(
  props: TableProps<RecordType>,
): React.ReactElement {
  return <AntdTable<RecordType> {...props} />;
}
