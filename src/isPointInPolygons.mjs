import isearr from 'wsemi/src/isearr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import turf from './importTurf.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
import ptXYtoObjCore from './_ptXYtoObjCore.mjs'
import { getReaderHot, rdKey, readToTurfMultiPolygon, readSupposeType } from './_readOpt.mjs'


/**
 * 判斷點陣列[x,y]或點物件{x,y}是否位於多邊形陣列內
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/isPointInPolygons.test.mjs Github}
 * @memberOf w-gis
 * @param {Array|Object} p 輸入點陣列或點物件，為[x,y]或{x,y}
 * @param {Array} pgs 輸入多邊形陣列
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件y座標鍵字串，預設'y'
 * @param {String} [opt.supposeType='polygons'] 輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心(內環內之點被判為在內)；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換
 * @param {Boolean} [opt.toTurfMultiPolygon=true] 輸入是否轉換多邊形為Turf的MultiPolygon，若須加速可於外部先轉好就不用於函數內再轉，預設true
 * @returns {Boolean} 回傳是否位於多邊形陣列內布林值
 * @example
 *
 * let p
 * let pgs
 * let b
 *
 * p = [0.5, 0.5]
 * pgs = [
 *     [0, 0],
 *     [0, 1],
 *     [1, 1],
 *     [1, 0],
 *     [0, 0],
 * ]
 * b = isPointInPolygons(p, pgs)
 * console.log(b)
 * // => true
 *
 * p = [1.5, 0.5]
 * pgs = [
 *     [0, 0],
 *     [0, 1],
 *     [1, 1],
 *     [1, 0],
 *     [0, 0],
 * ]
 * b = isPointInPolygons(p, pgs)
 * console.log(b)
 * // => false
 *
 */
function isPointInPolygons(p, pgs, opt = {}) {

    //rd, 逐點呼叫之熱路徑, opt為空時共用reader; 只讀一次, 其後只傳已檢測之值
    let rd = getReaderHot('w-gis isPointInPolygons', opt)

    //keyX
    let keyX = rdKey(rd, 'keyX')

    //keyY
    let keyY = rdKey(rd, 'keyY')

    //pt
    let pt = ptXYtoObjCore(p, keyX, keyY)

    //check
    if (!iseobj(pt)) {
        throw new Error('p needs to be [x,y] or {x,y}')
    }

    //x, y, ptXYtoObj已保證為有效數字(帳本R-NUM)
    let x = pt.x
    let y = pt.y

    //check
    if (!isearr(pgs)) {
        // throw new Error(`pgs is not an effective array`)
        return false
    }

    //toTurfMultiPolygon
    let toTurfMultiPolygon = readToTurfMultiPolygon(rd)

    //supposeType
    let supposeType = readSupposeType(rd)

    //point
    p = turf.point([x, y])

    //check
    if (!isearr(pgs)) {
        // throw new Error(`pgs is not an effective array`)
        return false
    }

    //toTurfMultiPolygon
    if (toTurfMultiPolygon) {

        //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

        //fixCloseMultiPolygon
        pgs = fixCloseMultiPolygonCore(pgs, supposeType)
        // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

        //multiPolygon
        pgs = turf.multiPolygon(pgs)

    }

    //booleanPointInPolygon
    let b = turf.booleanPointInPolygon(p, pgs)

    return b
}


export default isPointInPolygons
