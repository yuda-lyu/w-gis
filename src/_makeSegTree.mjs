import { orient } from './_planarKit.mjs'


//LEAF, 葉節點至多之線段數
let LEAF = 8

//SLACK, 判定相離時之相對餘裕, 使恰接觸者不因捨入而漏列
let SLACK = 1e-12


//SCAN, 分割至多走訪之量(相對於個數), 逾此者改用排序; 一般情形約3.4倍
let SCAN = 8


//selectNth, 就地重排ids之[lo,hi], 使第k個為依各線段之第c個端點座標排序後之第k個(Hoare分割, 迴圈式)
//分割值取中間一個, 座標之排列使其每次皆近於最大或最小時(例如兩段遞增者前後相接)走訪量為個數之平方, 故逾量即改用排序
function selectNth(ids, cs, c, lo, hi, k) {
    let left = (hi - lo + 1) * SCAN
    while (lo < hi) {
        left -= hi - lo + 1
        if (left < 0) {
            ids.subarray(lo, hi + 1).sort((a, b) => cs[a * 4 + c] - cs[b * 4 + c] || a - b)
            return
        }
        let p = cs[ids[(lo + hi) >> 1] * 4 + c]
        let i = lo
        let j = hi
        while (i <= j) {
            while (cs[ids[i] * 4 + c] < p) {
                i++
            }
            while (cs[ids[j] * 4 + c] > p) {
                j--
            }
            if (i <= j) {
                let t = ids[i]
                ids[i] = ids[j]
                ids[j] = t
                i++
                j--
            }
        }
        if (k <= j) {
            hi = j
        }
        else if (k >= i) {
            lo = i
        }
        else {
            return
        }
    }
}


//isBeyond, 起點盒與終點盒(nb自第o個起之8個數)於方向(nx,ny)上是否全部在點(x,y)之後方且相距大於t
function isBeyond(nb, o, x, y, nx, ny, t) {
    let ix = nx > 0 ? 2 : 0
    let iy = ny > 0 ? 3 : 1
    return (nb[o + ix] - x) * nx + (nb[o + iy] - y) * ny < -t && (nb[o + 4 + ix] - x) * nx + (nb[o + 4 + iy] - y) * ny < -t
}


/**
 * 建立線段樹(套件內部使用, 不公開): 供查找落在線段上之點、相交之線段、射線跨過之線段、包住某點之輪廓共用
 *
 * 各線段以兩端點之4個座標依中位數二分, 層數為log2(n), 建立O(n log n). 節點記起點與終點各自之範圍盒, 其範圍為兩盒之凸包, 故細長而不與軸平行之線段(斜向之柵片、放射狀之細片)亦貼合; 若只記各線段之範圍盒, 此類線段之盒彼此重疊, 查找退化為兩兩比對.
 * 建立與查找皆以堆疊進行, 不遞迴
 *
 * @param {Float64Array} vs 輸入各線段之端點, 每線段4個數[ax,ay,bx,by], 兩端點相同者即為點
 * @param {Float64Array} [rs=null] 輸入各線段之半寬, 只供findLast使用, 未給代表皆為0
 * @param {Boolean} [isRay=false] 輸入是否只供countRight使用: 二分時以相對於全體之寬度選座標, 使起訖高度不同之線段分開而能整個節點加總. 以絕對寬度選者, 範圍寬而扁時幾乎只依x二分, 高度不同者混在同一節點而須逐一檢查; 查找鄰近則以絕對寬度為佳
 * @returns {Object} 回傳物件{ query, findLast, countRight }
 *
 * query(ax,ay,bx,by,tu,tv,isSkip,out)把「與線段a-b向兩軸各外擴tu、tv者」相交之線段編號寫入陣列out(先清空)並回傳out, 只會多列不會漏列; isSkip為true時不列與線段a-b共用端點者
 *
 * findLast(x,y,lim,test)回傳編號小於lim且使test(編號)成立之線段中編號最大者, 無則-1; 只對半寬範圍含該點之線段呼叫test
 *
 * countRight(x,y)回傳自該點向+x之射線跨過之線段數; 整個節點皆在該點右側且皆跨過者直接加總, 不逐一列舉
 */
function makeSegTree(vs, rs = null, isRay = false) {
    let n = vs.length / 4

    //cs, 各線段之起點與終點; 以x較小者(相同時取y較小者)為起點, 使走向相近之線段起點相近、終點亦相近
    let ids = new Uint32Array(n)
    let cs = new Float64Array(n * 4)
    for (let i = 0; i < n; i++) {
        let o = i * 4
        let isSwap = vs[o] > vs[o + 2] || (vs[o] === vs[o + 2] && vs[o + 1] > vs[o + 3])
        let a = isSwap ? o + 2 : o
        let b = isSwap ? o : o + 2
        ids[i] = i
        cs[o] = vs[a]
        cs[o + 1] = vs[a + 1]
        cs[o + 2] = vs[b]
        cs[o + 3] = vs[b + 1]
    }

    //節點: nb為起點盒與終點盒各4個數[x0,y0,x1,y1], nr為半寬之最大值, ns與ne為ids之起訖(不含訖), nc為左子節點編號(0為葉, 右子節點為其次一號), na與nz為所含線段編號之最小與最大
    let nb = []
    let nr = []
    let ns = [0]
    let ne = [n]
    let nc = [0]
    let na = []
    let nz = []
    let us = null //us, 全體(第一個節點)之4個寬度, isRay為true時以此為單位比較各節點之寬度
    for (let k = 0; k < ns.length; k++) {
        let [ax0, ay0, ax1, ay1, bx0, by0, bx1, by1] = [Infinity, Infinity, -Infinity, -Infinity, Infinity, Infinity, -Infinity, -Infinity]
        let r = 0
        let a = n
        let z = -1
        for (let i = ns[k]; i < ne[k]; i++) {
            let j = ids[i]
            let o = j * 4
            ax0 = Math.min(ax0, cs[o])
            ay0 = Math.min(ay0, cs[o + 1])
            ax1 = Math.max(ax1, cs[o])
            ay1 = Math.max(ay1, cs[o + 1])
            bx0 = Math.min(bx0, cs[o + 2])
            by0 = Math.min(by0, cs[o + 3])
            bx1 = Math.max(bx1, cs[o + 2])
            by1 = Math.max(by1, cs[o + 3])
            r = rs === null ? 0 : Math.max(r, rs[j])
            a = Math.min(a, j)
            z = Math.max(z, j)
        }
        nb.push(ax0, ay0, ax1, ay1, bx0, by0, bx1, by1)
        nr.push(r)
        na.push(a)
        nz.push(z)
        if (ne[k] - ns[k] > LEAF) {

            //依兩端點之4個座標中分布最廣者二分
            let ws = [ax1 - ax0, ay1 - ay0, bx1 - bx0, by1 - by0]
            if (isRay) {
                us = us || ws.map((w) => w > 0 && w < Infinity ? w : 1)
                ws = ws.map((w, c) => w / us[c])
            }
            let mid = (ns[k] + ne[k]) >> 1
            selectNth(ids, cs, ws.indexOf(Math.max(...ws)), ns[k], ne[k] - 1, mid)
            nc[k] = ns.length
            ns.push(ns[k], mid)
            ne.push(mid, ne[k])
            nc.push(0, 0)
        }
    }

    let stack = []

    function query(ax, ay, bx, by, tu, tv, isSkip, out) {
        let x0 = Math.min(ax, bx) - tu
        let x1 = Math.max(ax, bx) + tu
        let y0 = Math.min(ay, by) - tv
        let y1 = Math.max(ay, by) + tv
        let dx = bx - ax
        let dy = by - ay
        let td = tu * Math.abs(dy) + tv * Math.abs(dx)
        out.length = 0
        stack.length = 0
        stack.push(0)
        while (stack.length > 0) {
            let k = stack.pop()
            let o = k * 8

            //兩座標軸
            let ny0 = Math.min(nb[o + 1], nb[o + 5])
            let ny1 = Math.max(nb[o + 3], nb[o + 7])
            if (nb[o] > x1 || nb[o + 6] < x0 || ny0 > y1 || ny1 < y0) {
                continue
            }

            //起點盒或終點盒縮為線段a-b之一端點時, 所含線段皆與其共用端點
            if (isSkip) {
                let isA = nb[o] === nb[o + 2] && nb[o + 1] === nb[o + 3] && ((nb[o] === ax && nb[o + 1] === ay) || (nb[o] === bx && nb[o + 1] === by))
                let isB = nb[o + 4] === nb[o + 6] && nb[o + 5] === nb[o + 7] && ((nb[o + 4] === ax && nb[o + 5] === ay) || (nb[o + 4] === bx && nb[o + 5] === by))
                if (isA || isB) {
                    continue
                }
            }

            //mx, my, 判定所用各座標差之上限, 供估計捨入
            let mx = Math.max(nb[o + 6] - x0, x1 - nb[o])
            let my = Math.max(ny1 - y0, y1 - ny0)

            //線段a-b之法向
            let t = td + (mx * Math.abs(dy) + my * Math.abs(dx)) * SLACK
            if (isBeyond(nb, o, ax, ay, dy, -dx, t) || isBeyond(nb, o, ax, ay, -dy, dx, t)) {
                continue
            }

            //節點走向之法向: 節點須與a、b皆相離且在同一側
            let nx = nb[o + 5] + nb[o + 7] - nb[o + 1] - nb[o + 3]
            let ny = nb[o] + nb[o + 2] - nb[o + 4] - nb[o + 6]
            t = tu * Math.abs(nx) + tv * Math.abs(ny) + (mx * Math.abs(nx) + my * Math.abs(ny)) * SLACK
            let isAhead = dx * nx + dy * ny > 0
            if (isBeyond(nb, o, isAhead ? ax : bx, isAhead ? ay : by, nx, ny, t) || isBeyond(nb, o, isAhead ? bx : ax, isAhead ? by : ay, -nx, -ny, t)) {
                continue
            }

            if (nc[k] > 0) {
                stack.push(nc[k] + 1, nc[k])
                continue
            }
            for (let i = ns[k]; i < ne[k]; i++) {
                let j = ids[i]
                let p = j * 4
                let cx = cs[p]
                let cy = cs[p + 1]
                let ex = cs[p + 2]
                let ey = cs[p + 3]
                if (cx > x1 || ex < x0 || Math.min(cy, ey) > y1 || Math.max(cy, ey) < y0) {
                    continue
                }
                if (isSkip && ((cx === ax && cy === ay) || (cx === bx && cy === by) || (ex === ax && ey === ay) || (ex === bx && ey === by))) {
                    continue
                }

                //所列線段之兩端在線段a-b之同側, 或反之
                let e = SLACK * (mx * Math.abs(dy) + my * Math.abs(dx)) + td
                let s1 = (cx - ax) * dy - (cy - ay) * dx
                let s2 = (ex - ax) * dy - (ey - ay) * dx
                if ((s1 > e && s2 > e) || (s1 < -e && s2 < -e)) {
                    continue
                }
                let fx = ex - cx
                let fy = ey - cy
                e = SLACK * (mx * Math.abs(fy) + my * Math.abs(fx)) + tu * Math.abs(fy) + tv * Math.abs(fx)
                s1 = (ax - cx) * fy - (ay - cy) * fx
                s2 = (bx - cx) * fy - (by - cy) * fx
                if ((s1 > e && s2 > e) || (s1 < -e && s2 < -e)) {
                    continue
                }
                out.push(j)
            }
        }
        return out
    }

    //isWithin, 點是否在第j條線段之半寬範圍內
    let isWithin = (j, x, y) => {
        let p = j * 4
        let w = rs === null ? 0 : rs[j]
        let y0 = Math.min(cs[p + 1], cs[p + 3])
        let y1 = Math.max(cs[p + 1], cs[p + 3])
        if (cs[p] - w > x || cs[p + 2] + w < x || y0 - w > y || y1 + w < y) {
            return false
        }
        let fx = cs[p + 2] - cs[p]
        let fy = cs[p + 3] - cs[p + 1]
        return Math.abs((x - cs[p]) * fy - (y - cs[p + 1]) * fx) <= (w + (fx + y1 - y0 + w) * SLACK) * Math.hypot(fx, fy)
    }

    function findLast(x, y, lim, test) {
        let r = -1
        stack.length = 0
        stack.push(0)
        while (stack.length > 0) {
            let k = stack.pop()
            let o = k * 8
            let w = nr[k]
            let y0 = Math.min(nb[o + 1], nb[o + 5])
            let y1 = Math.max(nb[o + 3], nb[o + 7])
            if (nz[k] <= r || na[k] >= lim || nb[o] - w > x || nb[o + 6] + w < x || y0 - w > y || y1 + w < y) {
                continue
            }

            //節點走向之法向
            let nx = nb[o + 5] + nb[o + 7] - nb[o + 1] - nb[o + 3]
            let ny = nb[o] + nb[o + 2] - nb[o + 4] - nb[o + 6]
            let t = (w + (nb[o + 6] - nb[o] + y1 - y0 + w) * SLACK) * Math.hypot(nx, ny)
            if (isBeyond(nb, o, x, y, nx, ny, t) || isBeyond(nb, o, x, y, -nx, -ny, t)) {
                continue
            }
            if (nc[k] > 0) {
                //編號較大者後放入而先查, 使其餘節點多可略過
                let c = nz[nc[k]] > nz[nc[k] + 1] ? 1 : 0
                stack.push(nc[k] + c, nc[k] + 1 - c)
                continue
            }
            for (let i = ns[k]; i < ne[k]; i++) {
                let j = ids[i]
                if (j > r && j < lim && isWithin(j, x, y) && test(j)) {
                    r = j
                }
            }
        }
        return r
    }

    function countRight(x, y) {
        let r = 0
        stack.length = 0
        stack.push(0)
        while (stack.length > 0) {
            let k = stack.pop()
            let o = k * 8
            let y0 = Math.min(nb[o + 1], nb[o + 5])
            let y1 = Math.max(nb[o + 3], nb[o + 7])
            if (nb[o + 6] < x || y0 > y || y1 <= y) {
                continue
            }

            //節點內之線段皆跨過該點之高度時, 由該點在節點走向之哪一側決定全部計入或全部不計
            let s = nb[o + 3] <= y && nb[o + 5] > y ? 1 : nb[o + 7] <= y && nb[o + 1] > y ? -1 : 0
            if (s !== 0) {
                let nx = (nb[o + 5] + nb[o + 7] - nb[o + 1] - nb[o + 3]) * s
                let ny = (nb[o] + nb[o + 2] - nb[o + 4] - nb[o + 6]) * s
                let t = (Math.max(Math.abs(nb[o] - x), Math.abs(nb[o + 6] - x)) * Math.abs(nx) + (y1 - y0) * Math.abs(ny)) * SLACK
                if (isBeyond(nb, o, x, y, -nx, -ny, t)) {
                    r += ne[k] - ns[k]
                    continue
                }
                if (isBeyond(nb, o, x, y, nx, ny, t)) {
                    continue
                }
            }
            if (nc[k] > 0) {
                stack.push(nc[k] + 1, nc[k])
                continue
            }
            for (let i = ns[k]; i < ne[k]; i++) {
                let p = ids[i] * 4
                if ((vs[p + 1] > y) !== (vs[p + 3] > y) && (orient(vs[p], vs[p + 1], vs[p + 2], vs[p + 3], x, y) > 0) === (vs[p + 3] > vs[p + 1])) {
                    r++
                }
            }
        }
        return r
    }

    return { query, findLast, countRight }
}


export default makeSegTree
