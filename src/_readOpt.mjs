import isestr from 'wsemi/src/isestr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


//本檔為套件內部使用(不公開): 多個公開函數共用之opt鍵讀取與檢測, 各鍵之種類、預設值與警告描述只留此一份(帳本R-OPT)
//呼叫端先以getOptReader建立rd(只讀opt之自有屬性、每鍵只取一次, 非預期之輸入視為未給而改用預設), 再把rd交給本檔之函數
//同一次呼叫內, 讀完後只傳已檢測之值給其他函數, 不把原opt再傳給會重讀同鍵之函數


//RD_EMPTY, 未給任何鍵時共用之reader(opt為undefined, 各鍵皆為未給, 無debug警告, 無狀態可累積)
let RD_EMPTY = getOptReader('w-gis', undefined)

//isEmptyOpt, opt為未給(undefined、null)或無任何自有屬性之一般物件, 此時所有鍵皆為未給; 取原型或鍵名即拋錯者(已撤銷之Proxy)視為非空而交給getOptReader判定
function isEmptyOpt(opt) {
    if (opt === undefined || opt === null) {
        return true
    }
    try {
        return Object.getPrototypeOf(opt) === Object.prototype && Object.getOwnPropertyNames(opt).length === 0
    }
    catch (err) {
        return false
    }
}

//getReaderHot, 熱路徑(逐點呼叫之函數: ptXYtoObj、isPointInPolygons、findPointIn*、buildFindPoint*之getPoint)專用之建立reader: opt未給或為空物件時回傳共用之RD_EMPTY(省去逐次建立reader之成本, 結果與新建者相同), 其餘即getOptReader
function getReaderHot(tag, opt) {
    return isEmptyOpt(opt) ? RD_EMPTY : getOptReader(tag, opt)
}


//isSupposeType, 提取模式之判定
let isSupposeType = (v) => v === 'polygons' || v === 'ringStrings'

//DESC_SUPPOSE_TYPE, 提取模式之種類描述(警告用, 固定詞彙)
let DESC_SUPPOSE_TYPE = `one of 'polygons', 'ringStrings'`

//forwardAll, 取opt所有自有可列舉屬性之複本, 供轉傳給其他函數(含第三方函數)讀取: 值取自rd之快照(rd已讀過之鍵不再觸發存取器, 其餘每鍵只讀一次), 讀取拋錯之鍵不放入; opt非一般物件(或取鍵即拋錯)回傳{}(此時各鍵本就視為未給)
function forwardAll(rd, opt) {
    let o = {}
    if (rd.opt !== 'object') {
        return o
    }
    let ks = []
    try {
        ks = Object.keys(opt)
    }
    catch (err) {
        return o
    }
    for (let k of ks) {
        if (rd.status(k) === 'unreadable') {
            continue
        }
        let v = rd.read(k)
        if (k === '__proto__') {
            Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }) //與展開運算子同義, 不觸發原型設定器
        }
        else {
            o[k] = v
        }
    }
    return o
}


//warnUnknown, 會把opt轉傳給下層之函數, 其下層可讀之鍵無法逐一宣告(不可用ropt.known), 故只對指定之鍵提示不生效: 只於opt.debug為true且有給該鍵時輸出
function warnUnknown(tag, rd, keys) {
    if (!rd.debug) {
        return
    }
    let ks = keys.filter((k) => rd.status(k) !== 'absent')
    if (ks.length > 0) {
        getOptReader(tag, rd.pick([...ks, 'debug', 'funLog']), { known: [] })
    }
}


//readSupposeType, 讀取opt.supposeType: 'polygons'或'ringStrings', 其餘(含未給)為'polygons'
function readSupposeType(rd) {
    return rd('supposeType', 'polygons', isSupposeType, DESC_SUPPOSE_TYPE, `'polygons'`)
}


//readEpsilon, 讀取opt.epsilon: 須為大於0之有效數字(含數字字串, 取轉換值), 否則為null, 由_runPolyBool依多邊形範圍決定(帳本R-EPS), 警告以文字說明而不寫null
function readEpsilon(rd) {
    let epsilon = rd('epsilon', null, (v) => isenum(v, { gt: 0 }), 'a positive number', 'the value derived from the extent of the polygons')
    return epsilon === null ? null : Number(epsilon)
}


//readToTurfMultiPolygon, 讀取opt.toTurfMultiPolygon: 布林, 預設true
function readToTurfMultiPolygon(rd) {
    return rd('toTurfMultiPolygon', true, isbol, 'a boolean', 'true')
}


//readReturnObjArray, 讀取opt.returnObjArray: 布林, 預設true
function readReturnObjArray(rd) {
    return rd('returnObjArray', true, isbol, 'a boolean', 'true')
}


//readDef, 讀取opt.def: 非空字串, 預設'unknow'
function readDef(rd) {
    return rd('def', 'unknow', isestr, 'a non-empty string', `'unknow'`)
}


//readUnits, 讀取opt.units(Buffer寬度單位): 非空字串, 預設'degrees'(是否為turf支援之單位由turf判定)
function readUnits(rd) {
    return rd('units', 'degrees', isestr, 'a non-empty string', `'degrees'`)
}


//KEY_DEFS, 點座標類鍵(keyX、keyY、keyZ、keyV、keyInd)之預設值與其警告描述(固定詞彙)
let KEY_DEFS = {
    keyX: ['x', `'x'`],
    keyY: ['y', `'y'`],
    keyZ: ['z', `'z'`],
    keyV: ['v', `'v'`],
    keyInd: ['ind', `'ind'`],
}

//rdKey, 讀取點座標類鍵: name為'keyX'、'keyY'、'keyZ'、'keyV'或'keyInd', 須為非空字串, 否則為各自之預設
function rdKey(rd, name) {
    let d = KEY_DEFS[name]
    return rd(name, d[0], isestr, 'a non-empty string', d[1])
}


export { getReaderHot, forwardAll, warnUnknown, readSupposeType, readEpsilon, readToTurfMultiPolygon, readReturnObjArray, readDef, readUnits, rdKey }
