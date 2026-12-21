import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import isarr from 'wsemi/src/isarr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import interp1 from 'wsemi/src/interp1.mjs'
import { rdKey } from './_readOpt.mjs'


//呼叫wsemi interp1前處理相鄰重複x(規則見sgud/rule/rulebook.md R-I2)
//後續版wsemi interp1遇有效點中相鄰兩點x相同時整組回{ err }, 1.9.108(含)以前照常內插; 本套件沿用舊版之輸出:
//重複x時舊版不做單調檢查亦不反轉(照給定順序), 範圍以首末點之x為界, 各模式依序取第1個含x之區段
//無相鄰重複x者原樣呼叫wsemi(新舊版結果相同)


//取值同lodash get(v,key,null), 常見之直接屬性不經get
function getVal(v, key) {
    if (v !== null && v !== undefined) {
        let r = v[key]
        if (r !== undefined) {
            return r
        }
    }
    return get(v, key, null)
}


//逐一取有效點, 取法同wsemi interp1: 元素為長度2以上之陣列取[0]與[1], 否則取keyX與keyY, 二者皆有效數字者以Number取值; fun回true即停
function someEff(ps, keyX, keyY, fun) {
    for (let i = 0; i < ps.length; i++) {
        let v = ps[i]
        let isPair = Array.isArray(v) && v.length >= 2
        let x = isPair ? v[0] : getVal(v, keyX)
        let y = isPair ? v[1] : getVal(v, keyY)
        if (isenum(x) && isenum(y) && fun(Number(x), Number(y))) {
            return true
        }
    }
    return false
}


//有效點中是否有相鄰兩點x相同; 每次呼叫皆執行, 故不建立有效點陣列
function hasAdjDupX(ps, keyX, keyY) {
    let xPrev = null
    return someEff(ps, keyX, keyY, (x) => {
        let b = x === xPrev
        xPrev = x
        return b
    })
}


function getPtsEff(ps, keyX, keyY) {
    let rs = []
    someEff(ps, keyX, keyY, (x, y) => {
        rs.push({ x, y })
        return false
    })
    return rs
}


//含重複x之資料對單一x之舊版取值
function interpDup(pts, x, mode, rd, name) {

    //stairs依xMin、xMax擴充端點, 檢查與訊息同舊版
    if (mode === 'stairs') {
        let xMin = rd.read('xMin')
        if (isenum(xMin)) {
            xMin = cdbl(xMin)
            if (xMin > pts[0].x) {
                return { err: 'invalid opt.xMin: must be <= the smallest x of ps' }
            }
            if (xMin !== pts[0].x) {
                pts = [{ x: xMin, y: pts[0].y }, ...pts]
            }
        }
        let xMax = rd.read('xMax')
        if (isenum(xMax)) {
            xMax = cdbl(xMax)
            if (xMax < pts[pts.length - 1].x) {
                return { err: 'invalid opt.xMax: must be >= the largest x of ps' }
            }
            if (xMax !== pts[pts.length - 1].x) {
                pts = [...pts, { x: xMax, y: pts[pts.length - 1].y }]
            }
        }
    }

    //範圍以首末點之x為界
    let xmin = pts[0].x
    let xmax = pts[pts.length - 1].x
    if (x < xmin || x > xmax) {
        return { err: 'out of x-range', msg: `invalid ${name}: must be within the x range of ps`, data: { ps: pts, x, xmin, xmax } }
    }

    if (mode === 'stairs') {
        for (let i = 0; i < pts.length; i++) {
            let x0 = i > 0 ? (pts[i - 1].x + pts[i].x) / 2 : pts[i].x
            let x1 = i < pts.length - 1 ? (pts[i + 1].x + pts[i].x) / 2 : pts[i].x
            if (x0 <= x && x <= x1) {
                return pts[i].y
            }
        }
    }
    else {
        for (let i = 1; i < pts.length; i++) {
            let p0 = pts[i - 1]
            let p1 = pts[i]
            if (p0.x <= x && x <= p1.x) {
                if (mode === 'blocks') {
                    return p1.y
                }
                if (p0.x === p1.x) {
                    return NaN //舊版於此為0/0
                }
                return interp1([p0, p1], x) //兩點嚴格遞增, 線性公式即wsemi之公式
            }
        }
    }

    return { err: 'out of x-range' }
}


function interp1DupX(ps, px, opt = {}) {

    //ps非陣列, 或px非有效數字亦非陣列: 新舊版皆於讀取ps內容前回{ err }
    if (!isarr(ps) || (!isarr(px) && !isenum(px))) {
        return interp1(ps, px, opt)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(opt為interp1交付之物件)
    let rd = getOptReader('w-gis interp1DupX', opt)
    let keyX = rdKey(rd, 'keyX')
    let keyY = rdKey(rd, 'keyY')

    if (!hasAdjDupX(ps, keyX, keyY)) {
        return interp1(ps, px, opt)
    }
    let pts = getPtsEff(ps, keyX, keyY)

    let mode = rd('mode', 'linear', (v) => v === 'linear' || v === 'stairs' || v === 'blocks', `one of 'linear', 'stairs', 'blocks'`, `'linear'`)

    if (!isarr(px)) {
        return interpDup(pts, Number(px), mode, rd, 'px')
    }

    //px陣列之元素取值與無效元素之原位{ err }同wsemi
    return map(px, (v, k) => {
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
        if (!isenum(x)) {
            return { err: `invalid px[${k}]: must be a valid number` }
        }
        return interpDup(pts, Number(x), mode, rd, `px[${k}]`)
    })
}


export default interp1DupX
