import { getStat, getTolMerge, pickTris, getCoords, weldCoords, getSegs } from './_meshSectionSegs.mjs'
import meshSectionGraph from './_meshSectionGraph.mjs'
import meshSectionRegion from './_meshSectionRegion.mjs'
import meshSectionPolygons from './_meshSectionPolygons.mjs'
import meshSectionLines from './_meshSectionLines.mjs'


//RATIO_PLANE, 預設平面判定容許值相對於網格範圍盒最大邊長之倍率
let RATIO_PLANE = 1e-6


/**
 * 計算網格之切面(套件內部使用, 不公開)
 *
 * @param {Object} ms 輸入網格狀態物件
 * @param {Object} pl 輸入平面物件{ o, u, v, n }
 * @param {Object} tols 輸入已檢測之容許值物件{ tolPlane, tolMerge, tolSimplify }
 * @param {Object} [lims={}] 輸入次數上限物件{ numCut, numMerge, depth }, 詳見meshSectionGroup; 任一步驟達上限而未完成時, 填滿之結果不確定, repeated為true
 * @returns {Object} 回傳物件{ polygons, openLines, repeated, axes }
 */
function meshSectionCore(ms, pl, tols, lims = {}) {
    let axes = { u: [...pl.u], v: [...pl.v], n: [...pl.n] }
    let stat = getStat(ms)
    if (stat.size === 0) {
        return { polygons: [], openLines: [], repeated: false, axes }
    }

    //容許值, 合點容許值投影至平面兩軸與法向
    let tolPlane = tols.tolPlane === null ? stat.size * RATIO_PLANE : tols.tolPlane
    let tolMerge = tols.tolMerge === null ? getTolMerge(stat) : tols.tolMerge
    let toAxis = (a) => Math.abs(a[0]) * tolMerge[0] + Math.abs(a[1]) * tolMerge[1] + Math.abs(a[2]) * tolMerge[2]
    let tu = toAxis(pl.u)
    let tv = toAxis(pl.v)

    let solve = (cs) => {
        let g = meshSectionGraph(getSegs(cs, pl, tolPlane), tu, tv, false, lims.numCut)
        let r = meshSectionRegion(g)
        return { ...r, isRepeated: r.isRepeated || g.isLimited, lines: meshSectionLines(r.opens, g.xs, g.ys, tols.tolSimplify) }
    }

    let r = solve(getCoords(ms, pickTris(ms, pl, tolPlane)))

    //有開放線或不一致之邊時, 先合併三維頂點再算一次, 開放線較少者採用, 相同時取無不一致之邊者: 頂點之微小差異大於平面判定容許值時, 相鄰三角形對平面之正負側判定不一致, 使切面於該處斷開或多出細碎之邊
    if (r.lines.length > 0 || r.isRepeated) {
        let cs = getCoords(ms, pickTris(ms, pl, tolPlane + toAxis(pl.n)))
        let r2 = solve(weldCoords(cs, tolMerge, Math.max(...stat.am)))
        if (r2.lines.length < r.lines.length || (r2.lines.length === r.lines.length && r.isRepeated && !r2.isRepeated)) {
            r = r2
        }
    }

    let { polygons, isLimited } = meshSectionPolygons(r.loops, tu, tv, tols.tolSimplify, lims)

    return { polygons, openLines: r.lines, repeated: r.isRepeated || isLimited, axes }
}


export default meshSectionCore
