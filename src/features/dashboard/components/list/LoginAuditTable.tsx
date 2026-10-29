import React from 'react';
import { CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { Table, type ColumnsType } from '@shared/ui';

export interface LoginAuditItem {
  time: string;
  name: string;
  user: string;
  role: string;
  roleBg: string;
  ip: string;
  client: string;
  status: string;
  statusColor: string;
}

export interface LoginAuditTableProps {
  logs?: LoginAuditItem[];
  className?: string;
}

const DEFAULT_LOGS: LoginAuditItem[] = [
  {
    time: '15:28:40 - Hôm nay',
    name: 'Nguyễn Văn An (Admin)',
    user: 'admin@ceratile.vn',
    role: 'Quản trị viên',
    roleBg: 'bg-brand-light text-brand-dark border border-brand/20',
    ip: '118.70.190.22',
    client: 'Chrome / macOS Sonoma',
    status: 'Thành công (Hợp lệ)',
    statusColor: 'text-brand',
  },
  {
    time: '14:15:10 - Hôm nay',
    name: 'Phạm Thị Lan',
    user: 'lan.sales',
    role: 'Bán hàng (Sales)',
    roleBg: 'bg-bg-app text-text-main border border-border-divider',
    ip: '118.70.190.22',
    client: 'Edge / Windows 11',
    status: 'Thành công (Hợp lệ)',
    statusColor: 'text-brand',
  },
  {
    time: '11:42:05 - Hôm nay',
    name: 'Đỗ Hùng Cường',
    user: 'kho.hung',
    role: 'Thủ kho (Kho Phụ)',
    roleBg: 'bg-bg-app text-text-main border border-border-divider',
    ip: '14.162.140.85',
    client: 'Mobile Safari / iOS 17',
    status: 'Bị từ chối: Tạm khóa',
    statusColor: 'text-status-error',
  },
  {
    time: '09:05:22 - Hôm nay',
    name: 'Trần Minh Đức',
    user: 'duc.kho',
    role: 'Thủ kho (Kho Tổng)',
    roleBg: 'bg-bg-app text-text-main border border-border-divider',
    ip: '118.70.190.22',
    client: 'Chrome / Windows 10',
    status: 'Thành công (Hợp lệ)',
    statusColor: 'text-brand',
  },
  {
    time: '08:30:11 - Hôm nay',
    name: 'Lê Hoàng Yến',
    user: 'yen.ketoan',
    role: 'Kế toán công nợ',
    roleBg: 'bg-bg-app text-text-main border border-border-divider',
    ip: '118.70.190.22',
    client: 'Firefox / macOS Sonoma',
    status: 'Thành công (Hợp lệ)',
    statusColor: 'text-brand',
  },
];

export const LoginAuditTable: React.FC<LoginAuditTableProps> = ({
  logs = DEFAULT_LOGS,
  className = '',
}) => {
  const columns: ColumnsType<LoginAuditItem> = [
    {
      key: 'column-0',
      title: <>Thời Gian</>,
      align: 'left',
      fixed: 'left',
      render: (_, log) => (<div className="font-mono text-text-muted">{log.time}</div>),
    },
    {
      key: 'column-1',
      title: <>Nhân Sự / @Username</>,
      align: 'left',
      render: (_, log) => (<div className=""><span className="font-bold text-text-main">{log.name}</span>
                <span className="block text-[11px] text-text-muted">@{log.user}</span></div>),
    },
    {
      key: 'column-2',
      title: <>Vai Trò</>,
      align: 'left',
      render: (_, log) => (<div className=""><span className={`px-2 py-0.5 rounded text-[11px] font-bold ${log.roleBg}`}>
                  {log.role}
                </span></div>),
    },
    {
      key: 'column-3',
      title: <>Địa Chỉ IP</>,
      align: 'left',
      render: (_, log) => (<div className="font-mono text-text-secondary">{log.ip}</div>),
    },
    {
      key: 'column-4',
      title: <>Thiết Bị / Client</>,
      align: 'left',
      render: (_, log) => (<div className="text-text-muted">{log.client}</div>),
    },
    {
      key: 'column-5',
      title: <>Trạng Thái</>,
      align: 'right',
      render: (_, log) => {
        const isSuccess = log.status.includes('Thành công');
        return (
          <div className={`text-right font-semibold inline-flex items-center gap-1 justify-end ${log.statusColor}`}>
            {isSuccess ? <CheckCircleOutlined className="text-xs" /> : <CloseCircleOutlined className="text-xs" />}
            {log.status}
          </div>
        );
      },
    },
  ];

  return (
    <div className={`overflow-x-auto ${className}`}>
      <Table<LoginAuditItem>
            rowKey={(log) => `${log.time}-${log.user}-${log.ip}`}
            columns={columns}
            dataSource={logs}
            pagination={false}
            scroll={{ x: 900 }}
          />
    </div>
  );
};
