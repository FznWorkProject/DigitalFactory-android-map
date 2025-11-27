import { action, runInAction, extendObservable, autorun } from 'mobx';
import { message } from 'antd';

import {
    AddOrUpdatePointQueryType,
    AddOrUpdateAreaQueryType,
    addOrUpdateArea,
    getAllAreas,
    getAllPonits,
    getAreaInfo,
    getPointInfo,
    addOrUpdatePoint,
    areaNameCheck,
    deleteArea,
    getPointTypes
} from 'src/api/PointAreaApi';
import monitoringStore from './MonitoringStore';
import { isEmptyValue } from '../utils';

interface Point {
    name: string,
    x: string,
    y: string,
    type: string,
}
interface Area {
    name: string,
    feature: string,
    points: Point[]
}

interface PointStoreState {
    areas?: any[]
    pointTypes?: any[]
}

class PointStore implements PointStoreState {
    areas = []
    pointTypes = []
    points = []

    constructor() {
        extendObservable(this, {
            areas: [],
            pointTypes: [],
            points: []
        });

        // 监听地图的变化， 加载所有的面
        autorun(() => {
            if (!isEmptyValue(monitoringStore.selectMap)) {
                this.loadAllArea(monitoringStore.selectMap);
                this.loadAllPoint(monitoringStore.selectMap);
            }
        });

    }

    @action
    addOrUpdateArea = async (param: AddOrUpdateAreaQueryType) => {
        try {
            const res = await addOrUpdateArea(param);
            this.loadAllArea(monitoringStore.selectMap);
            message.success('保存成功');
        } catch (error) {
            this.loadAllArea(monitoringStore.selectMap);
            message.error(error.msg);
        }
    }

    @action
    loadAllArea = async (mapName: string) => {
        const res = await getAllAreas({ mapName });
        if (!isEmptyValue(res)) {
            runInAction(() => {
                this.areas = res;
            });
        }
    }

    @action
    loadPointTypes = async () => {
        const res = await getPointTypes();
        if (!isEmptyValue(res)) {
            runInAction(() => {
                this.pointTypes = res;
            });
        }
    }

    @action
    loadAllPoint = async (mapName: string) => {
        const res = await getAllPonits({ mapName });
        if (!isEmptyValue(res)) {
            runInAction(() => {
                this.points = res;
            });
        }
    }

    @action
    updatePoint = async (param: AddOrUpdatePointQueryType) => {
        try {
            const res = await addOrUpdatePoint(param);
            this.loadAllPoint(monitoringStore.selectMap);
            message.success('保存成功');
        } catch (error) {
            message.error(error.msg);
            this.loadAllPoint(monitoringStore.selectMap);
        }

    }

    @action
    deleteArea = async (areaId: string) => {
        try {
            const res = await deleteArea({ mapName: monitoringStore.selectMap, id: areaId });
            message.success('删除成功');
            this.loadAllArea(monitoringStore.selectMap);
        } catch (error) {
            message.error(error.msg);
            this.loadAllArea(monitoringStore.selectMap);
        }
    }

}

export default new PointStore();