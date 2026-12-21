import get from 'lodash-es/get.js'
import isearr from 'wsemi/src/isearr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import turf from './importTurf.mjs'
import { readSupposeType } from './_readOpt.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'


/**
 * 計算MultiPolygon形心座標
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/getCentroidMultiPolygon.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} pgs 輸入MultiPolygon資料陣列，為[[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]]構成之陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.supposeType='polygons'] 輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換
 * @returns {Array} 回傳形心座標陣列
 * @example
 *
 * let pgs
 * let r
 *
 * pgs = [ //ringString
 *     [0, 0],
 *     [100, 0],
 *     [100, 1],
 *     [0, 1],
 *     [0, 0], //閉合
 * ]
 * r = getCentroidMultiPolygon(pgs)
 * console.log(JSON.stringify(r))
 * // => [50,0.5]
 *
 * pgs = [ //ringString
 *     [0, 0],
 *     [100, 0],
 *     [100, 1],
 *     [0, 1],
 * ]
 * r = getCentroidMultiPolygon(pgs)
 * console.log(JSON.stringify(r))
 * // => [50,0.5]
 *
 * pgs = [ //polygon
 *     [
 *         [0, 0],
 *         [100, 0],
 *         [100, 1],
 *         [0, 1],
 *     ]
 * ]
 * r = getCentroidMultiPolygon(pgs)
 * console.log(JSON.stringify(r))
 * // => [50,0.5]
 *
 * pgs = [ //polygon
 *     [
 *         [0, 0],
 *         [10, 0],
 *         [10, 1],
 *         [0, 1],
 *     ]
 * ]
 * r = getCentroidMultiPolygon(pgs)
 * console.log(JSON.stringify(r))
 * // => [5,0.5]
 *
 * pgs = [ //polygon
 *     [
 *         [0, 0],
 *         [100, 0],
 *         [100, 1],
 *         [0, 1],
 *     ],
 *     [
 *         [0, 0],
 *         [10, 0],
 *         [10, 1],
 *         [0, 1],
 *     ]
 * ]
 * r = getCentroidMultiPolygon(pgs) //預設polygon轉multiPolygon使用視為polygons, 故其內會是2個polygons
 * console.log(JSON.stringify(r))
 * // => [27.5,0.5] //非2個ringString共構的polygon形心
 * console.log('(50*10+5*1)/11', (50 * 10 + 5 * 1) / 11)
 * // => (50*10+5*1)/11 45.90909090909091
 *
 * pgs = [ //polygon
 *     [
 *         [0, 0],
 *         [100, 0],
 *         [100, 1],
 *         [0, 1],
 *     ],
 *     [
 *         [0, 0],
 *         [10, 0],
 *         [10, 1],
 *         [0, 1],
 *     ]
 * ]
 * r = getCentroidMultiPolygon(pgs, { supposeType: 'ringStrings' }) //為多層套疊polygon時轉multiPolygon須使用ringStrings
 * console.log(JSON.stringify(r))
 * // => [27.5,0.5] //非第1個ringString剔除第2個ringString的形心
 *
 * pgs = [ //multiPolygon
 *     [
 *         [
 *             [0, 0],
 *             [100, 0],
 *             [100, 1],
 *             [0, 1],
 *         ],
 *         [
 *             [0, 0],
 *             [10, 0],
 *             [10, 1],
 *             [0, 1],
 *         ]
 *     ]
 * ]
 * r = getCentroidMultiPolygon(pgs)
 * console.log(JSON.stringify(r))
 * // => [27.5,0.5] //非第1個ringString剔除第2個ringString的形心
 *
 */
function getCentroidMultiPolygon(pgs, opt = {}) {

    //check
    if (!isearr(pgs)) {
        throw new Error(`no pgs`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis getCentroidMultiPolygon', opt)

    //supposeType
    let supposeType = readSupposeType(rd)

    //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

    //fixCloseMultiPolygon
    pgs = fixCloseMultiPolygonCore(pgs, supposeType)
    // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

    //multiPolygon
    pgs = turf.multiPolygon(pgs)

    //centroid
    let r = turf.centroid(pgs)

    //pt
    let pt = get(r, 'geometry.coordinates', [])

    return pt
}


export default getCentroidMultiPolygon
