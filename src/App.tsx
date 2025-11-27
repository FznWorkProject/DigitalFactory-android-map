import React from 'react';
import { ConfigProvider, message } from 'antd';
import zhCN from 'antd/es/locale/zh_CN';
import { HashRouter } from 'react-router-dom';
import { Routes } from 'src/router';
import { layoutRoutes } from 'src/router/configParts';
import moment from 'moment';
import 'moment/locale/zh-cn';
import 'src/styles/index.less';

moment.locale('zh-cn');
message.config({
  maxCount: 1,
});
const App = () => (
  <HashRouter>
    <ConfigProvider locale={zhCN}>
      <Routes routes={layoutRoutes} />
    </ConfigProvider>
  </HashRouter>
);

export default App;
