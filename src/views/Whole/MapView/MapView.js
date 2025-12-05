import React, {
    Component
} from 'react';
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import Image from 'ol/layer/Image';
import {
    inject,
    observer
} from 'mobx-react';
import SrcXYZ from 'ol/source/XYZ';
import {
    defaults as ControlDefaults
} from 'ol/control';
import {
    autorun,
} from 'mobx';
import Projection from 'ol/proj/Projection';
import 'ol/ol.css';
import VectorSource from 'ol/source/Vector';
import ImageStatic from 'ol/source/ImageStatic';
import VectorLayer from 'ol/layer/Vector';
import GeoJSON from 'ol/format/GeoJSON';
import {
    Feature
} from 'ol';
import {
    Point,
    Polygon
} from 'ol/geom';
// import {
//   connect
// } from 'dva';
import {
    Fill,
    Style
} from 'ol/style';
import Utils from './Utils';
import {
    guideStyle,
    initStyle,
    robotStyle,
    siteStyle,
    tralierStyle
} from './style';
import {
    MqttSource
} from '../../../utils/MqttSource';

function urlTile(mapName) {
    return `/api/map/tilemap/${mapName}/{z}/{x}/{y}`;
}

function resolveRootPath() {
    const url = window.location.origin + window.location.pathname;
    const segments = url.split('/');
    delete segments[segments.length - 1];
    return segments.join('/');
}

@inject('main')
@observer

// @connect(({
//   taskRecordStore,
// }) => {
//   return {
//     taskRecordStore,
//   };
// })

export default class MapView extends Component {
    disposerList = [];
    map = null
    tileLayer = null
    featureSource = null
    bGuidSource = null
    bGuidLayer = null
    linesSource = null
    linesLayer = null
    routeSource = null
    routeLayer = null
    mqttService = null
    robots = []
    robotLayer = null
    robotSource = null
    traliers = []
    tralierSource = null
    tralierLayer = null
    bgLayer = null
    bgSource = null

    constructor(props) {
        super(props);
    }

    componentDidMount() {
        this.map = new Map({
            target: 'olMap',
            layers: [],
            controls: ControlDefaults({
                rotate: false,
                zoom: false
            })
        });
        // this.initBgLayer();

        this.featureSource = new VectorSource();
        this.featureLayer = new VectorLayer({
            source: this.featureSource,
            // style: initStyle,
            style: (feature, index) => {
                if (feature.geometry instanceof Point) {

                } else {
                    return initStyle(feature, this.props.type ? this.props.type : 0);
                }
            },
            zIndex: 15
        });
        this.map.addLayer(this.featureLayer);

        this.robotSource = new VectorSource({});
        this.robotLayer = new VectorLayer({
            source: this.robotSource,
            zIndex: 30
        });
        this.map.addLayer(this.robotLayer);

        this.tralierSource = new VectorSource({});
        this.tralierLayer = new VectorLayer({
            source: this.tralierSource,
            zIndex: 30
        });
        this.map.addLayer(this.tralierLayer);

        this.bGuidSource = new VectorSource({});
        this.bGuidLayer = new VectorLayer({
            source: this.bGuidSource,
            style: guideStyle,
            zIndex: 16
        });
        this.map.addLayer(this.bGuidLayer);

        this.linesSource = new VectorSource();
        this.linesLayer = new VectorLayer({
            source: this.linesSource,
            style: (feature) => {
                return initStyle(feature, 1);
            },
            zIndex: 12
        });
        this.map.addLayer(this.linesLayer);

        this.routeSource = new VectorSource();
        this.routeLayer = new VectorLayer({
            source: this.routeSource,
            style: (feature) => {
                return initStyle(feature, 0);
            },
            zIndex: 14
        });
        this.map.addLayer(this.routeLayer);

        this.disposerList.push(autorun(() => {
            if (this.props.main.websocketUrl) {
                this.initMqttService(this.props.main.websocketUrl);
            }
            // const robotData = [{
            //     productId: 'robot4inspection',
            //     deviceId: '5d874be67477840a',
            // }, {
            //     productId: 'robot4inspection',
            //     deviceId: '1a949edc8e0d2dbc',
            // }];
            // this.robots = robotData;
            // this.subscribeRobots(robotData);
        }));
    }

    componentDidUpdate(nextProps: any) {
        if (this.props.deviceList.length) {
            this.robots = this.props.deviceList;
            this.subscribeRobots(this.props.deviceList);
        } else {
            this.robotSource.clear();
            this.robots.forEach(i => {
                this.mqttService.unsubscribeTopic(`/${i.productId}/${i.deviceId}`);
            });
            this.robots = [];
            this.mqttService = null;
        }
    }

    componentWillUnmount() {
        this.robotSource.clear();
        this.disposerList.map(disposer => disposer());
        this.robots.forEach(i => {
            this.mqttService.unsubscribeTopic(`/${i.productId}/${i.deviceId}`);
        });
        this.mqttService?.destroy();
        this.robots = [];
    }

    resetTileLayer(url, mapDetials, mapName) {
        if (url === null || url === undefined || mapDetials === null) {
            return;
        }
        if (this.tileLayer !== null) {
            this.map.removeLayer(this.tileLayer);
        }
        if (url.search('cf-all-map-ts-R') !== -1) {
            const width = 315.18672;
            const height = 393.9835;
            const x = -148.8045;
            const y = -183.7377;
            this.tileLayer = new Image({
                source: new ImageStatic({
                    url: 'static_assets/icon/factory-layer.png', // 根据需求添加
                    imageExtent: [
                        // -186.8045,
                        // -206.7377,
                        // 181.83505,
                        // 242.06049
                        x,
                        y,
                        x + width,
                        y + height
                    ]
                }),
                zIndex: 8
            });
        } else {
            this.tileLayer = new TileLayer({
                source: new SrcXYZ({
                    url: `static_assets/map/${mapName}/tilemap/{z}/{x}/{y}.png`,
                    wrapX: true,
                    projection: new Projection({
                        extent: mapDetials.projection.extent
                    })
                }),
                zIndex: 8
            });
        }
        this.map.addLayer(this.tileLayer);
    }

    clearTileLayer() {
        this.map.removeLayer(this.tileLayer);
    };

    resetView(mapDetials) {
        if (mapDetials === null) {
            return;
        }
        const minZoom = mapDetials.min_zoom === undefined ? 1 : mapDetials.min_zoom;
        // set map view param
        this.map.setView(
            new View({
                projection: new Projection({
                    extent: mapDetials.projection.extent
                }),
                center: [0, 0],
                zoom: minZoom + 1,
                minZoom,
                maxZoom: minZoom + mapDetials.layer_cnt
            }),
        );
    }

    initMqttService(mqttPath) {
        if (mqttPath !== null && mqttPath !== '' && this.mqttService === null) {
            this.mqttService = new MqttSource(mqttPath);

            // 注册消息接收方法
            this.mqttService.handleReceiveMessage = (topic, data) => {
                const [, productId, deviceId] = topic.split('/');

                // 获取机器人位置和姿态
                const coordinate = [data[0].pose.xyz[0], data[0].pose.xyz[1]];
                const yaw = data[0].pose.rpy[2];
                const status = data[0].run_state;

                this.updateRobotInfo({
                    productId,
                    deviceId,
                    coordinate,
                    yaw,
                    status
                });
            };
        }

    }

    // 订阅消息
    subscribeRobots(robots) {
        if (this.mqttService !== null) {
            this.mqttService.validateTopic(robots);
            robots.map((robot) => {
                const {
                    productId,
                    deviceId
                } = robot;
                this.mqttService.subscribeTopic({
                    productId,
                    deviceId
                });
            });
        }
    }

    updateTralierInfo(data) {
        if (this.tralierSource !== null) {
            if (data != null) {
                const coordinate = [data.xlocation, data.ylocation];
                let matchFlag = false;
                this.tralierSource.getFeatures().map(feature => {
                    if (feature.get('productId') === data.productId &&
                        feature.get('deviceId') === data.deviceId) {
                        matchFlag = true;
                        feature.getGeometry().setCoordinates(coordinate);
                        feature.setStyle(tralierStyle(data));
                    }
                });
                if (!matchFlag) {
                    const feature = new Feature({
                        geometry: new Point(coordinate),
                        label: data.deviceName
                    });
                    feature.set('id', data.id);
                    feature.set('productId', data.productId);
                    feature.set('deviceId', data.deviceId);
                    feature.setStyle(tralierStyle(data));
                    this.tralierSource.addFeature(feature);
                }
            }
        }
    }

    updateRobotInfo(robotInfo) {
        if (this.robotSource !== null) {
            let selectRobot = null;
            this.robots.map((robot) => {
                if (robot.productId === robotInfo.productId &&
                    robot.deviceId === robotInfo.deviceId) {
                    robot.coordinate = robotInfo.coordinate;
                    robot.yaw = robotInfo.yaw;
                    // robot.status = Date.now() - new Date(robot.respDate).getTime() < 60000 ? 1 : 0;
                    robot.status = robotInfo.status;
                    selectRobot = robot;
                }
            });
            if (selectRobot !== null) {
                let matchFlag = false;
                this.robotSource.getFeatures().map(feature => {
                    if (feature.get('productId') === selectRobot.productId &&
                        feature.get('deviceId') === selectRobot.deviceId
                    ) {
                        matchFlag = true;
                        feature.getGeometry().setCoordinates(selectRobot.coordinate);
                        feature.setStyle(robotStyle(selectRobot));
                        const styles = feature.getStyle();
                        styles.forEach(i => {
                            i.getImage().setScale(0.8, 0.8);
                        });
                    }
                });
                if (!matchFlag) {
                    this.robotSource.addFeature(this.createFeature(selectRobot));
                }
            }
        }
    }

    createFeature(robot) {
        const feature = new Feature({
            geometry: new Point(robot.coordinate),
        });
        feature.set('id', robot.id);
        feature.set('productId', robot.productId);
        feature.set('deviceId', robot.deviceId);
        feature.setStyle(robotStyle(robot));
        // if (this.props.scale === '2') {
        const styles = feature.getStyle();
        styles.forEach(i => {
            i.getImage().setScale(0.8, 0.8);
        });
        // }
        return feature;
    }

    updateSiteLayer(sitePoints) {
        if (this.siteSource !== null) {
            const features = sitePoints.map((point) => {
                point.coordinate = [Number(point.locX), Number(point.locY)];
                const feature = new Feature({
                    geometry: new Point(point.coordinate),
                    name: point.siteName
                });
                feature.setStyle(siteStyle(point.siteName));
                return feature;
            });
            this.siteSource.clear();
            this.siteSource.addFeatures(features);
        }
    }

    resetRoadLayer(roadJSON) {
        Utils.geojsonLoadAndHandle(this.featureSource, this.linesSource,
            this.bGuidSource,
            roadJSON,
            (feature) => {

            });
    }

    initBgLayer() {
        if (this.bgLayer) {
            return;
        }
        this.bgSource = new VectorSource();
        this.bgSource.addFeature(new Feature({
            geometry: new Polygon([
                [
                    [-10000, -10000],
                    [-10000, 10000],
                    [10000, 10000],
                    [10000, -10000],
                    [-10000, -10000]
                ]
            ]),
        }));
        this.bgLayer = new VectorLayer({
            source: this.bgSource,
            style: new Style({
                fill: new Fill({
                    color: '#eaeaea'
                })
            }),
            zIndex: 0
        });
        this.map.addLayer(this.bgLayer);
    }

    render() {
        return <div id="olMap"
            style={
                {
                    height: '100%',
                    backgroundColor: '#DDE7F5'
                }
            }
        />;
    }
}