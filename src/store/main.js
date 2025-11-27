import {
  action,
  extendObservable,
  runInAction,
  autorun,
} from 'mobx';
import {
  getAllAreas,
  getRoadJsonByMap,
  getMapConfig,
  getAllPonits,
  getPointTypeEnums,
} from 'src/api/main';
import {
  getWebsocketUrl
} from '../api/common';

import {
  isEmptyValue,
  convertMapConfigToViewProps,
} from '../utils';

// 可观察属性
const OBSERVABLE = {
  roadDatas: {},
  viewProps: {},
  allArea: [],
  allPoint: [],
  pointType: [],
  websocketUrl: '',
  interactivePoint: {},
};

class Main {
  constructor() {
    extendObservable(this, {
      ...OBSERVABLE,
    });

    autorun(() => {
      if (this.websocketUrl === '') {
        this.loadWebsocketUrl();
      }
    });
  }

  @action
  loadWebsocketUrl = async () => {
    const res = await getWebsocketUrl();
    this.websocketUrl = res.webSocketUrl;
  }

  @action.bound async loadMapConfig(mapName) {
    const res = await getMapConfig(mapName);
    if (res !== undefined) {
      runInAction(() => {
        this.setViewProps(convertMapConfigToViewProps(res));
      });
    }
  }

  @action.bound setInteractivePoint = (data) => {
    this.interactivePoint = data;
  }

  @action.bound setViewProps = (viewProps) => {
    this.viewProps = viewProps;
  }

  @action.bound async setRoadDatas(mapName) {
    const res = await getRoadJsonByMap(mapName);
    if (res !== undefined) {
      runInAction(() => {
        this.roadDatas = res;
      });
    }
  }

  @action.bound async setAllArea(mapName) {
    const res = await getAllAreas({
      mapName
    });
    if (!isEmptyValue(res)) {
      runInAction(() => {
        this.allArea = res;
      });
    }
  }

  @action.bound async setPointTypeEnums() {
    const res = await getPointTypeEnums();
    if (!isEmptyValue(res)) {
      runInAction(() => {
        this.pointType = res;
      });
    }
  }

  @action.bound async setAllPoint(mapName) {
    const res = await getAllPonits({
      mapName
    });
    if (!isEmptyValue(res)) {
      runInAction(() => {
        this.allPoint = res;
      });
    }
  }
}

export default new Main();