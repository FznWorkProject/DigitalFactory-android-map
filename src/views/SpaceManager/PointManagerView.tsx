import React, { Component, createRef } from 'react';
import { observer, inject } from 'mobx-react';
import { autorun } from 'mobx';
import { Button, Card, Form, Input, Slider, Select as AntdSelect, message, Image, Modal } from 'antd';
import VectorSource from 'ol/source/Vector';
import VectorLayer from 'ol/layer/Vector';
import { Fill, Stroke, Style, Text, Icon as OlIcon } from 'ol/style';
import CircleStyle from 'ol/style/Circle';
import { Draw, Modify, Snap, Select } from 'ol/interaction';
import { Coordinate, distance } from 'ol/coordinate';
import { Feature, MapBrowserEvent, Overlay } from 'ol';

import ReactDOM from 'react-dom';
import { CloseOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { getTileMapAddr, pointDelete, areaDelete } from 'src/api/MonitoringApi';

import { LineString, Point, Polygon } from 'ol/geom';
import { CollectionEvent } from 'ol/Collection';
import { IReactionDisposer } from 'mobx/lib/internal';
import { coordinates } from 'ol/geom/flat/reverse';
import * as turf from '@turf/turf';

// import TreeSearch from './treeSearch';
import { isEmptyValue } from '../../utils';
import { areaNameCheck, pointNameCheck } from '../../api/PointAreaApi';
import { selectStyle } from './MapView/style';

import styles from './PointManagerView.module.less';
import Utils from './MapView/Utils';
import MapView from './MapView/MapView';
import pointStore from '../../store/PointStore';
import { intersectsPolygonAndPolygon } from './MapView/intersection';

enum SideStatus {
  'OPEN',
  'CLOSE'
}

// 绘制区域时的最小区域面积
const MIN_AREA_SIZE = 1;

function nearestPointOnLine(point: Coordinate, lines: Coordinate[]): Coordinate {

  function getCloestPoint(point: Coordinate, line: Coordinate[]) {
    const p1 = line[0]; const p2 = line[1];
    const lineV1 = [p2[0] - p1[0], p2[1] - p1[1]];
    const lineV2 = [point[0] - p1[0], point[1] - p1[1]];
    let f = lineV1[0] * lineV2[0] + lineV1[1] * lineV2[1];
    if (f < 0) {
      return p1;
    }

    const d = lineV1[0] * lineV1[0] + lineV1[1] * lineV1[1];

    if (f > d) {
      return p2;
    }
    f /= d;
    return [p1[0] + f * lineV1[0], p1[1] + f * lineV1[1]];
  }

  let closestDistance = null; let closestPoint = null;
  for (let i = 0; i < lines.length - 1; i++) {
    const cPoint = getCloestPoint(point, [lines[i], lines[i + 1]]);
    const d = distance(point, cPoint);
    if (closestDistance === null) {
      closestDistance = d;
      closestPoint = cPoint;
    } else if (closestDistance > d) {
      closestDistance = d;
      closestPoint = cPoint;
    }
  }
  return closestPoint;
}

/**
 * @param polygon: the area to check
 *
 * @return flag: Return true if area size is bigger then MIN_AREA_SIZE
 * */
function checkAreaSize(polygon: Polygon): boolean {
  return polygon.getArea() > MIN_AREA_SIZE;
}

interface PointManagerViewState {
  sideStatus: boolean
}

interface PolygonProps {
  name: string,
  color: string,
  opacity: number
}

interface PointProps {
  name: string,
  xlocation: string,
  ylocation: string,
  pointTypeCode: number,
  // stayTime: number,
}

enum MapStatus {
  ADD,
  EDIT,
  OTHER
}

let that;

@inject('pointStore', 'monitoringStore')
@observer
class PointManagerView extends Component<any, PointManagerViewState> {
  disposerList: IReactionDisposer[] = []
  mapRef = createRef<MapView>();
  treeRef = createRef<any>();
  formRef = createRef<any>();
  areaSource = new VectorSource()
  areaLayer = new VectorLayer({
    source: this.areaSource,
    zIndex: 14,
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
  areaDraw: Draw | undefined
  areaSnap: Snap | undefined
  overLay: Overlay | undefined
  mapSelect: Select | undefined
  popContent: HTMLElement | null | undefined
  selectFeature: Feature | undefined
  editStatus = false
  previouStyle: Style | Style[] | undefined
  mouserUpListener: EventListener

  escListener = (event: KeyboardEvent) => {
    if (event.code === 'Escape' && this.areaDraw !== undefined) {
      const count = this.areaDraw.getPointerCount();
      if (this.areaDraw.sketchCoords_ === null || this.areaDraw.sketchCoords_[0].length <= 2) {
        this.stopEdit();
        this.setState({
          mapStatus: MapStatus.OTHER
        });
      } else {
        this.areaDraw.removeLastPoint();
      }
    }
  }

  state = {
    sideStatus: false,
    editStatus: false,
    polygonProps: {
      name: '',
      color: '0,147,255',
      opacity: 0.60
    },
    mapZoom: 2,
    mapStatus: MapStatus.OTHER,
    selectTreeKey: [],
  }

  constructor(props: any) {
    super(props);
    // 加载地图数据
    props.monitoringStore.loadMaps();

    // 加载所有的点位类型
    props.pointStore.loadPointTypes();
  }

  componentDidMount() {
    that = this;
    this.mapRef.current?.map.addLayer(this.areaLayer);
    this.popContent = document.getElementById('popup');
    // this.mapRef.current.map.on("mousedown", this.mapClickListener)
    // 监听docment单击事件
    document.addEventListener('mousedown', this.mapClickListener);

    document.addEventListener('keydown', this.escListener);

    this.mapRef.current.map.getView().on('change:resolution', (event) => {
      this.setState({
        mapZoom: this.mapRef.current.map.getView().getZoom()
      });
    });

    this.disposerList.push(autorun(() => {
      if (this.props.monitoringStore.maps.length !== 0) {
      }

    }));

    // 监听viewProps 变化
    this.disposerList.push(autorun(() => {
      if (Object.keys(this.props.monitoringStore.viewProps).length !== 0) {
        this.mapRef.current?.resetView(this.props.monitoringStore.viewProps);
        this.mapRef.current?.resetTileLayer(getTileMapAddr(this.props.monitoringStore.selectMap),
          this.props.monitoringStore.viewProps, this.props.monitoringStore.selectMap);
      }
    }));

    // 监听map变化
    this.disposerList.push(autorun(() => {
      if (!isEmptyValue(this.props.monitoringStore.selectMap)) {
        this.areaSource.clear();
      }
    }));

    // 监听roadDatas变化
    this.disposerList.push(autorun(() => {
      if (Object.keys(this.props.monitoringStore.roadDatas).length !== 0) {
        this.mapRef.current?.resetRoadLayer(this.props.monitoringStore.roadDatas);
        // 将点位信息更新到当前要素中去
        this.updateFeaturesByPoints(this.mapRef.current.featureSource, this.props.pointStore.points);
      }
    }));

    // 监听区域变化
    this.disposerList.push(autorun(() => {
      if (this.props.pointStore.areas.length !== 0) {
        this.areaSource.clear();
        this.props.pointStore.areas.map(area => {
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
          feature.setStyle(this.createStyleByPolygonProps({
            ...area,
            opacity: area.transparency
          }));
          this.areaSource.addFeature(feature);
        });
      }
    }));

  }

  componentWillUnmount() {
    // 取消所有的状态监听
    this.disposerList.map(disposer => disposer());
    document.removeEventListener('mousedown', this.mapClickListener);
    document.removeEventListener('keydown', this.escListener);
  }

  updateFeaturesByPoints(source: VectorSource, points: any[]) {
    points.map((point) => {
      const feature = source.getFeatureById(point.nid);
      if (!isEmptyValue(feature)) {
        feature.set('areaId', point.areaId);
        feature.set('nid', point.nid);
        feature.set('pointId', point.id);
        feature.set('name', point.name);
        feature.set('pointTypeCode', point.type);
        feature.set('xlocation', point.xlocation);
        feature.set('ylocation', point.ylocation);
        feature.set('mapName', point.mapName);
        // feature.set('stayTime', point.stayTime);
        switch (point.type) {
          case (1):
            feature.setStyle(this.getPointStyle('static_assets/icon/icon-40.png'));
            break;
          case (4):
            feature.setStyle(this.getPointStyle('static_assets/icon/icon-41.png'));
            break;
          case (2):
            feature.setStyle(this.getPointStyle('static_assets/icon/icon-42.png'));
            break;
          case (3):
            feature.setStyle(this.getPointStyle('static_assets/icon/icon-39.png'));
            break;
        }
      }
    });

  }

  getPointStyle(url: string): Style {
    return new Style({
      image: new OlIcon({
        src: url,
        anchor: [0.5, 0],
        anchorOrigin: 'bottom-left',
        rotateWithView: true,
        scale: [0.6, 0.6]
      })
    });
  }

  // 开始编辑，绑定编辑完成事件
  startEdit = () => {

    this.editStatus = true;
    this.setState({
      editStatus: true,
      mapStatus: MapStatus.ADD
    });
    if (this.areaDraw === undefined || this.areaSnap === undefined) {
      this.areaDraw = new Draw({
        source: this.areaSource,
        type: 'Polygon'
      });
      this.areaDraw.on('drawend', (e) => {
        // @ts-ignore
        const coordinates = e.feature.getGeometry().getCoordinates()[0];
        if (coordinates.length === 4 && coordinates[2][0] === coordinates[1][0] &&
          coordinates[2][1] === coordinates[1][1]) {
          message.error('请绘制至少三个点');
          this.setState({
            mapStatus: MapStatus.OTHER
          });
          this.props.pointStore.loadAllArea(this.props.monitoringStore.selectMap);
        } else if (!checkAreaSize(e.feature.getGeometry() as Polygon)) {
          message.error('区域面积太小');
          // 删除当前要素
          this.areaSource.removeFeature(e.feature);
          this.setState({
            mapStatus: MapStatus.OTHER
          });
          this.props.pointStore.loadAllArea(this.props.monitoringStore.selectMap);
        } else if (this.checkAreaInsect(e.feature)) {
          message.error('区域不能重叠');
          // 删除当前要素
          this.areaSource.removeFeature(e.feature);
          this.setState({
            mapStatus: MapStatus.OTHER
          });
          this.props.pointStore.loadAllArea(this.props.monitoringStore.selectMap);
        } else {
          this.selectFeature = e.feature;
          this.selectFeature.setStyle(this.getSelectedStyleByPolygonProps(this.selectFeature));
          const coordinate = Utils.getPolygonAreaCenter(e.feature.getGeometry().getCoordinates()[0]);
          this.renderOverlay(coordinate, true);
        }

        this.stopEdit();
      });
      this.areaSnap = new Snap({
        // @ts-ignore
        source: this.areaLayer.getSource(),
        pixelTolerance: 30
      });
    }
    // @ts-ignore
    this.mapRef.current.map.addInteraction(this.areaDraw);
    // @ts-ignore
    this.mapRef.current.map.addInteraction(this.areaSnap);
  }

  // 检查区域是否重叠
  checkAreaInsect(feature: Feature): boolean {
    const features = this.areaSource.getFeatures();
    for (const featureA of features) {
      if (featureA === feature) {
        continue;
      } else {
        const geom = feature.getGeometry();
        const geomA = featureA.getGeometry();
        const flag = intersectsPolygonAndPolygon(geom.getCoordinates()[0], geomA.getCoordinates()[0]);
        if (flag) {
          return true;
        }
      }
    }
    return false;
  }

  renderOverlay(coordinate: Array<number>, isAdd: boolean) {
    const areaId = this.selectFeature.values_.areaId;
    this.setState({
      selectTreeKey: [areaId],
    });
    this.mapRef.current?.map.getView().setCenter(coordinate);
    this.setState({
      mapStatus: MapStatus.EDIT
    });
    // @ts-ignore
    ReactDOM.render((
      <Card style={{
        width: '420px',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
        actions={[
          <div style={{ textAlign: 'end', cursor: 'move', padding: '0 32px' }}>
            <Button danger onClick={
              (event) => {
                Modal.confirm({
                  title: (
                    <>
                      <div className='custom-title'><span className='iconfont icon-icon-11' /><span>警告</span></div>
                    </>
                  ),
                  content: (
                    <>
                      <div>确定要删除该区域吗？</div>
                    </>
                  ),
                  icon: false,
                  okText: '确认',
                  cancelText: '取消',
                  centered: true,
                  onOk: this.deleteArea
                });
              }}>删除</Button>
            <Button style={{
              margin: '0 8px',
            }} onClick={
              this.closePolygonOverlay.bind(this, false, isAdd)
            }>取消</Button>
            <Button type="primary"
              onClick={this.closePolygonOverlay.bind(this, true, isAdd)}>保存</Button>
          </div>
        ]}
        title={<div className={styles['card-title']}>
          <span className='iconfont icon-icon-09' />
          <div style={{ marginLeft: '8px' }}>{isAdd ? '新增' : '编辑'}区域</div>
        </div>}
        extra={
          <CloseOutlined onClick={this.closePolygonOverlay.bind(this, false, isAdd)} />
        }
      >
        <div>
          <Form layout="vertical" ref={this.formRef}>
            <Form.Item label="区域名称" rules={
              [
                {
                  required: true,
                  message: '请输入区域名称'
                },
                {
                  max: 20,
                  message: '名称不能超过20个字符'
                },
                {
                  validator: async (rule, value) => {
                    // @ts-ignore
                    if (value !== this.selectFeature.get('name') && !isEmptyValue(value)) {
                      const res = await areaNameCheck({
                        mapName: this.props.monitoringStore.selectMap,
                        name: value
                      });
                      if (!res) {
                        throw new Error('区域名称重复');
                      }
                    }
                  },
                  message: '区域名称重复'
                }
              ]
            } required name="name">
              <Input autoComplete="off" onChange={(e) => {
                this.formRef.current.setFieldsValue({
                  name: e.target.value.trim()
                });
              }} placeholder="请输入区域名称" />
            </Form.Item>
            <Form.Item label="颜色" name="color">
              <AntdSelect>
                <AntdSelect.Option value="0,147,255">
                  <div style={{
                    display: 'flex',
                    alignItems: 'center'
                  }}><span style={{
                    width: '20px',
                    height: '20px',
                    lineHeight: '20px',
                    borderRadius: '50%',
                    display: 'inline-block',
                    backgroundColor: '#0093ff',
                    marginRight: '12px'
                  }} />
                    <span>天青石色</span>
                  </div>
                </AntdSelect.Option>
                <AntdSelect.Option value="74,224,160">
                  <div style={{
                    display: 'flex',
                    alignItems: 'center'
                  }}><span style={{
                    width: '20px',
                    height: '20px',
                    lineHeight: '20px',
                    borderRadius: '50%',
                    display: 'inline-block',
                    backgroundColor: '#4ae0a0',
                    marginRight: '12px'
                  }} />
                    <span>湖绿色</span>
                  </div>
                </AntdSelect.Option>
                <AntdSelect.Option value="58,215,255">
                  <div style={{
                    display: 'flex',
                    alignItems: 'center'
                  }}><span style={{
                    width: '20px',
                    height: '20px',
                    lineHeight: '20px',
                    borderRadius: '50%',
                    display: 'inline-block',
                    backgroundColor: '#3AD7FF',
                    marginRight: '12px'
                  }} />
                    <span>湖蓝色</span>
                  </div>
                </AntdSelect.Option>
              </AntdSelect>
            </Form.Item>
            <Form.Item label="透明度" name="opacity">
              <Slider marks={{
                0.30: '30%',
                1: '100%',
              }} step={0.01} min={0.30} max={1} tooltipVisible={false} />
            </Form.Item>
          </Form>
        </div>
      </Card>
    ),
      this.popContent
    );
    // @ts-ignore
    this.overLay = new Overlay({
      // @ts-ignore
      position: coordinate,
      positioning: 'center-center',
      // @ts-ignore
      element: this.popContent,
      stopEvent: true,
      offset: [0, -50]
    });
    // @ts-ignore
    this.mapRef.current.map.addOverlay(this.overLay);
    this.formRef.current?.setFieldsValue({
      name: '',
      color: '0,147,255',
      opacity: 0.60,
      ...this.selectFeature.values_
    });
  }

  renderPointOverlay(coordinate: Array<number>) {
    console.log(111);
    const areaId = this.selectFeature.values_.areaId || -1;
    const pointId = this.selectFeature.values_.pointId;
    this.setState({
      selectTreeKey: [areaId, pointId],
    });
    this.setState({
      mapStatus: MapStatus.EDIT
    });
    // @ts-ignore
    ReactDOM.render((
      <Card style={{
        width: '420px',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
        actions={[
          <div style={{ textAlign: 'end', cursor: 'move', padding: '0 32px' }}>
            <Button style={{ marginRight: '8px' }}
              onClick={this.handlePointReset.bind(this)} >重置</Button>
            <Button style={{ marginRight: '8px' }}
              onClick={this.closePointOverlay.bind(this, false)}>取消</Button>
            <Button type="primary" onClick={this.closePointOverlay.bind(this, true)}>保存</Button>
          </div>
        ]}
        title={<div className={styles['card-title']}>
          <span className='iconfont icon-icon-09' />
          <div style={{ marginLeft: '8px' }}>编辑点位</div>
        </div>}
        extra={
          <CloseOutlined onClick={this.closePointOverlay.bind(this, false)} />
        }
      >
        <div>
          <Form layout="vertical" ref={this.formRef}>
            <Form.Item label="点位名称" rules={
              [{
                required: true,
                message: '请输入点位名称'
              }, {
                validator: async (rule, value) => {
                  if (value !== this.selectFeature.get('name') && !isEmptyValue(value)) {
                    const res = await pointNameCheck({
                      mapName: this.props.monitoringStore.selectMap,
                      name: value
                    });
                    if (!res) {
                      throw new Error('点位名称重复，请重新输入');
                    }
                  }
                },
                message: '点位名称重复，请重新输入'
              }, {
                max: 20,
                message: '名称不能超过20个字符'
              }]} required name="name">
              <Input autoComplete="off" onChange={(e) => {
                this.formRef.current.setFieldsValue({
                  name: e.target.value.trim()
                });
              }} placeholder="请输入点位名称" />
            </Form.Item>
            <Form.Item label="X坐标(m)" name="xlocation">
              <Input disabled />
            </Form.Item>
            <Form.Item label="Y坐标(m)" name="ylocation">
              <Input disabled />
            </Form.Item>
            <Form.Item rules={[{
              required: true,
              message: '请选择点位类型'
            }]} label="点位类型" name="pointTypeCode">
              <AntdSelect placeholder="请选择点位类型">
                {
                  this.props.pointStore.pointTypes.map((item) => {
                    return <AntdSelect.Option key={item.code} value={item.code}>
                      {item.desc}
                    </AntdSelect.Option>;
                  })
                }
              </AntdSelect>
            </Form.Item>
            {/* <Form.Item label="停留时间s" name="stayTime">
              <InputNumber
                style={{ width: '100%' }}
                step={1}
                placeholder='请输入停留时间（单位：秒）'
                min={0}
                max={9999999999}
                precision={0}
                autoComplete='off'
              />
            </Form.Item> */}
          </Form>
        </div>
      </Card>
    ),
      this.popContent
    );
    // @ts-ignore
    this.overLay = new Overlay({
      // @ts-ignore
      position: coordinate,
      positioning: 'center-center',
      // @ts-ignore
      element: this.popContent,
      stopEvent: true,
      offset: [300, -50]
    });
    // @ts-ignore
    this.mapRef.current.map.addOverlay(this.overLay);
    this.formRef.current?.setFieldsValue({
      ...this.readPointPropsFromFeature(this.selectFeature)
    });
  }

  // 关闭区域弹框
  closePolygonOverlay = (isStored: boolean, isAdd: boolean) => {
    this.setState({
      mapStatus: MapStatus.OTHER,
      selectTreeKey: [],
    });
    if (isStored) {
      this.formRef.current.validateFields().then(res => {
        const polygonProps = {
          name: this.formRef.current.getFieldValue('name'),
          color: this.formRef.current.getFieldValue('color'),
          opacity: this.formRef.current.getFieldValue('opacity')
        };
        this.updatePolygonProps(this.selectFeature, polygonProps);
        this.removeOverlay();
      }).catch(err => {
      });

    } else if (isAdd) {
      // 删除当前要素
      this.areaSource.removeFeature(this.selectFeature);
      // @ts-ignore
      this.removeOverlay();
    } else {
      // 恢复样式
      this.selectFeature?.setStyle(this.previouStyle);
      // @ts-ignore
      this.removeOverlay();
    }
  }

  removeOverlay() {
    ReactDOM.render((<div />), this.popContent);
    this.mapRef.current.map.removeOverlay(this.overLay);
  }

  // 删除区域
  deleteArea = () => {
    const id = this.selectFeature.get('areaId');
    if (isEmptyValue(id)) {
      this.closePolygonOverlay(false, true);
    } else {
      this.props.pointStore.deleteArea(id).then(() => {
        this.treeRef.current.handleRefresh();
      });
      this.closePolygonOverlay(false, true);
    }
  }

  // 关闭点位弹框
  closePointOverlay = (isStored: boolean) => {
    this.setState({
      mapStatus: MapStatus.OTHER,
      selectTreeKey: [],
    });
    if (isStored) {
      this.formRef.current.validateFields().then(res => {
        const pointProps = {
          name: this.formRef.current.getFieldValue('name'),
          xlocation: this.formRef.current.getFieldValue('xlocation'),
          ylocation: this.formRef.current.getFieldValue('ylocation'),
          pointTypeCode: this.formRef.current.getFieldValue('pointTypeCode'),
          // stayTime: this.formRef.current.getFieldValue('stayTime'),
        };
        this.updatePointProps(this.selectFeature, pointProps);
        // @ts-ignore
        this.removeOverlay();
        this.selectFeature?.setStyle(this.previouStyle);
      }).catch(err => {
      });

    } else {
      // @ts-ignore
      this.removeOverlay();
      this.selectFeature?.setStyle(this.previouStyle);
    }

  }

  // 停止编辑
  stopEdit = () => {
    // this.setState({
    //     mapStatus: MapStatus.EDIT
    // })
    // @ts-ignore
    this.mapRef.current.map.removeInteraction(this.areaSnap);
    // @ts-ignore
    this.mapRef.current.map.removeInteraction(this.areaDraw);
    this.editStatus = false;
    this.setState({
      editStatus: false
    });
  }

  updatePolygonProps(feature: Feature, polygonProps: PolygonProps) {
    feature.set('name', polygonProps.name);
    feature.set('color', polygonProps.color);
    feature.set('opacity', polygonProps.opacity);
    feature.setStyle(this.createStyleByPolygonProps(polygonProps));

    this.props.pointStore.addOrUpdateArea({
      id: feature.get('areaId'),
      name: feature.get('name'),
      color: feature.get('color'),
      transparency: `${feature.get('opacity')}`,
      areaLocation: JSON.stringify(feature.getGeometry().getCoordinates()),
      pointsNidList: this.findPonitNidLisyByPolygon(feature.getGeometry()),
      mapName: this.props.monitoringStore.selectMap
    }).then(() => {
      this.selectFeature = undefined;
      this.treeRef.current.handleRefresh();
    });
  }

  findPonitNidLisyByPolygon(polygon: Polygon) {
    const res = [];
    const features = this.mapRef.current.featureSource.getFeatures();
    features.map((feature) => {
      const geometry = feature.getGeometry();
      if (geometry instanceof Point) {
        if (isEmptyValue(feature.get('name'))) {
          return;
        }
        if (polygon.intersectsCoordinate(geometry.getCoordinates())) {
          res.push(feature.get('nid'));
        }
      }
    });
    return res;
  }

  findAreaIdByCoordinate(coordinate: []) {
    const features = this.areaSource.getFeatures();
    for (const feature of features) {
      const polygon = feature.getGeometry();
      if (polygon.intersectsCoordinate(coordinate)) {
        return feature.get('areaId');
      }
    }
    return null;
  }

  updatePointProps(feature: Feature, pointProps: PointProps) {
    feature.set('name', pointProps.name);
    feature.set('xlocation', pointProps.xlocation);
    feature.set('ylocation', pointProps.ylocation);
    feature.set('pointTypeCode', pointProps.pointTypeCode);
    feature.set('areaId', this.findAreaIdByCoordinate([Number(pointProps.xlocation), Number(pointProps.ylocation)]));
    // feature.set('stayTime', pointProps.stayTime);

    this.props.pointStore.updatePoint({
      nid: feature.get('id'),
      id: feature.get('pointId'),
      areaId: feature.get('areaId'),
      name: feature.get('name'),
      pointTypeCode: feature.get('pointTypeCode'),
      xlocation: feature.get('xlocation'),
      ylocation: feature.get('ylocation'),
      mapName: this.props.monitoringStore.selectMap,
      // stayTime: feature.get('stayTime'),
    }).then(() => {
      this.treeRef.current.handleRefresh();
    });
  }

  readPolygonPropsFromFeature(feature: Feature): PolygonProps {
    return {
      name: feature.get('name'),
      color: feature.get('color'),
      opacity: feature.get('opacity')
    };
  }

  readPointPropsFromFeature(feature: Feature): PointProps {
    const res = {
      name: feature.get('name'),
      xlocation: feature.getGeometry().getCoordinates()[0],
      ylocation: feature.getGeometry().getCoordinates()[1],
      pointTypeCode: feature.get('pointTypeCode'),
      // stayTime: feature.get('stayTime'),
    };
    return res;
  }

  createStyleByPolygonProps(polygonProps: PolygonProps): Style {
    return new Style({
      fill: new Fill({
        color: `rgba(${polygonProps.color}, ${polygonProps.opacity})`, // #80f0c0
      }),
      text: new Text({
        text: polygonProps.name,
        font: '400 14px serif',
        fill: new Fill({ color: '#ffffff' }),
        padding: [5, 10, 5, 10],
        // backgroundFill: new Fill({color: `#ffffff`}),
        // backgroundStroke: new Stroke({color: `#ffffff`, width: 2})
      })
    });
  }

  createHighPolygonProps(polygonProps: PolygonProps): Style {
    return new Style({
      fill: new Fill({
        color: `rgba(0, 0, 0, 0.4)`, // #80f0c0
      }),
      text: new Text({
        text: polygonProps.label,
        font: '400 14px serif',
        fill: new Fill({ color: '#ffffff' }),
        padding: [5, 10, 5, 10],
        // backgroundFill: new Fill({color: `#ffffff`}),
        // backgroundStroke: new Stroke({color: `#ffffff`, width: 2})
      })
    });
  }

  getSelectedStyleByPolygonProps(polygonProps: PolygonProps): Style {
    return new Style({
      stroke: new Stroke({
        color: `rgb(${polygonProps.color === undefined ? '0,147,255' : polygonProps.color})`,
        width: 2,
      }),
      fill: new Fill({
        color: `rgba(${polygonProps.color === undefined ? '0,147,255' : polygonProps.color}, ${0.6})`, // #80f0c0
      }),
      text: new Text({
        text: polygonProps.name,
        font: 'bold 24px serif',
        fill: new Fill({ color: '#ffffff' }),
      })
    });
  }

  //
  mapClickListener = (event: any) => {
    if (this.mouserUpListener !== undefined) {
      document.removeEventListener('mouseup', this.mouserUpListener);
    }
    if (event.path.length > 3 && (event.path[3] as HTMLDivElement).matches('.ant-card-actions')) {
      const listener = this.editMouseMoveListenter.bind(this, this.overLay.getPosition(), event);
      document.addEventListener('mousemove', listener);
      this.mouserUpListener = () => {
        document.removeEventListener('mousemove', listener);
      };
      document.addEventListener('mouseup', this.mouserUpListener);
      return;
    }
    // 过滤掉弹框事件
    for (const element of event.path) {

      if (element instanceof Document) {
        break;
      }
      if (element.matches('.ant-card-actions') || element.matches('.action-wrapper')
        || element.matches('#treeContent') || element.matches('.ant-layout-header') || element.matches('.ant-breadcrumb')
        || element.matches('#popup') || element.matches('.ant-modal-content') || element.matches('.ant-select-dropdown')
        || element.matches('.ant-layout-sider')) {
        return;
      }
    }

    const mapEvent = new MapBrowserEvent('click', this.mapRef.current.map, event);

    if (this.state.mapStatus === MapStatus.ADD) {
      const features = this.mapRef.current.map.getFeaturesAtPixel(mapEvent.pixel, {
        layerFilter: (layer) => {
          if (layer.values_.zIndex === 14) {
            return true;
          }
          return false;

        }
      });
      if (features.length > 0) {
        const feature = features[0];
        const coors = feature.getGeometry().getCoordinates();
        const coor = nearestPointOnLine(mapEvent.coordinate, coors[0]);
        const pixel_ = this.mapRef.current.map.getPixelFromCoordinate(coor);
        const pixel_2 = this.mapRef.current.map.getPixelFromCoordinate(mapEvent.coordinate);
        const distanceBtwPoints = distance(mapEvent.pixel, pixel_);
        if (distanceBtwPoints >= 30) {
          setTimeout(() => {
            this.areaDraw.removeLastPoint();
            message.error('区域不能重叠');
          }, 200);
        }
      }

    } else {
      const features = this.mapRef.current.map.getFeaturesAtPixel(mapEvent.pixel, {
        layerFilter: (layer) => {
          if (layer.values_.zIndex === 14 || layer.values_.zIndex === 15) {
            return true;
          }
          return false;

        }
      });
      if (features.length > 0) {
        let feature = features[0];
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

        if (this.selectFeature !== undefined) {
          if (this.selectFeature.get('areaId') === undefined &&
            this.selectFeature.getGeometry() instanceof Polygon) {
            return;
          }
          this.selectFeature.setStyle(this.previouStyle);
        }
        this.selectFeature = feature;
        this.previouStyle = feature.getStyle();
        const geometry = feature.getGeometry();
        if (geometry instanceof Polygon) {
          this.selectFeature?.setStyle(this.getSelectedStyleByPolygonProps(this.readPolygonPropsFromFeature(this.selectFeature)));
          const coordinate = Utils.getPolygonAreaCenter(geometry.getCoordinates()[0]);

          this.renderOverlay(coordinate, false);
        } else if (geometry instanceof Point) {
          this.previouStyle = this.selectFeature.getStyle();
          if (this.selectFeature.get('nid') !== undefined) {
            const style = this.previouStyle.clone();
            style.getImage().setScale(1.2, 1.2);
            this.selectFeature?.setStyle(style);
          } else {
            this.selectFeature?.setStyle(selectStyle(feature));
          }

          // @ts-ignore
          const coordinate = geometry.getCoordinates();
          this.mapRef.current?.map.getView().setCenter(coordinate);
          this.renderPointOverlay(coordinate);
        }
      }
    }
  }

  editMouseMoveListenter = (coor: Coordinate, downEvent: MouseEvent, movenEvent: MouseEvent) => {
    const downCoor = new MapBrowserEvent('mousemove', this.mapRef.current.map, downEvent).coordinate;
    const movenCoor = new MapBrowserEvent('mousemove', this.mapRef.current.map, movenEvent).coordinate;
    const offset = [movenCoor[0] - downCoor[0], movenCoor[1] - downCoor[1]];
    this.overLay.setPosition([coor[0] + offset[0], coor[1] + offset[1]]);
  }

  startSelect() {
    // @ts-ignore
    // this.mapRef.current.map.addInteraction(this.mapSelect)
    // this.mapRef.current.map.on("click", this.mapClickListener)
  }

  removeSelect() {
    // this.mapRef.current.map.un("click", this.mapClickListener)
    // @ts-ignore
    // this.mapRef.current.map.removeInteraction(this.mapSelect)
  }

  handlePointReset = () => {
    const pointId = this.selectFeature?.values_.pointId;
    const params = {
      id: pointId,
      mapName: this.props.monitoringStore.selectMap,
    };
    Modal.confirm({
      title: (
        <>
          <div className='custom-title'><span className='iconfont icon-icon-11' /><span>警告</span></div>
        </>
      ),
      content: (
        <>
          <div>确定要重置该点位吗？</div>
        </>
      ),
      icon: false,
      centered: true,
      okText: '确定',
      cancelText: '取消',
      onOk() {
        return new Promise((resolve) => {
          pointDelete(params).then(res => {
            if (res.success) {
              message.success('操作成功');
              that.props.pointStore.loadAllArea(that.props.monitoringStore.selectMap);
              that.props.pointStore.loadAllPoint(that.props.monitoringStore.selectMap);
              that.treeRef.current.handleRefresh();
              that.removeOverlay();
            } else {
              message.error(res.msg);
            }
            resolve();
          }).catch(() => {
            resolve();
          });
        });
      },
    });
  }

  handleTreeDelete = (data: any) => {
    const params = {
      id: data.value,
      mapName: this.props.monitoringStore.selectMap,
    };
    if (data.level === 2) { // 区域
      Modal.confirm({
        title: (
          <>
            <div className='custom-title'><span className='iconfont icon-icon-11' /><span>警告</span></div>
          </>
        ),
        content: (
          <>
            <div>确定要删除该区域吗？</div>
          </>
        ),
        icon: false,
        centered: true,
        okText: '确定',
        cancelText: '取消',
        onOk() {
          return new Promise((resolve) => {
            areaDelete(params).then(res => {
              if (res.success) {
                message.success('操作成功');
                that.props.pointStore.loadAllArea(that.props.monitoringStore.selectMap);
                that.props.pointStore.loadAllPoint(that.props.monitoringStore.selectMap);
                that.treeRef.current.handleRefresh();
              } else {
                message.error(res.msg);
              }
              resolve();
            }).catch(() => {
              resolve();
            });
          });
        },
      });
    } else { // 点位
      Modal.confirm({
        title: (
          <>
            <div className='custom-title'><span className='iconfont icon-icon-11' /><span>警告</span></div>
          </>
        ),
        content: (
          <>
            <div>确定要删除该点位吗？</div>
          </>
        ),
        icon: false,
        centered: true,
        okText: '确定',
        cancelText: '取消',
        onOk() {
          return new Promise((resolve) => {
            pointDelete(params).then(res => {
              if (res.success) {
                message.success('操作成功');
                that.props.pointStore.loadAllArea(that.props.monitoringStore.selectMap);
                that.props.pointStore.loadAllPoint(that.props.monitoringStore.selectMap);
                that.treeRef.current.handleRefresh();
              } else {
                message.error(res.msg);
              }
              resolve();
            }).catch(() => {
              resolve();
            });
          });
        },
      });
    }
  };

  handleSelect = (data: any) => {
    if (data?.value === -1) return;
    this.selectFeature?.setStyle(this.previouStyle);
    if (!data) {
      this.closePointOverlay(false);
      return;
    }
    if (data.level === 2) { // 选中面
      const allArea = this.areaSource.getFeatures();
      const currentFeature = allArea.filter(i => i.values_.areaId === data.value)[0];
      const geometry = currentFeature.getGeometry();
      const coordinate = Utils.getPolygonAreaCenter(geometry.getCoordinates()[0]);
      this.mapRef.current?.map.getView().setCenter(coordinate);
      this.previouStyle = currentFeature.getStyle();
      this.selectFeature = currentFeature;
      currentFeature.setStyle(this.getSelectedStyleByPolygonProps(this.readPolygonPropsFromFeature(currentFeature)));
      // currentFeature.setStyle(this.createHighPolygonProps(data));
    } else { // 选中点
      const allFeatures = this.mapRef.current?.featureSource.getFeatures();
      const currentFeature = allFeatures.filter(i => i.values_.nid === data.nid)[0];
      const geometry = currentFeature.getGeometry();
      const coordinate = geometry.getCoordinates();
      this.mapRef.current?.map.getView().setCenter(coordinate);
      this.previouStyle = currentFeature.getStyle();
      this.selectFeature = currentFeature;
      const style = currentFeature.getStyle().clone();
      style.getImage().setScale(1.2, 1.2);
      currentFeature.setStyle(style);
    }
  };

  render() {
    return <div className={styles.pointManager}>
      <div className={styles.content}>
        <div style={{ position: 'relative', height: '100%' }}>
          {/* <TreeSearch
            selectKey={this.state.selectTreeKey}
            currentMap={this.props.monitoringStore.selectMap}
            ref={this.treeRef}
            select={this.handleSelect}
          // deleteCallBack={this.handleTreeDelete}
          /> */}
          <div className='action-wrapper'>
            <div className={styles.controlWrap} style={{
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              top: '24px',
              left: '24px',
              zIndex: '1'
            }}>
              <AntdSelect disabled={this.state.mapStatus !== MapStatus.OTHER}
                value={this.props.monitoringStore.selectMap}
                style={{ width: '250px' }}
                onChange={this.props.monitoringStore.setSelectMap}>
                {
                  this.props.monitoringStore.maps.map((item) => {
                    return <AntdSelect.Option value={item} key={item}> {item}</AntdSelect.Option>;
                  })
                }
              </AntdSelect>
              {/* <Button disabled={this.state.mapStatus !== MapStatus.OTHER}
                icon={<span style={{ color: this.state.mapStatus === MapStatus.ADD ? '#165DFF' : '#000' }} className='iconfont icon-icon-07' />}
                onClick={this.startEdit}
                style={{
                  height: '32px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  marginLeft: '24px',
                  color: !this.state.editStatus ? '#999999' : '#165DFF'
                }}>
                <div style={{ marginLeft: '8px' }}>绘制区域</div>
              </Button> */}
            </div>
            <div className={styles.controlWrap} style={{
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              top: '24px',
              right: '24px',
              zIndex: '1'
            }}>
              <div className={styles.types}>
                <div>
                  <Image preview={false} width={21}
                    src={require('../../assets/images/pointManager/icon-40.png').default} />
                  <span>停靠工位</span>
                </div>
                <div>
                  <Image preview={false} width={21}
                    src={require('../../assets/images/pointManager/icon-41.png').default} />
                  <span>充电桩</span>
                </div>
                <div>
                  <Image preview={false} width={21}
                    src={require('../../assets/images/pointManager/icon-42.png').default} />
                  <span>待命点</span>
                </div>
                <div>
                  <Image preview={false} width={21}
                    src={require('../../assets/images/pointManager/icon-39.png').default} />
                  <span>预停点</span>
                </div>
              </div>
            </div>
          </div>
          <div style={{
            position: 'absolute',
            bottom: '24px',
            right: '24px',
            zIndex: '10000',
            display: 'flex',
            flexDirection: 'column'
          }}>
            <Button disabled={
              this.state.mapZoom === this.props.monitoringStore.viewProps.min_zoom + this.props.monitoringStore.viewProps.layer_cnt
            } onClick={() => {
              const view = this.mapRef.current.map.getView();
              view.setZoom(view.getZoom() + 1);
              this.setState({
                mapZoom: view.getZoom()
              });

            }} style={{ marginBottom: '10px' }} icon={<PlusOutlined />} />
            <Button disabled={this.state.mapZoom === this.props.monitoringStore.viewProps.min_zoom}
              onClick={() => {
                const view = this.mapRef.current.map.getView();
                view.setZoom(view.getZoom() - 1);
                this.setState({
                  mapZoom: view.getZoom()
                });
              }} icon={<MinusOutlined />} />
          </div>
          <MapView ref={this.mapRef} />
          <div id="popup" className="map-popup" />
        </div>
      </div>
    </div>;
  }
}

export default PointManagerView;