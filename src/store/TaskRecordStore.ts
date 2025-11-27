import { action, runInAction, extendObservable, autorun } from 'mobx';
import { message } from 'antd';
import { getTaskFlowById, getByFlowIdAndNid } from '../api/task';
import { getWebsocketUrl } from '../api/common';
import { isEmptyValue } from '../utils';

export interface TaskInfo {
  id: number,
  taskFlowNum: string,
  robotName: string,
  robotImageUrl: string,
  taskExecuteStatusDesc: string,
  taskExecuteStatus: string,
  mapName: string
  installationId: string;
  productId: string;
}

export interface PointInfo {
  id: number,
  flowId: number,
  taskNodeName: string,
  nid: number,
  arriveTime: string
  actualTrack: string
  xcoordinate: string
  ycoordinate: string

}

export interface DeviceInfo {
  id: number,
  deviceId: number,
  nid: number,
  deviceName: string,
  deviceAction: string,
  deviceActionDesc: string,
  imageUrl: string,
  videoUrl: string,
  deviceImageUrl: string,
  createTime: string,
  arriveTime: string,

}

export interface ActualRobotInfo {
  deviceId: string,
  productId: string,
}

export class TaskRecordStore {
  taskID: string = ''
  websocketUrl: string = ''
  taskInfo: TaskInfo | undefined = undefined
  points: PointInfo[] = []
  devices: DeviceInfo[] = []
  videoUrl: string = 'http://192.168.9.30:30931/imagefile/test46.mp4'
  imageList: string[] = [
    'http://192.168.9.30:30931/imagefile/机械臂.png',
    'http://192.168.9.30:30931/imagefile/机械臂.png',
    'http://192.168.9.30:30931/imagefile/机械臂.png',
    'http://192.168.9.30:30931/imagefile/机械臂.png',
    'http://192.168.9.30:30931/imagefile/机械臂.png',
  ]
  pointDevice: DeviceInfo[] = []
  actualRobotInfo: ActualRobotInfo | undefined = undefined

  constructor() {
    extendObservable(this, {
      taskID: '',
      taskInfo: undefined,
      points: [],
      devices: [],
      pointDevice: [],
      videoUrl: '',
      imageList: [],
      websocketUrl: '',
      actualRobotInfo: undefined,
    });

    autorun(() => {
      if (this.taskID !== '') {
        this.loadTaskInfo();
      }
      if (this.websocketUrl === '' && localStorage.getItem('loginInfo')) {
        this.loadWebsocketUrl();
      }
    });
  }

  @action
  setTaskId = (taskID: string) => {
    this.taskID = taskID;
  }

  @action
  loadTaskInfo = async () => {
    if (!isEmptyValue(this.taskID)) {
      const res = await getTaskFlowById({ id: this.taskID });
      if (!isEmptyValue(res)) {
        runInAction(() => {
          this.taskInfo = {
            id: res.id,
            taskFlowNum: res.taskFlowNum,
            robotName: res.robotName,
            robotImageUrl: res.robotImageUrl,
            taskExecuteStatusDesc: res.taskExecuteStatusDesc,
            taskExecuteStatus: res.taskExecuteStatus,
            mapName: res.mapName,
            installationId: res.installationId,
            productId: res.productId,
          };
          this.points = res.dtfTaskStepDTOList;
          // @ts-ignore
          this.devices = res.dtfNodeActionRecordDTOList;
          console.log(res);
        });
      }
    }
  }

  @action
  loadWebsocketUrl = async () => {
    const res = await getWebsocketUrl();
    this.websocketUrl = res.webSocketUrl;
  }

  @action
  clearData = () => {
    this.taskID = '';
    this.taskInfo = undefined;
    this.points = [];
    this.devices = [];
    this.actualRobotInfo = undefined;
  }

  @action
  setActualRobotInfo = (data: ActualRobotInfo) => {
    this.actualRobotInfo = {
      deviceId: data.deviceId,
      productId: data.productId,
    };
  }

  @action
  loadPointInfo = async (nid: number) => {
    if (!isEmptyValue(this.taskID)) {
      const res = await getByFlowIdAndNid({ nid, flowId: this.taskID });
      if (!isEmptyValue(res)) {
        runInAction(() => {
          this.videoUrl = res.videoUrls[0];
          this.imageList = res.imageUrls;
          this.imageList = res.imageUrls;
          this.pointDevice = res.deviceActionDetails;
        });
      }
    }
  }
}

function generatePriviewImage(videoUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.addEventListener('loadeddata', event => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width,
        canvas.height);
      resolve(canvas.toDataURL('image/png'));
    });
  });
}

export default new TaskRecordStore();
