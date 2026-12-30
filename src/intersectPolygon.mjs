import isarr from 'wsemi/src/isarr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr0 from 'wsemi/src/isarr0.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { readEpsilon } from './_readOpt.mjs'
import toPolygon from './toPolygon.mjs'
import fixClosePolygon from './fixClosePolygon.mjs'
import runPolyBool, { calcPolyBool } from './_runPolyBool.mjs'


/**
 * 針對Polygon進行交集(intersect)處理
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/intersectPolygon.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} pgs1 輸入第1個Polygon資料陣列，為[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]構成之陣列
 * @param {Array} pgs2 輸入第2個Polygon資料陣列，為[ [[x11,y11],[x12,y12],...], [[x21,y21],[x22,y22],...] ]構成之陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {Number} [opt.epsilon] 輸入polybooljs計算容許誤差數字，為與座標同單位之絕對值，須大於0；未給或無效者依輸入多邊形之範圍決定(範圍之1e-12倍，座標值遠大於範圍時依浮點數捨入誤差放大)，故結果不因座標之單位或尺度而異
 * @returns {Array} 回傳Polygon陣列，兩者沒有重疊之面積時為空陣列
 * @example
 *
 * let pgs1
 * let pgs2
 * let r
 *
 * pgs1 = 'not array'
 * pgs2 = [[[2, 0], [4, 0], [4, 4], [2, 4]]] //polygon
 * try {
 *     r = intersectPolygon(pgs1, pgs2, {})
 * }
 * catch (err) {
 *     r = err.message
 * }
 * console.log(r)
 * // => no pgs1
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = 'not array'
 * try {
 *     r = intersectPolygon(pgs1, pgs2, {})
 * }
 * catch (err) {
 *     r = err.message
 * }
 * console.log(r)
 * // => invalid pgs2
 *
 * pgs1 = [[[0, 0], [1, 0], [1, 1], [0, 1]]] //polygon
 * pgs2 = []
 * r = intersectPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[0,0],[1,0],[1,1],[0,1],[0,0]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[2, 0], [4, 0], [4, 4], [2, 4]]] //polygon
 * r = intersectPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[4,4],[4,0],[2,0],[2,4],[4,4]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[0, 0], [2, 0], [2, 2], [0, 2]]] //polygon
 * r = intersectPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[2,2],[2,0],[0,0],[0,2],[2,2]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[0, 0], [2, 2], [0, 4]]] //polygon
 * r = intersectPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[2,2],[0,0],[0,4],[2,2]]]
 *
 * pgs1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]] //polygon
 * pgs2 = [[[-1, 0], [2, 1], [-1, 4]]] //polygon
 * r = intersectPolygon(pgs1, pgs2, {})
 * console.log(JSON.stringify(r))
 * // => [[[2,1],[0,0.3333333333333333],[0,3],[2,1]]]
 *
 */
function intersectPolygon(pgs1, pgs2, opt = {}) {
    //turf的intersect準確性與適用性比較差, 得使用polybooljs比較好

    //check pgs1
    if (!isearr(pgs1)) {
        throw new Error(`no pgs1`)
    }

    //check pgs2
    if (isarr0(pgs2)) {
        pgs1 = fixClosePolygon(pgs1)
        return pgs1
    }
    if (!isarr(pgs2)) {
        throw new Error(`invalid pgs2`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis intersectPolygon', opt)

    //epsilon, 須大於0之有效數字, 否則為null而依多邊形範圍決定
    let epsilon = readEpsilon(rd)

    //toPolygon
    pgs1 = toPolygon(pgs1)
    pgs2 = toPolygon(pgs2)
    // console.log('pgs1', pgs1)
    // console.log('pgs2', pgs2)

    //intersect
    let pgs = runPolyBool([pgs1, pgs2], epsilon, ([rgs1, rgs2]) => calcPolyBool('selectIntersect', rgs1, rgs2))

    //check, 結果沒有任何區域不是錯誤(帳本R-EMPTY)
    if (isarr0(pgs)) {
        return []
    }

    //fixClosePolygon
    pgs = fixClosePolygon(pgs)

    return pgs
}


export default intersectPolygon
