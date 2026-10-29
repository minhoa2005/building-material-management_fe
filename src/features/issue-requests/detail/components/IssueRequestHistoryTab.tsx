import React from 'react';
import { HistoryOutlined, UserOutlined } from '@ant-design/icons';
import { Card, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type {
  IssueRequest,
  IssueRequestHistoryItem,
  IssueRequestStatus,
} from '@features/issue-requests/issueRequestTypes';

export interface IssueRequestHistoryTabProps {
  request: IssueRequest;
}

export const IssueRequestHistoryTab: React.FC<IssueRequestHistoryTabProps> = React.memo(
  ({ request }) => {
    const historyList = request.history || [];

    const getStatusTag = (status?: IssueRequestStatus) => {
      if (!status) return null;
      switch (status) {
        case 'draft':
          return <Tag color="default">Nháp</Tag>;
        case 'pending':
          return <Tag color="blue">Chờ Xuất</Tag>;
        case 'picking':
          return <Tag color="purple">Đang Soạn</Tag>;
        case 'dispatched':
          return <Tag color="green">Đã Xuất</Tag>;
        case 'delivered':
          return <Tag color="success">Đã Giao</Tag>;
        case 'cancelled':
          return <Tag color="error">Đã Huỷ</Tag>;
        default:
          return <Tag>{status}</Tag>;
      }
    };

    const columns: ColumnsType<IssueRequestHistoryItem> = [
      {
        title: 'Thời Gian',
        key: 'timestamp',
        dataIndex: 'timestamp',
        width: 160,
        render: (val: string) => (
          <span className="font-mono text-xs text-text-secondary">{val}</span>
        ),
      },
      {
        title: 'Người Thực Hiện',
        key: 'actor',
        dataIndex: 'actor',
        width: 200,
        render: (val: string) => (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-text-main">
            <UserOutlined className="text-text-muted" />
            <span>{val}</span>
          </div>
        ),
      },
      {
        title: 'Hành Động / Chuyển Đổi',
        key: 'action',
        render: (_, record) => (
          <div className="space-y-1">
            <strong className="text-xs text-text-main block">{record.action}</strong>
            {(record.fromStatus || record.toStatus) && (
              <div className="flex items-center gap-1.5 text-xs text-text-muted">
                {record.fromStatus && (
                  <>
                    <span>Từ:</span>
                    {getStatusTag(record.fromStatus)}
                  </>
                )}
                {record.toStatus && (
                  <>
                    <span>→ Đến:</span>
                    {getStatusTag(record.toStatus)}
                  </>
                )}
              </div>
            )}
          </div>
        ),
      },
      {
        title: 'Ghi Chú & Chi Tiết',
        key: 'note',
        dataIndex: 'note',
        render: (val?: string) => (
          <span className="text-xs text-text-secondary italic">
            {val || '—'}
          </span>
        ),
      },
    ];

    return (
      <Card className="border-border-divider bg-bg-main shadow-2xs space-y-4">
        <div className="flex items-center gap-2 border-b border-border-divider/50 pb-2.5">
          <HistoryOutlined className="text-brand" />
          <h2 className="text-sm font-bold text-text-main">
            Nhật Ký Lịch Sử Chuyển Trạng Thái ({historyList.length} mốc sự kiện)
          </h2>
        </div>

        {historyList.length === 0 ? (
          <div className="py-8 text-center text-xs text-text-muted italic">
            Chưa có ghi nhận lịch sử cho yêu cầu này.
          </div>
        ) : (
          <Table<IssueRequestHistoryItem>
            rowKey="id"
            columns={columns}
            dataSource={historyList}
            pagination={false}
            size="middle"
          />
        )}
      </Card>
    );
  },
);

IssueRequestHistoryTab.displayName = 'IssueRequestHistoryTab';

