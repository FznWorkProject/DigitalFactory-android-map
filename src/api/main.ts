import getRequestInstance from 'src/utils/getRequestInstance';
import { domains } from 'src/config';
import { stringify } from 'qs';

const baseAdapter = getRequestInstance(`${domains.base}/`);

// 获取地图瓦片地址
export function getTileMapAddr(map: string): string {
    return `${domains.base}/api/map/tilemap/${map}/{z}/{x}/{y}`;
}

// 读取地图配置文件
export function getMapConfig(map: string): Promise<any> {
    return baseAdapter.get(`/api/map/config/${map}`);
}

// 获取路网信息
export function getRoadJsonByMap(map: string): Promise<any> {
    return baseAdapter.get(`/api/map/getRoadMapJson/${map}`);
}

// 获取当前地图所有的区
export function getAllAreas(param: { 'mapName': string }): Promise<any> {
    return baseAdapter.post(`/api/area/getAllArea?${stringify(param)}`);
}

// 获取当前地图所有的点
export function getAllPonits(param: { 'mapName': string }): Promise<any> {
    return baseAdapter.post(`/api/point/getAllPointByMapName?${stringify(param)}`);
}

// 获取拖斗位置
export function getTrailerPosition(): Promise<any> {
    return baseAdapter.post('/api/yjs/preparation/getTrailerPosition');
}

// 获取点位类型枚举
export function getPointTypeEnums(): Promise<any> {
    return baseAdapter.post('/api/enums/getPointTypeEnums');
}

// 获取当前机器人正在执行的任务记录
export function getExecutingTaskByDeviceId(params: any): Promise<any> {
    return baseAdapter.post('/api/home/getExecutingTaskByDeviceId', stringify(params));
}

// 根据pad序列码获取地图数据
export function getOneMapInfoByPadSn(params: any): Promise<any> {
    return baseAdapter.post('/api/padConfig/getOneMapInfoByPadSn', stringify(params));
}
