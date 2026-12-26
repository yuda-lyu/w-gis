import { orient, isCross, isTouch, getArea } from './_planarKit.mjs'
import makeSegTree from './_makeSegTree.mjs'


//本檔為套件內部使用(不公開): 輪廓之相交與包含關係


//setSegs, 輪廓各邊之端點自第at邊起寫入vs, 每邊4個數
function setSegs({ xs, ys }, vs, at) {
    for (let i = 0; i < xs.length; i++) {
        let j = i + 1 === xs.length ? 0 : i + 1
        vs[(at + i) * 4] = xs[i]
        vs[(at + i) * 4 + 1] = ys[i]
        vs[(at + i) * 4 + 2] = xs[j]
        vs[(at + i) * 4 + 3] = ys[j]
    }
}


//isPinched, 輪廓是否重複經過同一點, 或於某點折返而前後兩邊重疊
function isPinched({ xs, ys }) {
    let n = xs.length
    let ids = xs.map((x, i) => i).sort((p, q) => xs[p] - xs[q] || ys[p] - ys[q])
    if (ids.some((p, k) => k > 0 && xs[p] === xs[ids[k - 1]] && ys[p] === ys[ids[k - 1]])) {
        return true
    }
    return ids.some((i) => {
        let [j, k] = [(i + 1) % n, (i + 2) % n]
        return orient(xs[i], ys[i], xs[j], ys[j], xs[k], ys[k]) === 0 && (xs[i] - xs[j]) * (xs[k] - xs[j]) + (ys[i] - ys[j]) * (ys[k] - ys[j]) > 0
    })
}


//getStrand, 輪廓經過點(x,y)之一段: 該點之前(px,py)與之後(qx,qy)之點, 輪廓之有號面積area, 及經過該點之邊數num(2代表該點為其頂點, 1代表在其邊上); ids為該輪廓可能經過該點之邊, 皆未經過者回null
function getStrand(vs, ids, x, y, area) {
    let r = null
    for (let e of ids) {
        let [px, py, qx, qy] = vs.subarray(e * 4, e * 4 + 4)
        if (orient(px, py, qx, qy, x, y) !== 0) {
            continue
        }
        r = r || { area, num: 0 }
        r.num++
        if (px !== x || py !== y) {
            r.px = px
            r.py = py
        }
        if (qx !== x || qy !== y) {
            r.qx = qx
            r.qy = qy
        }
    }
    return r
}


//getSide, 自輪廓所經過之點(x,y)往(rx,ry)之方向, 在該輪廓內為正, 在外為負, 沿其邊為0; 該處內角小於平角者須在前後兩邊之內側, 否則在任一邊之內側即可
function getSide({ px, py, qx, qy, area }, x, y, rx, ry) {
    let s = Math.sign(area)
    let d1 = orient(px, py, x, y, rx, ry) * s
    let d2 = orient(x, y, qx, qy, rx, ry) * s
    return orient(px, py, x, y, qx, qy) * s > 0 ? Math.min(d1, d2) : Math.max(d1, d2)
}


//addPasses, 將各邊未真正相交, 而經由頂點或沿共邊穿過之兩輪廓列入crosses: 一輪廓有一部分在另一輪廓內, 且有一部分在其外者即為穿過, 兩部分之間必有兩者共同之點, 故只須看各共同之點處往哪一側
function addPasses(loops, { vs, of, tree, crosses, selfs }) {

    //sides, 各輪廓與編號較大者之累加結果
    let sides = loops.map(() => new Map())

    //check, 輪廓s、t於點(x,y)處, 編號較大者往編號較小者之哪一側: 1為內, 2為外, 逐點累加, 兩側皆有者為穿過
    let check = (s, t, x, y) => {
        let [a, b] = s.id < t.id ? [s, t] : [t, s]
        if (crosses[a.id].has(b.id)) {
            return
        }
        let r = sides[a.id].get(b.id) || 0
        for (let d of [getSide(a, x, y, b.px, b.py), getSide(a, x, y, b.qx, b.qy)]) {
            r |= d > 0 ? 1 : (d < 0 ? 2 : 0)
        }
        sides[a.id].set(b.id, r)
        if (r === 3) {
            crosses[a.id].add(b.id)
            crosses[b.id].add(a.id)
        }
    }

    //checkPoint, 經過點(x,y)之各輪廓, 將其前後兩方向依角度排序, 只檢查方向交錯, 或同方向(共邊)而該點為其一之頂點者: 其餘兩者於該點互不穿過亦不分岔, 逐對檢查之量為輪廓數之平方
    let checkPoint = (strands, x, y) => {
        let getHalf = (d) => d.y > y || (d.y === y && d.x > x) ? 0 : 1
        let cmp = (d, e) => getHalf(d) - getHalf(e) || orient(x, y, e.x, e.y, d.x, d.y)
        let ds = strands.flatMap((s) => [{ s, x: s.px, y: s.py }, { s, x: s.qx, y: s.qy }]).sort(cmp)

        //opens, 已遇到第一個方向而未遇到第二個者, 依遇到之先後(at)
        let opens = []
        let num = 0
        for (let i = 0; i < ds.length;) {
            let d = ds[i]
            let gs = []
            while (i < ds.length && cmp(d, ds[i]) === 0) {
                gs.push(ds[i].s)
                i++
            }
            for (let s of gs.length > 1 ? gs.filter((s) => s.num > 1) : []) {
                for (let t of gs) {
                    if (s !== t) {
                        check(s, t, x, y)
                    }
                }
            }

            //遇到第二個方向者, 於其後才遇到第一個方向而尚未遇到第二個者與其交錯; 同時遇到者由後往前, 使彼此不列為交錯
            for (let s of gs.filter((s) => s.at !== undefined).sort((p, q) => q.at - p.at)) {
                let k = opens.lastIndexOf(s)
                for (let j = k + 1; j < opens.length; j++) {
                    check(opens[j], s, x, y)
                }
                opens.splice(k, 1)
            }
            for (let s of gs) {
                if (s.at === undefined) {
                    s.at = num++
                    opens.push(s)
                }
            }
        }
    }

    //逐一取相異之頂點, 查找經過該點之邊; 自交、自觸或折返之輪廓無從分內外, 不列
    let ids = Uint32Array.from(of, (v, e) => e).sort((p, q) => vs[p * 4] - vs[q * 4] || vs[p * 4 + 1] - vs[q * 4 + 1])
    let hits = []
    for (let i = 0; i < ids.length; i++) {
        let [x, y] = [vs[ids[i] * 4], vs[ids[i] * 4 + 1]]
        if (i > 0 && x === vs[ids[i - 1] * 4] && y === vs[ids[i - 1] * 4 + 1]) {
            continue
        }
        let kp = new Map()
        for (let e of tree.query(x, y, x, y, 0, 0, false, hits)) {
            if (selfs[of[e]] === 0) {
                kp.set(of[e], [...(kp.get(of[e]) || []), e])
            }
        }
        if (kp.size > 1) {
            let strands = [...kp].map(([id, es]) => ({ ...getStrand(vs, es, x, y, loops[id].area), id })).filter((s) => s.area !== undefined)
            checkPoint(strands, x, y)
        }
    }
}


//getCrosses, 各輪廓與哪些輪廓真正相交(crosses), 及本身是否自交、自觸或折返(selfs); isFull為是否含經由頂點或沿共邊穿過者
function getCrosses(loops, isFull) {
    let num = loops.reduce((s, l) => s + l.xs.length, 0)
    let vs = new Float64Array(num * 4)
    let of = new Uint32Array(num) //各邊所屬輪廓
    let at = 0
    loops.forEach((l, k) => {
        setSegs(l, vs, at)
        of.fill(k, at, at + l.xs.length)
        at += l.xs.length
    })
    let tree = makeSegTree(vs)
    let crosses = loops.map(() => new Set())
    let selfs = Uint8Array.from(loops, (l) => isPinched(l) ? 1 : 0)
    let hits = []
    for (let e = 0; e < num; e++) {
        let [ax, ay, bx, by] = [vs[e * 4], vs[e * 4 + 1], vs[e * 4 + 2], vs[e * 4 + 3]]

        //共用端點之兩邊不會真正相交, 而同一輪廓者已由isPinched判定, 故不列
        for (let f of tree.query(ax, ay, bx, by, 0, 0, true, hits)) {
            if (f <= e || crosses[of[e]].has(of[f])) {
                continue
            }
            let [cx, cy, dx, dy] = [vs[f * 4], vs[f * 4 + 1], vs[f * 4 + 2], vs[f * 4 + 3]]
            if (of[e] === of[f]) {
                if (isTouch(ax, ay, bx, by, cx, cy, dx, dy)) {
                    selfs[of[e]] = 1
                }
            }
            else if (isCross(ax, ay, bx, by, cx, cy, dx, dy)) {
                crosses[of[e]].add(of[f])
                crosses[of[f]].add(of[e])
            }
        }
    }
    if (isFull) {
        addPasses(loops, { vs, of, tree, crosses, selfs })
    }
    return { crosses, selfs }
}


//getSample, 輪廓上之取樣點: 最長邊之中點, 不落在其他輪廓之頂點上
function getSample({ xs, ys }) {
    let r = null
    let best = -1
    for (let i = 0; i < xs.length; i++) {
        let j = i + 1 === xs.length ? 0 : i + 1
        let d = Math.hypot(xs[j] - xs[i], ys[j] - ys[i])
        if (d > best) {
            best = d
            r = [(xs[i] + xs[j]) / 2, (ys[i] + ys[j]) / 2]
        }
    }
    return r
}


//getFar, 輪廓上距第k點最遠之點之編號
function getFar({ xs, ys }, k) {
    let r = k
    let best = 0
    for (let i = 0; i < xs.length; i++) {
        let d = (xs[i] - xs[k]) ** 2 + (ys[i] - ys[k]) ** 2
        if (d > best) {
            best = d
            r = i
        }
    }
    return r
}


//getAxis, 包住輪廓之長條: 長軸線段a-b與半寬r; 長軸方向取自任一點之最遠點至其最遠點, 細長而不與軸平行之輪廓亦貼合
function getAxis(loop) {
    let { xs, ys } = loop
    let p = getFar(loop, 0)
    let q = getFar(loop, p)
    let len = Math.hypot(xs[q] - xs[p], ys[q] - ys[p])
    let [ux, uy] = len > 0 ? [(xs[q] - xs[p]) / len, (ys[q] - ys[p]) / len] : [1, 0]
    let [s0, s1, t0, t1] = [0, 0, 0, 0]
    for (let i = 0; i < xs.length; i++) {
        let s = (xs[i] - xs[p]) * ux + (ys[i] - ys[p]) * uy
        let t = (ys[i] - ys[p]) * ux - (xs[i] - xs[p]) * uy
        s0 = Math.min(s0, s)
        s1 = Math.max(s1, s)
        t0 = Math.min(t0, t)
        t1 = Math.max(t1, t)
    }
    let tm = (t0 + t1) / 2
    let [ox, oy] = [xs[p] - tm * uy, ys[p] + tm * ux]

    //半寬略放大, 補償捨入
    return { vs: [ox + s0 * ux, oy + s0 * uy, ox + s1 * ux, oy + s1 * uy], r: (t1 - t0) / 2 + (len + Math.abs(ox) + Math.abs(oy)) * 1e-12 }
}


//makeInside, 輪廓之查找: hasPoint(x,y)為點是否在輪廓內(自該點向+x作射線, 計其跨過之邊數), hasLoop(loop)為另一輪廓(未與本輪廓穿過, 且面積不大於本輪廓)是否在輪廓內
function makeInside(loop) {
    let vs = new Float64Array(loop.xs.length * 4)
    setSegs(loop, vs, 0)
    let tree = makeSegTree(vs, null, true)
    let hasPoint = (x, y) => tree.countRight(x, y) % 2 === 1

    //兩者未穿過, 故由首點即可決定: 不在本輪廓邊上者看該點在內或在外; 在邊上者看其往次點之方向; 該方向沿本輪廓之邊者, 兩者於該邊之同一側為在內, 分居兩側為在外
    let hasLoop = ({ xs, ys, area }) => {
        let [x, y, rx, ry] = [xs[0], ys[0], xs[1], ys[1]]
        let s = getStrand(vs, tree.query(x, y, x, y, 0, 0, false, []), x, y, loop.area)
        if (s === null) {
            return hasPoint(x, y)
        }
        let d = getSide(s, x, y, rx, ry)
        if (d !== 0) {
            return d > 0
        }
        let isNext = orient(x, y, s.qx, s.qy, rx, ry) === 0 && (s.qx - x) * (rx - x) + (s.qy - y) * (ry - y) > 0
        return isNext === (Math.sign(area) === Math.sign(loop.area))
    }

    return { hasPoint, hasLoop }
}


/**
 * 計算輪廓之相交與包含關係(套件內部使用, 不公開)
 *
 * 包含關係只記最近者: 包住第i個輪廓者 = nears[i] + mores[i] + 包住nears[i]者. 巢狀層數極多時, 逐一列出全部外圍輪廓之量為輪廓數之平方
 *
 * 減點前, 不同之輪廓至多共用一個頂點而不於該處穿過, 且面積較小者不會包住較大者; 減點後皆不成立, 頂點亦可恰落在另一輪廓之邊上, 須給isFull為true
 *
 * @param {Array} loops 輸入輪廓{ xs, ys, area }(首尾不重複)之陣列, 須已依(減點前之)面積由大到小排序
 * @param {Boolean} [isFull=false] 輸入是否為減點後之輪廓: 相交含經由頂點或沿共邊穿過者, 包住第i個輪廓者不限於編號小於i
 * @returns {Object} 回傳物件{ crosses, selfs, nears, mores }, crosses[i]為與第i個輪廓相交者之集合, selfs[i]為1代表第i個輪廓自交, nears[i]為包住第i個輪廓且不與其相交者中之最小者(無則-1), mores[i]為包住第i個輪廓而與nears[i]相交者之陣列; 包住第i個輪廓者有編號大於i者時, nears[i]為其中之一, mores[i]為空陣列
 */
function meshSectionRelate(loops, isFull = false) {
    let { crosses, selfs } = getCrosses(loops, isFull)

    let axes = loops.map(getAxis)
    let makeTree = (vs) => makeSegTree(Float64Array.from(vs.flatMap((v) => v.vs)), Float64Array.from(vs, (v) => v.r))
    let fs = new Array(loops.length)
    let getInside = (j) => {
        if (fs[j] === undefined) {
            fs[j] = makeInside(loops[j])
        }
        return fs[j]
    }

    //getHits, 與第j個輪廓相交且使test成立者, 由大到小; 與同一輪廓相交者、位於其內者皆多時, 逐一檢查之量為兩者個數之積, 故以查找結構只檢查可能包住(x,y)者
    let trees = new Array(loops.length)
    let getHits = (j, x, y, test) => {
        if (trees[j] === undefined) {
            let ks = [...crosses[j]]
            trees[j] = { ks, tree: makeTree(ks.map((k) => axes[k])) }
        }
        let { ks, tree } = trees[j]
        let r = []
        tree.findLast(x, y, ks.length, (p) => {
            if (test(ks[p])) {
                r.push(ks[p])
            }
            return false
        })
        return r.sort((p, q) => q - p)
    }

    let areas = loops.map(({ xs, ys }) => Math.abs(getArea(xs, ys)))

    //getOuters, 各輪廓之nears與mores, 只查於ids之次序在其前者; 依面積由大到小者, 首先查到之最近者多半即成立
    let getOuters = (ids) => {
        let ranks = new Uint32Array(ids.length)
        ids.forEach((i, k) => {
            ranks[i] = k
        })
        let tree = makeTree(ids.map((i) => axes[i]))
        let nears = new Int32Array(ids.length)
        let mores = loops.map((l, i) => {
            let [x, y] = getSample(l)
            let test = (j) => !crosses[i].has(j) && (isFull ? areas[i] <= areas[j] && getInside(j).hasLoop(l) : getInside(j).hasPoint(x, y))
            let k = tree.findLast(x, y, ranks[i], (k) => test(ids[k]))
            let j = k < 0 ? -1 : ids[k]
            nears[i] = j
            return j < 0 || crosses[j].size === 0 ? [] : getHits(j, x, y, (k) => ranks[k] < ranks[i] && test(k))
        })
        return { nears, mores }
    }

    let ids = loops.map((l, i) => i)
    let { nears, mores } = getOuters(ids)

    //減點後面積之次序改變時, 依新次序再求一次, 找出包住編號較小者之輪廓; 面積相同者編號較大者在前, 使相同之輪廓亦查得到
    if (isFull) {
        ids.sort((p, q) => areas[q] - areas[p] || q - p)
        if (ids.some((i, k) => i !== k)) {
            let r = getOuters(ids)
            loops.forEach((l, i) => {
                let j = [r.nears[i], ...r.mores[i]].find((j) => j > i)
                if (j !== undefined) {
                    nears[i] = j
                    mores[i] = []
                }
            })
        }
    }

    return { crosses, selfs, nears, mores }
}


export default meshSectionRelate
