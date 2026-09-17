import React, { Suspense } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Spin } from 'antd';
import { ShoppingCartOutlined } from '@ant-design/icons';
import { branding } from '@config/branding';
import { routesConfig } from './routes.config';

const { Header, Sider, Content } = Layout;

export const MainLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Dynamically build menu items from centralized routes configuration
  const menuItems = routesConfig
    .filter((route) => route.meta?.sidebar)
    .sort((a, b) => (a.meta?.sidebar?.order ?? 0) - (b.meta?.sidebar?.order ?? 0))
    .map((route) => ({
      key: route.meta?.sidebar?.key || route.path,
      label: route.meta?.sidebar?.label || route.meta?.title,
      icon: <ShoppingCartOutlined />,
      onClick: () => navigate(route.path),
    }));

  const selectedKey = menuItems.find((item) =>
    location.pathname.startsWith(item.key),
  )?.key || '/orders';

  return (
    <Layout className="min-h-screen">
      <Sider
        breakpoint="lg"
        collapsedWidth="0"
        theme="dark"
        className="border-r border-gray-200"
      >
        <div className="flex h-16 items-center px-6 text-white font-bold text-lg tracking-wider border-b border-gray-800">
          {branding.appName}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
        />
      </Sider>

      <Layout>
        <Header className="flex items-center justify-between bg-white px-6 shadow-sm border-b border-gray-100">
          <div className="font-medium text-gray-700">
            {branding.tagline}
          </div>
          <div className="text-xs text-gray-400">v{branding.version}</div>
        </Header>

        <Content className="bg-gray-50">
          <Suspense
            fallback={
              <div className="flex h-96 items-center justify-center">
                <Spin size="large" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
