import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import sortBy from 'lodash-es/sortBy.js'
import size from 'lodash-es/size.js'
import iseobj from 'wsemi/src/iseobj.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import interp1DupX from './_interp1DupX.mjs'
import runByMode, { readUseSync } from './_runByMode.mjs'
import { rdKey } from './_readOpt.mjs'


//有效數字則回Number(v)，否則回null
function toEnum(v) {
    if (isenum(v)) {
        return Number(v)
    }
    return null
}


//提取數據點成為[{x,y}]，x與y皆為有效數字(原始型別number且為有限數)者才保留
function getPtsXY(ps, keyX, keyY) {
    let rs = []
    each(ps, (v) => {
        let x = null
        let y = null
        if (isarr(v) && size(v) >= 2) {
            x = get(v, 0)
            y = get(v, 1)
        }
        else {
            x = get(v, keyX, null)
            y = get(v, keyY, null)
        }
        x = toEnum(x)
        y = toEnum(y)
        if (x !== null && y !== null) {
            rs.push({ x, y })
        }
    })
    return rs
}


//提取內插點成為[x]，x為有效數字(原始型別number且為有限數)者才保留
function getPtsX(ps, keyX) {
    let rs = []
    each(ps, (v) => {
        let x = null
        if (isenum(v)) {
            x = v
        }
        else if (isarr(v) && size(v) >= 1) {
            x = get(v, 0)
        }
        else {
            x = get(v, keyX, null)
        }
        x = toEnum(x)
        if (x !== null) {
            rs.push(x)
        }
    })
    return rs
}


/**
 * 針對不規則一維數據進行指定內插點數值
 *
 * 數據點與內插點之數值一律以「有效數字」判定後才取用：原始型別number且為有限數，或去頭尾空白後為十進位寫法之字串(可帶正負號、小數點、科學記號，如'12'、' 1.5 '、'-.5'、'2.83e2')，字串轉為數字後使用。
 * Infinity、-Infinity、NaN、'Infinity'、'0x10'、'0b11'、'0o7'、'1e400'(超出範圍)、'1e-400'(下溢)、包裝物件new Number(1)、布林、null、非數字字串皆為無效值。
 *
 * 無效值之處置：
 * 1. 數據點(psSrc)之x或y任一為無效值者，該點略過、不參與內插；若無任何有效數據點，失敗，訊息為'psSrc has no effective data'。
 * 2. 內插點(psTar)為單值但無效(含Infinity、'0x10')，失敗，訊息為'psTar is not a number or an effective object or array'。
 * 3. 內插點(psTar)為物件或陣列時，無效之內插點略過、不輸出於結果，結果只含有效內插點(依輸入順序)，每點為{ [keyX]: 有效數字, [keyY]: 內插值或null }；若無任何有效內插點，失敗，訊息為'psTar has no effective data'。
 * 4. 本函數只把有效數字(原始型別number且為有限數)交給wsemi interp1，內插點亦以純數字陣列交付，故wsemi對無效值之處置不影響本函數之結果與回傳形狀。
 * 5. 失敗之表示(兩種模式共用同一份檢測，訊息相同)：非同步模式(預設)reject上述訊息字串；useSync=true時拋出Error，其message等於同一字串；皆不再回傳{ err }。psSrc非有效陣列時訊息為'psSrc is not an effective array'，另有整組性之錯誤(例如wsemi對整組數據回報之{ err })亦同此表示，執行中例外之訊息為其toString結果(例如'TypeError: ...')。有效內插點但落在數據範圍外或無法內插者不是失敗，該點內插值為null。計算溢位(結果非有限數)者該點亦為null，不是失敗：linear先將x差與y相乘、相加後再除以區段之x差，相乘或相加之絕對值超過約1.8e308即溢位，此時真值可為有限數，內插點恰等於數據點之x時亦同；stairs與blocks直接取數據點之y，不因y之大小溢位。數據點之x差或相鄰兩x之和本身超過約1.8e308者不在此保證內(linear可能得0，stairs可能取到相鄰之階)。
 * 6. 數據點可有相同之x(依x排序後相鄰，同x者保持輸入順序)：linear於該x之左側取該組第1個y、右側取末個y，內插點恰等於該x時取第1個y(該組位於起點時為null)；blocks於該x取該組第1個y(位於起點時取第2個y)；stairs於該x取該組第1個y。
 *
 * @memberOf w-gis
 * @param {Array} psSrc 輸入一維數據，格式可支援兩種，第一種各點為陣列[[x1,y1],[x2,y2],...]，例如[[0.1,5],[0.2,12],...]，第二種各點為物件，屬性至少要有x與y，格式為[{x:x1,y:y1},{x:x2,y:y2},...]，例如[{x:0.1,y:5},{x:0.2,y:12},...]，key值x與y可由opt更換，x與y須為有效數字，無效點略過
 * @param {Number|Object|Array} psTar 輸入要內插點的x值，可為有效數字，或物件{x}(key值可由opt更換)，或其陣列，例如283、{x:283}、[{x:243},{x:283}]、[243,283]、[[243],[283]]，無效值之處置詳見上述說明
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.method='linear'] 輸入內插方法，可選'linear'、'stairs'、'blocks'，其餘視為未給，預設'linear'
 * @param {String} [opt.keyX='x'] 輸入若數據為物件陣列，取物件x值時的key字串，預設為'x'
 * @param {String} [opt.keyY='y'] 輸入若數據為物件陣列，取物件y值時的key字串，預設為'y'
 * @param {Number} [opt.xMin=undefined] 輸入若method='stairs'，更改x範圍下限值，須為有效數字(含數字字串)，其餘(含Infinity、-Infinity、NaN、布林)視為未給，預設為undefined；有效而大於數據點之最小x者與數據矛盾，不是失敗，各內插點之內插值皆為null
 * @param {Number} [opt.xMax=undefined] 輸入若method='stairs'，更改x範圍上限值，須為有效數字(含數字字串)，其餘(含Infinity、-Infinity、NaN、布林)視為未給，預設為undefined；有效而小於數據點之最大x者與數據矛盾，不是失敗，各內插點之內插值皆為null
 * @param {Boolean} [opt.useSync=false] 輸入是否使用同步模式布林值，預設false；給了而非布林值(例如'true'、1、null)或讀取拋錯者視為未給，取預設false
 * @returns {Promise|Object|Array} 非同步模式(預設)回傳Promise，resolve為內插點物件{ [keyX], [keyY] }(內插點為單值或單一物件時)或其陣列，失敗時reject訊息字串；useSync=true時直接回傳同一內插結果(物件或陣列，不是Promise)，失敗時拋出Error，其message等於非同步reject之字串，失敗之說明詳見上述無效值之處置第5點
 * @example
 *
 * let ps
 * let p
 * let r
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = {
 *     x: 243,
 * }
 * r = await interp1(ps, p)
 * console.log(r)
 * // => { x: 243, y: 206 }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = {
 *     x: 283,
 * }
 * r = await interp1(ps, p)
 * console.log(r)
 * // => { x: 283, y: 228.0408163265306 }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = {
 *     x: 1160,
 * }
 * r = await interp1(ps, p)
 * console.log(r)
 * // => { x: 1160, y: null }
 *
 * ps = [{ a: 243, b: 206 }, { a: 233, b: 225 }, { a: 21, b: 325 }, { a: 953, b: 28 }, { a: 1092, b: 290 }, { a: 744, b: 200 }, { a: 174, b: 3 }, { a: 537, b: 368 }, { a: 1151, b: 371 }, { a: 814, b: 252 }]
 * p = {
 *     a: 243,
 * }
 * r = await interp1(ps, p, { keyX: 'a', keyY: 'b' })
 * console.log(r)
 * // => { a: 243, b: 206 }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = [
 *     {
 *         x: 243,
 *     },
 *     {
 *         x: 283,
 *     },
 * ]
 * r = await interp1(ps, p)
 * console.log(r)
 * // => [ { x: 243, y: 206 }, { x: 283, y: 228.0408163265306 } ]
 *
 * ps = [{ x: 0.000243, y: 0.000206 }, { x: 0.000233, y: 0.000225 }, { x: 0.000021, y: 0.000325 }, { x: 0.000953, y: 0.000028 }, { x: 0.001092, y: 0.00029 }, { x: 0.000744, y: 0.000200 }, { x: 0.000174, y: 0.000003 }, { x: 0.000537, y: 0.000368 }, { x: 0.001151, y: 0.000371 }, { x: 0.000814, y: 0.000252 }]
 * p = {
 *     x: 0.000243,
 * }
 * r = await interp1(ps, p)
 * console.log(r)
 * // => { x: 0.000243, y: 0.00020600000000000002 }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = {
 *     x: 243,
 * }
 * r = interp1(ps, p, { useSync: true })
 * console.log(r)
 * // => { x: 243, y: 206 }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = [
 *     {
 *         x: 243,
 *     },
 *     {
 *         x: Infinity, //無效值略過
 *     },
 *     {
 *         x: '0x10', //無效值略過
 *     },
 *     {
 *         x: ' 283 ', //有效數字字串，轉為283
 *     },
 * ]
 * r = await interp1(ps, p)
 * console.log(r)
 * // => [ { x: 243, y: 206 }, { x: 283, y: 228.0408163265306 } ]
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
 * p = {
 *     x: Infinity, //無效值，失敗
 * }
 * try {
 *     r = await interp1(ps, p) //非同步模式失敗時reject訊息字串
 * }
 * catch (err) {
 *     console.log(err)
 * }
 * // => psTar has no effective data
 *
 * try {
 *     r = interp1(ps, p, { useSync: true }) //同步模式失敗時拋出Error，其message等於非同步reject之字串
 * }
 * catch (err) {
 *     console.log(err.message)
 * }
 * // => psTar has no effective data
 *
 */
function interp1(psSrc, psTar, opt = {}) {

    //rd, 只讀opt之自有屬性, 每鍵只取一次, useSync與核心共用同一個reader(帳本R-OPT)
    let rd = getOptReader('w-gis interp1', opt)

    return runByMode(() => interp1Core(psSrc, psTar, rd), readUseSync(rd))
}


//interp1Core, 檢測與計算之唯一一份, 同步與非同步模式共用(src/_runByMode.mjs): 失敗回傳{ err: 訊息字串 }, 由runByMode依模式轉為拋錯(同步)或reject(非同步)
function interp1Core(psSrc, psTar, rd) {

    //check psSrc
    if (!isearr(psSrc)) {
        return {
            err: 'psSrc is not an effective array'
        }
    }

    //check psTar
    if (!isenum(psTar) && !iseobj(psTar) && !isearr(psTar)) {
        return {
            err: 'psTar is not a number or an effective object or array'
        }
    }

    //isOne
    let isOne = isenum(psTar) || iseobj(psTar)
    if (isenum(psTar)) {
        psTar = [Number(psTar)]
    }
    else if (iseobj(psTar)) {
        psTar = [psTar]
    }

    //keyX
    let keyX = rdKey(rd, 'keyX')

    //keyY
    let keyY = rdKey(rd, 'keyY')

    //method
    let method = rd.enum('method', 'linear', ['linear', 'stairs', 'blocks'])

    //getPtsXY, 僅保留x與y皆為有效數字之數據點
    psSrc = getPtsXY(psSrc, keyX, keyY)

    //check psSrc
    if (size(psSrc) === 0) {
        return {
            err: 'psSrc has no effective data'
        }
    }
    // console.log('getPtsXY psSrc', psSrc)

    //sortBy
    psSrc = sortBy(psSrc, 'x')
    // console.log('psSrc', psSrc)

    //getPtsX, 僅保留有效數字之內插點, 為純數字陣列, 故ts與psTar逐點對位
    psTar = getPtsX(psTar, keyX)
    // console.log('psTar', psTar)

    //check psTar
    if (size(psTar) === 0) {
        return {
            err: 'psTar has no effective data'
        }
    }
    // console.log('getPtsX psTar', psTar)

    //interp1DupX, 相鄰重複x經處理後呼叫wsemi interp1(規則見sgud/rule/rulebook.md R-I2)
    //只交付wsemi interp1讀取之選項(mode、keyX、keyY、xMin、xMax), 不展開整個opt: opt.useSync為讀取拋錯之存取器時亦須視為未給(規則見R-I3), 展開會再讀它一次
    let ts = interp1DupX(psSrc, psTar, {
        mode: method,
        keyX: 'x', //已正規化至'x'
        keyY: 'y', //已正規化至'y'
        xMin: rd.read('xMin'), //有效性由wsemi interp1以isenum判定(規則見R-I1), 此只取快照
        xMax: rd.read('xMax'),
    })
    // console.log('interp1DupX ts', ts)

    //check, 整組之{ err }(非逐點陣列)以本套件錯誤通道回報, 不得靜默成null; 惟僅1個數據點時沿用既有行為(各點null)
    if (!isarr(ts) && size(psSrc) >= 2) {
        return {
            err: get(ts, 'err')
        }
    }

    //rs
    let rs = []
    each(psTar, (x, k) => {
        let v = toEnum(ts[k]) //只交付有限數, 計算溢位(Infinity、-Infinity、NaN)與逐點之{ err }皆為null(規則見R-I1)
        let r = {
            [keyX]: x,
            [keyY]: v,
        }
        rs.push(r)
    })
    // console.log('rs', rs)

    //r
    let r
    if (isOne) {
        r = rs[0]
    }
    else {
        r = rs
    }
    // console.log('isOne', isOne, r)

    return r
}


export default interp1
