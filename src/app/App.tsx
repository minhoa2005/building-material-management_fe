import React from 'react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, App as AntdApp } from 'antd';
import { appTheme } from '@config/theme';
import { MessageBridge } from '@shared/ui';
import { store } from './store';
import { router } from './router';

export const App: React.FC = () => {
  return (
    <Provider store={store}>
      <ConfigProvider theme={appTheme}>
        <AntdApp>
          <MessageBridge/>
          <RouterProvider router={router} />
        </AntdApp>
      </ConfigProvider>
    </Provider>
  );
};

export default App;
