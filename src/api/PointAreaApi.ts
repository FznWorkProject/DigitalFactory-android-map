import getRequestInstance from 'src/utils/getRequestInstance';
import { domains } from 'src/config';
import { stringify } from 'qs';

const baseAdapter = getRequestInstance(`${domains.base}/`);

// 点位信息编辑或保存
export interface AddOrUpdatePointQueryType {
    'areaId': number,
    'mapName': string,
    'name': string,
    'nid': string,
    'pointTypeCode': string,
    'xlocation': string,
    'ylocation': string
}
export function addOrUpdatePoint(param: AddOrUpdatePointQueryType): Promise<any> {
    return baseAdapter.post('/api/point/editOrSavePoint', param);
}

// 查询点位信息
export function getPointInfo(param: { 'mapName': string, 'nid': string }): Promise<any> {
    return baseAdapter.post('/api/point/query', param);
}

// 区域信息查询
export function getAreaInfo(param: { 'mapName': string, 'areaId': string }): Promise<any> {
    return baseAdapter.post('/api/area/query', param);
}

// 区域删除
export function deleteArea(param: { 'mapName': string, 'id': string }): Promise<any> {
    return baseAdapter.post(`/api/area/delete?${stringify(param)}`);
}

// 区域信息更新或保存
export interface AddOrUpdateAreaQueryType {
    'id': number,
    'areaLocation': string,
    'color': string,
    'mapName': string,
    'name': string,
    'pointsNidList': string[]
}
export function addOrUpdateArea(param: AddOrUpdateAreaQueryType): Promise<any> {
    return baseAdapter.post('/api/area/editOrSave', param);
}
// 区域名称校验
export function areaNameCheck(param: { 'mapName': string, name: string }): Promise<any> {
    return baseAdapter.post(`/api/area/checkAreaNameUnique?${stringify(param)}`);
}

// 点位名称校验
export function pointNameCheck(param: { 'mapName': string, name: string }): Promise<any> {
    return baseAdapter.post(`/api/point/checkPointNameUnique?${stringify(param)}`);
}

// 获取当前地图所有的区
export function getAllAreas(param: { 'mapName': string }): Promise<any> {
    return baseAdapter.post(`/api/area/getAllArea?${stringify(param)}`);
}

// 获取当前地图所有的点
export function getAllPonits(param: { 'mapName': string }): Promise<any> {
    return baseAdapter.post(`/api/point/getAllPointByMapName?${stringify(param)}`);
}

// 获取所有的点位类型
export function getPointTypes(): Promise<any> {
    return baseAdapter.post('/api/enums/getPointTypeEnums');
}
