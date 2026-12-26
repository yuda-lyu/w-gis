import { getArea } from './_planarKit.mjs'
import meshSectionGroup from './_meshSectionGroup.mjs'
import meshSectionRelate from './_meshSectionRelate.mjs'
import simplifyPath from './_simplifyPath.mjs'


//本檔為套件內部使用(不公開): 由輪廓產生MultiPolygon


//turnStart, 使輪廓由座標最小(先比第一軸, 再比第二軸)之點起: 該點必為轉角, 減點時起點必保留, 不會多留共線之點; 結果亦與走訪之起點無關
function turnStart(loop) {
    let { xs, ys } = loop
    let k = 0
    for (let i = 1; i < xs.length; i++) {
        if (xs[i] < xs[k] || (xs[i] === xs[k] && ys[i] < ys[k])) {
            k = i
        }
    }
    let turn = (vs) => [...vs.slice(k), ...vs.slice(0, k)]
    return { ...loop, xs: turn(xs), ys: turn(ys) }
}


//simplifyLoop, 單一輪廓減點, 以首尾同點之序列傳入; 減點後面積為0或變號者回傳原輪廓
function simplifyLoop(loop, tol) {
    let r = simplifyPath([...loop.xs, loop.xs[0]], [...loop.ys, loop.ys[0]], tol)
    r.xs.pop()
    r.ys.pop()
    return getArea(r.xs, r.ys) * loop.area > 0 ? { ...loop, ...r } : loop
}


//getDiffs, 只在兩陣列其中之一者
function getDiffs(ps, qs) {
    let [a, b] = [new Set(ps), new Set(qs)]
    return [...ps.filter((j) => !b.has(j)), ...qs.filter((j) => !a.has(j))]
}


//simplifyLoops, 各輪廓減點; 減點後自交、或與其他輪廓之相交與包含關係有增減者, 兩者皆用未減點者. rel為減點前之關係, 面積較小者減點後包住較大者時, nears必與其不同
function simplifyLoops(loops, rel, tol) {
    let rs = loops.map((l) => simplifyLoop(l, tol))
    for (;;) {
        let { crosses, selfs, nears, mores } = meshSectionRelate(rs, true)
        let bads = new Set()
        rs.forEach((l, i) => {
            if (selfs[i] === 1) {
                bads.add(i)
            }
            let ds = [...getDiffs([...crosses[i]], [...rel.crosses[i]]), ...getDiffs([nears[i], ...mores[i]], [rel.nears[i], ...rel.mores[i]])]
            for (let j of ds) {
                if (j >= 0) {
                    bads.add(i).add(j)
                }
            }
        })
        let ids = [...bads].filter((i) => rs[i] !== loops[i])
        if (ids.length === 0) {
            return rs
        }
        for (let i of ids) {
            rs[i] = loops[i]
        }
    }
}


//toRing, 輪廓轉為首尾同點之環, isCw為是否順時針
function toRing({ xs, ys, area }, isCw) {
    let r = xs.map((x, i) => [x + 0, ys[i] + 0]) //加0使-0成為0
    if ((area < 0) !== isCw) {
        r.reverse()
        r.unshift(r.pop()) //反向後仍由同一點起
    }
    r.push([r[0][0], r[0][1]])
    return r
}


/**
 * 由輪廓產生MultiPolygon(套件內部使用, 不公開)
 *
 * @param {Array} loops 輸入輪廓{ xs, ys, area, dir }(首尾不重複)之陣列
 * @param {Number} tu 輸入第一軸之合點容許值
 * @param {Number} tv 輸入第二軸之合點容許值
 * @param {Number} tol 輸入減點容許值
 * @param {Object} [lims={}] 輸入次數上限物件, 詳見meshSectionGroup
 * @returns {Object} 回傳物件{ polygons, isLimited }, polygons為MultiPolygon, 每塊為[外環,內環,...], 依外環面積由大到小, 外環逆時針, 內環順時針, 首尾同點; isLimited為是否有任一步驟達次數上限而未完成
 */
function meshSectionPolygons(loops, tu, tv, tol, lims = {}) {
    let g = meshSectionGroup(loops.map(turnStart), tu, tv, lims)
    let ls = tol > 0 ? simplifyLoops(g.loops, g.rel, tol) : g.loops
    let kp = new Map()
    ls.forEach((l, i) => {
        if (g.owner[i] === -1) {
            kp.set(i, [toRing(l, false)])
        }
    })
    ls.forEach((l, i) => {
        if (g.owner[i] !== -1) {
            kp.get(g.owner[i]).push(toRing(l, true))
        }
    })
    return { polygons: [...kp.values()], isLimited: g.isLimited }
}


export default meshSectionPolygons
