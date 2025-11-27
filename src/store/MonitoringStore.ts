import { action, autorun, extendObservable, runInAction } from 'mobx';
import { getMapConfig, getRoadJsonByMap, getAllMaps } from 'src/api/MonitoringApi';
import { convertMapConfigToViewProps } from 'src/utils/index';

interface MonitoringStoreState {
    maps?: string[],
    roadDatas?: JSON,
    selectMap?: string,
    viewProps?: ViewProps
}

interface ViewProps {
    'min_zoom': number,
    'projection': {
        'extent': number[]
    },
    'layer_cnt': number
}

class MonitoringStore implements MonitoringStoreState {
    maps?: string[];
    roadDatas?: any;
    selectMap?: string
    viewProps?: ViewProps
    constructor() {
        extendObservable(this, {
            maps: [],
            roadDatas: {},
            selectMap: '',
            viewProps: {}
        });
        // 设置默认选择地图
        autorun(() => {
            if (this.maps.length !== 0) {
                this.setSelectMap(this.maps[0]);
            }
        });

        // 监听地图变化 加载地图配置、 加载道路数据
        autorun(() => {
            if (this.selectMap !== '') {
                this.loadMapConfig(this.selectMap);
                this.loadRoads(this.selectMap);
            }
        });
    }

    @action
    loadMaps = async () => {
        const res = await getAllMaps();
        if (res !== undefined) {
            runInAction(() => {
                this.maps = res;
            });
        }
    }

    @action
    loadMapConfig = async (map: string) => {
        const res = await getMapConfig(map);
        if (res !== undefined) {
            runInAction(() => {
                this.setViewProps(convertMapConfigToViewProps(res));
            });
        }
    }

    @action
    loadRoads = async (map: string) => {
        const res = await getRoadJsonByMap(map);
        if (res !== undefined) {
            runInAction(() => {
                this.roadDatas = res;
            });
        }
    }

    @action
    setSelectMap = (map: string) => {
        this.selectMap = map;
    }

    @action
    setViewProps = (viewProps: ViewProps) => {
        this.viewProps = viewProps;
    }

    @action
    clearData = () => {
        this.selectMap = '';
        this.roadDatas = {};
        this.viewProps = {};
    }

}

export default new MonitoringStore();