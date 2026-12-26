import makePointMerger from './_makePointMerger.mjs'
import makeSegTree from './_makeSegTree.mjs'
import { isCross, makeUnion } from './_planarKit.mjs'


//本檔為套件內部使用(不公開): 將線段歸併為平面圖(點、無向邊與其出現次數、連通件)


//MAX_ROUND, 相交切開之輪數上限: 切開後端點移至合點容許值內之既有點, 可能再產生新的相交
let MAX_ROUND = 20


//mergePoints, 將各線段之端點合併為點, 回傳各端點之編號; 先依座標排序再合併, 故點之編號與線段之次序無關
function mergePoints(xs, ys, mg) {
    let n = xs.length
    let ids = new Uint32Array(n)
    for (let i = 0; i < n; i++) {
        ids[i] = i
    }
    ids.sort((a, b) => xs[a] - xs[b] || ys[a] - ys[b])
    let r = new Uint32Array(n)
    let last = -1
    for (let i of ids) {
        //逐位相同之端點(相鄰三角形共用之邊)不重複查找
        r[i] = last >= 0 && xs[last] === xs[i] && ys[last] === ys[i] ? r[last] : mg.add(xs[i], ys[i], 0)
        last = i
    }
    return r
}


//mergeEdges, 以無向端點對歸併: 每條邊a<b, num為出現次數, net為有向淨次數(a往b為正); 回傳依(a,b)排序之邊, 兩端相同者捨去
function mergeEdges(es) {
    let ts = es.filter((e) => e.a !== e.b).map((e) => e.a < e.b ? e : { a: e.b, b: e.a, num: e.num, net: -e.net })
    ts.sort((p, q) => p.a - q.a || p.b - q.b)
    let r = []
    for (let e of ts) {
        let t = r[r.length - 1]
        if (t !== undefined && t.a === e.a && t.b === e.b) {
            t.num += e.num
            t.net += e.net
        }
        else {
            r.push({ a: e.a, b: e.b, num: e.num, net: e.net })
        }
    }
    return r
}


//makeTree, 以端點編號對{ a, b }建立線段樹
function makeTree(es, xs, ys) {
    let vs = new Float64Array(es.length * 4)
    es.forEach((e, i) => {
        vs[i * 4] = xs[e.a]
        vs[i * 4 + 1] = ys[e.a]
        vs[i * 4 + 2] = xs[e.b]
        vs[i * 4 + 3] = ys[e.b]
    })
    return makeSegTree(vs)
}


//getOnEdge, 點c是否落在邊e之內部(垂距在合點容許值沿法向之投影內), 是則回傳其沿邊之比例, 否則回傳-1
function getOnEdge(e, c, xs, ys, tu, tv) {
    let dx = xs[e.b] - xs[e.a]
    let dy = ys[e.b] - ys[e.a]
    let cx = xs[c] - xs[e.a]
    let cy = ys[c] - ys[e.a]
    let len2 = dx * dx + dy * dy
    let w = (cx * dx + cy * dy) / len2
    if (!(w > 0 && w < 1) || Math.abs(cx * dy - cy * dx) > Math.abs(dy) * tu + Math.abs(dx) * tv) {
        return -1
    }
    return w
}


//splitEdge, 將邊e於cs(各為{ c, w }, c為點編號, w為沿邊之比例)處切開
function splitEdge(e, cs, out) {
    cs.sort((p, q) => p.w - q.w || p.c - q.c)
    let a = e.a
    for (let { c } of cs) {
        out.push({ a, b: c, num: e.num, net: e.net })
        a = c
    }
    out.push({ a, b: e.b, num: e.num, net: e.net })
}


//splitAtPoints, 各邊於落在其上之點處切開(T接點)
function splitAtPoints(es, xs, ys, tu, tv) {
    let tree = makeTree(Array.from(xs, (x, i) => ({ a: i, b: i })), xs, ys)
    let hits = []
    let out = []
    for (let e of es) {
        tree.query(xs[e.a], ys[e.a], xs[e.b], ys[e.b], tu, tv, true, hits)
        let cs = []
        for (let c of hits) {
            let w = c === e.a || c === e.b ? -1 : getOnEdge(e, c, xs, ys, tu, tv)
            if (w > 0) {
                cs.push({ c, w })
            }
        }
        splitEdge(e, cs, out)
    }
    return mergeEdges(out)
}


//getComps, 依端點相連分為連通件, 回傳各邊所屬連通件之代表點編號
function getComps(es, n) {
    let un = makeUnion(n)
    for (let e of es) {
        un.join(e.a, e.b)
    }
    return es.map((e) => un.find(e.a))
}


//splitAtCrosses, 同一連通件內真正相交之邊於交點切開; 不同連通件之邊相交不切(isAll為true時亦切); 無相交者回傳null
function splitAtCrosses(es, mg, tu, tv, isAll) {
    let { xs, ys } = mg
    let comps = isAll ? es.map(() => 0) : getComps(es, xs.length)
    let tree = makeTree(es, xs, ys)
    let hits = []

    //news, 交點之編號與其連通件; 交點落在既有點之合點容許值內者即用該點
    let news = new Map()
    for (let i = 0; i < es.length; i++) {
        let p = es[i]
        let [ax, ay, bx, by] = [xs[p.a], ys[p.a], xs[p.b], ys[p.b]]

        //共用端點者不會真正相交, 故不列
        for (let j of tree.query(ax, ay, bx, by, 0, 0, true, hits)) {
            let q = es[j]
            if (j <= i || comps[i] !== comps[j]) {
                continue
            }
            let [cx, cy, dx, dy] = [xs[q.a], ys[q.a], xs[q.b], ys[q.b]]
            if (!isCross(ax, ay, bx, by, cx, cy, dx, dy)) {
                continue
            }
            let w = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / ((bx - ax) * (dy - cy) - (by - ay) * (dx - cx))
            let c = mg.add(ax + (bx - ax) * w, ay + (by - ay) * w, 0)
            if (!news.has(c)) {
                news.set(c, { comp: comps[i], on: new Set() })
            }
            news.get(c).on.add(i).add(j)
        }
    }
    if (news.size === 0) {
        return null
    }

    //cuts, 各邊之切點: 相交之兩邊, 與同一連通件中經過交點者
    let cuts = new Map()
    for (let [c, { comp, on }] of news) {
        for (let i of tree.query(xs[c], ys[c], xs[c], ys[c], tu, tv, true, hits)) {
            if (comps[i] === comp) {
                on.add(i)
            }
        }
        for (let i of on) {
            let w = es[i].a === c || es[i].b === c ? -1 : getOnEdge(es[i], c, xs, ys, tu, tv)
            if (w > 0) {
                if (!cuts.has(i)) {
                    cuts.set(i, [])
                }
                cuts.get(i).push({ c, w })
            }
        }
    }
    if (cuts.size === 0) {
        return null
    }
    let out = []
    es.forEach((e, i) => {
        splitEdge(e, cuts.get(i) || [], out)
    })
    return mergeEdges(out)
}


/**
 * 將線段歸併為平面圖(套件內部使用, 不公開)
 *
 * @param {Object} segs 輸入線段物件{ xs, ys }, 第i段為第2i與2i+1個點
 * @param {Number} tu 輸入第一軸之合點容許值
 * @param {Number} tv 輸入第二軸之合點容許值
 * @param {Boolean} isAll 輸入不同連通件之邊相交時是否亦切開布林值
 * @param {Integer} [numCut=MAX_ROUND] 輸入相交切開之輪數上限, 供測試給定較小者
 * @returns {Object} 回傳物件{ xs, ys, es, comps, isLimited }, es為邊{ a, b, num, net }之陣列, comps為各邊所屬連通件之代表點編號, isLimited為是否達輪數上限而仍有相交未切開
 */
function meshSectionGraph(segs, tu, tv, isAll, numCut = MAX_ROUND) {
    let ext = 0
    for (let i = 0; i < segs.xs.length; i++) {
        ext = Math.max(ext, Math.abs(segs.xs[i]), Math.abs(segs.ys[i]))
    }
    let mg = makePointMerger([tu, tv, 0], ext, segs.xs.length)
    let ids = mergePoints(segs.xs, segs.ys, mg)
    let es = []
    for (let i = 0; i < ids.length; i += 2) {
        es.push({ a: ids[i], b: ids[i + 1], num: 1, net: 1 })
    }

    //T接點
    es = splitAtPoints(mergeEdges(es), mg.xs, mg.ys, tu, tv)

    //相交
    let isLimited = false
    for (let k = 0; ; k++) {
        let r = splitAtCrosses(es, mg, tu, tv, isAll)
        if (r === null) {
            break
        }
        if (k >= numCut) {
            isLimited = true
            break
        }
        es = r
    }

    return { xs: mg.xs, ys: mg.ys, es, comps: getComps(es, mg.xs.length), isLimited }
}


export default meshSectionGraph
