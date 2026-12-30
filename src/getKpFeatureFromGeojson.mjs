import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import join from 'lodash-es/join.js'
import isestr from 'wsemi/src/isestr.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr0 from 'wsemi/src/isarr0.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import cstr from 'wsemi/src/cstr.mjs'
import setOwnKey from 'wsemi/src/setOwnKey.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import parseGeojson from './_parseGeojson.mjs'
import turf from './importTurf.mjs'
import { readDef } from './_readOpt.mjs'


/**
 * 由geojson內features提取指定key做鍵之字典物件
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/getKpFeatureFromGeojson.test.mjs Github}
 * @memberOf w-gis
 * @param {String|Object} geojson 輸入GeoJSON物件或其JSON字串(可含JSON5寫法，開頭可有BOM)，字串無法解析時拋錯，錯誤訊息不含輸入值
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyFeatures='geometry.coordinates.features'] 輸入geojson轉換至Turf的MultiPolygon物件時，取得Features數據之鍵名路徑字串，預設'geometry.coordinates.features'
 * @param {Array|String} [opt.keysPick=[]] 輸入由特徵取得做為鍵名之路徑字串，預設[]
 * @param {String} [opt.sepKeysPick='|'] 輸入由keysPick取得多鍵名之組裝用分隔字串，預設'|'
 * @param {String} [opt.def='unknow'] 輸入回傳預設鍵名字串，代表features內找不到opt.key則使用opt.def做鍵名，而若有多個找不到情形則複寫處理，也就是取最末者。預設'unknow'
 * @returns {Object} 回傳字典物件，鍵名可為任意字串(含'__proto__'等與內建成員同名者，皆為自有屬性)；features為空陣列時回傳空物件
 * @example
 *
 * let geojson
 * let kp
 *
 * geojson = `
 * {
 *     'type': 'FeatureCollection',
 *     'name': 'pgs',
 *     'features': [
 *         {
 *             'type': 'Feature',
 *             'properties': {
 *                 'name': 'pgs1',
 *             },
 *             'geometry': {
 *                 'type': 'MultiPolygon',
 *                 'coordinates': [
 *                     [
 *                         [
 *                             [0, 0],
 *                             [0, 1],
 *                             [1, 1],
 *                             [1, 0],
 *                             [0, 0],
 *                         ]
 *                     ]
 *                 ]
 *             }
 *         },
 *         {
 *             'type': 'Feature',
 *             'properties': {
 *                 'name': 'pgs2',
 *             },
 *             'geometry': {
 *                 'type': 'MultiPolygon',
 *                 'coordinates': [
 *                     [
 *                         [
 *                             [1, 1],
 *                             [1, 2],
 *                             [2, 2],
 *                             [2, 1],
 *                             [1, 1],
 *                         ]
 *                     ]
 *                 ]
 *             }
 *         },
 *     ]
 * }
 * `
 *
 * kp = getKpFeatureFromGeojson(geojson, { keysPick: 'properties.name' })
 * console.log(kp)
 * // => {
 * //   pgs1: {
 * //     type: 'Feature',
 * //     properties: { name: 'pgs1' },
 * //     geometry: { type: 'MultiPolygon', coordinates: [Array] }
 * //   },
 * //   pgs2: {
 * //     type: 'Feature',
 * //     properties: { name: 'pgs2' },
 * //     geometry: { type: 'MultiPolygon', coordinates: [Array] }
 * //   }
 * // }
 *
 */
function getKpFeatureFromGeojson(geojson, opt = {}) {

    //check
    if (isestr(geojson)) {
        geojson = parseGeojson(geojson)
        // console.log('geojson', geojson)
    }

    //check
    if (!iseobj(geojson)) {
        throw new Error(`geojson is not an effective object or string from geojson`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis getKpFeatureFromGeojson', opt)

    //keyFeatures, 預設是基於QGIS轉出的geojson, 會使用多特徵(features)進行儲存, 但通常只用到1個特徵(feature)
    let keyFeatures = rd('keyFeatures', 'geometry.coordinates.features', isestr, 'a non-empty string', `'geometry.coordinates.features'`)

    //keysPick, 字串視為單一路徑, 陣列取複本(之後不再受呼叫端改寫影響; 取複本即拋錯者改用預設)
    let keysPick = rd('keysPick', [], (x) => isestr(x) || isearr(x), 'a non-empty string or a non-empty array', '[]')
    if (isestr(keysPick)) {
        keysPick = [keysPick]
    }
    else if (isearr(keysPick)) {
        try {
            keysPick = Array.from(keysPick)
        }
        catch (err) {
            keysPick = []
        }
    }
    else {
        keysPick = []
    }

    //sepKeysPick
    let sepKeysPick = rd('sepKeysPick', '|', isestr, 'a non-empty string', `'|'`)

    //def
    let def = readDef(rd)

    //multiPolygon
    geojson = turf.multiPolygon(geojson)
    // console.log('geojson', geojson)

    //features
    let features = get(geojson, keyFeatures)
    // console.log('features', features)

    //check, 沒有任何特徵(不是錯誤, 帳本R-EMPTY)
    if (isarr0(features)) {
        return {}
    }

    //check
    if (!isearr(features)) {
        throw new Error(`features of geojson is not an effective array`)
    }

    //kpm, 鍵名來自資料而可為任意字串(含與物件內建成員同名者), 故以Map記錄(帳本R-OWNKEY)
    let kpm = new Map()
    each(features, (v, ind) => {
        // console.log('v', v) //v可視為Turf的Feature, 於Turf內函數亦會自動轉MultiPolygon

        //k
        let k = ''
        if (isearr(keysPick)) {
            let _ks = []
            each(keysPick, (keyPick) => {
                let _k = get(v, keyPick, '')
                if (isestr(_k) || isnum(_k)) {
                    _ks.push(cstr(_k))
                }
            })
            k = join(_ks, sepKeysPick)
        }

        //kp
        if (isestr(k)) {
            if (kpm.has(k)) {
                console.log(`features[${ind}]: duplicate key, set with the index suffix`) //不回顯鍵值(帳本R-MSG)
                kpm.set(`${k}_${ind}`, v)
            }
            else {
                kpm.set(k, v)
            }
        }
        else if (isestr(def)) {
            kpm.set(def, v)
        }
        else {
            console.log(`features[${ind}]: can not get opt.keysPick in the feature, or invalid opt.keysPick or invalid opt.def`)
        }

    })

    //kp
    let kp = {}
    for (let [k, v] of kpm) {
        setOwnKey(kp, k, v)
    }
    // console.log('kp', kp)
    // console.log('keys(kp)', keys(kp))

    return kp
}


export default getKpFeatureFromGeojson
