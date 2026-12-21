import isarr from 'wsemi/src/isarr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr0 from 'wsemi/src/isarr0.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import turf from './importTurf.mjs'
import { readSupposeType } from './_readOpt.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
// import unionPolygon from './unionPolygon.mjs'
import distilMultiPolygon from './distilMultiPolygon.mjs'


/**
 * 針對MultiPolygon進行聯集(union)處理
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/unionMultiPolygon.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} pgs1 輸入第1個MultiPolygon資料陣列，為[[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]]構成之陣列
 * @param {Array} pgs2 輸入第2個MultiPolygon資料陣列，為[[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]]構成之陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.supposeType='polygons'] 輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換
 * @returns {Array} 回傳MultiPolygon陣列
 * @example
 *
 * let pgs1
 * let pgs2
 * let r
 *
 * pgs1 = 'not array'
 * pgs2 = [[[[2, 0], [4, 0], [4, 4], [2, 4]]]] //multiPolygon
 * try {
 *     r = unionMultiPolygon(pgs1, pgs2, {})
 * }
 * catch (err) {
 *     r = err.message
 * }
 * console.log(r)
 * // => no pgs1
 *
 * pgs1 = [[[[0, 0], [4, 0], [4, 4], [0, 4]]]] //multiPolygon
 * pgs2 = 'not array'
 * try {
 *     r = unionMultiPolygon(pgs1, pgs2, {})
 * }
 * catch (err) {
 *     r = err.message
 * }
 * console.log(r)
 * // => invalid pgs2
 *
 * pgs1 = [[[[0, 0], [1, 0], [1, 1], [0, 1]]]] //multiPolygon
 * pgs2 = []
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[1,0],[1,1],[0,1],[0,0]]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[2, 0], [4, 0], [4, 4], [2, 4]]] //polygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[0, 0], [2, 0], [2, 2], [0, 2]]] //polygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[0, 0], [2, 2], [0, 4]]] //polygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[-1, 0], [2, 1], [-1, 4]]] //polygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[-1,0],[0,0.3333333333333333],[0,0],[4,0],[4,4],[0,4],[0,3],[-1,4],[-1,0]]]]
 *
 * pgs1 = [[[[0, 0], [4, 0], [4, 4], [0, 4]]]] //multiPolygon
 * pgs2 = [[[[2, 0], [4, 0], [4, 4], [2, 4]]]] //multiPolygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[[0, 0], [4, 0], [4, 4], [0, 4]]]] //multiPolygon
 * pgs2 = [[[[0, 0], [2, 0], [2, 2], [0, 2]]]] //multiPolygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[[0, 0], [4, 0], [4, 4], [0, 4]]]] //multiPolygon
 * pgs2 = [[[[0, 0], [2, 2], [0, 4]]]] //multiPolygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,0],[4,0],[4,4],[0,4],[0,0]]]]
 *
 * pgs1 = [[[[0, 0], [4, 0], [4, 4], [0, 4]]]] //multiPolygon
 * pgs2 = [[[[-1, 0], [2, 1], [-1, 4]]]] //multiPolygon
 * r = unionMultiPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[[-1,0],[0,0.3333333333333333],[0,0],[4,0],[4,4],[0,4],[0,3],[-1,4],[-1,0]]]]
 *
 */
function unionMultiPolygon(pgs1, pgs2, opt = {}) {

    //check pgs1
    if (!isearr(pgs1)) {
        throw new Error(`no pgs1`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis unionMultiPolygon', opt)

    //supposeType
    let supposeType = readSupposeType(rd)

    //check pgs2
    if (isarr0(pgs2)) {
        pgs1 = fixCloseMultiPolygonCore(pgs1, supposeType)
        return pgs1
    }
    if (!isarr(pgs2)) {
        throw new Error(`invalid pgs2`)
    }

    //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

    //fixCloseMultiPolygon
    pgs1 = fixCloseMultiPolygonCore(pgs1, supposeType)
    pgs2 = fixCloseMultiPolygonCore(pgs2, supposeType)
    // console.log('fixCloseMultiPolygon pgs1', JSON.stringify(pgs1))
    // console.log('fixCloseMultiPolygon pgs2', JSON.stringify(pgs2))

    //multiPolygon
    pgs1 = turf.multiPolygon(pgs1)
    pgs2 = turf.multiPolygon(pgs2)

    //union
    let fc = turf.featureCollection([pgs1, pgs2])
    let r = turf.union(fc)

    return distilMultiPolygon(r)
}


export default unionMultiPolygon
