import each from 'lodash-es/each.js'
import isestr from 'wsemi/src/isestr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import turf from './importTurf.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
import ptXYtoObjCore from './_ptXYtoObjCore.mjs'
import isKp from './_isKp.mjs'
import { getReaderHot, rdKey, readDef, readToTurfMultiPolygon, readSupposeType } from './_readOpt.mjs'


/**
 * 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形內之字典物件，若有則回傳該物件之鍵名，若無則回傳def值
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/findPointInKpPolygons.test.mjs Github}
 * @memberOf w-gis
 * @param {Array|Object} p 輸入點陣列或點物件，為[x,y]或{x,y}
 * @param {Object} kpPgs 輸入多邊形字典物件，為{key1:pgs1,key2:pgs2,...keyn:pgsn}，空物件{}視為查無(回傳def)，不是物件者(含陣列、字串、null)拋錯。點同時位於多個多邊形(重疊或共用邊界)時，回傳物件鍵之次序在先者：整數字串之鍵由小到大在前，其餘依加入次序
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件y座標鍵字串，預設'y'
 * @param {String} [opt.supposeType='polygons'] 輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換
 * @param {Boolean} [opt.toTurfMultiPolygon=true] 輸入是否轉換多邊形為Turf的MultiPolygon，若須加速可於外部先轉好就不用於函數內再轉，預設true
 * @param {String} [opt.def='unknow'] 輸入若點未位於任一多邊形時，回傳指定名稱字串，預設'unknow'
 * @returns {String} 回傳名稱字串
 * @example
 *
 * let p
 * let kpPgs = {
 *     'pgs1': [
 *         [0, 0],
 *         [0, 1],
 *         [1, 1],
 *         [1, 0],
 *         [0, 0],
 *     ],
 * }
 * let b
 *
 * p = [0.5, 0.5]
 * b = findPointInKpPolygons(p, kpPgs)
 * console.log(b)
 * // => 'pgs1'
 *
 * p = [1.5, 0.5]
 * b = findPointInKpPolygons(p, kpPgs)
 * console.log(b)
 * // => 'unknow'
 *
 * p = [1.5, 0.5]
 * b = findPointInKpPolygons(p, kpPgs, { def: '未知' })
 * console.log(b)
 * // => '未知'
 *
 */
function findPointInKpPolygons(p, kpPgs, opt = {}) {

    //rd, 逐點呼叫之熱路徑, opt為空時共用reader; 只讀一次, 其後只傳已檢測之值
    let rd = getReaderHot('w-gis findPointInKpPolygons', opt)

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
    if (!isKp(kpPgs)) {
        throw new Error(`kpPgs is not an effective object`)
    }

    //def
    let def = readDef(rd)

    //toTurfMultiPolygon
    let toTurfMultiPolygon = readToTurfMultiPolygon(rd)

    //supposeType
    let supposeType = readSupposeType(rd)

    //point
    p = turf.point([x, y])
    // console.log('p', p)

    //booleanPointInPolygon
    let name = ''
    each(kpPgs, (pgs, kpgs) => {
        // console.log(kpgs, pgs)

        //check
        if (!isearr(pgs) && !iseobj(pgs)) { //有可能為加速由外部先轉Turf的Feature或MultiPolygon, 此為物件
            // throw new Error(`kpPgs['${kpgs}'] is not an effective array`)
            return true //跳出換下一個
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
        // console.log(b)

        //check
        if (b) {
            name = kpgs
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


export default findPointInKpPolygons
