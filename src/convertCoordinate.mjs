import isarr from 'wsemi/src/isarr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import proj4 from 'proj4'


//KP_CODE, 本套件提供之座標系統名稱與其EPSG代碼(以Map查詢, 名稱與物件內建成員同名者不命中, 帳本R-OWNKEY)
let KP_CODE = new Map([

    ['TWD97', 'EPSG:3824'],
    ['TWD97TM2', 'EPSG:3826'],
    ['TWD67', 'EPSG:3821'],
    ['TWD67TM2', 'EPSG:3828'],

    ['TWD97:121', 'EPSG:3824'],
    ['TWD97TM2:121', 'EPSG:3826'],
    ['TWD67:121', 'EPSG:3821'],
    ['TWD67TM2:121', 'EPSG:3828'],

    // ['TWD97:119', 'EPSG:3824'],
    ['TWD97TM2:119', 'EPSG:3825'],
    // ['TWD67:119', 'EPSG:3821'],
    ['TWD67TM2:119', 'EPSG:3827'],

    ['UTMTM6', 'EPSG:3829'],
    ['UTMTM6:51N', 'EPSG:3829'],

    ['WGS84', 'EPSG:4326'],

])


//defs
proj4.defs([

    [
        'EPSG:4326',
        '+title=WGS84 +proj=longlat +ellps=WGS84 +datum=WGS84 +units=degrees +no_defs +type=crs'
    ],

    [
        'EPSG:3824',
        '+title=TWD97 +proj=longlat +ellps=GRS80 +units=degrees +no_defs +type=crs'
    ],
    [
        'EPSG:3821',
        '+title=TWD67 +proj=longlat +towgs84=-752,-358,-179,-.0000011698,.0000018398,.0000009822,.00002329 +ellps=aust_SA +units=degrees +no_defs +type=crs',
    ],

    [
        'EPSG:3826',
        '+title=TWD97 TM2(121) +proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +ellps=GRS80 +units=m +no_defs +type=crs'
    ],
    [
        'EPSG:3825', //無法硬轉, 待驗證
        '+title=TWD97 TM2(119) +proj=tmerc +lat_0=0 +lon_0=119 +k=0.9999 +x_0=250000 +y_0=0 +ellps=GRS80 +units=m +no_defs +type=crs'
    ],

    [
        'EPSG:3828',
        '+title=TWD67 TM2(121) +proj=tmerc +lat_0=0 +lon_0=121 +k=0.9999 +x_0=250000 +y_0=0 +ellps=aust_SA +towgs84=-752,-358,-179,-0.0000011698,0.0000018398,0.0000009822,0.00002329 +units=m +no_defs +type=crs'
    ],
    [
        'EPSG:3827', //無法硬轉, 待驗證
        '+title=TWD67 TM2(119) +proj=tmerc +lat_0=0 +lon_0=119 +k=0.9999 +x_0=250000 +y_0=0 +ellps=aust_SA +units=m +no_defs +type=crs'
    ],

    [
        'EPSG:3829',
        '+title=UTM TM6(51N) +proj=utm +zone=51 +ellps=intl +towgs84=-637,-549,-203,0,0,0,0 +units=m +no_defs +type=crs'
    ],

])


//toProj, 建立座標系統; 無法辨認之名稱由proj4拋出含輸入值之字串, 改拋固定訊息(帳本R-MSG)
function toProj(cd, name) {
    try {
        return new proj4.Proj(cd)
    }
    catch (err) {
        throw new Error(`invalid ${name}: must be a supported coordinate system`)
    }
}


/**
 * 座標轉換
 *
 * [台灣常用的坐標系統及EPSG代碼](https://gis.rchss.sinica.edu.tw/qgis/?p=2823&cpage=1)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/convertCoordinate.test.mjs Github}
 * @memberOf w-gis
 * @param {String} cdFrom 輸入來源座標系統字串，可為本套件之名稱(例如'TWD97TM2'，見下例)，或proj4可辨認之EPSG代碼、proj字串與WKT，無法辨認者拋錯'invalid cdFrom: must be a supported coordinate system'
 * @param {String} cdTo 輸入轉出座標系統字串，同cdFrom，無法辨認者拋錯'invalid cdTo: must be a supported coordinate system'
 * @param {Array} ps 輸入座標(x,y)陣列，長度須為2且兩元素皆為有效數字(含數字字串，轉值後使用)；其餘(非陣列含{x,y}物件與TypedArray、長度非2、元素無效)一律拋錯'invalid ps: must be an array of 2 valid numbers'
 * @returns {Array} 回傳轉換之座標陣列
 * @example
 *
 * let ps
 * let r
 *
 * //from WGS84
 * ps = [121, 24]
 * r = convertCoordinate('WGS84', 'TWD97', ps)
 * console.log('WGS84', 'to', 'TWD97', r)
 * // => WGS84 to TWD97 [ 121, 24.000000000000004 ]
 *
 * ps = [121, 24]
 * r = convertCoordinate('WGS84', 'TWD67', ps)
 * console.log('WGS84', 'to', 'TWD67', r)
 * // => WGS84 to TWD67 [ 120.99185287062672, 24.001775588106096 ]
 *
 * ps = [121, 24]
 * r = convertCoordinate('WGS84', 'TWD97TM2', ps)
 * console.log('WGS84', 'to', 'TWD97TM2', r)
 * // => WGS84 to TWD97TM2 [ 250000, 2655023.124957118 ]
 *
 * ps = [121, 24]
 * r = convertCoordinate('WGS84', 'TWD67TM2', ps)
 * console.log('WGS84', 'to', 'TWD67TM2', r)
 * // => WGS84 to TWD67TM2 [ 249171.1063953548, 2655228.969012536 ]
 *
 * ps = [121, 24]
 * r = convertCoordinate('WGS84', 'UTMTM6', ps)
 * console.log('WGS84', 'to', 'UTMTM6', r)
 * // => WGS84 to UTMTM6 [ 295715.5173190569, 2655913.497631182 ]
 *
 * //from TWD97
 * ps = [121, 24.000000000000004]
 * r = convertCoordinate('TWD97', 'WGS84', ps)
 * console.log('TWD97', 'to', 'WGS84', r)
 * // => TWD97 to WGS84 [ 121, 24.000000000000004 ]
 *
 * ps = [121, 24.000000000000004]
 * r = convertCoordinate('TWD97', 'TWD67', ps)
 * console.log('TWD97', 'to', 'TWD67', r)
 * // => TWD97 to TWD67 [ 120.99185287062672, 24.001775588106103 ]
 *
 * ps = [121, 24.000000000000004]
 * r = convertCoordinate('TWD97', 'TWD97TM2', ps)
 * console.log('TWD97', 'to', 'TWD97TM2', r)
 * // => TWD97 to TWD97TM2 [ 250000, 2655023.124957118 ]
 *
 * ps = [121, 24.000000000000004]
 * r = convertCoordinate('TWD97', 'TWD67TM2', ps)
 * console.log('TWD97', 'to', 'TWD67TM2', r)
 * // => TWD97 to TWD67TM2 [ 249171.1063953548, 2655228.9690125366 ]
 *
 * ps = [121, 24.000000000000004]
 * r = convertCoordinate('TWD97', 'UTMTM6', ps)
 * console.log('TWD97', 'to', 'UTMTM6', r)
 * // => TWD97 to UTMTM6 [ 295715.5173190569, 2655913.4976311824 ]
 *
 * //from TWD67
 * ps = [120.99185287062672, 24.001775588106103]
 * r = convertCoordinate('TWD67', 'WGS84', ps)
 * console.log('TWD67', 'to', 'WGS84', r)
 * // => TWD67 to WGS84 [ 120.99999996996448, 24.000000006583658 ]
 *
 * ps = [120.99185287062672, 24.001775588106103]
 * r = convertCoordinate('TWD67', 'TWD97', ps)
 * console.log('TWD67', 'to', 'TWD97', r)
 * // => TWD67 to TWD97 [ 120.99999996996448, 24.000000006583658 ]
 *
 * ps = [120.99185287062672, 24.001775588106103]
 * r = convertCoordinate('TWD67', 'TWD97TM2', ps)
 * console.log('TWD67', 'to', 'TWD97TM2', r)
 * // => TWD67 to TWD97TM2 [ 249999.99694413712, 2655023.125686239 ]
 *
 * ps = [120.99185287062672, 24.001775588106103]
 * r = convertCoordinate('TWD67', 'TWD67TM2', ps)
 * console.log('TWD67', 'to', 'TWD67TM2', r)
 * // => TWD67 to TWD67TM2 [ 249171.10333948207, 2655228.9697416592 ]
 *
 * ps = [120.99185287062672, 24.001775588106103]
 * r = convertCoordinate('TWD67', 'UTMTM6', ps)
 * console.log('TWD67', 'to', 'UTMTM6', r)
 * // => TWD67 to UTMTM6 [ 295715.5142731895, 2655913.4984038025 ]
 *
 * //from TWD97TM2
 * ps = [250000, 2655023.124957118]
 * r = convertCoordinate('TWD97TM2', 'WGS84', ps)
 * console.log('TWD97TM2', 'to', 'WGS84', r)
 * // => TWD97TM2 to WGS84 [ 121, 24.000000000000004 ]
 *
 * ps = [250000, 2655023.124957118]
 * r = convertCoordinate('TWD97TM2', 'TWD97', ps)
 * console.log('TWD97TM2', 'to', 'TWD97', r)
 * // => TWD97TM2 to TWD97 [ 121, 24.000000000000004 ]
 *
 * ps = [250000, 2655023.124957118]
 * r = convertCoordinate('TWD97TM2', 'TWD67', ps)
 * console.log('TWD97TM2', 'to', 'TWD67', r)
 * // => TWD97TM2 to TWD67 [ 120.99185287062672, 24.001775588106103 ]
 *
 * ps = [250000, 2655023.124957118]
 * r = convertCoordinate('TWD97TM2', 'TWD67TM2', ps)
 * console.log('TWD97TM2', 'to', 'TWD67TM2', r)
 * // => TWD97TM2 to TWD67TM2 [ 249171.1063953548, 2655228.9690125366 ]
 *
 * ps = [250000, 2655023.124957118]
 * r = convertCoordinate('TWD97TM2', 'UTMTM6', ps)
 * console.log('TWD97TM2', 'to', 'UTMTM6', r)
 * // => TWD97TM2 to UTMTM6 [ 295715.5173190569, 2655913.4976311824 ]
 *
 * //from TWD67TM2
 * ps = [249171.1063953548, 2655228.969012536]
 * r = convertCoordinate('TWD67TM2', 'WGS84', ps)
 * console.log('TWD67TM2', 'to', 'WGS84', r)
 * // => TWD67TM2 to WGS84 [ 120.99999996996448, 24.000000006583658 ]
 *
 * ps = [249171.1063953548, 2655228.969012536]
 * r = convertCoordinate('TWD67TM2', 'TWD97', ps)
 * console.log('TWD67TM2', 'to', 'TWD97', r)
 * // => TWD67TM2 to TWD97 [ 120.99999996996448, 24.000000006583658 ]
 *
 * ps = [249171.1063953548, 2655228.969012536]
 * r = convertCoordinate('TWD67TM2', 'TWD67', ps)
 * console.log('TWD67TM2', 'to', 'TWD67', r)
 * // => TWD67TM2 to TWD67 [ 120.99185284059037, 24.001775594688155 ]
 *
 * ps = [249171.1063953548, 2655228.969012536]
 * r = convertCoordinate('TWD67TM2', 'TWD97TM2', ps)
 * console.log('TWD67TM2', 'to', 'TWD97TM2', r)
 * // => TWD67TM2 to TWD97TM2 [ 249999.99694413712, 2655023.125686239 ]
 *
 * ps = [249171.1063953548, 2655228.969012536]
 * r = convertCoordinate('TWD67TM2', 'UTMTM6', ps)
 * console.log('TWD67TM2', 'to', 'UTMTM6', r)
 * // => TWD67TM2 to UTMTM6 [ 295715.5142731895, 2655913.4984038025 ]
 *
 * //from UTMTM6
 * ps = [295715.5173190569, 2655913.497631182]
 * r = convertCoordinate('UTMTM6', 'WGS84', ps)
 * console.log('UTMTM6', 'to', 'WGS84', r)
 * // => UTMTM6 to WGS84 [ 120.99999997049657, 24.000000006421075 ]
 *
 * ps = [295715.5173190569, 2655913.497631182]
 * r = convertCoordinate('UTMTM6', 'TWD97', ps)
 * console.log('UTMTM6', 'to', 'TWD97', r)
 * // => UTMTM6 to TWD97 [ 120.99999997049657, 24.000000006421075 ]
 *
 * ps = [295715.5173190569, 2655913.497631182]
 * r = convertCoordinate('UTMTM6', 'TWD67', ps)
 * console.log('UTMTM6', 'to', 'TWD67', r)
 * // => UTMTM6 to TWD67 [ 120.99185284112247, 24.001775594525597 ]
 *
 * ps = [295715.5173190569, 2655913.497631182]
 * r = convertCoordinate('UTMTM6', 'TWD97TM2', ps)
 * console.log('UTMTM6', 'to', 'TWD97TM2', r)
 * // => UTMTM6 to TWD97TM2 [ 249999.99699827324, 2655023.1256682333 ]
 *
 * ps = [295715.5173190569, 2655913.497631182]
 * r = convertCoordinate('UTMTM6', 'TWD67TM2', ps)
 * console.log('UTMTM6', 'to', 'TWD67TM2', r)
 * // => UTMTM6 to TWD67TM2 [ 249171.1033936166, 2655228.969723653 ]
 *
 */
function convertCoordinate(cdFrom, cdTo, ps) {

    //check, ps須為長度2之有效數字陣列, 取轉換值使用(帳本R-NUM), 守門先於proj4; 訊息不含輸入值(帳本R-MSG)
    if (!isarr(ps) || ps.length !== 2) {
        throw new Error('invalid ps: must be an array of 2 valid numbers')
    }
    let px = ps[0]
    let py = ps[1]
    if (!isenum(px) || !isenum(py)) {
        throw new Error('invalid ps: must be an array of 2 valid numbers')
    }
    ps = [Number(px), Number(py)]

    //check cdFrom
    if (KP_CODE.has(cdFrom)) {
        cdFrom = KP_CODE.get(cdFrom)
    }

    //check cdTo
    if (KP_CODE.has(cdTo)) {
        cdTo = KP_CODE.get(cdTo)
    }

    //proj4
    // let EPSG3826 = new proj4.Proj('EPSG:3826') //TWD97 TM2(121分帶)
    // let EPSG3828 = new proj4.Proj('EPSG:3828') //TWD67 TM2(121分帶)
    // let EPSG4326 = new proj4.Proj('EPSG:4326') //WGS84
    // proj4(EPSG4326, EPSG3826, ps)
    let pj4From = toProj(cdFrom, 'cdFrom')
    let pj4To = toProj(cdTo, 'cdTo')
    let r = proj4(pj4From, pj4To, ps)

    return r
}


export default convertCoordinate
