import {
  REACT_APP_API_BASE_URL as base,
  REACT_APP_WEB_URL as web,
} from 'envSetting';
import empty from 'src/assets/images/empty.png';
import error from 'src/assets/images/error.png';

const currrentBase = base || `//${window.location.host}`;
const currentWeb = web || `//${window.location.host}`;
// 默认值
// const BASE_API = baseUrlPrefix ? `${currrentBase}${baseUrlPrefix}` : `${currrentBase}/justserver/studio`;
// const BASE_API = baseUrlPrefix ? `${currrentBase}${baseUrlPrefix}` : `${currrentBase}/api/gis-studio`;
const BASE_API = `${currrentBase}`;
const BASE_WEB = `${currentWeb}`;

// 修改后
const getUrl = () => {
  const location = window.location.href.split('?');
  if (location.length === 2) {
    const arr = location[1].split('&');
    const obj = {};
    arr.forEach((i) => {
      const params = i.split('=');
      obj[params[0]] = params[1];
    });
    Object.keys(obj).forEach((k) => {
      if (obj[k].indexOf('#/') > -1) {
        obj[k] = obj[k].replace(/\#\//g, '');
      }
    });

    return {
      baseUrl: obj.baseUrl,
      webUrl: obj.webUrl
    };
  }
};
const baseUrl = getUrl()?.baseUrl;
const webUrl = getUrl()?.webUrl;

export const domains = {
  // base: BASE_API,
  // web: BASE_WEB,

  // 修改后：
  base: baseUrl || BASE_API,
  web: webUrl || BASE_WEB,
};

export const SYSTEM_IMAGE = {
  empty,
  error,
};