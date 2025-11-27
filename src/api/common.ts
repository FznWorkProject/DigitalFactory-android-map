import getRequestInstance from 'src/utils/getRequestInstance';
import { domains } from 'src/config';
import { stringify } from 'qs';

const baseAdapter = getRequestInstance(`${domains.base}/`);

// 上传图片
export function uploadFile(params: any): Promise<any> {
  return baseAdapter.post('api/image/upload', params);
}

// 获取所有地图
export function getAllMaps(): Promise<any> {
  return baseAdapter.get('/api/map/getAllMaps');
}

// 获取地址
export function getWebsocketUrl(): Promise<any> {
  return baseAdapter.get('/api/map/getWebsocketUrl');
}

// 规格型号
export function getDeviceSpections(params?: any): Promise<any> {
  return baseAdapter.post('/api/enums/getDeviceSpections', {
    params,
  });
}

// 启停枚举
export function getEnableEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getEnableEnums');
}

// 地图 - 区域 - 点位树
export function getAllMapsAndAreasAndPoints(): Promise<any> {
  return baseAdapter.post('/api/point/getAllMapsAndAreasAndPointsNormalization');
}

// 地图 - 区域 - 点位树 - 筛选
export function getPointTreeAndSelectByLikePointName(params?: any): Promise<any> {
  return baseAdapter.post('/api/point/getPointTreeAndSelectByLikePointName', stringify(params));
}

// 退出登录
export function logout(params?: any): Promise<any> {
  return baseAdapter.raw.post('/logout', stringify(params));
}

// 设备类型
export function getDeviceTypeEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getDeviceTypeEnums');
}

// 根据地图获取机器人
export function getRobotsList(params: any): Promise<any> {
  return baseAdapter.post('/api/deviceManage/queryAGraph', stringify(params));
}