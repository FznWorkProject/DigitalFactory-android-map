import LineString from 'ol/geom/LineString';
import Point from 'ol/geom/Point';
import GeoJSON from 'ol/format/GeoJSON';
import { Feature } from 'ol';
import {getVectorContext} from 'ol/render';
import {easeOut} from 'ol/easing';
import {Circle as CircleStyle, Stroke, Style} from 'ol/style';
import {unByKey} from 'ol/Observable';
import { initStyle } from './style'
import {Polygon} from "ol/geom";

function pointOverlapProcess(basicSource, bguideSource, pointFeature, onRemoveFeature) {
  var pointOverlap = false;
  const pointId = pointFeature.getId();
  const coord = pointFeature.getGeometry().getCoordinates();

  // point overlap check
  const closestPoint = basicSource.getClosestFeatureToCoordinate(coord, (closestFeature)=>{
    if((closestFeature.getGeometry().getType()==='Point')&&(closestFeature.getId()!==pointId))
      return true;
    return false;
  });
  if(closestPoint!==null) {
    const closestPointCoord = closestPoint.getGeometry().getCoordinates();
    const distance = Math.sqrt(Math.pow(closestPointCoord[0]-coord[0], 2) + Math.pow(closestPointCoord[1]-coord[1], 2));
    // point overlap
    if(distance < 0.05)
      pointOverlap = true;
  }
  // search associated lines and update cooord
  searchAssociatedLinesWithPointAndHandle(basicSource, pointFeature, (lineFeature)=>{
    var lineId = lineFeature.getId();
    var lineStartId = lineFeature.getProperties().startid;
    var lineEndId = lineFeature.getProperties().endid;
    var lineCoord = lineFeature.getGeometry().getCoordinates();

    if(pointOverlap) {
      // 2. delete 0 length line
      if(((lineStartId===pointId)&&(lineEndId===closestPoint.getId())) ||
        ((lineEndId===pointId)&&(lineStartId===closestPoint.getId()))) {
          // bazier curve need remove guide line
          if(lineId.startsWith('b_')) {
            // get bezier guide line by bezier curve and remove
            var bguideFeature = bguideSource.getFeatureById('gl_'+parseInt(lineId.slice(2))); // id -> b_123 -> gl_123
            bguideSource.removeFeature(bguideFeature);
          }
          onRemoveFeature('LineString', lineFeature.getId());
          basicSource.removeFeature(lineFeature);
      } else {
        // 1. reconnect lines to closestPoint
        // update property of line
        if(lineStartId===pointId) {
          lineCoord[0] = closestPoint.getGeometry().getCoordinates();
          lineFeature.setProperties({startid: closestPoint.getId()});
          lineStartId = closestPoint.getId(); // update for further use
        } else if(lineEndId===pointId) {
          lineCoord[lineCoord.length-1] = closestPoint.getGeometry().getCoordinates();
          lineFeature.setProperties({endid: closestPoint.getId()});
          lineEndId = closestPoint.getId();
        }
        // update coord of line
        lineFeature.getGeometry().setCoordinates(lineCoord);

        // 3. check overlap line and delete (bazier line not include)
        if(lineId.startsWith('b_')===false) {
          searchAssociatedLinesWithPointAndHandle(basicSource, closestPoint, (closestPointLine)=>{
            const cplId = closestPointLine.getId();
            if( cplId.startsWith('b_')===false && cplId!== lineFeature.getId()) {
              const cplStartId = closestPointLine.getProperties().startid;
              const cplEndId = closestPointLine.getProperties().endid;

              if(((lineStartId===cplStartId)&&(lineEndId===cplEndId)) ||
                ((lineEndId===cplStartId)&&(lineStartId===cplEndId))) {
                // found line overlap, delete
                onRemoveFeature('LineString', lineFeature.getId());
                basicSource.removeFeature(lineFeature);
                // stop search
                return false;
              }
            }
          });
        }
      }
    } else {
      // actually, we do not need do this, openlayers will auto update associated line's coord,
      //    but we still doing dumy works here for sure.
      if(lineStartId===pointId) {
        lineCoord[0] = coord;
        lineFeature.getGeometry().setCoordinates(lineCoord);
      } else if(lineEndId===pointId) {
        lineCoord[lineCoord.length-1] = coord;
        lineFeature.getGeometry().setCoordinates(lineCoord);
      }
    }
  });
  // 1. delete curernt point
  if(pointOverlap) {
    onRemoveFeature('Point', pointId);
    basicSource.removeFeature(pointFeature);
  }
}

function searchAssociatedLinesWithPointAndHandle(source, pointFeature, handler) {
  const pointId = pointFeature.getId();

  // find all lines around coordinate, extent = left down coord + right up coord
  //    do not use getFeaturesAtCoordinate, bug exist!
  const coord = pointFeature.getGeometry().getCoordinates();
  const searchExtent = [coord[0]-0.1,coord[1]-0.1,coord[0]+0.1,coord[1]+0.1]

  const featuresAroundPoint = source.getFeaturesInExtent(searchExtent);
  for(var i in featuresAroundPoint) {
    var feature = featuresAroundPoint[i];
    // only check line
    if(feature.getGeometry().getType() !== 'LineString')
      continue;
    // check point is associated with line
    const startId = feature.getProperties().startid;
    const endId = feature.getProperties().endid;
    if((startId !== pointId) && (endId !== pointId))
      continue;
    // call handler
    var ret = handler(feature);
    if(ret===false) // undefine is not false
      break;
  }
}

/**************** add features related functions ****************/

function addPointExtraProps(feature, id, yaw=0.0, yawFix=false)
{
  // add addition property to feature
  feature.setProperties({
    id: 'p_' + id,
    name: "",
    roll: 0.0,
    pitch: 0.0,
    yaw: yaw,
    offset: 0.0,
    isyawfix: yawFix,
    taskid: 0
  });
  // set id for feature, so getFeatureById() can be used!
  feature.setId('p_' + id);

  var coord = feature.getGeometry().getCoordinates();
  feature.getGeometry().setCoordinates([Number(coord[0].toFixed(3)), Number(coord[1].toFixed(3))]);
}

function addNewPoint(id, coord, yaw=0.0, yawFix=false) {
  var feature = new Feature({
    geometry: new Point([Number(coord[0].toFixed(3)), Number(coord[1].toFixed(3))])
  });
  addPointExtraProps(feature, id, yaw, yawFix);
  return feature;
}

function addPolygonExtraProps(feature, id) {
  // add addition property to feature
  feature.setProperties({
    id: 's_' + id,
    name: "",
    type: 1, // decoration
    color: '#80f0c0',
    transparent: 200
  });
  // set id for feature, so getFeatureById() can be used!
  feature.setId('s_' + id);
}

function addNewLine(id, startPoint, endPoint) {
  var feature = new Feature({
    geometry: new LineString([
      startPoint.getGeometry().getCoordinates(),
      endPoint.getGeometry().getCoordinates()
    ]),
    id: "l_" + id,
    name: "",
    startid: startPoint.getId(),
    endid: endPoint.getId(),
    direct: 110,
    chassistype: 10,
    plantype: 0,
    controltype: 0,
    obstype: 0,
    runtype: 0,
    roadwidth: 0,
    lanewidth: 1.0,
    leftlanenum: 0,
    rightlanenum: 0,
    maxspeed: 8.0,
    minspeed: 0.0,
    maxtheta: 1.0,
    mintheta: -1.0,
    selftheta: 0.5,
    xytolerance: 0.2,
    thtolerance: 0.2,
    slowdis: 2.0,
    followdis: 0.4,
    obsvalue: 200,
    s2eforward: 0.0,
    e2sforward: 0.0,
  });
  // set id for every feature, so getFeatureById can be used
  feature.setId('l_' + id);
  return feature;
}

function deleteFeatureByIdAndHandle(basicSource, bguideSource, id, handler) {
  const feature = basicSource.getFeatureById(id);
  if(feature===null)
    return false;
  const type = feature.getGeometry().getType();

  // special treatement for Point
  if(type==='Point') {
    // search and remove associated lines
    searchAssociatedLinesWithPointAndHandle(basicSource, feature, (lineFeature)=>{
      const lineId = lineFeature.getId();
      // bazier curve need remove guide line
      if(lineId.startsWith('b_')) {
        // get bezier guide line by bezier curve and remove
        var bguideFeature = bguideSource.getFeatureById('gl_'+parseInt(lineId.slice(2))); // id -> b_123 -> gl_123
        bguideSource.removeFeature(bguideFeature);
      }
      handler(lineFeature);
      basicSource.removeFeature(lineFeature);
    });
  };
  // special treatement for bezier
  if(type==='LineString' && id.startsWith('b_')) {
    var bguideFeature = bguideSource.getFeatureById('gl_'+parseInt(id.slice(2))); // id -> b_123 -> gl_123
    // remove guide line
    bguideSource.removeFeature(bguideFeature);
  }
  handler(feature);
  basicSource.removeFeature(feature);
  return true;
}

function geojsonLoadAndHandle(basicSource, linesSource, bguideSource, geojson, newFeatureAddHandler) {
  // clear all features in source
  basicSource.clear(true);
  linesSource.clear(true);
  if(bguideSource!==null) // navigation has no bguideSource
    bguideSource.clear(true);

  var maxPId = 0; var maxLId = 0; var maxAId = 0; var maxBId = 0;
  var numId = 0;

  var features = new GeoJSON().readFeatures(geojson);
  features = features.filter(f=>{
    // remove auto-gen driveable area
    if(f.getProperties().id==='s_auto')
      return false;
    if (f.getGeometry() instanceof Polygon) {
      return false
    }
    // remove legecy definetion of line (MultiPoint -> l_)
    // if(f.getGeometry().getType()==='MultiPoint')
    //   return f.getProperties().id.startsWith('b_');
    return true;
  });

  for(var idx in features) {
    // set id for every feature, so getFeatureById() can be used!
    const id = features[idx].getProperties().id;
    features[idx].setId(id);

    // calculate max id for further consideration
    const type = features[idx].getGeometry().getType();
    numId = parseInt(id.slice(2)); // id = p_123 or l_123 or s_123 or b_123
    if(type==='Point' && numId>maxPId) maxPId = numId;
    else if(type==='LineString' && numId>maxLId) maxLId = numId;
    else if(type==='MultiPoint' && numId>maxBId) maxBId = numId;
    else if(type==='Polygon' && numId>maxAId) maxAId = numId;

    // MultiPoint is bezier control points, create bezier curve and control guide line by MultiPoint
    if(type==='MultiPoint') {
      // bezier represent using MultiPoint
      if(features[idx].getProperties().id.startsWith('b_')) {
        if(bguideSource!==null) {
          // create bguide feature and add to source
          var bguideFeature = new Feature({
            geometry: new LineString(features[idx].getGeometry().getCoordinates()),
          });
          bguideFeature.setId('gl_' + numId);
          // bguideSource.addFeature(bguideFeature);
        }
        // convert MultiPoint to LineString
        var newBezierPoints = genBezierPointsByControlPoints(features[idx].getGeometry().getCoordinates(), 0.01);
        features[idx].setGeometry(new LineString(newBezierPoints));
      } else if(features[idx].getProperties().id.startsWith('l_')) {
        // bug fix: legcy line representd using MultiPoint, need converted to LineString
        features[idx].setGeometry(new LineString(features[idx].getGeometry().getCoordinates()));
      }
    }
    // bug fix: point with z coord will not drag together with associate line
    if(type==='Point') {
      var coord = features[idx].getGeometry().getCoordinates().slice(0,2)
      features[idx].getGeometry().setCoordinates([Number(coord[0].toFixed(3)), Number(coord[1].toFixed(3))]);
    }
    newFeatureAddHandler(features[idx]);
  }
  // add features to vector layer
  const points = features.filter((item: any) => {
    return item.getGeometry().getType() === 'Point';
  });
  const lines = features.filter((item: any) => {
    return item.getGeometry().getType() !== 'Point';
  });
  basicSource.addFeatures(points);
  linesSource.addFeatures(lines);

  return {maxPId, maxLId, maxAId, maxBId};
}

function exportFeaturesAsGeojson(basicSource, bguideSource) {
  // geojson object
  var geojson = {
      type: "FeatureCollection",
      features: []
  }
  // border
  var borderXMax = null; var borderXMin = null;
  var borderYMax = null; var borderYMin = null;
  const updateBorder = (coord) => {
    if(borderXMax === null || borderXMax < coord[0]) borderXMax = coord[0];
    if(borderXMin === null || borderXMin > coord[0]) borderXMin = coord[0];
    if(borderYMax === null || borderYMax < coord[1]) borderYMax = coord[1];
    if(borderYMin === null || borderYMin > coord[1]) borderYMin = coord[1];
  }
  const borderEnsure = () => {
    if(borderXMax === null) borderXMax = 50;
    else borderXMax += 50;
    if(borderYMax === null) borderYMax = 50;
    else borderYMax += 50;
    if(borderXMin === null) borderXMin = -50;
    else borderXMin -= 50;
    if(borderYMin === null) borderYMin = -50;
    else borderYMin -= 50;
  }

  // get features from vector layer source
  const features = basicSource.getFeatures();
  for(var idx in features) {
      // prepare props
      var props = features[idx].getProperties();
      delete props.geometry;

      // prepare geometry
      const geometry = features[idx].getGeometry();
      var type = geometry.getType();

      // preapare coordinates
      var featureCoord = geometry.getCoordinates();
      var coordinates = [];
      // bug fix
      if(type === 'LineString') {
          // special treatement for bezier
          const featureId = features[idx].getId();
          if(featureId.startsWith('b_')) {
            type = 'MultiPoint';
            // get bezier guide line by bezier curve and remove
            var bguideFeature = bguideSource.getFeatureById('gl_'+parseInt(featureId.slice(2))); // id -> b_123 -> gl_123
            coordinates = bguideFeature.getGeometry().getCoordinates();
          } else {
            // bug fix: if you put a point snap to the body of a line,
            //     the coord of the point will inserted to the line coords
            coordinates.push(featureCoord[0]);
            coordinates.push(featureCoord[featureCoord.length - 1]); // fix
          }
      } else {
          coordinates = featureCoord;
      }
      // bug fix
      if(type === 'Polygon') {
          if(props.id === undefined) {
              console.log('ERR: Polygon without id will be abandoned!');
              // buf fix: if add to geojson, when reload to openlayers, other feature will disappear!
              continue;
          }
          // bug fix (auto-gen driveable area)
          if(props.id==='s_auto' && props.name==='auto' && props.type===0)
            continue;
      }
      // bug fix
      if(type === 'Point' && coordinates.length === 2) {
        coordinates.push(0.0); // add z coord
      }

      // caculate border value
      if(type === 'Point') {
        updateBorder(coordinates);
      } else if(type === 'LineString') {
        for(var i in coordinates)
          updateBorder(coordinates[i]);
      } else if(type === 'Polygon') {
        for(var j in coordinates)
          for(var k in coordinates[j])
            updateBorder(coordinates[j][k]);
      }

      // construct feature object
      const geojsonFeature = {
          type: "Feature",
          properties: {
              ...props
          },
          geometry: {
              type,
              coordinates
          }
      }
      geojson.features.push(geojsonFeature);
  }
  // auto-gen drivable area
  borderEnsure();
  geojson.features.push({
    type: "Feature",
    properties: {
      id: 's_auto',
      name: 'auto',
      type: 0,
      color: '#cccccc',
      transparent: 50
    },
    geometry: {
        type: 'Polygon',
        coordinates: [[
          [borderXMin, borderYMin],
          [borderXMin, borderYMax],
          [borderXMax, borderYMax],
          [borderXMax, borderYMin],
          [borderXMin, borderYMin]
        ]]
    }
  })
  return geojson;
}

function pointOverlapCheck(source, coord) {
  // when add new point, check if there alreay exist a point in 0.05m range, if so, do not add!
  const closestPoint = source.getClosestFeatureToCoordinate(coord,(feature)=>{
    // filter, only search Point
    if(feature.getGeometry().getType()!=='Point')
      return false;
    return true;
  });
  if(closestPoint===null)
    return null;
  // calculate distance
  const closestPointCoord = closestPoint.getGeometry().getCoordinates();
  const distance = Math.sqrt(Math.pow(closestPointCoord[0]-coord[0], 2) + Math.pow(closestPointCoord[1]-coord[1], 2));

  if(distance < 0.05)
    return closestPoint;
  else
    return null;
}

function flashIndicator(map, layer, feature) {
  var start = new Date().getTime();
  var listenerKey = layer.on('postrender', animate);

  function animate(event) {
    var vectorContext = getVectorContext(event);
    var frameState = event.frameState;
    var flashGeom = feature.getGeometry().clone();
    var elapsed = frameState.time - start;
    var elapsedRatio = elapsed / 3000;
    // radius will be 5 at start and 30 at end.
    var radius = easeOut(elapsedRatio) * 25 + 5;
    var opacity = easeOut(1 - elapsedRatio);

    var style = new Style({
      image: new CircleStyle({
        radius: radius,
        stroke: new Stroke({
          color: 'rgba(255, 0, 0, ' + opacity + ')',
          width: 0.25 + opacity,
        }),
      }),
    });

    vectorContext.setStyle(style);
    vectorContext.drawGeometry(flashGeom);
    if (elapsed > 3000) {
      unByKey(listenerKey);
      return;
    }
    // tell OpenLayers to continue postrender animation
    map.render();
  }
}

function showFeaturePropsInPropsWindow(feature, reduxAction) {
  const geometry = feature.getGeometry();
  const featureType = geometry.getType();
  const coordinates = geometry.getCoordinates();
  const coordSize = geometry.layout.length; // geometry.layout = 'XY' or 'XYZ'

  var property = feature.getProperties();
  delete property.geometry;

  if(featureType==='Point') {
    // notice property window for update by redux
    reduxAction({
      ...property,
      x: coordinates[0],
      y: coordinates[1],
      z: coordSize > 2 ? coordinates[2] : 0.0,
      featureType
    });
  } else {
    reduxAction({
      ...property,
      featureType
    })
  }
}

function setFeatureUnselect(source, preSelFeatureId) {
  if(preSelFeatureId==='')
    return;
  var featurePreSel = source.getFeatureById(preSelFeatureId);
  if(featurePreSel===null)
    return;
  // set normal style
  featurePreSel.setStyle(initStyle);
}

function factorial(num) {
  if (num <= 1)
    return 1;
  else
    return num * factorial(num - 1);
}

function genBezierPointsByControlPoints(controlPoints, step=0.05) {
  var bezierPoints = [];
  var n = controlPoints.length - 1;
  var x = 0, y = 0;
  for(var i = 0; i < 1; i += step) {
    x = 0; y = 0;
    controlPoints.forEach(function (coord, idx) {
      if (!idx) {
        x += coord[0] * Math.pow((1 - i), n - idx) * Math.pow(i, idx);
        y += coord[1] * Math.pow((1 - i), n - idx) * Math.pow(i, idx);
      } else {
        x += factorial(n) / factorial(idx) / factorial(n - idx) * coord[0] * Math.pow((1 - i), n - idx) * Math.pow(i, idx);
        y += factorial(n) / factorial(idx) / factorial(n - idx) * coord[1] * Math.pow((1 - i), n - idx) * Math.pow(i, idx);
      }
    });
    bezierPoints.push([x, y]);
  }
  bezierPoints.push(controlPoints[n]); // don't forget
  return bezierPoints;
}

function addNewBezierLineString(id, startPointId, endPointId, controlPoints, step=0.05) {
  var feature = new Feature({
    geometry: new LineString(genBezierPointsByControlPoints(controlPoints, step)),
    id: "b_" + id,
    name: "",
    startid: startPointId,
    endid: endPointId,
    direct: 110,
    chassistype: 10,
    plantype: 0,
    controltype: 0,
    obstype: 0,
    runtype: 0,
    roadwidth: 0,
    lanewidth: 1.0,
    leftlanenum: 0,
    rightlanenum: 0,
    maxspeed: 8.0,
    minspeed: 0.0,
    maxtheta: 1.0,
    mintheta: -1.0,
    selftheta: 0.5,
    xytolerance: 0.2,
    thtolerance: 0.2,
    slowdis: 2.0,
    followdis: 0.4,
    obsvalue: 200,
    s2eforward: 0.0,
    e2sforward: 0.0,
  });
  // set id for every feature, so getFeatureById can be used
  feature.setId('b_' + id);
  return feature;
}

function distanceOf2Points(coord1, coord2) {
  return Math.sqrt(Math.pow(coord1[0]-coord2[0], 2) + Math.pow(coord1[1]-coord2[1], 2));
}

function getPolygonAreaCenter(points) {
  function Area(p0,p1,p2)
  {
    let area = 0.0 ;
    area = p0[0] * p1[1] +
        p1[0] * p2[1] +
        p2[0] * p0[1] -
        p1[0] * p0[1] -
        p2[0] * p1[1] -
        p0[0] * p2[1];
    return area / 2 ;
  }
  let sum_x = 0;
  let sum_y = 0;
  let sum_area = 0;
  let p1 = points[1];
  for (let i = 2; i < points.length; i++) {
    let p2=points[i];
    let area = Area(points[0],p1,p2) ;
    sum_area += area ;
    sum_x += (points[0][0] + p1[0] + p2[0]) * area;
    sum_y += (points[0][1] + p1[1] + p2[1]) * area;
    p1 = p2 ;
  }
  let xx = sum_x / sum_area / 3;
  let yy = sum_y / sum_area / 3;
  return [xx, yy]
}

const Utils = {
  pointOverlapProcess,
  searchAssociatedLinesWithPointAndHandle,
  deleteFeatureByIdAndHandle,
  geojsonLoadAndHandle,
  exportFeaturesAsGeojson,

  addPointExtraProps,
  addNewPoint,
  addPolygonExtraProps,
  addNewLine,

  pointOverlapCheck,

  flashIndicator,
  showFeaturePropsInPropsWindow,
  setFeatureUnselect,

  addNewBezierLineString,
  genBezierPointsByControlPoints,

  distanceOf2Points,
  getPolygonAreaCenter
};
export default Utils;
