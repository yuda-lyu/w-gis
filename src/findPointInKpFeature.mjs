import each from 'lodash-es/each.js'
import isestr from 'wsemi/src/isestr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import turf from './importTurf.mjs'
import ptXYtoObjCore from './_ptXYtoObjCore.mjs'
import isKp from './_isKp.mjs'
import { getReaderHot, rdKey, readDef } from './_readOpt.mjs'


/**
 * 判斷點陣列[x,y]或點物件{x,y}是否位於某一特徵(Feature)內之字典物件，若有則回傳該特徵之鍵名，若無則回傳def值
 *
 * 本函數不使用opt.supposeType選項：kpFt內各ft為Turf的Feature，依其type判定，Polygon之內環保留為洞，不以座標深度推定；由GeoJSON轉換為MultiPolygon座標時請用geojsonToMultiPolygon
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/findPointInKpFeature.test.mjs Github}
 * @memberOf w-gis
 * @param {Array|Object} p 輸入點陣列或點物件，為[x,y]或{x,y}
 * @param {Object} kpFt 輸入字典物件，為{key1:ft1,key2:ft2,...keyn:ftn}，空物件{}視為查無(回傳def)，不是物件者(含陣列、字串、null)拋錯。點同時位於多個特徵(重疊或共用邊界)時，回傳物件鍵之次序在先者：整數字串之鍵由小到大在前，其餘依加入次序
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件y座標鍵字串，預設'y'
 * @param {String} [opt.def='unknow'] 輸入若點未位於任一多邊形時，回傳指定名稱字串，預設'unknow'
 * @returns {String} 回傳名稱字串
 * @example
 *
 * let p
 * let b
 *
 * let kpFt = {
 *     ft1: {
 *         'type': 'Feature',
 *         'properties': {
 *             'name': 'pgs1',
 *         },
 *         'geometry': {
 *             'type': 'MultiPolygon',
 *             'coordinates': [
 *                 [
 *                     [
 *                         [0, 0],
 *                         [0, 1],
 *                         [1, 1],
 *                         [1, 0],
 *                         [0, 0],
 *                     ]
 *                 ]
 *             ]
 *         }
 *     },
 *     ft2: {
 *         'type': 'Feature',
 *         'properties': {
 *             'name': 'pgs2',
 *         },
 *         'geometry': {
 *             'type': 'MultiPolygon',
 *             'coordinates': [
 *                 [
 *                     [
 *                         [1, 1],
 *                         [1, 2],
 *                         [2, 2],
 *                         [2, 1],
 *                         [1, 1],
 *                     ]
 *                 ]
 *             ]
 *         }
 *     },
 * }
 *
 * p = [0.5, 0.5]
 * b = findPointInKpFeature(p, kpFt)
 * console.log(b)
 * // => 'ft1'
 *
 * p = [1.5, 1.5]
 * b = findPointInKpFeature(p, kpFt)
 * console.log(b)
 * // => 'ft2'
 *
 * p = [2.5, 2.5]
 * b = findPointInKpFeature(p, kpFt)
 * console.log(b)
 * // => 'unknow'
 *
 * p = [0.5, 0.5]
 * kpFt = {
 *     'ft1': [
 *         [0, 0],
 *         [0, 1],
 *         [1, 1],
 *         [1, 0],
 *         [0, 0],
 *     ],
 * }
 * b = findPointInKpFeature(p, kpFt)
 * console.log(b)
 * // => 'unknow'
 *
 * p = [0.5, 0.5]
 * kpFt = {
 *     'ft1': [
 *         [0, 0],
 *         [0, 1],
 *         [1, 1],
 *         [1, 0],
 *         [0, 0],
 *     ],
 * }
 * b = findPointInKpFeature(p, kpFt, { def: '未知' })
 * console.log(b)
 * // => '未知'
 *
 */
function findPointInKpFeature(p, kpFt, opt = {}) {

    //rd, 逐點呼叫之熱路徑, opt為空時共用reader; 只讀一次, 其後只傳已檢測之值
    let rd = getReaderHot('w-gis findPointInKpFeature', opt)

    //keyX
    let keyX = rdKey(rd, 'keyX')

    //keyY
    let keyY = rdKey(rd, 'keyY')

    //pt
    let pt = ptXYtoObjCore(p, keyX, keyY)

    //check
    if (!iseobj(pt)) {
        throw new Error('p need to be [x,y] or {x,y}')
    }

    //x, y, ptXYtoObj已保證為有效數字(帳本R-NUM)
    let x = pt.x
    let y = pt.y

    //check
    if (!isKp(kpFt)) {
        throw new Error(`kpFt is not an effective object`)
    }

    //def
    let def = readDef(rd)

    //point
    p = turf.point([x, y])
    // console.log('p', p)

    //booleanPointInPolygon
    let name = ''
    each(kpFt, (ft, kft) => {
        // console.log(kft, ft)

        //check
        if (!iseobj(ft)) {
            // throw new Error(`ft is not an effective object`)
            return true //跳出換下一個
        }

        //booleanPointInPolygon
        let b = turf.booleanPointInPolygon(p, ft)
        // console.log(b)

        //check
        if (b) {
            name = kft
            return false //跳出
        }

    })
    // console.log('name', name)

    //check
    if (!isestr(name)) {
        name = def
        // console.log('name(def)', name)
    }

    return name
}


export default findPointInKpFeature
