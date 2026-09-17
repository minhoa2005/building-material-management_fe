import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DataTable } from './DataTable';

interface Row {
  id: string;
  name: string;
}

const columns = [{ title: 'Tên', dataIndex: 'name', key: 'name' }];

describe('DataTable', () => {
  it('renders the title and total-record text', () => {
    render(
      <DataTable<Row>
        title="Danh sách hợp đồng"
        total={2}
        columns={columns}
        dataSource={[]}
        padEmptyRows={false}
      />,
    );
    expect(screen.getByText('Danh sách hợp đồng')).toBeInTheDocument();
    expect(screen.getByText('2 bản ghi')).toBeInTheDocument();
  });

  it('pads the table with empty rows up to minRows when there is less data', () => {
    const data: Row[] = [{ id: '1', name: 'Hợp đồng A' }];
    const { container } = render(
      <DataTable<Row> columns={columns} dataSource={data} minRows={3} padEmptyRows rowKey="id" />,
    );
    expect(screen.getByText('Hợp đồng A')).toBeInTheDocument();
    expect(container.querySelectorAll('tr.empty-placeholder-row')).toHaveLength(2);
  });

  it('calls onRowClick when a data row is clicked', async () => {
    const onRowClick = vi.fn();
    const data: Row[] = [{ id: '1', name: 'Hợp đồng A' }];
    const user = userEvent.setup();
    render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        padEmptyRows={false}
        onRowClick={onRowClick}
      />,
    );
    await user.click(screen.getByText('Hợp đồng A'));
    expect(onRowClick).toHaveBeenCalledWith(data[0], 0);
  });

  it('drops the card header when rendered bare', () => {
    const data: Row[] = [{ id: '1', name: 'Hợp đồng A' }];
    render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        padEmptyRows={false}
        pagination={false}
        bare
      />,
    );
    expect(screen.queryByText('1 bản ghi')).not.toBeInTheDocument();
    expect(screen.getByText('Hợp đồng A')).toBeInTheDocument();
  });

  it('passes bordered prop to the underlying AntD Table', () => {
    const data: Row[] = [{ id: '1', name: 'Row 1' }];
    const { container } = render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        padEmptyRows={false}
        pagination={false}
        bordered
        bare
      />,
    );
    // AntD Table adds the `ant-table-bordered` class when bordered is true
    expect(container.querySelector('.ant-table-bordered')).toBeInTheDocument();
  });

  it('summary receives only real rows, not placeholder rows', () => {
    const data: Row[] = [
      { id: '1', name: 'Row A' },
      { id: '2', name: 'Row B' },
    ];
    const summaryFn = vi.fn((rows: readonly Row[]) => (
      <tr>
        <td>Total: {rows.length}</td>
      </tr>
    ));
    render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        minRows={5}
        padEmptyRows
        pagination={false}
        summary={summaryFn}
        bare
      />,
    );
    // summary should have been called with exactly the 2 real rows, not 5
    expect(summaryFn).toHaveBeenCalled();
    const receivedRows = summaryFn.mock.calls[0][0];
    expect(receivedRows).toHaveLength(2);
    expect(receivedRows[0]).toEqual({ id: '1', name: 'Row A' });
    expect(receivedRows[1]).toEqual({ id: '2', name: 'Row B' });
    // The rendered summary text should appear
    expect(screen.getByText('Total: 2')).toBeInTheDocument();
  });

  it('rowClassName is applied to real rows', () => {
    const data: Row[] = [{ id: '1', name: 'Real Row' }];
    const { container } = render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        padEmptyRows={false}
        pagination={false}
        rowClassName={() => 'custom-row-class'}
        bare
      />,
    );
    const row = container.querySelector('tr.custom-row-class');
    expect(row).toBeInTheDocument();
  });

  it('rowClassName is NOT applied to placeholder rows', () => {
    const data: Row[] = [{ id: '1', name: 'Real Row' }];
    const { container } = render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        minRows={3}
        padEmptyRows
        pagination={false}
        rowClassName={() => 'custom-row-class'}
        bare
      />,
    );
    // Placeholder rows should NOT have the custom class
    const placeholders = container.querySelectorAll('tr.empty-placeholder-row');
    expect(placeholders).toHaveLength(2);
    placeholders.forEach((el) => {
      expect(el).not.toHaveClass('custom-row-class');
    });
    // Real row should have it
    expect(container.querySelector('tr.custom-row-class')).toBeInTheDocument();
  });
  it('renders bottom pagination footer when pagination is enabled', () => {
    const data: Row[] = [
      { id: '1', name: 'Hợp đồng A' },
      { id: '2', name: 'Hợp đồng B' },
    ];
    render(
      <DataTable<Row>
        columns={columns}
        dataSource={data}
        rowKey="id"
        padEmptyRows={false}
        pagination
        pageSize={1}
      />,
    );
    expect(screen.getByText('Hiển thị 1-1 trên 2 bản ghi')).toBeInTheDocument();
  });
});
