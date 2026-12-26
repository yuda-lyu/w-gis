import makePointMerger from './_makePointMerger.mjs'


//本檔為套件內部使用(不公開): 由三角網格與平面求交得線段


//RATIO_MERGE, 預設合點容許值相對於網格範圍盒最大邊長之倍率
let RATIO_MERGE = 1e-5

//RATIO_ULP, 預設合點容許值相對於座標之單精度間距之倍率, 略大於1使恰差一個間距者仍視為同點
let RATIO_ULP = 1.01

//BLOCK, 每個分塊之三角形數
let BLOCK = 64


//makeMeshState, 網格與其快取: stat為範圍與容許值所需之統計, blocks為分塊
function makeMeshState({ pos, ind, nt }) {
    return { pos, ind, nt, stat: null, blocks: null }
}


//getVert, 第t個三角形第k個頂點之座標起始位置
let getVert = (ms, t, k) => (ms.ind === null ? t * 3 + k : ms.ind[t * 3 + k]) * 3


//isTriValid, 三角形之9個座標是否皆為有限數
function isTriValid(ms, t) {
    for (let k = 0; k < 3; k++) {
        let i = getVert(ms, t, k)
        if (!Number.isFinite(ms.pos[i]) || !Number.isFinite(ms.pos[i + 1]) || !Number.isFinite(ms.pos[i + 2])) {
            return false
        }
    }
    return true
}


//getStat, 可用三角形所用頂點之範圍盒: size為最大邊長(無可用三角形為0), am為各軸座標之最大絕對值; 只算一次
function getStat(ms) {
    if (ms.stat !== null) {
        return ms.stat
    }
    let lo = [Infinity, Infinity, Infinity]
    let hi = [-Infinity, -Infinity, -Infinity]
    for (let t = 0; t < ms.nt; t++) {
        if (!isTriValid(ms, t)) {
            continue
        }
        for (let k = 0; k < 3; k++) {
            let i = getVert(ms, t, k)
            for (let j = 0; j < 3; j++) {
                let x = ms.pos[i + j]
                if (x < lo[j]) {
                    lo[j] = x
                }
                if (x > hi[j]) {
                    hi[j] = x
                }
            }
        }
    }
    let size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0)
    let am = [0, 1, 2].map((j) => Math.max(Math.abs(lo[j]), Math.abs(hi[j])))
    ms.stat = { size, am }
    return ms.stat
}


//ulp32, 單精度浮點數於m處之間距
let ulp32 = (m) => m > 0 ? Math.pow(2, Math.floor(Math.log2(m)) - 23) : 0


//getTolMerge, 預設之三軸合點容許值
function getTolMerge(stat) {
    return stat.am.map((m) => Math.max(stat.size * RATIO_MERGE, RATIO_ULP * ulp32(m)))
}


//spread3, 將10位元整數之各位元間隔2位, 供組成Morton碼
function spread3(v) {
    v = (v | (v << 16)) & 0x030000FF
    v = (v | (v << 8)) & 0x0300F00F
    v = (v | (v << 4)) & 0x030C30C3
    return (v | (v << 2)) & 0x09249249
}


//buildBlocks, 將可用三角形依中心之Morton碼排序後每BLOCK個為一塊, 記各塊之範圍(取自切割所用之同一份座標)
function buildBlocks(ms) {
    let { pos, nt } = ms

    //cs, 各三角形中心之3倍; ids, 可用之三角形
    let cs = new Float64Array(nt * 3)
    let ids = new Uint32Array(nt)
    let n = 0
    let lo = [Infinity, Infinity, Infinity]
    let hi = [-Infinity, -Infinity, -Infinity]
    for (let t = 0; t < nt; t++) {
        if (!isTriValid(ms, t)) {
            continue
        }
        ids[n] = t
        n++
        for (let j = 0; j < 3; j++) {
            let c = pos[getVert(ms, t, 0) + j] + pos[getVert(ms, t, 1) + j] + pos[getVert(ms, t, 2) + j]
            cs[t * 3 + j] = c
            lo[j] = Math.min(lo[j], c)
            hi[j] = Math.max(hi[j], c)
        }
    }

    //keys, Morton碼
    let keys = new Uint32Array(nt)
    let f = [0, 1, 2].map((j) => hi[j] > lo[j] ? 1023 / (hi[j] - lo[j]) : 0)
    for (let i = 0; i < n; i++) {
        let t = ids[i]
        keys[t] = spread3((cs[t * 3] - lo[0]) * f[0]) | (spread3((cs[t * 3 + 1] - lo[1]) * f[1]) << 1) | (spread3((cs[t * 3 + 2] - lo[2]) * f[2]) << 2)
    }

    //基數排序, 每次10位元共3次
    let src = ids.subarray(0, n)
    let tar = new Uint32Array(n)
    for (let s = 0; s < 30; s += 10) {
        let cnt = new Uint32Array(1025)
        for (let i = 0; i < n; i++) {
            cnt[((keys[src[i]] >>> s) & 1023) + 1]++
        }
        for (let i = 0; i < 1024; i++) {
            cnt[i + 1] += cnt[i]
        }
        for (let i = 0; i < n; i++) {
            let d = (keys[src[i]] >>> s) & 1023
            tar[cnt[d]] = src[i]
            cnt[d]++
        }
        let tmp = src
        src = tar
        tar = tmp
    }

    //bs, 各塊之範圍[x0,y0,z0,x1,y1,z1]
    let nb = Math.ceil(n / BLOCK)
    let bs = new Float64Array(nb * 6)
    for (let b = 0; b < nb; b++) {
        bs.fill(Infinity, b * 6, b * 6 + 3)
        bs.fill(-Infinity, b * 6 + 3, b * 6 + 6)
        for (let i = b * BLOCK; i < Math.min(n, (b + 1) * BLOCK); i++) {
            for (let k = 0; k < 3; k++) {
                let p = getVert(ms, src[i], k)
                for (let j = 0; j < 3; j++) {
                    bs[b * 6 + j] = Math.min(bs[b * 6 + j], pos[p + j])
                    bs[b * 6 + 3 + j] = Math.max(bs[b * 6 + 3 + j], pos[p + j])
                }
            }
        }
    }

    ms.blocks = { ids: src, bs, nb }
}


//pickTris, 取「有頂點之距離不大於margin且有頂點之距離不小於-margin」之可用三角形, 即可能與平面相交者; 有分塊時只查範圍符合之塊, 所得集合與逐一檢查者相同(次序不同)
function pickTris(ms, pl, margin) {
    let { pos, nt, blocks } = ms
    let [ox, oy, oz] = pl.o
    let [nx, ny, nz] = pl.n
    let out = []

    let dist = (i) => (pos[i] - ox) * nx + (pos[i + 1] - oy) * ny + (pos[i + 2] - oz) * nz

    let test = (t) => {
        let d0 = dist(getVert(ms, t, 0))
        let d1 = dist(getVert(ms, t, 1))
        let d2 = dist(getVert(ms, t, 2))
        if (Math.min(d0, d1, d2) <= margin && Math.max(d0, d1, d2) >= -margin && isTriValid(ms, t)) {
            out.push(t)
        }
    }

    //逐一檢查
    if (blocks === null) {
        for (let t = 0; t < nt; t++) {
            test(t)
        }
        return out
    }

    //塊之距離範圍與頂點之距離以同一算式與次序計算, 捨入為單調, 故塊內頂點之距離必在其範圍內
    let { ids, bs, nb } = blocks
    for (let b = 0; b < nb; b++) {
        let x0 = (bs[b * 6] - ox) * nx
        let y0 = (bs[b * 6 + 1] - oy) * ny
        let z0 = (bs[b * 6 + 2] - oz) * nz
        let x1 = (bs[b * 6 + 3] - ox) * nx
        let y1 = (bs[b * 6 + 4] - oy) * ny
        let z1 = (bs[b * 6 + 5] - oz) * nz
        if (Math.min(x0, x1) + Math.min(y0, y1) + Math.min(z0, z1) > margin || Math.max(x0, x1) + Math.max(y0, y1) + Math.max(z0, z1) < -margin) {
            continue
        }
        for (let i = b * BLOCK; i < Math.min(ids.length, (b + 1) * BLOCK); i++) {
            test(ids[i])
        }
    }
    return out
}


//getCoords, 取三角形之頂點座標, 每個三角形9個數
function getCoords(ms, ts) {
    let r = new Float64Array(ts.length * 9)
    for (let i = 0; i < ts.length; i++) {
        for (let k = 0; k < 3; k++) {
            let p = getVert(ms, ts[i], k)
            for (let j = 0; j < 3; j++) {
                r[i * 9 + k * 3 + j] = ms.pos[p + j]
            }
        }
    }
    return r
}


//weldCoords, 以合點容許值合併三維頂點, 回傳合併後之座標; 先依座標排序再合併, 結果與三角形之次序無關
function weldCoords(cs, tolMerge, ext) {
    let n = cs.length / 3
    let ids = new Uint32Array(n)
    for (let i = 0; i < n; i++) {
        ids[i] = i
    }
    ids.sort((a, b) => cs[a * 3] - cs[b * 3] || cs[a * 3 + 1] - cs[b * 3 + 1] || cs[a * 3 + 2] - cs[b * 3 + 2])
    let mg = makePointMerger(tolMerge, ext, n)
    let r = new Float64Array(cs.length)
    for (let i of ids) {
        let j = mg.add(cs[i * 3], cs[i * 3 + 1], cs[i * 3 + 2])
        r[i * 3] = mg.xs[j]
        r[i * 3 + 1] = mg.ys[j]
        r[i * 3 + 2] = mg.zs[j]
    }
    return r
}


//getSegs, 逐一三角形與平面求交, 回傳各線段兩端之平面座標{ xs, ys }(第i段為第2i與2i+1個點)
//頂點距平面小於tolPlane視為在平面上並歸正側; 端點由距平面較近之頂點往較遠者內插(等距取中點), 只由該邊之兩頂點決定, 故共用同一邊之兩個三角形得到逐位相同之端點, 法向反轉亦同; 由較遠者起算時, 兩端至平面之距離懸殊者會因捨入而失去全部有效位數
//平面座標超出數字範圍者比照非有限頂點略過; 起訖次序由三角形繞向決定
function getSegs(cs, pl, tolPlane) {
    let { o, u, v, n } = pl
    let xs = []
    let ys = []
    let d = [0, 0, 0]
    let a = [0, 0, 0]
    let b = [0, 0, 0]
    for (let i = 0; i < cs.length; i += 9) {
        let isOk = true
        for (let k = 0; k < 3; k++) {
            let x = cs[i + k * 3] - o[0]
            let y = cs[i + k * 3 + 1] - o[1]
            let z = cs[i + k * 3 + 2] - o[2]
            d[k] = x * n[0] + y * n[1] + z * n[2]
            if (Math.abs(d[k]) < tolPlane) {
                d[k] = 0
            }
            a[k] = x * u[0] + y * u[1] + z * u[2]
            b[k] = x * v[0] + y * v[1] + z * v[2]
            isOk = isOk && Number.isFinite(d[k]) && Number.isFinite(a[k]) && Number.isFinite(b[k])
        }
        if (!isOk || ((d[0] >= 0) === (d[1] >= 0) && (d[1] >= 0) === (d[2] >= 0))) {
            continue
        }
        let x0 = 0
        let y0 = 0
        let x1 = 0
        let y1 = 0
        for (let k = 0; k < 3; k++) {
            let m = (k + 1) % 3
            if ((d[k] >= 0) === (d[m] >= 0)) {
                continue
            }
            let [p, q] = Math.abs(d[k]) < Math.abs(d[m]) ? [k, m] : [m, k] //p為較近者, q為較遠者
            let isMid = d[p] === -d[q]
            let w = d[p] / (d[p] - d[q])
            let x = isMid ? (a[p] + a[q]) / 2 : a[p] + (a[q] - a[p]) * w
            let y = isMid ? (b[p] + b[q]) / 2 : b[p] + (b[q] - b[p]) * w
            if (d[k] >= 0) {
                x1 = x
                y1 = y
            }
            else {
                x0 = x
                y0 = y
            }
        }
        if (Number.isFinite(x0) && Number.isFinite(x1) && Number.isFinite(y0) && Number.isFinite(y1)) {
            xs.push(x0, x1)
            ys.push(y0, y1)
        }
    }
    return { xs, ys }
}


export { makeMeshState, getStat, getTolMerge, buildBlocks, pickTris, getCoords, weldCoords, getSegs }
