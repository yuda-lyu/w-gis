import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import isearr from 'wsemi/src/isearr.mjs'
import isarr0 from 'wsemi/src/isarr0.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import getPointDepth from './getPointDepth.mjs'
import { readSupposeType, readEpsilon } from './_readOpt.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
import runPolyBool, { calcPolyBool } from './_runPolyBool.mjs'
import polybooljs from 'polybooljs'
// import * as polyclip from 'polyclip-ts'


/**
 * 針對MultiPolygon進行扁平化處理，適配GeoJSON規範要求
 *
 * GeoJSON 規格(RFC 7946)對Polygon的定義是第1個LinearRing是exterior ring，後面的則是interior rings(holes)，把多層ring都塞在同一個Polygon內時，對於GeoJSON就變成除了第一個以外，其他ring都會被當成洞(interior rings)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/flattenMultiPolygon.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} pgs 輸入MultiPolygon資料陣列，為[[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]]構成之陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.supposeType='polygons'] 輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換
 * @param {Number} [opt.epsilon] 輸入polybooljs計算容許誤差數字，為與座標同單位之絕對值，須大於0；未給或無效者依輸入多邊形之範圍決定(範圍之1e-12倍，座標值遠大於範圍時依浮點數捨入誤差放大)，故結果不因座標之單位或尺度而異
 * @returns {Array} 回傳MultiPolygon陣列，沒有面積之多邊形不列入，全部皆無面積時為空陣列
 * @example
 *
 * let pgs
 * let r
 *
 * pgs = 'not array'
 * try {
 *     r = flattenMultiPolygon(pgs, {})
 * }
 * catch (err) {
 *     r = err.message
 * }
 * console.log(r)
 * // => no pgs
 *
 * pgs = [ //polygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[2, 0], [4, 0], [4, 4], [2, 4]],
 * ]
 * r = flattenMultiPolygon(pgs, { supposeType: 'ringStrings' }) //為多層套疊polygon時轉multiPolygon須使用ringStrings
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[0,0],[2,0],[2,4],[0,4]]]]
 *
 * pgs = [ //polygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[0, 0], [2, 0], [2, 2], [0, 2]],
 * ]
 * r = flattenMultiPolygon(pgs, { supposeType: 'ringStrings' }) //為多層套疊polygon時轉multiPolygon須使用ringStrings
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[0,2],[2,2],[2,0],[4,0],[4,4],[0,4]]]]
 *
 * pgs = [ //polygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[0, 0], [2, 2], [0, 4]],
 * ]
 * r = flattenMultiPolygon(pgs, { supposeType: 'ringStrings' }) //為多層套疊polygon時轉multiPolygon須使用ringStrings
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[2,2],[0,0],[4,0],[4,4],[0,4]]]]
 *
 * pgs = [[ //multiPolygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[2, 0], [4, 0], [4, 4], [2, 4]],
 * ]]
 * r = flattenMultiPolygon(pgs, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[0,0],[2,0],[2,4],[0,4]]]]
 *
 * pgs = [[ //multiPolygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[0, 0], [2, 0], [2, 2], [0, 2]],
 * ]]
 * r = flattenMultiPolygon(pgs, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[0,2],[2,2],[2,0],[4,0],[4,4],[0,4]]]]
 *
 * pgs = [[ //multiPolygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[0, 0], [2, 2], [0, 4]],
 * ]]
 * r = flattenMultiPolygon(pgs, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[2,2],[0,0],[4,0],[4,4],[0,4]]]]
 *
 * pgs = [[ //multiPolygon
 *     [[0, 0], [4, 0], [4, 4], [0, 4]],
 *     [[10, 0], [12, 2], [10, 4]],
 * ]]
 * r = flattenMultiPolygon(pgs, {})
 * console.log(JSON.stringify(r))
 * // => [[[[0,4],[0,0],[4,0],[4,4],[0,4]]],[[[10,4],[10,0],[12,2],[10,4]]]]
 *
 */
function flattenMultiPolygon(pgs, opt = {}) {

    //check pgs
    if (!isearr(pgs)) {
        throw new Error(`no pgs`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis flattenMultiPolygon', opt)

    //supposeType
    let supposeType = readSupposeType(rd)

    //epsilon, 須大於0之有效數字, 否則為null而依各多邊形範圍決定
    let epsilon = readEpsilon(rd)

    //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

    //fixCloseMultiPolygon
    pgs = fixCloseMultiPolygonCore(pgs, supposeType)
    // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

    let xorPolygon = (pgs) => {

        //check
        if (!isearr(pgs)) {
            return []
        }

        //pgsNew
        let pgsNew = runPolyBool([pgs], epsilon, ([rgs]) => {

            //xorPoly
            let xorPoly = { regions: [rgs[0]] }
            for (let i = 1; i < rgs.length; i++) {
                xorPoly = { regions: calcPolyBool('selectXor', xorPoly.regions, [rgs[i]]) }
            }

            //geojson
            let geojson = polybooljs.polygonToGeoJSON(xorPoly)
            // console.log('geojson', geojson)

            return get(geojson, 'coordinates', [])
        })
        // console.log('pgsNew', pgsNew)

        //check, 沒有面積之多邊形不列入(帳本R-EMPTY)
        if (isarr0(pgsNew)) {
            return []
        }

        //d
        let d = getPointDepth(pgsNew)
        if (d === 2) {
            //大半回傳polygon, 強制轉multiPolygon
            pgsNew = [pgsNew]
        }
        else if (d === 3) {
            //若回傳multiPolygon, 例如不相干的polygon做xor, 就直接回傳
        }
        else {
            throw new Error(`invalid point depth[${d}]`)
        }

        //fixCloseMultiPolygon
        pgsNew = fixCloseMultiPolygonCore(pgsNew, 'ringStrings')
        // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

        return pgsNew
    }

    //pgsNew
    let pgsNew = []
    each(pgs, (v) => {
        let pgsTemp = xorPolygon(v)
        pgsNew = [
            ...pgsNew,
            ...pgsTemp,
        ]
    })
    // console.log('pgsNew', JSON.stringify(pgsNew))

    return pgsNew
}


export default flattenMultiPolygon
