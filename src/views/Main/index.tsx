import React, { useEffect, useState, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import { message, Button, Image, Card } from 'antd';
import { CloseOutlined, MinusOutlined, PlusOutlined , SyncOutlined } from '@ant-design/icons';
import { observer } from 'mobx-react';
import useStores from 'src/utils/useStores';
import VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import { getTileMapAddr, getExecutingTaskByDeviceId } from 'src/api/main';
import { Fill, Stroke, Style, Text, Icon as OlIcon } from 'ol/style';
import { Feature, MapBrowserEvent, Overlay } from 'ol';
import { LineString, Point, Polygon } from 'ol/geom';
import CircleStyle from 'ol/style/Circle';
import xIcon from 'src/assets/svgs/xIcon.svg';
import yIcon from 'src/assets/svgs/yIcon.svg';
import nameIcon from 'src/assets/svgs/nameIcon.svg';
import magnifyWeb from 'src/assets/svgs/webview_magnify.svg';
import reduceWeb from 'src/assets/svgs/webview_reduce.svg';
import resetWeb from 'src/assets/svgs/webview_reset.svg';
import classNames from 'classnames';
import styles from './index.module.less';
import MapView from './MapView/MapView';
import { selectStyle } from './MapView/style';
import { isEmptyValue, composedPath } from '../../utils';
import { stringify } from 'qs';

const PahoMQTT = require('paho-mqtt');

let pointTypeEnums = [
  { desc: '停靠工位', code: 1 },
  { desc: '待命点', code: 2 },
  { desc: '预停点', code: 3 },
  { desc: '充电桩', code: 4 },
];

// function parsePoints(points: string) {
//   // eslint-disable-next-line no-invalid-regexp
//   const reg1 = new RegExp('\\[', 'g');
//   const reg2 = new RegExp(']', 'g');
//   const pointsStr = points.replace(reg1, '').replace(reg2, '').split(',');

//   const res: number[][] = [];
//   const length = pointsStr.length / 2;
//   for (let i = 0; i < length; i++) {
//     const point = [Number.parseFloat(pointsStr[2 * i].replace(' ', '')),
//     Number.parseFloat(pointsStr[2 * i + 1].replace(' ', ''))];
//     res.push(point);
//   }
//   return res;
// };

function parseCoordinateString(str: string): number[][] {
  const cleanStr = str?.trim() ?? '';
  try {
    const jsonStr = `[${cleanStr}]`;
    return JSON.parse(jsonStr).map((item: any) => item.map((num: any) => Number(num)));
  } catch (error) {
    console.error('坐标解析失败：', error);
    return [];
  }
}

// 2. 动态步长的均匀抽样（数据量越大，步长越大）
function slimBySampling(coords: number[][]): number[][] {
  if (coords.length <= 10) return coords; // 少量数据不瘦身

  // 动态计算步长：数据量<100步长2，100-500步长5，>500步长10
  let step = 2;
  if (coords.length >= 100 && coords.length < 500) step = 5;
  if (coords.length >= 500) step = 10;

  // 保留首尾+按步长抽样中间（避免首尾丢失关键节点）
  return coords.filter((_, idx) => idx === 0 || idx === coords.length - 1 || idx % step === 0);
}

/**
 * 道格拉斯-普克算法精简坐标
 * @param coords 原始坐标数组 [[x,y], [x,y], ...]
 * @param tolerance 容差（越大精简越狠，单位：地图投影单位，如米）
 * @returns 精简后的坐标
 */
function douglasPeucker(coords: number[][], tolerance: number): number[][] {
  if (coords.length <= 2) return coords;

  // 计算点到线段的垂直距离
  const pointToSegmentDistance = (p: number[], a: number[], b: number[]): number => {
    let x0 = p[0], y0 = p[1];
    let x1 = a[0], y1 = a[1];
    let x2 = b[0], y2 = b[1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(x0 - x1, y0 - y1); // 线段是点
    const t = Math.max(0, Math.min(1, ((x0 - x1) * dx + (y0 - y1) * dy) / lenSq));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(x0 - projX, y0 - projY);
  };

  // 递归精简
  const simplify = (points: number[][], tol: number): number[][] => {
    let maxDist = 0;
    let index = 0;
    const end = points.length - 1;

    for (let i = 1; i < end; i++) {
      const dist = pointToSegmentDistance(points[i], points[0], points[end]);
      if (dist > maxDist) {
        maxDist = dist;
        index = i;
      }
    }

    if (maxDist > tol) {
      const left = simplify(points.slice(0, index + 1), tol);
      const right = simplify(points.slice(index), tol);
      return [...left.slice(0, -1), ...right];
    } else {
      return [points[0], points[end]];
    }
  };
  return simplify(coords, tolerance);
}

export const Index = () => {
  let selectFeature: Feature | undefined;
  let previouStyle: Style | Style[] | undefined;
  let popContent: HTMLElement | null | undefined;
  let overLay: Overlay | undefined;

  const {
    main: {
      roadDatas, viewProps, allArea, allPoint,pointType, websocketUrl,
      setRoadDatas, loadMapConfig, setAllArea, setPointTypeEnums,setAllPoint,
      setInteractivePoint,
    },
  } = useStores();
  const mapRef = useRef();
  const infoRef = useRef({});
  const [mapZoom, setMapZoom] = useState(2);
  const [deviceList, setDeviceList] = useState([]);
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
    mapRef.current?.map.addLayer(areaLayer);
    popContent = document.getElementById('popup');
    infoRef.current = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info')) : {};
    const mapName = infoRef.current?.mapName || '';
    if (!mapName) return;
    const scale = infoRef.current?.scale;
    // const deviceId = infoRef.current?.installationId;
    // const productId = infoRef.current?.productId;
    // const d = {
    //   productId,
    //   deviceId,
    // };
    // setDeviceList([d]);
    loadMapConfig(mapName);
    setPointTypeEnums();
    setRoadDatas(mapName);
    if (scale === '1') {
      setAllArea(mapName);
    }
    setAllPoint(mapName);
    document.addEventListener('mousedown', mapClickListener);

    return () => {
      document.removeEventListener('mousedown', mapClickListener);
    };
  }, []);

useEffect(() => {
  if (!websocketUrl) return;
  if (!infoRef.current?.productId || !infoRef.current?.installationId) return;

  let client = null;
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  const maxReconnectAttempts = 5;
  const baseReconnectDelay = 3000;

  const topic = `/${infoRef.current.productId}/${infoRef.current.installationId}/robot/runtime/info`;

  const connect = () => {
    try {
      const clientId = `client_${new Date().getTime()}`;
      const url = new URL(websocketUrl);
      const host = url.hostname;
      const port = Number(url.port) || (url.protocol === 'wss:' ? 443 : 80);
      const path = url.pathname;
      client = new PahoMQTT.Client(host, port, path, clientId);

      // 设置回调函数
      client.onConnectionLost = onConnectionLost;
      client.onMessageArrived = onMessageArrived;
      const connectOptions = {
        onSuccess: () => {
          console.log('MQTT连接成功');
          reconnectAttempts = 0;
          client.subscribe(topic, { qos: 0 });
        },
        onFailure: (error) => {
          console.error('MQTT连接失败:', error);
          attemptReconnect();
        },
        useSSL: url.protocol === 'wss:',
        timeout: 10,
        keepAliveInterval: 60,
        cleanSession: true,
        reconnect: false
      };

      // 开始连接
      client.connect(connectOptions);

    } catch (error) {
      console.error('MQTT连接异常:', error);
      attemptReconnect();
    }
  };

  const onConnectionLost = (responseObject) => {
    if (responseObject.errorCode !== 0) {
      console.error('MQTT连接丢失:', responseObject.errorMessage);
      attemptReconnect();
    }
  };

  const attemptReconnect = () => {
    if (reconnectAttempts >= maxReconnectAttempts) {
      console.warn(`已达到最大重连次数(${maxReconnectAttempts})，停止重连`);
      return;
    }

    const delay = baseReconnectDelay * Math.pow(2, reconnectAttempts);
    reconnectAttempts++;

    console.log(`${delay/1000}秒后尝试第${reconnectAttempts}次重连...`);
    reconnectTimer = setTimeout(() => {
      // 检查客户端状态，避免重复连接
      if (client && client.isConnected()) {
        return;
      }
      connect();
    }, delay);
  };

  // 开始连接
  connect();

  // 清理函数
  return () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }
    if (client) {
      try {
        if (client.isConnected()) {
          client.disconnect();
        }
      } catch (error) {
        console.error('断开连接时出错:', error);
      }
    }
  };
}, [websocketUrl]);

  const onMessageArrived = (data: any) => {
    const { payloadString } = data;
    const msg = JSON.parse(payloadString);
    const msgArr = msg.args;
    if (msgArr.length === 0) return;
    const info = msgArr[0];
    const d = {
      productId: info.productId,
      deviceId: info.installationId,
      status: info.robotStatus,
    };
    setDeviceList([d]);
    if (info.taskFlowId) {
      handleLoadRoutes(info.deviceId);
    } else {
      mapRef.current?.trackLinesSource.clear();
      mapRef.current?.trackPlanLinesSource.clear();
      //mapRef.current?.routeSource.clear();
    }
  };

  useEffect(() => {
    if (Object.keys(viewProps).length !== 0) {
      const mapName = infoRef.current?.mapName;
      const scale = infoRef.current?.scale;
      if (!mapName) return;
      mapRef.current?.resetView(viewProps);
      mapRef.current?.resetTileLayer(getTileMapAddr(mapName),
        viewProps, mapName);
      if (scale === '2') {
        const view = mapRef.current?.map.getView();
        view.setZoom(1);
      }
    }
  }, [viewProps]);

  useEffect(() => {
    if (Object.keys(roadDatas).length !== 0 && allPoint.length !== 0) {
      const scale = infoRef.current?.scale;
      const lines = {
        type: 'FeatureCollection',
        features: roadDatas.features.filter((item: any) => {
          return item.geometry.type !== 'Point';
        })
      };
      const pointNid = allPoint.map(i => i.nid);
      const pointsAndLine = {
        type: 'FeatureCollection',
        features: roadDatas.features.filter((item: any) => {
          return item.geometry.type !== 'Point' || pointNid.indexOf(item.properties.id) > -1;
        })
      };
      mapRef.current?.resetRoadLayer(scale === '1' ? pointsAndLine : lines);
      if (scale === '1') {
        updateFeaturesByPoints(mapRef.current?.featureSource, allPoint);
      }
    }
  }, [roadDatas, allPoint]);

  useEffect(() => {
    handleLoadArea(allArea);
  }, [allArea]);

  useEffect(() => {
    if(pointType.length !== 0){
      pointTypeEnums = pointType;
    }
  }, [pointType]);

  const handleLoadRoutes = (id: string) => {
    getExecutingTaskByDeviceId({ deviceId: id }).then(res => {
      if (res?.dtfTaskStepDTOList?.length) {
        res.dtfTaskStepDTOList.forEach((point: any) => {
          if (!point.actualTrack) return;
          const routes = parseCoordinateString(point.actualTrack);
          // const slimRoutes = slimBySampling(routes);
          if (point.planTrack){
            const routesPlan = parseCoordinateString(point.planTrack);
            // const slimRoutesPlan = slimBySampling(routesPlan);
            addTrackPlanLinesToMap(routesPlan);
          }
          addTrackLineToMap(routes);
        });
      }
    });
  };

  const addTrackLineToMap = (points: number[][]) => {
    const feature = new Feature({
      geometry: new LineString(points)
    });
    mapRef.current?.trackLinesSource?.addFeature(feature);
  };

    const addTrackPlanLinesToMap = (points: number[][]) => {
    const feature = new Feature({
      geometry: new LineString(points)
    });
    mapRef.current?.trackPlanLinesSource?.addFeature(feature);
  };

  const handleLoadArea = useCallback((data) => {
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
  }, []);

  const mapClickListener = useCallback((event) => {
    const scale = infoRef.current?.scale;
    if (scale === '2') return;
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
    if (features.length > 0) {
      let feature = features[0];
      const geometry = feature.getGeometry();
      if (!(geometry instanceof Point)) {
        reset();
        return;
      }
      let i = 0;
      // 过滤掉线要素
      while (feature.getGeometry() instanceof LineString) {
        if (i < features.length - 2) {
          i++;
          feature = features[i];
        } else {
          return;
        }
      }
      if (selectFeature !== undefined) {
        const isSame = selectFeature.get('id') === feature.get('id');
        const style = previouStyle?.clone();
        if (style) {
          style.getImage().setScale(0.6, 0.6);
          selectFeature.setStyle(style);
        } else {
          selectFeature?.setStyle(previouStyle);
        }
        selectFeature = undefined;
        previouStyle = undefined;
        if (isSame) {
          removeOverlay(feature.get('pointId'));
          return;
        };
      }
      selectFeature = feature;
      previouStyle = feature.getStyle();

      previouStyle = selectFeature.getStyle();
      if (selectFeature.get('nid') !== undefined) {
        const style = previouStyle.clone();
        style.getImage().setScale(1.2, 1.2);
        style.zIndex_ = 1;
        selectFeature?.setStyle(style);
      } else {
        selectFeature?.setStyle(selectStyle(feature));
      }

      // @ts-ignore
      const coordinate = geometry.getCoordinates();
      // mapRef.current?.map.getView().setCenter(coordinate);
      const data = {
        pointId: feature.get('pointId'),
        name: feature.get('name'),
        xlocation: geometry.getCoordinates()[0],
        ylocation: geometry.getCoordinates()[1],
        pointTypeCode: feature.get('pointTypeCode'),
      };
      renderPointOverlay(coordinate, data);
    } else {
      reset();
    }
  }, []);

  const reset = () => {
    if (selectFeature) {
      const style = previouStyle?.clone();
      style && style.getImage().setScale(0.6, 0.6);
      selectFeature.setStyle(style);
      selectFeature = undefined;
      previouStyle = undefined;
    }
    removeOverlay();
  };

  const removeOverlay = (pointId: number) => {
    const params = { pointId, pointName: '', actived: 0 };
    setInteractivePoint(params);
    try {
         h5ToAndroid(JSON.stringify(params));
    } catch (error) {
    };
    ReactDOM.render((<div />), popContent);
    mapRef.current?.map.removeOverlay(overLay);
  };

  const getPointTypeName = (type) => {
    return pointTypeEnums.find(i => i.code === type).desc;
  };

  const renderPointOverlay = (coordinate: Array<number>, data: any) => {
    const params = { pointId: data.pointId, pointName: data.name, actived: 1 };
    setInteractivePoint(params);
    setInteractivePoint(params);
    try {
         h5ToAndroid(JSON.stringify(params));
    } catch (error) {
    };
    const info = localStorage.getItem('info') ? JSON.parse(localStorage.getItem('info') || '') : {};
    let xLocationT = 'X坐标：';
    let yLocationT = 'Y坐标：';
    let pointNameT = '点位名称：';
    let pointTypeT = '点位类型：';
    if(info.Language.includes('en')){
      xLocationT = 'X coordinate：';
      yLocationT = 'Y coordinate：';
      pointNameT = 'Point name:';
      pointTypeT = 'Point type:';
    }else if(info.Language.includes('ja')){
      xLocationT = 'X座標：';
      yLocationT = 'Y座標：';
      pointNameT = 'ポイント名：';
      pointTypeT = 'ポイントタイプ：';
    }else{
      xLocationT = 'X坐标：';
      yLocationT = 'Y坐标：';
      pointNameT = '点位名称：';
      pointTypeT = '点位类型：';
    }
    ReactDOM.render((
      <Card style={{
        minWidth: '200px',
        borderRadius: '8px',
      }}
      >
        <div className={styles['info-box']}>
          {
            data.name && <div className={styles.title}>
              <img src={nameIcon} alt="" />
              <span>{pointNameT}</span>
              <span>{data.name}</span>
            </div>
          }
          {
            data.name && <div className={classNames(styles.title, styles.type)}>
              <img src={nameIcon} alt="" />
              <span>{pointTypeT}</span>
              <span>{getPointTypeName(data.pointTypeCode)}</span>
            </div>
          }
          <div className={styles.line} style={{ marginBottom: 12 }}>
            <img src={xIcon} alt="" />
            <span>{xLocationT}</span>
            <span>{data.xlocation}</span>
          </div>
          <div className={styles.line}>
            <img src={yIcon} alt="" />
            <span>{yLocationT}</span>
            <span>{data.ylocation}</span>
          </div>
        </div>
      </Card>
    ),
      popContent
    );

    overLay = new Overlay({
      // @ts-ignore
      position: coordinate,
      positioning: 'center-center',
      // @ts-ignore
      element: popContent,
      stopEvent: true,
      offset: [200, -50]
    });
    mapRef.current?.map.addOverlay(overLay);
  };

  const getPointStyle = (url: string) => {
    return new Style({
      image: new OlIcon({
        src: url,
        anchor: [0.5, 0],
        anchorOrigin: 'bottom-left',
        rotateWithView: true,
        scale: [0.6, 0.6]
      })
    });
  };

  const updateFeaturesByPoints = (source: VectorSource, points: any[]) => {
    points.forEach((point) => {
      const feature = source.getFeatureById(point.nid);
      if (!isEmptyValue(feature)) {
        feature?.set('areaId', point.areaId);
        feature?.set('nid', point.nid);
        feature?.set('pointId', point.id);
        feature?.set('name', point.name);
        feature?.set('pointTypeCode', point.type);
        feature?.set('xlocation', point.xlocation);
        feature?.set('ylocation', point.ylocation);
        feature?.set('mapName', point.mapName);
        switch (point.type) {
          case (1):
            feature?.setStyle(getPointStyle('static_assets/icon/icon-40.png'));
            break;
          case (4):
            feature?.setStyle(getPointStyle('static_assets/icon/icon-41.png'));
            break;
          case (2):
            feature?.setStyle(getPointStyle('static_assets/icon/icon-42.png'));
            break;
          case (3):
            feature?.setStyle(getPointStyle('static_assets/icon/icon-39.png'));
            break;
          default:
            feature?.setStyle(getPointStyle('static_assets/icon/icon-40.png'));
        }
      }
    });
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

  return (
    <div className={styles.container}>
      <MapView ref={mapRef} scale={infoRef.current?.scale} type={1} deviceList={deviceList} />
      <div id="popup" className={styles['map-popup']} />
      {/* {
        infoRef.current?.scale === '1' && <div className={styles['type-container']}>
          <div className={styles.types}>
            <div>
              <Image preview={false} width={21}
                src={img01} />
              <span>停靠工位</span>
            </div>
            <div>
              <Image preview={false} width={21}
                src={img02} />
              <span>充电桩</span>
            </div>
            <div>
              <Image preview={false} width={21}
                src={img03} />
              <span>待命点</span>
            </div>
            <div>
              <Image preview={false} width={21}
                src={img04} />
              <span>预停点</span>
            </div>
          </div>
        </div>
      } */}
      {
      infoRef.current?.scale === '1' && <div className={styles['zoom-box']}>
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

         {/* <Button 
             onClick={() => {
                mapRef.current?.resetView(viewProps);
             }} 
             style={{ marginBottom: '10px' , marginRight: '10px',width: 40 , height: 40}} 
             icon={<SyncOutlined />}>
             
          </Button>

          <Button disabled={
            mapZoom === viewProps.min_zoom + viewProps.layer_cnt
          } onClick={() => {
            const view = mapRef.current?.map.getView();
            view.setZoom(view.getZoom() + 1);
            setMapZoom(view.getZoom());
          }} style={{ marginBottom: '10px' ,marginRight: '10px', width: 40 , height: 40}} icon={<PlusOutlined />} />

          <Button disabled={mapZoom === viewProps.min_zoom}
            onClick={() => {
              const view = mapRef.current?.map.getView();
              view.setZoom(view.getZoom() - 1);
              setMapZoom(view.getZoom());
            }} style={{ marginBottom: '80px', marginRight: '10px',width: 40 , height: 40 }} icon={<MinusOutlined />} /> */}

        </div>
      }
    </div >
  );
};

export default observer(Index);
