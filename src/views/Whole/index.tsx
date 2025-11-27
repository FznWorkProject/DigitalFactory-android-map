import React, { useEffect, useState, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { Button, Select,message } from 'antd';
import { MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { observer } from 'mobx-react';
import useStores from 'src/utils/useStores';
import VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import CircleStyle from 'ol/style/Circle';
import { getAllMaps, getRobotsList } from 'src/api/common';
import { getTileMapAddr, getOneMapInfoByPadSn, getAllPonits, getMapConfig, getRoadJsonByMap , getAllAreas , getTrailerPosition } from 'src/api/main';
import { Fill, Stroke, Style, Text, Icon as OlIcon } from 'ol/style';
import { Feature, MapBrowserEvent, Overlay } from 'ol';
import { LineString, Point, Polygon } from 'ol/geom';
import classNames from 'classnames';
import defaultImg from './images/robot.png';
import falut from './images/fault.svg';
import icon1 from './images/icon-1.svg';
import icon2 from './images/icon-2.svg';
import icon3 from './images/icon-3.svg';
import icon4 from './images/icon-4.svg';
import icon5 from './images/icon-5.svg';
import styles from './index.module.less';
import MapView from './MapView/MapView';
import magnifyWeb from 'src/assets/svgs/webview_magnify.svg';
import reduceWeb from 'src/assets/svgs/webview_reduce.svg';
import resetWeb from 'src/assets/svgs/webview_reset.svg';
import { initStyle } from './MapView/style';
import { composedPath, getCompleteUrl, convertMapConfigToViewProps } from '../../utils';

interface ViewProps {
  'min_zoom': number,
  'projection': {
    'extent': number[]
  },
  'layer_cnt': number
}

const { Option } = Select;

function parsePoints(points: string) {
  // eslint-disable-next-line no-invalid-regexp
  const reg1 = new RegExp('\\[', 'g');
  const reg2 = new RegExp(']', 'g');
  const pointsStr = points.replace(reg1, '').replace(reg2, '').split(',');

  const res: number[][] = [];
  const length = pointsStr.length / 2;
  for (let i = 0; i < length; i++) {
    if (!pointsStr[2 * i] || !pointsStr[2 * i + 1]) return;
    const point = [Number.parseFloat(pointsStr[2 * i].replace(' ', '')),
    Number.parseFloat(pointsStr[2 * i + 1].replace(' ', ''))];
    res.push(point);
  }
  return res;
}

let timer = null;

export const Index = () => {
  let selectFeature: Feature | undefined;
  let previouStyle: Style | Style[] | undefined;
  let popContent: HTMLElement | null | undefined;
  let overLay: Overlay | undefined;

  const mapRef = useRef();
  const wholeRef = useRef({});
  const currentId = useRef();
  const mapNameRef = useRef('');
  const [viewProps, setViewProps] = useState({});
  const [mapData, setMapData] = useState([]);
  const [selectMap, setSelectMap] = useState('');
  // const [allArea, setAllArea] = useState();
  const [mapZoom, setMapZoom] = useState(2);
  const [deviceList, setDeviceList] = useState([]);
  const [infoVisible, setInfoVisible] = useState(false);
  const [infoData, setInfoData] = useState({});
  const pointSource = new VectorSource();
  const pointLayer = new VectorLayer({
    source: pointSource,
    zIndex: 14,
    // @ts-ignore
    style: feature => {
      return initStyle(feature, 0);
    },
  });

  const areaSource = new VectorSource();
  const areaLayer = new VectorLayer({
    source: areaSource,
    zIndex: 13,
    style: new Style({
      fill: new Fill({
        color: 'rgba(255, 255, 255, 0.2)',
      }),
      stroke: new Stroke({
        color: '#ffcc33',
        width: 2,
      }),
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({
          color: '#ffcc33',
        }),
      }),
    }),
  });

  useEffect(() => {
    mapRef.current?.map.addLayer(pointLayer);
    mapRef.current?.map.addLayer(areaLayer);
    popContent = document.getElementById('popup');
    const params = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info')) : {};
    if (!params.padSn) {
      getAllMaps().then(res => {
        setSelectMap(res[0]);
        setMapData(res);
        mapNameRef.current = res[0];
      });
    } else {
      loadWholeData();
      if (timer) {
        clearInterval(timer);
      }
      timer = setInterval(() => {
        intervalLoad();
      }, 1000);
    }
    document.addEventListener('mousedown', mapClickListener);

    return () => {
      document.removeEventListener('mousedown', mapClickListener);
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);

  useEffect(() => {
      // 每1秒触发一次请求
      const intervalId = setInterval(trailerPositionData, 5000);
      return () => clearInterval(intervalId);
  }, []);

  const trailerPositionData = () => {
     getTrailerPosition().then(res => {
      const trailerPosition = res.data;
      if (res.length !== 0) {
        trailerPosition.forEach((item) => {
          mapRef.current?.updateTralierInfo(item);
        });
      }
    });
  };

  useEffect(() => {
    const params = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info')) : {};
    if (selectMap && !params.padSn) {
      setDeviceList([]);
      mapRef.current?.routeSource.clear();
      loadWholeMapData(selectMap);
      if (timer) {
        clearInterval(timer);
      }
      timer = setInterval(() => {
        intervalMapLoad(selectMap);
      }, 2000);
    }
  }, [selectMap]);

  // useEffect(() => {
  //   handleLoadArea(allArea);
  // }, [allArea]);
  const loadAllArea = (mapName: string) => {
    getAllAreas({ mapName }).then(res => {
       handleLoadArea(res);
    });
  };

  const handleLoadArea = (data : any) => {
    if (data.length !== 0) {
      areaSource.clear();
      data.forEach((area: any) => {
        const feature = new Feature();
        const polygon = new Polygon([]);
        try {
          polygon.setCoordinates(JSON.parse(area.areaLocation));
        } catch (error) {
          message.error('数据解析失败');
          return null;
        }

        feature.setGeometry(polygon);
        feature.set('name', area.name);
        feature.set('areaId', area.id);
        feature.set('color', area.color);
        feature.set('opacity', area.transparency);
        feature.setStyle(createStyleByPolygonProps({
          ...area,
          opacity: area.transparency
        }));
        areaSource.addFeature(feature);
      });
    }
  };

  const createStyleByPolygonProps = (polygonProps: any) => {
    return new Style({
      fill: new Fill({
        color: `rgba(${polygonProps.color}, ${polygonProps.opacity})`, // #80f0c0
      }),
      text: new Text({
        text: polygonProps.name,
        font: '400 14px serif',
        fill: new Fill({ color: '#ffffff' }),
        padding: [5, 10, 5, 10],
      })
    });
  };

  const loadWholeMapData = (map: string) => {
    fetchMapConfig(map);
    fetchRoadJsonByMap(map);
    getRobotsList({ mapName: map }).then(res => {
      if (!res) return;
      wholeRef.current = { robotList: res };
      const arr = res.map(i => {
        if (i.trajectory) {
          const routes = parsePoints(i.trajectory);
          addLineToMap(routes);
        }
        return {
          id: i.id,
          status: i.robotStatus,
          productId: i.productId,
          deviceId: i.installationId,
        };
      });
      setDeviceList(arr);
    });
  };

  const intervalMapLoad = (map: string) => {
    getRobotsList({ mapName: map }).then(res => {
      if (!res) return;
      wholeRef.current = { robotList: res };
      if (currentId.current) {
        const current = res.find(i => i.id === currentId.current);
        setInfoData(current);
      }
      mapRef.current?.routeSource.clear();
      const arr = res.map(i => {
        if (i.trajectory) {
          const routes = parsePoints(i.trajectory);
          addLineToMap(routes);
        }
        return {
          id: i.id,
          status: i.robotStatus,
          productId: i.productId,
          deviceId: i.installationId,
        };
      });
      setDeviceList(arr);
    });
  };

  const fetchMapConfig = (mapName: string) => {
    getMapConfig(mapName).then(res => {
      const config = convertMapConfigToViewProps(res);
      setViewProps(config);
      mapRef.current?.resetView(config);
      mapRef.current?.resetTileLayer(getTileMapAddr(mapName),
        config, mapName);
    });
  };

  const fetchRoadJsonByMap = (mapName: string) => {
    mapRef.current?.resetRoadLayer({
      type: 'FeatureCollection',
      features: []
    });
    getRoadJsonByMap(mapName).then(res => {
      if (!res) return;
      const datas = {
        type: 'FeatureCollection',
        features: res.features.filter((item: any) => {
          return item.geometry.type !== 'Point';
        })
      };
      mapRef.current?.resetRoadLayer(datas);
    });
  };

  const loadWholeData = () => {
    const params = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info')) : {};
    if (!params.padSn) return;
    getOneMapInfoByPadSn({ padSn: params.padSn }).then(res => {
      wholeRef.current = res;
      mapNameRef.current = res.mapName;
      if (res.mapName) {
        fetchMapConfig(res.mapName);
        fetchRoadJsonByMap(res.mapName);
        loadPoint(res.mapName, res.nid);
        loadAllArea(res.mapName);
      }
      if (res.robotList?.length) {
        mapRef.current?.routeSource.clear();
        const arr = res.robotList.map(i => {
          if (i.trajectory) {
            const routes = parsePoints(i.trajectory);
            addLineToMap(routes);
          }
          return {
            id: i.id,
            status: i.robotStatus,
            productId: i.productId,
            deviceId: i.installationId,
          };
        });
        setDeviceList(arr);
      }
    });
  };

  const intervalLoad = () => {
    const params = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info')) : {};
    if (!params.padSn) return;
    getOneMapInfoByPadSn({ padSn: params.padSn }).then(res => {
      if (!res) return;
      wholeRef.current = res;
      if (currentId.current) {
        const current = res.robotList.find(i => i.id === currentId.current);
        setInfoData(current);
      }
      if (res.robotList?.length) {
        mapRef.current?.routeSource.clear();
        const arr = res.robotList.map(i => {
          if (i.trajectory) {
            const routes = parsePoints(i.trajectory);
            addLineToMap(routes);
          }
          return {
            id: i.id,
            status: i.robotStatus,
            productId: i.productId,
            deviceId: i.installationId,
          };
        });
        setDeviceList(arr);
      }
    });
  };

  const loadPoint = (mapName: string, nid: string) => {
    getAllPonits({ mapName }).then(res => {
      const point = res.find(i => i.nid === nid);
      addPointToMap(point);
    });
  };

  const addPointToMap = (point) => {
    const point_ = [Number.parseFloat(point.xlocation), Number.parseFloat(point.ylocation)];
    const feature = new Feature({ geometry: new Point(point_) });
    feature.set('nid', point.nid);
    pointSource.addFeature(feature);
  };

  const addLineToMap = (points: any) => {
    const feature = new Feature({
      geometry: new LineString(points)
    });
    mapRef.current?.routeSource.addFeature(feature);
  };

  const mapClickListener = useCallback((event) => {
    const path = composedPath(event);
    // eslint-disable-next-line
    for (const element of path) {
      if (element instanceof Document) {
        break;
      }
      if (element.matches('.ant-card-actions') || element.matches('.action-wrapper')
        || element.matches('#popup') || element.matches('.ant-modal-content')) {
        return;
      }
    }
    const mapEvent = new MapBrowserEvent('click', mapRef.current?.map, event);
    const features = mapRef.current?.map.getFeaturesAtPixel(mapEvent.pixel, {
      layerFilter: (layer) => {
        if (layer.values_.zIndex === 14 || layer.values_.zIndex === 15) {
          return true;
        }
        return false;

      }
    });
    const robotFeature = mapRef.current?.map.getFeaturesAtPixel(mapEvent.pixel, {
      layerFilter: (layer) => {
        if (layer.values_.zIndex === 30) {
          return true;
        }
        return false;

      }
    });
    if (robotFeature.length > 0) {
      const robot = robotFeature[0];
      const id = robot.get('id');
      currentId.current = id;
      const current = wholeRef.current?.robotList.find(i => i.id === id);
      transferRobotId(JSON.stringify({
        status: true,
        id: current.id,
        deviceId: current.deviceId,
        mapName: mapNameRef.current,
      }));
      // setInfoVisible(true);
      // setInfoData(current);
    } else {
      transferRobotId(JSON.stringify({
        status: false,
        id: '',
        deviceId: '',
        mapName: '',
      }));
      // currentId.current = undefined;
      // setInfoVisible(false);
    }
  }, []);

  const taskStatusColor = (s) => {
    switch (s) {
      case 1: // 蓝色
        return '#0848C1';
      case 3: // 灰色
        return '#6B7B99';
      case 0: // 绿色
        return '#008A4F';
      case 2: // 红色
        return '#E44834';
      default:
        return '#0848C1';
    }
  };

  const taskStatusClass = (s: number) => {
    switch (s) {
      case 1: // 蓝色
        return styles.blue;
      case 3: // 灰色
        return styles.grey;
      case 0: // 绿色
        return styles.green;
      case 2: // 红色
        return styles.orange;
      default:
        return styles.blue;
    }
  };

  const robotStatusfield = (s: number) => {
    switch (s) {
      case 1: // 蓝色/占用
        return '占用中';
      case 3: // 灰色/离线
        return '离线中';
      case 0: // 绿色/空闲
        return '空闲中';
      case 2: // 红色/故障
        return '故障中';
      default:
        return '';
    }
  };

  const executeStatusfield = (s: number) => {
    switch (s) {
      case 0:
        return '未执行';
      case 1:
        return '执行中';
      case 2:
        return '已完成';
      case 3:
        return '执行失败';
      default:
        return '未执行';
    }
  };

  const executeStatusIcon = (s: number) => {
    switch (s) {
      case 0:
        return icon3;
      case 1:
        return icon2;
      case 2:
        return icon4;
      case 3:
        return icon5;
      default:
        return icon3;
    }
  };

  const executeStatusStyle = (s: number) => {
    switch (s) {
      case 0:
        return { backgroundColor: '#EDEDED', color: '#D6D6D6' };
      case 1:
        return { backgroundColor: '#DCF1DD', color: '#5FD26C' };
      case 2:
        return { backgroundColor: '#D5E9FF', color: '#419CFF' };
      case 3:
        return { backgroundColor: '#FFCFCF', color: '#F53F3F' };
      default:
        return { backgroundColor: '#EDEDED', color: '#D6D6D6' };
    }
  };

  const handleMapChange = (e: string) => {
    setSelectMap(e);
    mapNameRef.current = e;
  };

  return (
    <div className={styles.container}>
      {
        selectMap && <div className={styles['map-select']}>
          <Select style={{ width: '250px' }} value={selectMap} onChange={handleMapChange}>
            {
              mapData.map((i: string) => {
                return <Option key={i} value={i}>{i}</Option>;
              })
            }
          </Select>
        </div>
      }
      <MapView ref={mapRef} deviceList={deviceList} type={1} />
      <div id="popup" className={styles['map-popup']} />
      <div className={styles['zoom-box']}>
        {/* <Button disabled={
          mapZoom === viewProps.min_zoom + viewProps.layer_cnt
        } onClick={() => {
          const view = mapRef.current?.map.getView();
          view.setZoom(view.getZoom() + 1);
          setMapZoom(view.getZoom());

        }} style={{ marginBottom: '10px' }} icon={<PlusOutlined />} />
        <Button disabled={mapZoom === viewProps.min_zoom}
          onClick={() => {
            const view = mapRef.current?.map.getView();
            view.setZoom(view.getZoom() - 1);
            setMapZoom(view.getZoom());
          }} icon={<MinusOutlined />} /> */}
                  <img src={resetWeb}
                      style={{ marginBottom: '1px' , marginRight: '5px',width: 55 , height: 55}}
                      onClick={() => {
                          mapRef.current?.resetView(viewProps);
                  }}/>
          
                  <img src={magnifyWeb}
                      style={{ marginBottom: '1px' , marginRight: '5px',width: 55 , height: 55}} 
                      onClick={() => {
                        const view = mapRef.current?.map.getView();
                        view.setZoom(view.getZoom() + 1);
                        setMapZoom(view.getZoom());
                  }}/>
          
                  <img src={reduceWeb}
                      style={{ marginBottom: '120px' , marginRight: '5px',width: 55 , height: 55}}
                      onClick={() => {
                          const view = mapRef.current?.map.getView();
                        view.setZoom(view.getZoom() - 1);
                        setMapZoom(view.getZoom());
                  }}/>
                  
      </div>
      {
        infoVisible && <div className={styles['device-content']}>
          <div className={classNames(styles.top, taskStatusClass(infoData.robotStatus))}>
            <div className={styles['image-box']}>
              <img src={infoData.imageUrls && getCompleteUrl(infoData.imageUrls.split(',')[0]) || defaultImg} alt="" />
            </div>
            <div className={styles.title}>{infoData.deviceName}</div>
            <div className={styles['small-title']} style={{ backgroundColor: taskStatusColor(infoData.robotStatus) }}>{robotStatusfield(infoData.robotStatus)}</div>
          </div>
          <div className={styles.center}>
            {
              infoData.robotStatus === 2 && infoData.eventRecord && <div style={{ padding: 12 }}>
                <div className={styles.fault}>
                  <div>
                    <img src={falut} alt="" />
                    <span>故障</span>
                  </div>
                  <div>{infoData?.eventRecord?.message}</div>
                </div>
              </div>
            }
            {
              infoData.dtfNodeActionRecordDTOList && infoData.dtfNodeActionRecordDTOList.length > 0 &&
              infoData.dtfNodeActionRecordDTOList.map((item, index) => {
                return (
                  <div key={index} style={{ padding: '0 12px' }}>
                    <div className={styles.line}>
                      <div className={styles['line-1']}>
                        <img src={icon1} alt="" />
                        <div className={styles.title}>{item.deviceName || infoData.deviceName}</div>
                      </div>
                      <div className={styles['line-2']}>
                        <div>
                          <img src={executeStatusIcon(item.executeStatus)} alt="" />
                          <div>{item.deviceActionDesc}</div>
                        </div>
                        <div style={executeStatusStyle(item.executeStatus)}>{executeStatusfield(item.executeStatus)}</div>
                      </div>
                    </div>
                  </div>
                );
              })
            }
            {/* <div style={{ padding: '0 12px' }}>
              <div className={styles.line}>
                <div className={styles['line-1']}>
                  <img src={icon1} alt="" />
                  <div className={styles.title}>机械臂1</div>
                </div>
                <div className={styles['line-2']}>
                  <div>
                    <img src={executeStatusIcon(3)} alt="" />
                    <div>上货点</div>
                  </div>
                  <div style={executeStatusStyle(3)}>{executeStatusfield(3)}</div>
                </div>
              </div>
            </div> */}
          </div>
        </div>
      }
    </div >
  );
};

export default observer(Index);
