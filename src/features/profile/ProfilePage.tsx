import { LockOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, DetailPageSkeleton, PageContainer, PageHeader, Tabs } from '@shared/ui';
import { useGetMyAccountQuery } from './api/profileApi';
import { AccessScopeSection } from './components/AccessScopeSection';
import { ChangePasswordSection } from './components/ChangePasswordSection';
import { PersonalInfoSection } from './components/PersonalInfoSection';
import { ProfileSummaryCard } from './components/ProfileSummaryCard';

const TITLE = 'Thông tin tài khoản';
const BREADCRUMBS = [TITLE];
const TAB_KEYS = ['personal', 'access', 'security'] as const;
type TabKey = (typeof TAB_KEYS)[number];

/** Self-service account page for every signed-in role (no `user:*` permission needed). */
export function ProfilePage() {
  const { data, error, isLoading, isFetching, refetch } = useGetMyAccountQuery();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const activeTab: TabKey = TAB_KEYS.includes(requested as TabKey) ? (requested as TabKey) : 'personal';
  const account = data?.data;

  if (isLoading) {
    return <DetailPageSkeleton title={TITLE} breadcrumbItems={BREADCRUMBS} ariaLabel="Đang tải thông tin tài khoản" tableRows={3} tableColumns={2} />;
  }

  if (error || !account) {
    return (
      <PageContainer>
        <PageHeader title={TITLE} icon={<UserOutlined />} breadcrumbItems={BREADCRUMBS} />
        <Alert
          type="error"
          showIcon
          message="Không tải được thông tin tài khoản."
          description="Kiểm tra kết nối mạng rồi thử lại."
          action={<Button variant="outline" loading={isFetching} onClick={() => void refetch()}>Thử lại</Button>}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<UserOutlined />}
        subtitle="Xem và cập nhật thông tin cá nhân, phạm vi truy cập và mật khẩu của bạn."
        breadcrumbItems={BREADCRUMBS}
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-4 xl:col-span-3" aria-label="Tóm tắt tài khoản">
          <ProfileSummaryCard account={account} />
        </aside>
        <section className="min-w-0 lg:col-span-8 xl:col-span-9" aria-label="Chi tiết tài khoản">
          <Tabs
            activeKey={activeTab}
            onChange={(key) => setParams((prev) => { const next = new URLSearchParams(prev); next.set('tab', key); return next; }, { replace: true })}
            items={[
              { key: 'personal', label: <span className="inline-flex items-center gap-2"><UserOutlined aria-hidden="true" />Thông tin cá nhân</span>, children: <PersonalInfoSection account={account} onReload={() => void refetch()} /> },
              { key: 'access', label: <span className="inline-flex items-center gap-2"><SafetyCertificateOutlined aria-hidden="true" />Vai trò & phạm vi</span>, children: <AccessScopeSection account={account} /> },
              { key: 'security', label: <span className="inline-flex items-center gap-2"><LockOutlined aria-hidden="true" />Bảo mật</span>, children: <ChangePasswordSection /> },
            ]}
          />
        </section>
      </div>
    </PageContainer>
  );
}

export default ProfilePage;
