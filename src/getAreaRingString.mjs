import size from 'lodash-es/size.js'
import each from 'lodash-es/each.js'
import isearr from 'wsemi/src/isearr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


/**
 * 計算RingString面積
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/getAreaRingString.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} rs 輸入RingString資料陣列，為[[x1,y1],[x2,y2],...]構成之陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {Boolean} [opt.useAbs=true] 輸入面積是否取絕對值，預設true；rs內非「長度2之陣列且兩元素皆為有效數字」之項略過
 * @returns {Number} 回傳面積數字
 * @example
 *
 * let rs
 * let r
 *
 * rs = [
 *     [0, 0],
 *     [100, 0],
 *     [100, 1],
 *     [0, 1],
 *     [0, 0], //閉合
 * ]
 * r = getAreaRingString(rs)
 * console.log(r)
 * // => 100
 *
 * rs = [
 *     [0, 0],
 *     [100, 0],
 *     [100, 1],
 *     [0, 1],
 * ]
 * r = getAreaRingString(rs)
 * console.log(r)
 * // => 100
 *
 * rs = [
 *     [
 *         [0, 0],
 *         [100, 0],
 *         [100, 1],
 *         [0, 1],
 *     ]
 * ]
 * r = getAreaRingString(rs)
 * console.log(r)
 * // => 0
 *
 */
function getAreaRingString(rs, opt = {}) {

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis getAreaRingString', opt)

    //useAbs
    let useAbs = rd('useAbs', true, isbol, 'a boolean', 'true')

    //check
    if (!isearr(rs)) {
        return 0
    }

    //ers
    let ers = []
    each(rs, (v) => {
        if (isarr(v) && v.length === 2) { //字串等非陣列不當座標點(帳本R-NUM)
            if (isenum(v[0]) && isenum(v[1])) {
                ers.push([
                    Number(v[0]),
                    Number(v[1]),
                ])
            }
        }
    })

    //check
    if (!isearr(ers)) {
        return 0
    }

    //area
    let i = -1
    let n = size(ers)
    let a
    let b = ers[n - 1]
    let area = 0
    while (++i < n) {
        a = b
        b = ers[i]
        area += a[1] * b[0] - a[0] * b[1]
    }
    let r = area / 2

    //useAbs
    if (useAbs) {
        r = Math.abs(r)
    }

    return r
}


export default getAreaRingString
