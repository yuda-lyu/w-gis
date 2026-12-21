import isearr from 'wsemi/src/isearr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import { getReaderHot, rdKey } from './_readOpt.mjs'
import ptXYtoObjCore from './_ptXYtoObjCore.mjs'


/**
 * 提取點陣列[x,y]或點物件{x,y}為點物件{x,y}
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/ptXYtoObj.test.mjs Github}
 * @memberOf w-gis
 * @param {Array|Object} p 輸入點陣列或點物件，為[x,y]或{x,y}；x、y須為有效數字(含數字字串，回傳轉換後之數值)，任一無效(含Infinity、'0x10')回傳{}
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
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

    //check, 非點時不讀opt
    if (!isearr(p) && !iseobj(p)) {
        return {}
    }

    //rd, 逐點呼叫之熱路徑, opt為空時共用reader
    let rd = getReaderHot('w-gis ptXYtoObj', opt)

    //keyX
    let keyX = rdKey(rd, 'keyX')

    //keyY
    let keyY = rdKey(rd, 'keyY')

    return ptXYtoObjCore(p, keyX, keyY)
}


export default ptXYtoObj
