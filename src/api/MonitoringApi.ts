import getRequestInstance from 'src/utils/getRequestInstance';
import { domains } from 'src/config';
import { stringify } from 'qs';

const baseAdapter = getRequestInstance(`${domains.base}/`);

// 读取地图配置文件
export function getMapConfig(map: string): Promise<any> {
    return baseAdapter.get(`/api/map/config/${map}`)
}

// 获取地图所有名称
export function getAllMaps(): Promise<any> {
    return baseAdapter.get(`/api/map/getAllMaps`)
}

// 获取路网信息
export function getRoadJsonByMap(map: string): Promise<any> {
    return baseAdapter.get(`/api/map/getRoadMapJson/${map}`)
}

// 获取地图瓦片地址
export function getTileMapAddr(map: string): string {
    return `${domains.base}/api/map/tilemap/${map}/{z}/{x}/{y}.png`
}

// 删除点位
export function pointDelete(params?: any): Promise<any> {
    return baseAdapter.raw.post('/api/point/delete', stringify(params));
}

// 删除区域
export function areaDelete(params?: any): Promise<any> {
    return baseAdapter.raw.post('/api/area/delete', stringify(params));
}