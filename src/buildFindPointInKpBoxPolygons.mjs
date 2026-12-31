import isestr from 'wsemi/src/isestr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import turf from './importTurf.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
import getBoxFromGeojson from './getBoxFromGeojson.mjs'
import findPointInKpBoxPolygonsCore from './_findPointInKpBoxPolygonsCore.mjs'
import { getReaderHot, readToTurfMultiPolygon, readSupposeType } from './_readOpt.mjs'


/**
 * 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形與其邊界內之字典物件，若有則回傳該特徵之鍵名，若無則回傳def值
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/buildFindPointInKpBoxPolygons.test.mjs Github}
 * @memberOf w-gis
 * @returns {Object} 回傳函數物件，包含add、getPoint函數。add為新增，輸入name、pgs與opt，無輸出；add之opt可含supposeType(輸入提取模式字串，當數據座標深度為2時，使用polygons代表每個其內多邊形為獨立polygon，若為ringStrings則表示其內多邊形為交錯的ringString(代表聯集與剔除)，預設'polygons'。注意GeoJSON之Polygon座標(第1環為外環、其後為內環)須使用ringStrings，用預設polygons會使各環成為獨立polygon而內環成為實心；讀GeoJSON時建議先以geojsonToMultiPolygon依type轉換)與toTurfMultiPolygon。getPoint為查詢點位於哪個多邊形並回傳該鍵名，輸入p與opt，功能詳見findPointInKpBoxPolygons；點同時位於多個多邊形(重疊或共用邊界)時，回傳先加入者之鍵名，與名稱內容無關。
 * @example
 *
 * let kpPgs = {
 *     'pgs1': [
 *         [0, 0],
 *         [0, 1],
 *         [1, 1],
 *         [1, 0],
 *         [0, 0],
 *     ],
 *     'pgs2': [
 *         [1, 1],
 *         [1, 2],
 *         [2, 2],
 *         [2, 1],
 *         [1, 1],
 *     ],
 * }
 * let p
 * let r
 *
 * let BD = buildFindPointInKpBoxPolygons
 * let bd = new BD()
 * await bd.add('pgs1', kpPgs['pgs1'])
 * await bd.add('pgs2', kpPgs['pgs2'])
 *
 * p = [0.5, 0.5]
 * r = await bd.getPoint(p)
 * console.log(r)
 * // => 'pgs1'
 *
 * p = [1.5, 1.5]
 * r = await bd.getPoint(p)
 * console.log(r)
 * // => 'pgs2'
 *
 * p = [1.5, 0.5]
 * r = await bd.getPoint(p)
 * console.log(r)
 * // => 'unknow'
 *
 * p = [1.5, 0.5]
 * r = await bd.getPoint(p, { def: '未知' })
 * console.log(r)
 * // => '未知'
 *
 */
function Build() {
    let kp = new Map() //名稱由使用端給予而可為任意字串(含與物件內建成員同名者)(帳本R-OWNKEY)

    function add(name, pgs, opt = {}) {

        //check
        if (!isestr(name)) {
            throw new Error(`name is not an effectiv string`)
        }

        //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
        let rd = getOptReader('w-gis buildFindPointInKpBoxPolygons add', opt)

        //toTurfMultiPolygon
        let toTurfMultiPolygon = readToTurfMultiPolygon(rd)

        //supposeType
        let supposeType = readSupposeType(rd)

        //check
        if (kp.has(name)) {
            throw new Error(`name has existed`)
        }

        //multiPolygon
        if (toTurfMultiPolygon) {

            //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

            //fixCloseMultiPolygon
            pgs = fixCloseMultiPolygonCore(pgs, supposeType)
            // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

            //multiPolygon
            pgs = turf.multiPolygon(pgs)
            // console.log('pgs(multiPolygon)', pgs)

        }

        //bx
        let bx = getBoxFromGeojson(pgs, { toTurfMultiPolygon: false })
        // console.log('bx', bx)

        //save
        kp.set(name, {
            box: bx,
            pgs,
        })

    }

    async function getPoint(p, opt = {}) {

        //rd, 逐點呼叫之熱路徑, opt為空時共用reader
        let rd = getReaderHot('w-gis buildFindPointInKpBoxPolygons getPoint', opt)

        //findPointInKpBoxPolygonsCore, kp已於add時轉換故固定toTurfMultiPolygon=false(不讀opt.toTurfMultiPolygon, 也不展開opt)
        let value = findPointInKpBoxPolygonsCore(rd, p, kp, false)

        return value
    }

    return {
        add,
        getPoint,
    }
}


export default Build
