import React from 'react';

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
    statusColor: 'text-emerald-700',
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
    statusColor: 'text-emerald-700',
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
    statusColor: 'text-rose-700',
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
    statusColor: 'text-emerald-700',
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
    statusColor: 'text-emerald-700',
  },
];

export const LoginAuditTable: React.FC<LoginAuditTableProps> = ({
  logs = DEFAULT_LOGS,
  className = '',
}) => {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-xs text-text-secondary">
        <thead>
          <tr className="border-b border-border-divider text-[11px] font-bold text-text-muted uppercase bg-bg-app">
            <th className="py-2.5 px-3">Thời Gian</th>
            <th className="py-2.5 px-3">Nhân Sự / @Username</th>
            <th className="py-2.5 px-3">Vai Trò</th>
            <th className="py-2.5 px-3">Địa Chỉ IP</th>
            <th className="py-2.5 px-3">Thiết Bị / Client</th>
            <th className="py-2.5 px-3 text-right">Trạng Thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-divider">
          {logs.map((log, idx) => (
            <tr key={idx} className="hover:bg-bg-app/50 transition-colors">
              <td className="py-2.5 px-3 font-mono text-text-muted">{log.time}</td>
              <td className="py-2.5 px-3">
                <span className="font-bold text-text-main">{log.name}</span>
                <span className="block text-[11px] text-text-muted">@{log.user}</span>
              </td>
              <td className="py-2.5 px-3">
                <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${log.roleBg}`}>
                  {log.role}
                </span>
              </td>
              <td className="py-2.5 px-3 font-mono text-text-secondary">{log.ip}</td>
              <td className="py-2.5 px-3 text-text-muted">{log.client}</td>
              <td className={`py-2.5 px-3 text-right font-semibold ${log.statusColor}`}>
                {log.status}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
