import { ColorResult } from 'react-color';
import { saveAs } from 'file-saver';
import { transform, isEqual, isObject } from 'lodash';
import { domains } from 'src/config';
import { v4 as uuidv4 } from 'uuid';
import History from 'history';
import qs from 'qs';

export function convertMapConfigToViewProps(config: any) {
  if (config.cdi && config.xml) {
    const TileCacheInfo = config.xml.CacheInfo.TileCacheInfo;
    const TileOrigin = TileCacheInfo.TileOrigin;
    const x = parseFloat(TileOrigin.X);
    const y = parseFloat(TileOrigin.Y);
    const XMin = parseFloat(config.cdi.EnvelopeN.XMin);
    const YMax = parseFloat(config.cdi.EnvelopeN.YMax);
    const layerResolutions: Array<number> = [];
    let mapLayersCnt = 0;
    TileCacheInfo.LODInfos.LODInfo.forEach(i => {
      layerResolutions.push(parseFloat(i.Resolution));
      mapLayersCnt++;
    });
    const tileOriginXscale = Math.floor(Math.abs((x - XMin) / (256 * layerResolutions[0])));
    const tileOriginYscale = Math.floor(Math.abs((y - YMax) / (256 * layerResolutions[0])));
    const size = 256 * 4 * layerResolutions[0];
    const xmin = x + tileOriginXscale * 256 * layerResolutions[0];
    const ymax = y - tileOriginYscale * 256 * layerResolutions[0];
    return {
      'min_zoom': 1,
      'projection': {
        'extent': [xmin, ymax - size, xmin + size, ymax]
      },
      'layer_cnt': mapLayersCnt,
    };
  }
  const { OriginX, OriginY, Resolution, LayerCount } = config;
  return {
    'min_zoom': 1,
    'projection': {
      'extent': [
        OriginX,
        OriginY,
        OriginX + Math.pow(2, LayerCount) * 256 * Resolution,
        OriginY + Math.pow(2, LayerCount) * 256 * Resolution,
      ]
    },
    'layer_cnt': LayerCount
  };
}

export function composedPath(e: any) {
  if (e.path) { return e.path; }
  let target = e.target;
  e.path = [];
  while (target.parentNode !== null) {
    e.path.push(target);
    target = target.parentNode;
  }
  e.path.push(document, window);
  return e.path;
}

export function getCompleteUrl(url: string | undefined) {
  if (!url) return '';
  return domains.web + url;
}

export function uuid() {
  return uuidv4().replace(/-/g, '');
}
/**
 * 获取数组前一个元素.
 * 如果前一个元素不存在, 就返回undefined
 */
export function getBefore<T>(arr: Array<T>, index: number): T | undefined {
  return index === 0 ? undefined : arr[index - 1];
}

/**
 * 判断两个数组是否有重复
 */
export function ifArrUnion(arr1: Array<string>, arr2: Array<string>): boolean {
  return arr1.findIndex((v) => arr2.includes(v)) >= 0;
}

export function getRgbStr(color: ColorResult) {
  return `rgba(${color.rgb.r},${color.rgb.g},${color.rgb.b},${color.rgb.a})`;
}
/*
 * 保存JSON文件
 */
export function saveJSONFile(content: string, fileName = '自定义地图'): void {
  const file = new File([content], `${fileName}.json`, {
    type: 'application/json',
  });
  saveAs(file);
}
/**
 * 图片压缩尺寸
 * @param w 目标宽度
 * @param h 目标高度
 */
export function resizeImage(src: string, w = 0, h = 0) {
  return new Promise<string>((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.height = h;
    canvas.width = w;
    const ctx = canvas.getContext('2d');
    const im = new Image();
    im.addEventListener('load', () => {
      ctx?.drawImage(im, 0, 0, w, h);
      resolve(canvas.toDataURL('image/png'));
    });
    im.addEventListener('error', reject);
    im.src = src;
  });
}


export function getCopyName(parentName: string) {
  const uuId = uuid().substr(0, 8);
  const fullName = `${parentName}_copy_${uuId}`;
  if (fullName.length > 50) {
    const moreLenght = fullName.length - 50;
    return fullName.substr(moreLenght);
  }
  return fullName;
}

export function getEmptyGeojson(): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: [],
  };
}

function firstUpperCase(str: string): string {
  return str.toLowerCase().replace(/( |^)[a-z]/g, (l) => l.toUpperCase());
}

export function generateVarible(...words: string[]): string {
  const upperCases = words.map((word, index) => {
    if (index === 0) return word;
    return firstUpperCase(word);
  });
  return upperCases.join('');
}

export function cloneDeep(data: any) {
  return JSON.parse(JSON.stringify(data));
}

// 非空数组
export function nonEmptyArray(data: any): boolean {
  return data && Array.isArray(data) && data.length > 0;
}

export function getUrlWithTheme(base: string, history: History.History) {
  if (history.location.search) {
    return base + history.location.search;
  }
  return base;
}

export function getTheme(): string {
  // 优先从xxx/?theme='dark'中获取
  const search = window.location.search;
  if (search) {
    const searchObj = qs.parse(search, {
      ignoreQueryPrefix: true,
    });
    if (searchObj.theme && typeof searchObj.theme === 'string') {
      return searchObj.theme;
    }
  }
  // theme加到了hash中
  const hash = window.location.hash;
  if (hash && hash.includes('?')) {
    const [, searchFromHash] = hash.split('?');
    const searchObjFromHash = qs.parse(searchFromHash);
    if (
      searchObjFromHash.theme &&
      typeof searchObjFromHash.theme === 'string'
    ) {
      return searchObjFromHash.theme;
    }
  }
  // 默认值
  return 'light';
}
/**
 * Deep diff between two object, using lodash
 * @param  {Object} object Object compared
 * @param  {Object} base   Object to compare with
 * @return {Object}        Return a new object who represent the diff
 */
export function difference(object: any, base: any) {
  function changes(ob: any, ba: any) {
    return transform(ob, function (result, value, key) {
      if (!isEqual(value, ba[key])) {
        // @ts-ignore
        result[key] =
          isObject(value) && isObject(ba[key])
            ? changes(value, ba[key])
            : value;
      }
    });
  }
  return changes(object, base);
}
export function findDelKey(object: any, base: any) {
  // let key:string;
  const keyList = Object.keys(base);
  for (let i = 0; i < keyList.length; i++) {
    if (!object[keyList[i]]) {
      return keyList[i];
    }
  }
}
// 校验纬度是否符合规范
// 经度
export function checkLng(lng: string) {
  const longrg =
    /^([+-])?(((\d|[1-9]\d|1[0-7]\d|0{1,3})\.\d+)|(\d|[1-9]\d|1[0-7]\d|0{1,3})|180\.0+|180)$/;
  if (!longrg.test(lng)) {
    return false;
  }
  return true;
}
// 纬度
export function checkLat(lat: string) {
  const latreg = /^([+-])?([0-8]?\d\.\d+|90\.0+|[0-8]?\d|90)$/;
  if (!latreg.test(lat)) {
    return false;
  }
  return true;
}
/**
 * 特殊字符串验证
 * @param rule
 * @param value
 * @returns
 */
export function checkSpecialCharacter(value: string) {
  const regEn = /[`=@＜＞€•¥「」~!@#$%^&*()+<>?:"{},/;'[\]\\]/;
  const regCn = /[·！#￥（——）：；“”‘、，|《。》？、【】]/;
  if (!(regEn.test(value) || regCn.test(value))) {
    return true;
  }
  return false;
}
export function formatDate(t: string) {
  const date = new Date(t);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = date.getHours() > 9 ? date.getHours() : `0${date.getHours()}`;
  const minutes =
    date.getMinutes() > 9 ? date.getMinutes() : `0${date.getMinutes()}`;
  const seconds =
    date.getSeconds() > 9 ? date.getSeconds() : `0${date.getSeconds()}`;
  return `${year}-${month}-${day} ${hour}:${minutes}:${seconds}`;
}

type UrlObject = {
  protocol: string;
  authority: string;
  path: string;
  params: Array<string>;
};
/**
 * 解析url地址
 * @param url url地址
 * @returns 解析结果数组 [协议,域名,路径,参数]
 */
export function parseUrl(url: string): UrlObject {
  const urlRe = /^(\w+):\/\/([^/?]*)(\/[^?]+)?\??(.+)?/;
  const parts = url.match(urlRe);
  if (!parts) {
    throw new Error('Unable to parse URL object');
  }
  return {
    protocol: parts[1],
    authority: parts[2],
    path: parts[3] || '/',
    params: parts[4] ? parts[4].split('&') : [],
  };
}
export function isEmptyValue(val: any) {
  return val === '' || val === undefined || val === null;
}


