import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import min from 'lodash-es/min.js'
import max from 'lodash-es/max.js'
import flatten from 'lodash-es/flatten.js'
import each from 'lodash-es/each.js'
import isestr from 'wsemi/src/isestr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readToTurfMultiPolygon } from './_readOpt.mjs'
import parseGeojson from './_parseGeojson.mjs'
import getPointDepth from './getPointDepth.mjs'
import toMultiPoint from './toMultiPoint.mjs'


//KP_CHILD, GeoJSON各型別存放下一層之成員名(RFC 7946)
let KP_CHILD = new Map([
    ['FeatureCollection', 'features'],
    ['Feature', 'geometry'],
    ['GeometryCollection', 'geometries'],
    ['Point', 'coordinates'],
    ['MultiPoint', 'coordinates'],
    ['LineString', 'coordinates'],
    ['MultiLineString', 'coordinates'],
    ['Polygon', 'coordinates'],
    ['MultiPolygon', 'coordinates'],
])

//CHILDS, 未給type或type非上列者, 依序取第一個存在之成員
let CHILDS = ['features', 'geometry', 'geometries', 'coordinates']


//getCoordinates, 依GeoJSON之結構走訪而收集各coordinates陣列, 不掃其他成員(properties、bbox與自訂成員內同名之鍵不是座標); coordinates為物件者(例如turf.multiPolygon包裝之Feature)續走該物件
function getCoordinates(g, r = []) {
    if (!iseobj(g)) {
        return r
    }
    let key = KP_CHILD.get(g.type) || CHILDS.find((k) => g[k] !== undefined && g[k] !== null)
    let v = g[key]
    if (key === 'coordinates' && isearr(v)) {
        r.push(v)
    }
    else if (isarr(v)) {
        each(v, (vv) => {
            getCoordinates(vv, r)
        })
    }
    else {
        getCoordinates(v, r)
    }
    return r
}


//takeXY, 各位置只取前兩個數值(第3個起為高程等, 不計入範圍), 回傳新陣列
function takeXY(v) {
    if (!isarr(v)) {
        return v
    }
    return isarr(v[0]) ? map(v, takeXY) : v.slice(0, 2)
}


/**
 * 計算Geojson的點、線、面陣列之外接矩形範圍
 *
 * 依GeoJSON之結構取座標：Point、MultiPoint、LineString、MultiLineString、Polygon、MultiPolygon皆計入，並走訪FeatureCollection之features、Feature之geometry與GeometryCollection之geometries；properties、bbox與其他成員之內容一律不計。各位置只取前兩個數值，第3個起(例如高程)不計。只有1個點時四值為該點之座標
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/getBoxFromGeojson.test.mjs Github}
 * @memberOf w-gis
 * @param {Object|String} geojson 輸入GeoJSON物件或其JSON字串(可含JSON5寫法，開頭可有BOM)，可為FeatureCollection、Feature、GeometryCollection或單一幾何(有coordinates者)
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {Boolean} [opt.toTurfMultiPolygon=true] 輸入是否轉換多邊形為Turf的MultiPolygon布林值，保留供既有呼叫相容，不影響回傳之範圍，預設true
 * @returns {Object} 回傳外接矩形範圍物件{xmin,ymin,xmax,ymax}，非有限數(含NaN、Infinity)者與沒有任何座標時為null
 * @example
 *
 * let geojson
 * let r
 *
 * geojson = {
 *     'type': 'FeatureCollection',
 *     'name': 'pgs',
 *     'features': [
 *         {
 *             'type': 'Feature',
 *             'properties': {
 *                 'name': 'pgs1',
 *             },
 *             'geometry': {
 *                 'type': 'MultiPolygon',
 *                 'coordinates': [
 *                     [
 *                         [
 *                             [0, 0],
 *                             [0, 1],
 *                             [1, 1],
 *                             [1, 0],
 *                             [0, 0],
 *                         ]
 *                     ]
 *                 ]
 *             }
 *         },
 *         {
 *             'type': 'Feature',
 *             'properties': {
 *                 'name': 'pgs2',
 *             },
 *             'geometry': {
 *                 'type': 'MultiPolygon',
 *                 'coordinates': [
 *                     [
 *                         [
 *                             [1, 1],
 *                             [1, 2],
 *                             [2, 2],
 *                             [2, 1],
 *                             [1, 1],
 *                         ]
 *                     ]
 *                 ]
 *             }
 *         },
 *     ]
 * }
 * r = getBoxFromGeojson(geojson)
 * console.log(r)
 * // => { xmin: 0, ymin: 0, xmax: 2, ymax: 2 }
 *
 * geojson = {
 *     'type': 'Feature',
 *     'properties': {},
 *     'geometry': {
 *         'type': 'MultiPolygon',
 *         'coordinates': {
 *             'type': 'Feature',
 *             'properties': {
 *                 'name': 'pgs',
 *             },
 *             'geometry': {
 *                 'type': 'MultiPolygon',
 *                 'coordinates': [
 *                     [
 *                         [
 *                             [0, 0],
 *                             [-0.2, 1],
 *                             [1, 1.1],
 *                             [1, 0],
 *                             [0, 0],
 *                         ]
 *                     ]
 *                 ]
 *             }
 *         }
 *     }
 * }
 * r = getBoxFromGeojson(geojson)
 * console.log(r)
 * // => { xmin: -0.2, ymin: 0, xmax: 1, ymax: 1.1 }
 *
 */
function getBoxFromGeojson(geojson, opt = {}) {

    //check
    if (isestr(geojson)) {
        geojson = parseGeojson(geojson)
        // console.log('geojson', geojson)
    }

    //check
    if (!iseobj(geojson)) {
        throw new Error(`geojson is not an effective object or string from geojson`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis getBoxFromGeojson', opt)

    //toTurfMultiPolygon, 只檢測其值; 範圍由座標決定, 不受是否轉換影響
    readToTurfMultiPolygon(rd)

    //cds
    let cds = map(getCoordinates(geojson), (v) => {

        //takeXY
        v = takeXY(v)

        //單點
        if (getPointDepth(v) === 0) {
            return v.length === 2 ? [v] : []
        }

        //toMultiPoint
        return get(toMultiPoint(v), 'geometry.coordinates', [])
    })
    cds = flatten(cds)
    // console.log('cds', cds)

    //bx
    let rs
    rs = map(cds, 0)
    let xmin = min(rs)
    let xmax = max(rs)
    rs = map(cds, 1)
    let ymin = min(rs)
    let ymax = max(rs)

    //check
    xmin = Number.isFinite(xmin) ? xmin : null
    ymin = Number.isFinite(ymin) ? ymin : null
    xmax = Number.isFinite(xmax) ? xmax : null
    ymax = Number.isFinite(ymax) ? ymax : null

    return {
        xmin,
        ymin,
        xmax,
        ymax,
    }
}


export default getBoxFromGeojson
