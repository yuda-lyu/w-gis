//calcMeshSection與buildCalcMeshSection測試共用之網格產生器與獨立參考解
//網格一律為每9個數一個三角形之一般陣列(soup), 面方向向外; 參考解皆不使用被測函數


//makeRnd, 固定種子之亂數產生器(mulberry32)
export function makeRnd(seed) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6D2B79F5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}


//toTris, fromTris, soup與三角形陣列互轉
export function toTris(s) {
    let r = []
    for (let i = 0; i < s.length; i += 9) {
        r.push(s.slice(i, i + 9))
    }
    return r
}
export let fromTris = (ts) => ts.flatMap((t) => t)


//concat, 合併多個soup
export let concat = (...ss) => {
    let r = []
    for (let s of ss) {
        for (let x of s) {
            r.push(x)
        }
    }
    return r
}


//flip, 面方向反轉
export let flip = (s) => fromTris(toTris(s).map((t) => [...t.slice(3, 6), ...t.slice(0, 3), ...t.slice(6, 9)]))


//mess, 各三角形之面方向隨機
export let mess = (s, rnd) => fromTris(toTris(s).map((t) => rnd() < 0.5 ? flip(t) : t))


//shuffle, 三角形順序與各三角形之起始頂點隨機
export function shuffle(s, rnd) {
    let ts = toTris(s)
    for (let i = ts.length - 1; i > 0; i--) {
        let j = Math.floor(rnd() * (i + 1))
        let t = ts[i]
        ts[i] = ts[j]
        ts[j] = t
    }
    return fromTris(ts.map((t) => {
        let k = Math.floor(rnd() * 3) * 3
        return [...t.slice(k), ...t.slice(0, k)]
    }))
}


//grid, 由f(i,j)之點格產生三角形, i為0至ni, j為0至nj; 面方向為(沿i)與(沿j)之外積
export function grid(ni, nj, f) {
    let r = []
    for (let i = 0; i < ni; i++) {
        for (let j = 0; j < nj; j++) {
            let [a, b, c, d] = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)]
            r.push(...a, ...b, ...c, ...a, ...c, ...d)
        }
    }
    return r
}


//box, 長方體, 各軸切nx、ny、nz段; 各面之點以同一算式產生, 相鄰面之共用點逐位相同
export function box(x0, x1, y0, y1, z0, z1, nx = 1, ny = 1, nz = 1) {
    let x = (i) => i === nx ? x1 : x0 + (x1 - x0) * i / nx
    let y = (i) => i === ny ? y1 : y0 + (y1 - y0) * i / ny
    let z = (i) => i === nz ? z1 : z0 + (z1 - z0) * i / nz
    return concat(
        grid(ny, nz, (i, j) => [x1, y(i), z(j)]),
        grid(nz, ny, (i, j) => [x0, y(j), z(i)]),
        grid(nz, nx, (i, j) => [x(j), y1, z(i)]),
        grid(nx, nz, (i, j) => [x(i), y0, z(j)]),
        grid(nx, ny, (i, j) => [x(i), y(j), z1]),
        grid(ny, nx, (i, j) => [x(j), y(i), z0]),
    )
}


//prism, 以y-z平面之多邊形ps(首尾不重複)沿x由x0至x1之側面, 不含兩端; ps逆時針時面方向向外
export let prism = (ps, x0 = 0, x1 = 1) => grid(ps.length, 1, (i, j) => [j === 0 ? x0 : x1, ...ps[i % ps.length]])


//openWalls, 1×(n+1)之長方形內n片隔板, 各成一條橫跨左右之開放線且全部連在一起: 填滿面積n+1, 開放線n條
export let openWalls = (n) => concat(
    prism([[0, 0], [1, 0], [1, n + 1], [0, n + 1]]),
    Array.from({ length: n }, (_, k) => grid(1, 1, (i, j) => [j, i, k + 1])).flat(),
)


//holeChain, (2n+3)×5之長方形內n個同向之3×2長方形, 各只與前後相鄰者相交(重疊1×1), 整群為一個孔洞: 填滿面積5n+14
export let holeChain = (n) => concat(
    prism([[-1, -1], [2 * n + 2, -1], [2 * n + 2, 4], [-1, 4]]),
    Array.from({ length: n }, (_, k) => {
        let [y, z] = [k * 2, k % 2]
        return prism([[y, z], [y + 3, z], [y + 3, z + 2], [y, z + 2]])
    }).flat(),
)


//crossHoles, (2n+1)×10之長方形, 上緣被n個同向之0.6×2長方形穿過(各自成塊), 內有n個0.5×1孔洞: n+1塊, 各塊面積之和20.7n+10
export let crossHoles = (n) => concat(
    prism([[0, 0], [2 * n + 1, 0], [2 * n + 1, 10], [0, 10]]),
    Array.from({ length: n }, (_, k) => {
        let y = k * 2 + 1
        return [
            ...prism([[y, 9], [y + 0.6, 9], [y + 0.6, 11], [y, 11]]),
            ...flip(prism([[y, 4], [y + 0.5, 4], [y + 0.5, 5], [y, 5]])),
        ]
    }).flat(),
)


//combHoles, 底座(2n-1)×1上n個高約10之齒, 齒頂與齒間皆略斜, 各齒內一個0.5×1孔洞: 一塊n個孔洞, 填滿面積11.8n-1.15. 自孔洞向右之射線跨過其右之全部齒邊, 而齒頂與齒間之邊夾雜其間
export let combHoles = (n) => concat(
    prism([[0, -1], [2 * n - 1, -1], ...Array.from({ length: n }, (_, i) => {
        let y = (n - 1 - i) * 2
        return [[y + 1, 10], [y, 10.3], ...(y === 0 ? [] : [[y, 0], [y - 1, 0.3]])]
    }).flat()]),
    Array.from({ length: n }, (_, k) => {
        let y = k * 2 + 0.25
        return flip(prism([[y, 4], [y + 0.5, 4], [y + 0.5, 5], [y, 5]]))
    }).flat(),
)


//tube, 環狀曲面: f(i,j)之i為0至n-1(環向), j為0至m-1(截面), 皆首尾相接
export let tube = (n, m, f) => {
    let ps = []
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < m; j++) {
            ps.push(f(i, j))
        }
    }
    return grid(n, m, (i, j) => ps[(i % n) * m + j % m])
}


//torus, 環面, 環半徑R, 管半徑r, 以z為軸
export let torus = (R, r, n, m) => tube(n, m, (i, j) => {
    let a = Math.PI * 2 * i / n
    let b = Math.PI * 2 * j / m
    return [(R + r * Math.cos(b)) * Math.cos(a), (R + r * Math.cos(b)) * Math.sin(a), r * Math.sin(b)]
})


//knot, (2,3)環面結, 管半徑r
export function knot(R, r, n, m) {
    let c = (i) => {
        let a = Math.PI * 4 * i / n
        let k = R * (2 + Math.cos(a * 1.5)) / 2
        return [k * Math.cos(a), k * Math.sin(a), R * Math.sin(a * 1.5) / 2]
    }
    return tube(n, m, (i, j) => {
        let p = c(i)
        let q = c(i + 0.01)
        let t = unit(q.map((x, k) => x - p[k]))
        let b = unit(cross(t, q.map((x, k) => x + p[k])))
        let e = cross(b, t)
        let a = Math.PI * 2 * j / m
        return p.map((x, k) => x + r * (Math.cos(a) * e[k] - Math.sin(a) * b[k]))
    })
}


//cylinder, 圓柱, 半徑r, 以z為軸由z0至z1, n邊
export function cylinder(r, z0, z1, n, nz = 1) {
    let ps = []
    for (let i = 0; i < n; i++) {
        let a = Math.PI * 2 * i / n
        ps.push([r * Math.cos(a), r * Math.sin(a)])
    }
    let z = (j) => j === nz ? z1 : z0 + (z1 - z0) * j / nz
    let side = grid(n, nz, (i, j) => [...ps[i % n], z(j)])
    let caps = []
    for (let i = 0; i < n; i++) {
        let [a, b] = [ps[i], ps[(i + 1) % n]]
        caps.push(0, 0, z1, ...a, z1, ...b, z1, 0, 0, z0, ...b, z0, ...a, z0)
    }
    return concat(side, caps)
}


//sphere, 球, 半徑r, 經向n段, 緯向m段
export function sphere(r, n, m) {
    let ps = []
    for (let j = 0; j <= m; j++) {
        for (let i = 0; i < n; i++) {
            let a = Math.PI * 2 * i / n
            let b = Math.PI * j / m
            let s = j === 0 || j === m ? 0 : Math.sin(b)
            ps.push([r * s * Math.cos(a), r * s * Math.sin(a), -r * Math.cos(b)])
        }
    }
    let q = grid(n, m, (i, j) => ps[j * n + i % n])
    return fromTris(toTris(q).filter((t) => dist(t, 0, 3) > 0 && dist(t, 3, 6) > 0 && dist(t, 6, 0) > 0))
}
let dist = (t, i, j) => Math.hypot(t[i] - t[j], t[i + 1] - t[j + 1], t[i + 2] - t[j + 2])


export let dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export let cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export let unit = (a) => a.map((x) => x / Math.sqrt(dot(a, a)))


//makeRot, 依序繞x、y、z軸旋轉之矩陣(列向量之陣列)
export function makeRot(a, b, c) {
    let [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)]
    return [
        [cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
        [sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
        [-sb, cb * sa, cb * ca],
    ]
}


//move, 旋轉後平移
export function move(s, m, t = [0, 0, 0]) {
    let r = new Array(s.length)
    for (let i = 0; i < s.length; i += 3) {
        let p = [s[i], s[i + 1], s[i + 2]]
        for (let k = 0; k < 3; k++) {
            r[i + k] = dot(m[k], p) + t[k]
        }
    }
    return r
}


//toIndexed, 逐位相同之頂點合併為索引網格
export function toIndexed(s) {
    let kp = new Map()
    let positions = []
    let indices = []
    for (let i = 0; i < s.length; i += 3) {
        let k = `${s[i]},${s[i + 1]},${s[i + 2]}`
        if (!kp.has(k)) {
            kp.set(k, kp.size)
            positions.push(s[i], s[i + 1], s[i + 2])
        }
        indices.push(kp.get(k))
    }
    return { positions, indices }
}


//getSignedArea, 環之有號面積, 逆時針為正
export function getSignedArea(ring) {
    let r = 0
    for (let i = 0; i + 1 < ring.length; i++) {
        r += (ring[i][0] - ring[0][0]) * (ring[i + 1][1] - ring[0][1]) - (ring[i + 1][0] - ring[0][0]) * (ring[i][1] - ring[0][1])
    }
    return r / 2
}


//getArea, 各塊面積和(外環減內環), 塊與塊重疊者重複計
export let getArea = (pgs) => pgs.reduce((s, pg) => s + pg.reduce((t, ring, i) => t + Math.abs(getSignedArea(ring)) * (i === 0 ? 1 : -1), 0), 0)


//getPerimeter, 各環周長和
export let getPerimeter = (pgs) => pgs.flat().reduce((s, ring) => s + ring.reduce((t, p, i) => i === 0 ? 0 : t + Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]), 0), 0)


//isInRing, 點是否在環內(射線)
export function isInRing(ring, x, y) {
    let r = false
    for (let i = 0; i + 1 < ring.length; i++) {
        let [ax, ay] = ring[i]
        let [bx, by] = ring[i + 1]
        if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) {
            r = !r
        }
    }
    return r
}


//isCovered, 點是否被任一塊覆蓋(在外環內且不在該塊之內環內)
export let isCovered = (pgs, x, y) => pgs.some((pg) => isInRing(pg[0], x, y) && !pg.slice(1).some((ring) => isInRing(ring, x, y)))


//getCover, 邊皆平行於座標軸之切面之覆蓋面積: 以全部頂點座標分格, 逐格以格心判定後加總, 無取樣誤差
export function getCover(pgs) {
    let uniq = (k) => {
        let vs = pgs.flat(2).map((p) => p[k]).sort((a, b) => a - b)
        return vs.filter((v, i) => i === 0 || v - vs[i - 1] > 1e-9)
    }
    let us = uniq(0)
    let vs = uniq(1)
    let r = 0
    for (let i = 0; i + 1 < us.length; i++) {
        for (let j = 0; j + 1 < vs.length; j++) {
            if (isCovered(pgs, (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) {
                r += (us[i + 1] - us[i]) * (vs[j + 1] - vs[j])
            }
        }
    }
    return r
}


//getAxes, 由法向n與平面內之軸u求v
export let getAxes = (n, u) => ({ n: unit(n), u: unit(u), v: cross(unit(n), unit(u)) })


//getRefSegs, 參考解: 逐一三角形求交線[x0,y0,x1,y1]
export function getRefSegs(s, { origin, normal, u }) {
    let ax = getAxes(normal, u)
    let r = []
    for (let i = 0; i < s.length; i += 9) {
        let q = [0, 3, 6].map((k) => {
            let p = [s[i + k] - origin[0], s[i + k + 1] - origin[1], s[i + k + 2] - origin[2]]
            return [dot(p, ax.u), dot(p, ax.v), dot(p, ax.n)]
        })
        let ps = { in: null, out: null }
        for (let k = 0; k < 3; k++) {
            let [a, b] = [q[k], q[(k + 1) % 3]]
            if ((a[2] >= 0) !== (b[2] >= 0)) {
                let [da, db] = [Math.abs(a[2]), Math.abs(b[2])]
                ps[a[2] >= 0 ? 'out' : 'in'] = [(a[0] * db + b[0] * da) / (da + db), (a[1] * db + b[1] * da) / (da + db)]
            }
        }
        if (ps.in !== null) {
            r.push([...ps.in, ...ps.out])
        }
    }
    return r
}


//getRefArea, 參考解: 交線直接以格林公式累加有號面積, 不連接線段亦不辨識輪廓; 只適用於方向一致且不穿插之封閉網格
export let getRefArea = (s, plane) => Math.abs(getRefSegs(s, plane).reduce((r, [x0, y0, x1, y1]) => r + (x1 - x0) * (y1 + y0) / 2, 0))


//isInSegs, 參考解: 點是否在單一封閉網格之切面內, 以射線跨過交線之次數判定, 與面方向無關
export function isInSegs(segs, x, y) {
    let r = false
    for (let [ax, ay, bx, by] of segs) {
        if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) {
            r = !r
        }
    }
    return r
}


//getConvexArea, 解析解: 凸體(各面為{ p, n }, n向外)被平面切割之面積, 以平面上之大正方形逐一裁去各面外側
export function getConvexArea(faces, { origin, normal, u }, size) {
    let ax = getAxes(normal, u)
    let ps = [[-size, -size], [size, -size], [size, size], [-size, size]]
    for (let { p, n } of faces) {
        let d = ([a, b]) => dot(origin.map((x, k) => x + a * ax.u[k] + b * ax.v[k] - p[k]), n)
        let qs = []
        ps.forEach((a, i) => {
            let b = ps[(i + 1) % ps.length]
            let [da, db] = [d(a), d(b)]
            if (da <= 0) {
                qs.push(a)
            }
            if ((da <= 0) !== (db <= 0)) {
                qs.push([(a[0] * db - b[0] * da) / (db - da), (a[1] * db - b[1] * da) / (db - da)])
            }
        })
        ps = qs
    }
    return ps.length === 0 ? 0 : Math.abs(getSignedArea([...ps, ps[0]]))
}


//makeGridPolygon, 整數格上之簡單多邊形(首尾不重複): 三角形、長方形、L形、凹字形、箭形之一, 經隨機之整數線性變換與平移, 座標之位移至多size
export function makeGridPolygon(rnd, size) {
    let ps = [
        [[0, 0], [1, 0], [0, 1]],
        [[0, 0], [2, 0], [2, 1], [0, 1]],
        [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]],
        [[0, 0], [3, 0], [3, 2], [2, 2], [2, 1], [1, 1], [1, 2], [0, 2]],
        [[0, 0], [2, 1], [0, 2], [1, 1]],
    ][Math.floor(rnd() * 5)]
    for (;;) {
        let [a, b, c, d] = Array.from({ length: 4 }, () => Math.floor(rnd() * 5) - 2)
        let [x, y] = [Math.floor(rnd() * size), Math.floor(rnd() * size)]
        if (a * d - b * c !== 0) {
            return ps.map(([u, v]) => [a * u + b * v + x, c * u + d * v + y])
        }
    }
}


//getRelation, 參考解: 兩個簡單多邊形(首尾不重複或首尾同點皆可)之關係, 'out'為互不重疊, 'in'為b在a內, 'has'為a在b內, 'cross'為互相穿過, 'same'為相同; 只接觸於頂點或共邊者仍為'out'、'in'或'has'
//以BigInt有理數精確計算, 無捨入: 將一方之各邊於與另一方之交點處切開, 逐段以中點判定在另一方之內、外或邊上
export function getRelation(a, b) {
    let isEq = (p, q) => p[0] === q[0] && p[1] === q[1]
    let [ps, qs] = [a, b].map((ring) => isEq(ring[0], ring[ring.length - 1]) ? ring.slice(0, -1) : ring)

    //全部座標乘以同一個2之次方而為整數
    let k = 1
    while (![...ps, ...qs].flat().every((x) => Number.isInteger(x * k))) {
        k *= 2
    }
    let [as, bs] = [ps, qs].map((vs) => vs.map((p) => p.map((x) => BigInt(x * k))))
    let toEdges = (vs) => vs.map((p, i) => [p, vs[(i + 1) % vs.length]])

    //getPos, 點(x/w,y/w)在多邊形之內(1)、外(2)或邊上(0)
    let getPos = (es, x, y, w) => {
        let r = 2
        for (let [[ax, ay], [bx, by]] of es) {
            let s = (bx - ax) * (y - ay * w) - (by - ay) * (x - ax * w)
            let isIn = (c, d, v) => (c * w <= v && v <= d * w) || (d * w <= v && v <= c * w)
            if (s === 0n && isIn(ax, bx, x) && isIn(ay, by, y)) {
                return 0
            }
            if ((ay * w > y) !== (by * w > y) && (s > 0n) === (by > ay)) {
                r = 3 - r
            }
        }
        return r
    }

    //getFlags, es之各段位於fs之內者記1, 之外者記2
    let getFlags = (es, fs) => {
        let r = 0
        for (let [[ax, ay], [bx, by]] of es) {
            let [ux, uy] = [bx - ax, by - ay]
            let ts = [[0n, 1n], [1n, 1n]]
            let add = (n, d) => {
                [n, d] = d < 0n ? [-n, -d] : [n, d]
                if (n > 0n && n < d) {
                    ts.push([n, d])
                }
            }
            for (let [[cx, cy], [dx, dy]] of fs) {
                let [vx, vy] = [dx - cx, dy - cy]
                let d = ux * vy - uy * vx
                if (d !== 0n) {
                    add((cx - ax) * vy - (cy - ay) * vx, d)
                }
                else {
                    add((cx - ax) * ux + (cy - ay) * uy, ux * ux + uy * uy)
                }
            }
            ts.sort((p, q) => {
                let s = p[0] * q[1] - q[0] * p[1]
                return s < 0n ? -1 : (s > 0n ? 1 : 0)
            })
            for (let i = 0; i + 1 < ts.length; i++) {
                let [[n0, d0], [n1, d1]] = [ts[i], ts[i + 1]]
                if (n0 * d1 !== n1 * d0) {
                    let w = 2n * d0 * d1
                    let n = n0 * d1 + n1 * d0
                    r |= getPos(fs, ax * w + ux * n, ay * w + uy * n, w)
                }
            }
        }
        return r
    }
    let [ea, eb] = [toEdges(as), toEdges(bs)]
    let r = { a: getFlags(ea, eb), b: getFlags(eb, ea) }
    let s = { '00': 'same', '21': 'in', '12': 'has', '22': 'out', '33': 'cross' }[`${r.a}${r.b}`]
    if (s === undefined) {
        throw new Error(`not simple polygons: ${JSON.stringify([a, b])}`)
    }
    return s
}
