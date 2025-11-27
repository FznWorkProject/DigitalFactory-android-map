import getRequestInstance from 'src/utils/getRequestInstance';
import { stringify } from 'qs';
import { domains } from 'src/config';

const baseAdapter = getRequestInstance(`${domains.base}/`);

interface IIdparams {
  id: string; // id
}

// 任务列表
export function getTaskList(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/task/getPage', params);
}

// 新增编辑任务
export function saveTask(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/task/saveTask', params);
}

// 任务详情
export function editTask(params: IIdparams): Promise<any> {
  return baseAdapter.post('/api/task/editTask', stringify(params));
}

// 任务类型
export function getTaskType(): Promise<any> {
  return baseAdapter.post('/api/enums/getTaskTypeEnum');
}

// 任务编号
export function getTaskNum(): Promise<any> {
  return baseAdapter.post('/api/task/getTaskNum');
}

// 规格型号
export function getDeviceSpections(params: any): Promise<any> {
  return baseAdapter.get('/api/enums/getDeviceSpections', {
    params,
  });
}

// 根据任务类型区别规格型号
export function getDeviceSpectionByTaskType(params: any): Promise<any> {
  return baseAdapter.post('/api/enums/getDeviceSpectionByTaskType', stringify(params));
}

// 根据规格查询设备
export function queryBySpecification(params: any): Promise<any> {
  return baseAdapter.post('/api/deviceManage/queryBySpecification', stringify(params));
}

// 启动任务
export function startTask(params: IIdparams): Promise<any> {
  return baseAdapter.raw.post('/api/task/startTask', stringify(params));
}

// 启用任务
export function ableTask(params: IIdparams): Promise<any> {
  return baseAdapter.raw.post('/api/task/ableOrDisableTask', stringify(params));
}

// 禁用任务
export function disableTask(params: IIdparams): Promise<any> {
  return baseAdapter.raw.post('/api/task/ableOrDisableTask', stringify(params));
}

// 删除任务
export function deleteTask(params: IIdparams): Promise<any> {
  return baseAdapter.raw.post('/api/task/deleteTask', stringify(params));
}

// 任务执行
export function getTaskRecordList(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/taskFlow/getPage', params);
}

// 暂停任务
export function stopTask(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/taskFlow/stopTask', stringify(params));
}

// 启动任务
export function resumeTask(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/taskFlow/resumeTask', stringify(params));
}

// 取消任务
export function cancleTask(params: any): Promise<any> {
  return baseAdapter.raw.post('/api/taskFlow/cancleTask', stringify(params));
}

// 验证任务名称
export function checkTaskName(params: any): Promise<any> {
  return baseAdapter.post('/api/task/checkTaskName', stringify(params));
}

// 所有点位
export function getAllMapsAndAreasAndPoints(): Promise<any> {
  return baseAdapter.raw.post('/api/point/getAllMapsAndAreasAndPointsNormalization');
}

// 设备类型
export function getDeviceTypeEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getDeviceTypeEnums');
}

// 查询子设备
export function queryByDeviceType(params: any): Promise<any> {
  return baseAdapter.post('/api/deviceManage/queryByDeviceType', stringify(params));
}

// 查询动作
export function getDeviceActionEnums(params: any): Promise<any> {
  return baseAdapter.post('/api/enums/getDeviceActionEnums', stringify(params));
}

// 点位类型枚举
export function getPointTypeEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getPointTypeEnums');
}

// 任务执行记录查询
export function getTaskFlowById(params: IIdparams): Promise<any> {
  return baseAdapter.post('/api/taskFlow/getTaskFlowById', stringify(params));
}
// 点位信息查询
export function getByFlowIdAndNid(params: { nid: number, flowId: string }): Promise<any> {
  return baseAdapter.post('/api/nodeActionRecord/getByFlowIdAndNid', stringify(params));
}

// 点位类型枚举
export function getTaskStrategyEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getTaskStrategyEnums');
}

// 任务状态枚举
export function getTaskStatusEnums(): Promise<any> {
  return baseAdapter.post('/api/enums/getTaskExecuteStatusEnum');
}
