import { CalendarOutlined, CheckCircleFilled, HistoryOutlined, LoginOutlined, MailOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import type { ReactNode } from 'react';
import { Avatar, Card, Tag } from '@shared/ui';
import { formatDateTime, initialsOf } from '../lib/profileFormat';
import type { MyAccount } from '../types';

function MetaRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-text-secondary">{icon}</span>
      <div className="min-w-0">
        <dt className="text-(length:--font-size-sm) text-text-secondary">{label}</dt>
        <dd className="break-words text-(length:--font-size-md) text-text-main">{value}</dd>
      </div>
    </div>
  );
}

/** Left-hand identity card: who is signed in, with which role, and account timestamps. */
export function ProfileSummaryCard({ account }: { account: MyAccount }) {
  return (
    <Card className="h-full" aria-labelledby="profile-summary-name">
      <div className="flex flex-col items-center gap-2 border-b border-border-divider pb-6 text-center">
        <Avatar size={80} className="bg-brand-light! text-(length:--font-size-2xl) font-semibold text-text-brand-dark!">
          {initialsOf(account.fullName)}
        </Avatar>
        <h2 id="profile-summary-name" className="mt-2 text-(length:--font-size-lg) font-semibold text-text-main">{account.fullName}</h2>
        <p className="font-mono text-(length:--font-size-sm) text-text-secondary">@{account.username}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Tag color="purple" icon={<SafetyCertificateOutlined aria-hidden="true" />}>{account.roleName}</Tag>
          <Tag color="success" icon={<CheckCircleFilled aria-hidden="true" />}>Đang hoạt động</Tag>
        </div>
      </div>
      <dl className="flex flex-col gap-4 pt-6">
        <MetaRow icon={<MailOutlined />} label="Email nhận thông báo" value={account.email || 'Chưa cập nhật'} />
        <MetaRow icon={<LoginOutlined />} label="Đăng nhập gần nhất" value={<span className="tabular-nums">{formatDateTime(account.lastLoginAt ?? undefined)}</span>} />
        <MetaRow icon={<CalendarOutlined />} label="Ngày tạo tài khoản" value={<span className="tabular-nums">{formatDateTime(account.createdAt)}</span>} />
        <MetaRow icon={<HistoryOutlined />} label="Cập nhật gần nhất" value={<span className="tabular-nums">{formatDateTime(account.updatedAt)}</span>} />
      </dl>
    </Card>
  );
}
