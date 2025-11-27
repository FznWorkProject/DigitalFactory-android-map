// import 'react-app-polyfill/ie11';
// import 'react-app-polyfill/stable';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'mobx-react';
import { getTheme } from './utils';
import App from './App';
import * as store from './store';
import './index.less';

declare global {
  interface Window {
    GLOBAL_CONFIG: any;
  }
}

function changeTheme() {
  const theme = getTheme();
  document.body.setAttribute('data-theme', theme);
  const themeLinkELe = document.querySelector('link#theme') as HTMLLinkElement;
  if(themeLinkELe){
    themeLinkELe.href = `find-react.${theme}.min.css`;
  }
}

changeTheme();

ReactDOM.render(
  <Provider {...store}>
    <App />
  </Provider>,
  document.querySelector('#root'),
);
