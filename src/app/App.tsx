import React from 'react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, App as AntdApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import { appTheme } from '@config/theme';
import { MessageBridge } from '@shared/ui';
import { store } from './store';
import { router } from './router';

// Vietnamese for every built-in antd text (empty tables, pagination, date pickers, upload) and for dayjs month/day names.
dayjs.locale('vi');

export const App: React.FC = () => {
  return (
    <Provider store={store}>
      <ConfigProvider theme={appTheme} locale={viVN}>
        <AntdApp>
          <MessageBridge/>
          <RouterProvider router={router} />
        </AntdApp>
      </ConfigProvider>
    </Provider>
  );
};

export default App;
