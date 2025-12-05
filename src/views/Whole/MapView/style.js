import {
  Icon,
  Stroke,
  Style,
  Text,
  Fill,
  Circle
} from 'ol/style';
import Point from 'ol/geom/Point';
import green from 'src/assets/images/main/green-bg.png';
import blue from 'src/assets/images/main/blue-bg.png';
import red from 'src/assets/images/main/red-bg.png';
import grey from 'src/assets/images/main/grey-bg.png';
import robot from 'src/assets/images/main/robot-icon.png';
import orange from 'src/assets/images/main/orange_bg.png';

const styleForPoint = (feature, normalPic, withDirPic) => {
  let url = '';
  if (feature.getProperties().isyawfix === false)
    url = `static_assets/icon/${normalPic}`;
  else
    url = `static_assets/icon/${withDirPic}`;
  return [
    new Style({
      image: new Icon({
        src: url,
        anchor: [0.5, 0.5],
        rotateWithView: true,
        rotation: feature.getProperties().yaw,
        // imgSize: [32, 32]
      })
      // image: new Circle({
      //   fill: new Fill({
      //     color: '#ffffff'
      //   }),
      //   radius: 21,
      //   stroke: new Stroke({
      //     color: 'rgba(50, 128, 255, 0.5)',
      //     width: '10px'
      //   })
      //
      // })
    })
  ];
};
const styleForPointUnselected = (feature) => {
  return styleForPoint(feature, 'normal_point.png', 'normal_point.png');
};

const styleForPointSelected = (feature) => {
  return styleForPoint(feature, 'normal_point_sel.png', 'normal_point_sel.png');
};

const styleForLine = (feature, color) => {
  const direct = feature.getProperties().direct - 100;
  const geometry = feature.getGeometry();

  const s2e = (direct & 12) > 0;
  const e2s = (direct & 3) > 0;

  let url = '';
  if (s2e && !e2s)
    url = 'static_assets/icon/dir_forward.png';
  else if (!s2e && e2s)
    url = 'static_assets/icon/dir_backward.png';
  else
    url = 'static_assets/icon/dir_two_way.png';

  const styles = [
    // for line
    new Style({
      stroke: new Stroke({
        color,
        width: 8,
      })
    })
  ];

  // middle two point
  const coords = geometry.getCoordinates();
  const startIdx = Math.floor(coords.length / 2) - 1;
  const endIdx = Math.ceil(coords.length / 2);
  const start = coords[startIdx];
  const end = coords[endIdx];

  if (!start || !end) return;

  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const rotation = Math.atan2(dy, dx);
  // for arrows
  styles.push(
    new Style({
      geometry: new Point([end[0] - dx / 2, end[1] - dy / 2]),
      image: new Icon({
        src: url,
        anchor: [0.75, 0.5],
        rotateWithView: true,
        rotation: -rotation,
      }),
    })
  );

  // remove bazier curve radius check
  /*
    if(feature.getId().startsWith('b_')===false)
      return styles;
    // special treatement for bazier curve
    // calculate radius by 3 point
    // https://blog.csdn.net/qq_42287375/article/details/94664012
    var preStart = null;
    var ret = geometry.forEachSegment((start, end) => {
      if(preStart!==null) {
        var d1 = Math.sqrt(Math.pow(preStart[0]-start[0], 2) + Math.pow(preStart[1]-start[1], 2));
        var d2 = Math.sqrt(Math.pow(start[0]-end[0], 2) + Math.pow(start[1]-end[1], 2));
        var d3 = Math.sqrt(Math.pow(preStart[0]-end[0], 2) + Math.pow(preStart[1]-end[1], 2));
        // d1 d2 d3 not in the same line
        if(d1+d2-d3 > 0.000001) {
          var cosA = (d1*d1 + d2*d2 - d3*d3) / (2*d1*d2);
          var sinA = Math.sqrt(1-cosA*cosA);
          var R = d3/2/sinA;
          // curvature radius limitation
          if(R < 2.5)
            return true; // break
        }
      }
      preStart = [...start];
    });
    if(ret) {
      // set bcurve as dashline
      styles[0].getStroke().setLineDash([10, 20]);
      // remove arrow display
      styles.pop();
    }
  */
  return styles;
};

const colors = [
  'rgba(31, 91, 255, 0.8)',
  'rgba(199, 206, 216, 0.6)',
  '#C7CED8',
];

const styleForLineUnselected = (feature, type) => {

  return styleForLine(feature, colors[type]);
};

const styleForLineSelected = (feature) => {
  return styleForLine(feature, '#ff0000');
};

const styleForPolygon = (feature, select) => {
  if (feature.getProperties().color === null || feature.getProperties().transparent === null) {
    return [
      new Style({
        stroke: new Stroke({
          color: '#ff0000',
          width: 1,
        }),
        fill: new Fill({
          color: 'rgba(125, 240, 190, 0.8)', // #80f0c0
        })
      })
    ];
  }
  // get color from property
  const color = feature.getProperties().color;

  let transparentHexStr = feature.getProperties().transparent.toString(16);
  if (transparentHexStr.length === 1)
    transparentHexStr = `0${transparentHexStr}`;
  // when selected, a border added.
  if (select) {
    /*
    var inverseColor = '0x' + color.slice(1, 7);
    // FFFFFF = 16777215
    var inverseColorInt = 16777215 - parseInt(inverseColor);
    inverseColor = '#' + inverseColorInt.toString(16);
    */
    return [
      new Style({
        stroke: new Stroke({
          color: '#FF0000', // inverseColor,
          width: 2
        }),
        fill: new Fill({
          color: color + transparentHexStr // color with transparent
        }),
        text: new Text({
          text: feature.getProperties().name,
          font: 'bold 24px serif'
        })
      })
    ];
  }
  return [
    new Style({
      fill: new Fill({
        color: color + transparentHexStr
      }),
      text: new Text({
        text: feature.getProperties().name,
        font: '16px serif'
      })
    })
  ];

};

const styleForPolygonUnselected = (feature) => {
  return styleForPolygon(feature, false);
};

const styleForPolygonSelected = (feature) => {
  return styleForPolygon(feature, true);
};

export const initStyle = function (feature, type = 0) {
  switch (feature.getGeometry().getType()) {
    case 'Point':
      return styleForPointUnselected(feature);
    case 'LineString':
      return styleForLineUnselected(feature, type);
    case 'Polygon':
      return styleForPolygonUnselected(feature);
    default:
      return null;
  }
};

export const selectStyle = function (feature) {
  switch (feature.getGeometry().getType()) {
    case 'Point':
      return styleForPointSelected(feature);
    case 'LineString':
      return styleForLineSelected(feature);
    case 'Polygon':
      return styleForPolygonSelected(feature);
    default:
      return null;
  }
};

export const guideStyle = function (feature) {
  return [
    // for line
    new Style({
      stroke: new Stroke({
        color: '#1976d2',
        // lineDash: [10, 20],
        width: 2,
      }),

      image: new Circle({
        radius: 8,
        fill: new Fill({
          color: '#ff9800',
        }),

        stroke: new Stroke({
          color: '#1976d2',
          width: 2,
        }),
      }),
    })
  ];
};

export const siteStyle = function (name) {
  return new Style({
    image: new Icon({
      anchor: [0.5, 1],
      src: 'static_assets/icon/site_offline.png',
    }),
    text: new Text({
      textAlign: 'center',
      textBaseline: 'bottom',
      font: '14px Microsoft YaHei',
      fill: new Fill({
        color: '#666'
      }),
      offsetY: -50,
      text: name
    })
  });
};

// const getRobotStyleBg = (s) => {
//   switch (s) {
//     case 0: // 绿色/空闲
//       return green;
//     case 1: // 蓝色/占用
//       return blue;
//     case 2: // 红色/故障
//       return red;
//     case 3: // 灰色/离线
//       return grey;
//     case 4:
//       return orange;
//     default:
//       return green;
//   }
// };

const getRobotStyleBg = (s) => {
  switch (s) {
    case 1:
      return blue;
    case 2:
      return green;
    case 3:
      return green;
    case 4:
      return blue;
    case 5:
      return blue;
    case 6:
      return blue;
    case 7:
      return blue;
    case 8:
      return blue;
    default:
      return green;
  }
};

const getRobotIcon = () => {
  return robot;
};

export const robotStyle = function (robot) {
  return [
    new Style({
      image: new Icon({
        anchor: [0.5, 0.5],
        src: getRobotStyleBg(robot.status),
        rotation: Math.PI - robot.yaw,
        rotateWithView: true
      })
    }),
    new Style({
      image: new Icon({
        anchor: [0.5, 0.5],
        src: getRobotIcon(),
        rotateWithView: true
      }),
    })

  ];
};

export const tralierStyle = function (data) {
  return [
    new Style({
      image: new Icon({
        anchor: [0.5, 0.5],
        src: 'static_assets/icon/ic_tralier.png', // 确认路径正确
        rotateWithView: true,
        scale: 0.3,
        // 可选：加 size 固定图片尺寸（避免缩放异常）
        // size: [30, 30],
      }),
      text: new Text({
        text: data.deviceName, // 非空文字
        font: '12px Arial, sans-serif', // 兼容所有浏览器的字体
        fill: new Fill({ color: '#333' }), // 显式创建 Fill 实例（兼容 6.x）
        stroke: new Stroke({ color: '#fff', width: 1 }), // 文字白边（增强可读性）
        textAlign: 'center',
        offsetY: -15, // 适中偏移量（根据图片大小微调）
      })
    })
  ];
};