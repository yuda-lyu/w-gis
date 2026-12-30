import isarr from 'wsemi/src/isarr.mjs'
import polybooljs from 'polybooljs'


//本檔為套件內部使用(不公開): 以polybooljs計算前之容許值設定(帳本R-EPS), clipPolygon、intersectPolygon、unionPolygon、flattenMultiPolygon共用
//polybooljs之容許值為全域值且為絕對值, 同時用於長度與面積之比較: 座標很小者全部邊長皆小於容許值, 座標很大者捨入誤差大於容許值, 兩者皆會拋錯或算錯
//故未給opt.epsilon時, 先以2之冪次(不改變有效位數)把座標縮放至範圍約為1再計算, 結果再還原
//沒有一個容許值適用全部形狀, 故拋錯時改用其他容許值重算


//EPS_REL, 縮放後之容許值, 即相對於多邊形範圍之比例
let EPS_REL = 1e-12

//EPS_ULP, 座標值本身之捨入誤差之倍數: 範圍小而離原點遠者(例如經緯度座標之小地塊), 相鄰多邊形共邊上之點差達此量級
let EPS_ULP = 16 * Number.EPSILON

//EPS_MAX, 容許值之上限, 避免範圍僅數個捨入單位者被視為同一點
let EPS_MAX = 1e-3

//EPS_RETRY, 拋錯時容許值放大之倍數: 共邊上之點偏離量(座標只留有限小數位等)與容許值相近時, polybooljs前後判定不一而拋錯, 放大後即視為同一邊
let EPS_RETRY = 100

//EPS_RETRY_MAX, 放大之上限: 再大則寬度小於範圍十萬分之一之細長結果會消失, 或把鄰近之頂點誤併至邊上
let EPS_RETRY_MAX = 1e-5

//LOST_MAX, 結果環之總長可短少之比例: polybooljs串接線段時, 無法閉合之鏈會略去而不拋錯, 短少逾此比例者即為缺環
let LOST_MAX = 1e-3


//getExtent, 全部頂點之x、y範圍較大者ext, 與座標絕對值最大者mag; 含非[數值,數值]之頂點者回傳null(不縮放)
function getExtent(rgss) {
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (let rgs of rgss) {
        for (let rs of rgs) {
            if (!isarr(rs)) {
                return null
            }
            for (let p of rs) {
                if (!isarr(p) || p.length !== 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
                    return null
                }
                x0 = Math.min(x0, p[0])
                x1 = Math.max(x1, p[0])
                y0 = Math.min(y0, p[1])
                y1 = Math.max(y1, p[1])
            }
        }
    }
    let ext = Math.max(x1 - x0, y1 - y0)
    if (!(ext > 0 && ext < Infinity)) {
        return null
    }
    return { ext, mag: Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1)) }
}


//mulDeep, 各層陣列內之數值皆乘以k, 回傳新陣列
function mulDeep(v, k) {
    return isarr(v) ? v.map((vv) => mulDeep(vv, k)) : v * k
}


//getLen, 各線段[起點,終點]之總長
function getLen(segs) {
    return segs.reduce((t, [p, q]) => t + Math.hypot(q[0] - p[0], q[1] - p[1]), 0)
}


//splitRing, 環於同一頂點經過兩次者拆成數個環: 兩塊只相接於一點時polybooljs串成8字形之一個環, 兩半之方向相反而使面積相減
function splitRing(rs) {
    let rgs = []
    let ps = []
    let ks = new Map() //頂點之字串至其於ps之位置
    for (let p of rs) {
        let i = ks.get(`${p}`)
        if (i !== undefined) {
            let rg = ps.splice(i)
            rg.forEach((v) => ks.delete(`${v}`))
            rgs.push(rg)
        }
        ks.set(`${p}`, ps.length)
        ps.push(p)
    }
    rgs.push(ps)
    return rgs
}


/**
 * 以polybooljs計算兩組環之布林運算
 *
 * @param {String} name 輸入polybooljs之選取函數名稱字串，可為selectUnion、selectIntersect、selectDifference、selectXor
 * @param {Array} rgs1 輸入第1組環之陣列
 * @param {Array} rgs2 輸入第2組環之陣列
 * @returns {Array} 回傳結果之環陣列，不含頂點不足3點者(面積小於容許值之碎片)，結果缺環者拋錯
 */
export function calcPolyBool(name, rgs1, rgs2) {

    //segs, 同polybooljs之union等函數之步驟, 另取得選中之線段
    let segs = polybooljs[name](polybooljs.combine(polybooljs.segments({ regions: rgs1 }), polybooljs.segments({ regions: rgs2 })))
    let rgs = polybooljs.polygon(segs).regions

    //check
    let lenSegs = getLen(segs.segments.map((v) => [v.start, v.end]))
    let lenRgs = getLen(rgs.flatMap((rs) => rs.map((p, i) => [p, rs[(i + 1) % rs.length]])))
    if (lenRgs < lenSegs * (1 - LOST_MAX)) {
        throw new Error(`can not close all rings of the result, the tolerance[${polybooljs.epsilon()}] is probably too small or too large`)
    }

    return rgs.flatMap(splitRing).filter((rs) => rs.length >= 3)
}


/**
 * 設定polybooljs之容許值並計算，未指定容許值而計算拋錯者改用其他容許值重算
 *
 * @param {Array} rgss 輸入多組環之陣列，為[[環,環,...],[環,環,...],...]，環為[[x1,y1],[x2,y2],...]
 * @param {Number|null} epsilon 輸入使用端指定之容許值(座標單位之絕對值)，null代表依多邊形範圍決定
 * @param {Function} core 輸入計算函數，輸入為rgss或其縮放後之複本，回傳座標之多層陣列
 * @returns {Array} 回傳core之結果，經縮放者已還原
 */
function runPolyBool(rgss, epsilon, core) {

    //e
    let e = epsilon === null ? getExtent(rgss) : null

    //不縮放: 使用端指定容許值者, 與無法取得範圍者
    if (e === null) {
        polybooljs.epsilon(epsilon === null ? EPS_REL : epsilon)
        return core(rgss)
    }

    //n, 縮放之冪次, 限制於±1000使2之n次方與其倒數皆為有限值
    let n = Math.min(1000, Math.max(-1000, -Math.round(Math.log2(e.ext))))

    //epss, 依序嘗試之容許值: 先試最小值(細長尖角之兩邊相距小於容許值者, 容許值小才算得出, 且不會誤併頂點), 再逐級放大
    let eps0 = Math.min(EPS_MAX, Math.max(EPS_REL, EPS_ULP * e.mag / e.ext))
    let epss = eps0 > EPS_REL ? [eps0, EPS_REL] : [eps0]
    for (let eps = eps0 * EPS_RETRY; eps <= EPS_RETRY_MAX; eps *= EPS_RETRY) {
        epss.push(eps)
    }

    //rs, 皆拋錯者拋第一次之錯誤
    let err0 = null
    for (let eps of epss) {
        polybooljs.epsilon(eps)
        try {
            return mulDeep(core(mulDeep(rgss, 2 ** n)), 2 ** -n)
        }
        catch (err) {
            err0 = err0 || err
        }
    }
    throw err0
}


export default runPolyBool
