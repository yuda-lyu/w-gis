import { makeUnion } from './_planarKit.mjs'
import meshSectionGraph from './_meshSectionGraph.mjs'
import meshSectionRegion from './_meshSectionRegion.mjs'
import meshSectionRelate from './_meshSectionRelate.mjs'


//本檔為套件內部使用(不公開): 將輪廓歸組成外框與其孔洞


//MAX_ROUND, 合併孔洞後重新歸組之輪數上限
let MAX_ROUND = 20

//MAX_DEPTH, 改派孔洞時連帶改派之層數上限
let MAX_DEPTH = 8


//sortLoops, 依面積由大到小排序; 面積相同者依原次序(由座標決定)
let sortLoops = (loops) => [...loops].sort((p, q) => Math.abs(q.area) - Math.abs(p.area))


//getClusters, 三角形方向相同且互相穿插(相交)之輪廓為一群, 回傳各輪廓所屬之群
//群之mates為其成員, hits為與成員相交之全部輪廓, opps為其中方向相反者(空腔之邊界), isCut為是否穿過空腔(null為尚未判定), isMerged為是否已列入合併
function getClusters(loops, crosses) {
    let un = makeUnion(loops.length)
    crosses.forEach((js, i) => {
        for (let j of js) {
            if (loops[i].dir !== 0 && loops[i].dir === loops[j].dir) {
                un.join(i, j)
            }
        }
    })
    let kp = new Map()
    return loops.map((l, i) => {
        let k = un.find(i)
        if (!kp.has(k)) {
            kp.set(k, { mates: [], hits: new Set(), opps: new Set(), isCut: null, isMerged: false })
        }
        let c = kp.get(k)
        c.mates.push(i)
        for (let j of crosses[i]) {
            c.hits.add(j)
            if (l.dir * loops[j].dir === -1) {
                c.opps.add(j)
            }
        }
        return c
    })
}


//assign, 由大到小決定各輪廓為外框(owner為-1)或何者之孔洞(owner為該外框之編號); 彼此相交而須先取聯集之孔洞列入merges; isLimited為是否有孔洞因達層數上限而未能改派
function assign(loops, { crosses, nears, mores }, depthMax) {
    let owner = loops.map(() => -1)
    let merges = []
    let isLimited = false
    let clusters = getClusters(loops, crosses)

    //getSolids, 包住第i個輪廓且使其落在實體內之外框(即不在該外框之孔洞內), 由小到大
    //solids為處理各輪廓當下之結果, 由最近之外圍輪廓者推得; 有孔洞改派過(isMoved), 或另有與最近者相交之外圍輪廓時, 改為逐一取得全部外圍輪廓重算
    let solids = []
    let isMoved = false
    let getSolids = (i) => {
        let j = nears[i]
        if (j < 0) {
            return []
        }
        if (!isMoved && mores[i].length === 0) {
            return owner[j] === -1 ? [j, ...solids[j]] : solids[j].filter((f) => f !== owner[j])
        }
        let js = []
        for (let k = i; nears[k] >= 0; k = nears[k]) {
            js.push(nears[k])
            for (let j of mores[k]) {
                js.push(j)
            }
        }
        let holes = new Set(js.map((k) => owner[k]))
        return js.filter((k) => owner[k] === -1 && !holes.has(k)).sort((p, q) => q - p)
    }

    //logs, 改派之紀錄, 供改派不成時還原
    let logs = []
    let setOwner = (i, f) => {
        logs.push([i, owner[i]])
        owner[i] = f
    }

    //place, 使第i個輪廓成為fs其中之一之孔洞; 與該外框既有之孔洞相交者, 該等孔洞須能改派至其他外框; isDeep為是否曾達層數上限
    let isDeep = false
    let place = (i, fs, used, depth) => {
        for (let f of fs) {
            if (used.has(f)) {
                continue
            }
            used.add(f)
            let xs = [...crosses[i]].filter((x) => owner[x] === f)
            if (xs.length > 0 && depth >= depthMax) {
                isDeep = true
                continue
            }
            let n = logs.length
            setOwner(i, f)
            isMoved = isMoved || xs.length > 0
            let isOk = xs.every((x) => {
                owner[x] = -1
                let gs = getSolids(x)
                owner[x] = f
                return place(x, gs, used, depth + 1)
            })
            if (isOk) {
                return true
            }
            while (logs.length > n) {
                let [j, o] = logs.pop()
                owner[j] = o
            }
        }
        return false
    }

    for (let i = 0; i < loops.length; i++) {
        let fs = getSolids(i)
        solids.push(fs)
        if (fs.length === 0) {
            continue
        }

        //三角形方向與所在外框相同, 且與其他輪廓相交者: 所屬之群穿過空腔或穿出外框者為互相穿插之實體而非孔洞; 整群皆在外框之實體內者視為一個孔洞, 須先取聯集
        let f = fs[0]
        if (loops[i].dir !== 0 && loops[i].dir === loops[f].dir) {
            let c = clusters[i]
            if (c.hits.has(f)) {
                continue
            }

            //方向相反而本身亦穿出外框者, 不是該外框之空腔邊界; 整群依最先處理(面積最大)者之外框判定一次
            if (c.isCut === null) {
                c.isCut = [...c.opps].some((j) => !crosses[f].has(j))
            }
            if (c.isCut) {
                continue
            }
            if (c.mates.length > 1) {

                //整群一次列入, 其餘成員不重複列入
                if (!c.isMerged) {
                    c.isMerged = true
                    merges.push(c.mates)
                }
                owner[i] = f
                continue
            }
        }

        isDeep = false
        if (!place(i, fs, new Set(), 0)) {
            merges.push([i, ...[...crosses[i]].filter((x) => owner[x] === f)])
            owner[i] = f
        }
        isLimited = isLimited || isDeep //改由其他外框收下者, 亦非未達上限時之結果
        logs.length = 0
    }

    return { owner, merges, isLimited }
}


//mergeLoops, 將互相交叉之孔洞取聯集, 回傳取代後之輪廓, isLimited為相交切開是否達輪數上限而未完成
function mergeLoops(loops, merges, tu, tv, numCut) {
    let un = makeUnion(loops.length)
    let used = new Set()
    for (let g of merges) {
        for (let i of g) {
            un.join(g[0], i)
            used.add(i)
        }
    }
    let gs = new Map()
    for (let i of used) {
        let k = un.find(i)
        if (!gs.has(k)) {
            gs.set(k, [])
        }
        gs.get(k).push(loops[i])
    }
    let r = loops.filter((l, i) => !used.has(i))
    let isLimited = false
    for (let ls of gs.values()) {
        let segs = { xs: [], ys: [] }
        for (let { xs, ys, area } of ls) {
            for (let i = 0; i < xs.length; i++) {
                let j = (i + 1) % xs.length
                let [p, q] = area > 0 ? [i, j] : [j, i]
                segs.xs.push(xs[p], xs[q])
                segs.ys.push(ys[p], ys[q])
            }
        }
        let dir = ls[0].dir
        let g = meshSectionGraph(segs, tu, tv, true, numCut)
        isLimited = isLimited || g.isLimited
        for (let l of meshSectionRegion(g).loops) {
            r.push({ ...l, dir: l.area > 0 ? dir : -dir })
        }
    }
    return { loops: r, isLimited }
}


/**
 * 將輪廓歸組成外框與其孔洞(套件內部使用, 不公開)
 *
 * 輪廓落在某外框之實體內(在該外框內且不在其孔洞內)者為其孔洞, 有多個外框時歸給最小者; 其餘為新外框. 互相交叉者不互為外框與孔洞.
 * 只看包含關係時, 有孔洞之實體被另一實體穿過孔洞者會算錯(穿過者整個落在外框內而被當成孔洞), 故相交者另依三角形方向分辨實體與孔洞; 方向不一致者無從分辨, 只看包含關係
 *
 * @param {Array} loops 輸入輪廓{ xs, ys, area, dir }(首尾不重複)之陣列
 * @param {Number} tu 輸入第一軸之合點容許值
 * @param {Number} tv 輸入第二軸之合點容許值
 * @param {Object} [lims={}] 輸入次數上限物件{ numCut, numMerge, depth }, 供測試給定較小者; numCut為相交切開之輪數, numMerge為合併孔洞之輪數, depth為改派孔洞之層數
 * @returns {Object} 回傳物件{ loops, owner, rel, isLimited }, loops為依面積由大到小排序之輪廓, owner[i]為第i個輪廓所屬外框之編號(-1代表本身為外框), rel為各輪廓之相交與包含關係, isLimited為是否有任一步驟達次數上限而未完成
 */
function meshSectionGroup(loops, tu, tv, { numCut, numMerge = MAX_ROUND, depth = MAX_DEPTH } = {}) {
    let isLimited = false
    for (let k = 0; ; k++) {
        loops = sortLoops(loops)
        let rel = meshSectionRelate(loops)
        let r = assign(loops, rel, depth)
        isLimited = isLimited || r.isLimited
        if (r.merges.length === 0 || k >= numMerge) {
            return { loops, owner: r.owner, rel, isLimited: isLimited || r.merges.length > 0 }
        }
        let m = mergeLoops(loops, r.merges, tu, tv, numCut)
        isLimited = isLimited || m.isLimited
        loops = m.loops
    }
}


export default meshSectionGroup
