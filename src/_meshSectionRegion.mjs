import { orient, getArea, makeUnion } from './_planarKit.mjs'


//本檔為套件內部使用(不公開): 由平面圖判定實體區, 取出其邊界輪廓與開放之邊
//每個連通件走訪出各面後, 以外側面為0往內傳遞標記, 標記不為0之面為實體; 標記有兩種做法, 取與各邊較相符者:
//  有向: 跨過一條邊, 標記相差其有向淨次數(net), 適用於三角形方向一致者
//  奇偶: 跨過一條邊, 標記相差其出現次數之奇偶, 適用於三角形方向不一致者
//標記由傳遞次序決定, 而次序只看邊長與面積, 故結果與三角形之次序無關


//RATIO_EQ, 邊長總和相差在連通件邊長總和之此倍數以內者視為相同
let RATIO_EQ = 1e-6

//RATIO_RANK, 排序邊長與面積時之量化單位(相對於總和): 使捨入造成之差不影響次序; 取無理數倍, 常見之簡單比例不落在量化之分界
let RATIO_RANK = 1e-6 * 0.7548776662466927


//peel, 反覆剝離有一端點不再連著其他邊者, 回傳各邊是否留下
function peel(es, n) {
    let deg = new Int32Array(n)
    let at = new Array(n)
    es.forEach((e, i) => {
        for (let k of [e.a, e.b]) {
            deg[k]++
            if (at[k] === undefined) {
                at[k] = []
            }
            at[k].push(i)
        }
    })
    let alive = new Uint8Array(es.length).fill(1)
    let stack = []
    for (let k = 0; k < n; k++) {
        if (deg[k] === 1) {
            stack.push(k)
        }
    }
    while (stack.length > 0) {
        let k = stack.pop()
        let i = deg[k] === 1 ? at[k].find((j) => alive[j] === 1) : undefined
        if (i === undefined) {
            continue
        }
        alive[i] = 0
        for (let j of [es[i].a, es[i].b]) {
            deg[j]--
            if (deg[j] === 1) {
                stack.push(j)
            }
        }
    }
    return alive
}


//makeHalfEdges, 半邊: 第i條邊之a往b為2i, b往a為2i+1; 各點之離開半邊依逆時針排序
function makeHalfEdges(ls, n, xs, ys) {
    let from = (h) => (h & 1) === 1 ? ls[h >> 1].b : ls[h >> 1].a
    let to = (h) => from(h ^ 1)
    let outs = new Array(n)
    for (let h = 0; h < ls.length * 2; h++) {
        let k = from(h)
        if (outs[k] === undefined) {
            outs[k] = []
        }
        outs[k].push(h)
    }

    //ind, 半邊於其起點之次序
    let ind = new Int32Array(ls.length * 2)
    outs.forEach((hs, k) => {
        //只有兩條時不需排序, 互為下一條
        if (hs.length > 2) {
            let isUp = (p) => ys[p] > ys[k] || (ys[p] === ys[k] && xs[p] > xs[k])
            hs.sort((h, g) => {
                let p = to(h)
                let q = to(g)
                if (isUp(p) !== isUp(q)) {
                    return isUp(p) ? -1 : 1
                }
                return -orient(xs[k], ys[k], xs[p], ys[p], xs[q], ys[q])
            })
        }
        hs.forEach((h, i) => {
            ind[h] = i
        })
    })

    //cw, 同一起點順時針方向之下一條
    let cw = (h) => {
        let hs = outs[from(h)]
        return hs[(ind[h] - 1 + hs.length) % hs.length]
    }

    return { from, to, cw }
}


//getFaces, 走訪各面(面在半邊之左側), 回傳各半邊之面編號與各面之有號面積; 內側面為正, 外側面為負
function getFaces(ls, he, xs, ys) {
    let face = new Int32Array(ls.length * 2).fill(-1)
    let areas = []
    for (let h0 = 0; h0 < face.length; h0++) {
        if (face[h0] >= 0) {
            continue
        }
        let px = []
        let py = []
        let h = h0
        do {
            face[h] = areas.length
            px.push(xs[he.from(h)])
            py.push(ys[he.from(h)])
            h = he.cw(h ^ 1)
        } while (h !== h0)
        areas.push(getArea(px, py))
    }
    return { face, areas }
}


//labelFaces, 由外側面起沿生成樹傳遞標記; getDiff為跨過該邊之標記差(左側減右側), add為標記之加法
//回傳labels(各面標記)、bad(不一致邊之總長)、area(實體面積)、inners(兩側同為實體或同為空之不一致邊)
function labelFaces({ ls, lens, sum, fs, face, areas, outer }, getDiff, add) {

    //gs, 相鄰兩面之共用邊依標記差分組, 標記(p)=標記(q)+d
    let gs = []
    let kp = new Map()
    ls.forEach((e, i) => {
        let p = face[i * 2]
        let q = face[i * 2 + 1]
        if (p === q) {
            return
        }
        let d = getDiff(e)
        if (p > q) {
            [p, q] = [q, p]
            d = add(0, -d)
        }
        let k = p * areas.length + q
        if (!kp.has(k)) {
            kp.set(k, [])
        }
        let g = kp.get(k).find((t) => t.d === d)
        if (g === undefined) {
            g = { p, q, d, w: 0 }
            kp.get(k).push(g)
            gs.push(g)
        }
        g.w += lens[i]
    })

    //次序: 先取與外側面相鄰者, 其次共用邊總長由長到短, 再相同者取兩面面積和較大者
    let unitA = Math.abs(areas[outer]) * RATIO_RANK
    for (let g of gs) {
        g.o = g.p === outer || g.q === outer ? 1 : 0
        g.rw = Math.round(g.w / (sum * RATIO_RANK))
        g.ra = Math.round((Math.abs(areas[g.p]) + Math.abs(areas[g.q])) / unitA)
    }
    gs.sort((x, y) => y.o - x.o || y.rw - x.rw || y.ra - x.ra || x.p - y.p || x.q - y.q || x.d - y.d)

    //生成樹
    let adj = new Map(fs.map((f) => [f, []]))
    let un = makeUnion(fs.length)
    let pos = new Map(fs.map((f, i) => [f, i]))
    for (let { p, q, d } of gs) {
        if (un.join(pos.get(p), pos.get(q))) {
            adj.get(p).push({ f: q, d: -d })
            adj.get(q).push({ f: p, d })
        }
    }

    //傳遞
    let labels = new Map([[outer, 0]])
    let qs = [outer]
    for (let i = 0; i < qs.length; i++) {
        for (let { f, d } of adj.get(qs[i])) {
            if (!labels.has(f)) {
                labels.set(f, add(labels.get(qs[i]), d))
                qs.push(f)
            }
        }
    }

    //不一致邊
    let bad = 0
    let inners = []
    ls.forEach((e, i) => {
        let p = labels.get(face[i * 2])
        let q = labels.get(face[i * 2 + 1])
        if (p !== add(q, getDiff(e))) {
            bad += lens[i]
            if ((p !== 0) === (q !== 0)) {
                inners.push(i)
            }
        }
    })

    let area = 0
    for (let f of fs) {
        if (labels.get(f) !== 0) {
            area += areas[f]
        }
    }

    return { labels, bad, area, inners }
}


//solveComp, 判定一個連通件之實體面, 回傳labels與inners, isRepeated為所採標記仍有不屬開放之不一致邊
function solveComp(c) {

    //有向
    let r1 = labelFaces(c, (e) => e.net, (x, d) => x + d + 0) //加0使-0成為0

    //奇偶, 整體重複偶數份者先約去2之次方, 使各邊之次數有奇數
    let k = 1
    while (c.ls.every((e) => e.num / k % 2 === 0)) {
        k *= 2
    }
    let r2 = labelFaces(c, (e) => e.num / k % 2, (x, d) => Math.abs(x + d) % 2)

    //取不一致邊總長較小者, 相同時取實體面積較大者(面積亦相同時取有向)
    let eps = c.sum * RATIO_EQ
    let r = r1
    if (r2.bad < r1.bad - eps || (r2.bad <= r1.bad + eps && r2.area > r1.area * (1 + RATIO_EQ))) {
        r = r2
    }

    //開放之邊
    let opens = r.inners.filter((i) => c.ls[i].num % 2 === 1)
    let isRepeated = r.bad - opens.reduce((s, i) => s + c.lens[i], 0) > eps

    return { labels: r.labels, opens, isRepeated }
}


//getLoops, 將實體區之邊界走成輪廓(實體在左側); 同一點經過兩次時拆成兩個輪廓, 故各輪廓皆不自交亦不自觸
//輪廓之dir為三角形方向: 各邊之有向淨次數以逆時針看皆為正者1, 皆為負者-1, 其餘(方向不一致)為0
function getLoops(ls, he, isSolid, xs, ys) {
    let isB = (h) => isSolid(h) && !isSolid(h ^ 1)
    let used = new Uint8Array(ls.length * 2)
    let ind = new Int32Array(xs.length).fill(-1)
    let loops = []

    let add = (hs) => {
        let r = { xs: hs.map((h) => xs[he.from(h)]), ys: hs.map((h) => ys[he.from(h)]), area: 0, dir: 0 }
        r.area = getArea(r.xs, r.ys)
        let s = hs.map((h) => Math.sign((h & 1) === 1 ? -ls[h >> 1].net : ls[h >> 1].net))
        if (s.every((x) => x === s[0])) {
            r.dir = r.area > 0 ? s[0] : -s[0]
        }
        loops.push(r)
    }

    for (let h0 = 0; h0 < used.length; h0++) {
        if (used[h0] === 1 || !isB(h0)) {
            continue
        }
        let path = []
        let h = h0
        do {
            used[h] = 1
            let k = he.from(h)
            if (ind[k] >= 0) {
                let sub = path.splice(ind[k])
                sub.forEach((g) => {
                    ind[he.from(g)] = -1
                })
                add(sub)
            }
            ind[k] = path.length
            path.push(h)
            h = he.cw(h ^ 1)
            while (!isB(h)) {
                h = he.cw(h)
            }
        } while (h !== h0)
        path.forEach((g) => {
            ind[he.from(g)] = -1
        })
        add(path)
    }
    return loops
}


/**
 * 由平面圖判定實體區(套件內部使用, 不公開)
 *
 * @param {Object} graph 輸入平面圖物件{ xs, ys, es, comps }
 * @returns {Object} 回傳物件{ loops, opens, isRepeated }, loops為輪廓{ xs, ys, area, dir }(首尾不重複)之陣列, opens為開放之邊[a,b]之陣列, isRepeated為網格是否有重複或缺少之面而使實體區無法確定(不影響實體區之重複面不計)
 */
function meshSectionRegion({ xs, ys, es, comps }) {

    //剝離懸空之邊, 出現奇數次者為開放, 偶數次者為雙面曲面而不計
    let alive = peel(es, xs.length)
    let opens = es.filter((e, i) => alive[i] === 0 && e.num % 2 === 1)

    //ls, 留下之邊; cs, 所屬連通件
    let ls = es.filter((e, i) => alive[i] === 1)
    let cs = comps.filter((c, i) => alive[i] === 1)

    let he = makeHalfEdges(ls, xs.length, xs, ys)
    let { face, areas } = getFaces(ls, he, xs, ys)

    //gs, 各連通件之邊與面
    let gs = new Map()
    ls.forEach((e, i) => {
        if (!gs.has(cs[i])) {
            gs.set(cs[i], { is: [], fs: new Set() })
        }
        let g = gs.get(cs[i])
        g.is.push(i)
        g.fs.add(face[i * 2]).add(face[i * 2 + 1])
    })

    let solid = new Uint8Array(areas.length)
    let isRepeated = false
    for (let { is, fs } of gs.values()) {
        let fr = [...fs]
        let cls = is.map((i) => ls[i])
        let lens = cls.map((e) => Math.hypot(xs[e.a] - xs[e.b], ys[e.a] - ys[e.b]))
        let cface = new Int32Array(is.length * 2)
        is.forEach((i, j) => {
            cface[j * 2] = face[i * 2]
            cface[j * 2 + 1] = face[i * 2 + 1]
        })
        let r = solveComp({
            ls: cls,
            lens,
            sum: lens.reduce((s, x) => s + x, 0),
            fs: fr,
            face: cface,
            areas,
            outer: fr.reduce((p, f) => areas[f] < areas[p] ? f : p), //外側面之有號面積為負且絕對值最大
        })
        for (let f of fr) {
            solid[f] = r.labels.get(f) !== 0 ? 1 : 0
        }
        for (let i of r.opens) {
            opens.push(cls[i])
        }
        isRepeated = isRepeated || r.isRepeated
    }

    let loops = getLoops(ls, he, (h) => solid[face[h]] === 1, xs, ys)

    return { loops, opens: opens.map((e) => [e.a, e.b]), isRepeated }
}


export default meshSectionRegion
