import axios, { AxiosInstance, AxiosResponse, AxiosRequestConfig } from 'axios';
import { stringify } from 'qs';
import { message } from 'antd';
import Cookies from 'js-cookie';

// message全局配置，最多显示一个
message.config({
  maxCount: 1,
});

export interface ResponseHandleOptions {
  quiet?: boolean;
  raw?: boolean;
}

const responseHandle = (options: ResponseHandleOptions = {}) => {
  const { quiet, raw } = options;
  // @ts-ignore
  return (response: AxiosResponse<T> = {}): T | Promise<T> => {
    if (!response.data?.success) {
      message.error(response.data?.msg || '服务器错误');
      return Promise.reject(response.data);
    }
    if (raw) return response.data;
    const {
      data: { code, data, msg },
    } = response;
    if (code === 200) {
      return data;
    }

    !quiet && message.error(msg || '服务器错误');
    return Promise.reject(response.data);
  };
};
const requestHandle = (options: any = {}) => {
  const { cache } = options;
  return (config: AxiosRequestConfig) => {
    if (cache) {
      if (!config.params) config.params = {};
      config.params._t = Date.now();
      return config;
    }
    // 针对某些不鉴权的接口)
    if (UN_AUTHORIZATION_URL_LIST.some((item) => config.url?.includes(item))) {
      delete config.headers.Authorization;
    }
    return config;
  };
};

export interface RequestOptionsType {
  [x: string]: any;
  cache?: boolean;
  withCredentials?: boolean;
}

export interface AxiosInstanceWithIntercpter extends AxiosInstance {
  quiet?: AxiosInstance;
  raw?: AxiosInstance;
}
const UN_AUTHORIZATION_URL_LIST = ['map/view', 'scene/view'];
function getToken(): string {
  const location = window.location.href.split('?');
  if (location.length === 2) {
    const arr = location[1].split('&');
    const obj = {};
    arr.forEach((i) => {
      const params = i.split('=');
      obj[params[0]] = params[1];
    });
    if (!obj.scale) {
      obj.scale = '1';
    }
    Object.keys(obj).forEach((k) => {
      if (obj[k].indexOf('#/') > -1) {
        obj[k] = obj[k].replace(/\#\//g, '');
      }
    });
    localStorage.setItem('info', JSON.stringify(obj));
    if (obj.Authorization) {
      return obj.Authorization;
    }
  }
}

function getLanguage(): string {
  const location = window.location.href.split('?');
  if (location.length === 2) {
    const arr = location[1].split('&');
    const obj = {};
    arr.forEach((i) => {
      const params = i.split('=');
      obj[params[0]] = params[1];
    });
    if (!obj.scale) {
      obj.scale = '1';
    }
    Object.keys(obj).forEach((k) => {
      if (obj[k].indexOf('#/') > -1) {
        obj[k] = obj[k].replace(/\#\//g, '');
      }
    });
    localStorage.setItem('info', JSON.stringify(obj));
    if (obj.Language) {
      return obj.Language;
    }
  }
}

const getRequestInstance = (
  baseURL?: string,
  options: RequestOptionsType = {},
) => {
  const token = getToken();
  const language = getLanguage();
  const { cache = false, withCredentials = false, ...opts } = options;
  const option = {
    baseURL,
    withCredentials,
    headers: options.headers
      ? {
          ...options.headers,
          'Accept-Language':language,
          Authorization: token,
        }
      : { Authorization: token,
          'Accept-Language':language,
       },
    paramsSerializer: (params: any) =>
      stringify(params, { arrayFormat: 'repeat' }),
    ...opts,
  };
  const instance: AxiosInstanceWithIntercpter = axios.create(option);
  // 添加请求拦截器
  instance.interceptors.request.use(requestHandle({ cache }), (error) =>
    Promise.reject(error),
  );

  instance.interceptors.response.use(responseHandle(), (error) => {
    return Promise.reject(error);
  });

  instance.quiet = axios.create(option);
  instance.quiet.interceptors.response.use(responseHandle({ quiet: true }));

  // 原始输出，不需要处理返回值
  instance.raw = axios.create(option);
  instance.raw.interceptors.request.use(requestHandle({ cache }));
  instance.raw.interceptors.response.use(responseHandle({ raw: true }));

  return instance;
};

export default getRequestInstance;
