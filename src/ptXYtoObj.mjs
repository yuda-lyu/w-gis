import get from 'lodash-es/get.js'
import isestr from 'wsemi/src/isestr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'


/**
 * 提取點陣列[x,y]或點物件{x,y}為點物件{x,y}
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/ptXYtoObj.test.mjs Github}
 * @memberOf w-gis
 * @param {Array|Object} p 輸入點陣列或點物件，為[x,y]或{x,y}；x、y須為有效數字(含數字字串，回傳轉換後之數值)，任一無效(含Infinity、'0x10')回傳{}
 * @param {Object} [opt={}] 輸入設定物件，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件y座標鍵字串，預設'y'
 * @returns {Object} 回傳點物件{x,y}
 * @example
 *
 * let p
 * let r
 *
 * p = [1, 2]
 * r = ptXYtoObj(p)
 * console.log(r)
 * // => { x: 1, y: 2 }
 *
 * p = { x: 1, y: 2 }
 * r = ptXYtoObj(p)
 * console.log(r)
 * // => { x: 1, y: 2 }
 *
 */
function ptXYtoObj(p, opt = {}) {

    //check
    if (!isearr(p) && !iseobj(p)) {
        return {}
    }

    //keyX
    let keyX = get(opt, 'keyX')
    if (!isestr(keyX)) {
        keyX = 'x'
    }

    //keyY
    let keyY = get(opt, 'keyY')
    if (!isestr(keyY)) {
        keyY = 'y'
    }

    //x, y
    let x = ''
    let y = ''
    if (isearr(p)) {
        x = get(p, 0, '')
        y = get(p, 1, '')
    }
    else if (iseobj(p)) {
        x = get(p, keyX, '')
        y = get(p, keyY, '')
    }

    //check
    if (!isenum(x)) {
        // throw new Error(`x from p[0] or p['${keyX}'] is not an effective number`)
        return {}
    }
    if (!isenum(y)) {
        // throw new Error(`y from p[1] or p['${keyY}'] is not an effective number`)
        return {}
    }
    x = Number(x) //檢測之值即使用之值(帳本R-NUM)
    y = Number(y)

    return { x, y }
}


export default ptXYtoObj
