import simplifyPath from './_simplifyPath.mjs'


//本檔為套件內部使用(不公開): 將開放之邊連成折線, 端點相連之一群為一條
//一群之邊有分岔時, 一筆畫不完, 故重複經過部分線段使其成為一條: 奇數條邊相會之點只留兩個當起訖點, 其餘兩兩以生成樹上之路徑補成偶數


//getChains, 於相連之邊數不為2之點處切成鏈, 每條鏈為點編號之陣列; 封閉而無此種點者由編號最小之點起
function getChains(es) {
    let at = new Map()
    es.forEach((e, i) => {
        for (let k of e) {
            if (!at.has(k)) {
                at.set(k, [])
            }
            at.get(k).push(i)
        }
    })
    let ks = [...at.keys()].sort((a, b) => a - b)
    let used = new Uint8Array(es.length)
    let r = []
    let walk = (k0, i) => {
        let ps = [k0]
        let k = k0
        while (i !== undefined) {
            used[i] = 1
            k = es[i][0] === k ? es[i][1] : es[i][0]
            ps.push(k)
            i = at.get(k).length === 2 ? at.get(k).find((j) => used[j] === 0) : undefined
        }
        r.push(ps)
    }
    for (let isNode of [true, false]) {
        for (let k of ks) {
            for (let i of at.get(k)) {
                if (used[i] === 0 && (!isNode || at.get(k).length !== 2)) {
                    walk(k, i)
                }
            }
        }
    }
    return r
}


//getTour, 由節點k起將其所在一群之鏈一筆走完, 回傳依序之{ c, isRev }, c為鏈編號, isRev為是否反向走; 走過之節點加入seen
function getTour(k, at, seen) {

    //qs, 該群之節點(由k起之廣度優先次序), pre為生成樹上通往前一節點之鏈
    let bfs = (k0) => {
        let qs = [k0]
        let pre = new Map([[k0, null]])
        for (let i = 0; i < qs.length; i++) {
            for (let t of at.get(qs[i])) {
                if (!pre.has(t.to)) {
                    pre.set(t.to, { k: qs[i], c: t.c, isRev: !t.isRev })
                    qs.push(t.to)
                }
            }
        }
        return { qs, pre }
    }
    let isOdd = (k) => at.get(k).length % 2 === 1
    let { qs, pre } = bfs(k)
    let start = qs.find(isOdd)
    if (start === undefined) {
        start = k
    }
    else {
        ({ qs, pre } = bfs(start))
    }

    //adds, 補走之鏈: 起訖點以外之奇數節點由末端往起點方向兩兩相配
    let odds = new Set(qs.filter(isOdd))
    let end = qs.filter(isOdd).pop()
    odds.delete(start)
    odds.delete(end)
    let adj = new Map(qs.map((q) => [q, [...at.get(q)]]))
    for (let i = qs.length - 1; i > 0; i--) {
        if (odds.has(qs[i])) {
            let { k: p, c, isRev } = pre.get(qs[i])
            let id = `${c}+`
            adj.get(qs[i]).push({ to: p, c, isRev, id })
            adj.get(p).push({ to: qs[i], c, isRev: !isRev, id })
            if (!odds.delete(p)) {
                odds.add(p)
            }
        }
        seen.add(qs[i])
    }
    seen.add(qs[0])

    //一筆畫
    let used = new Set()
    let stack = [{ k: start, t: null }]
    let r = []
    while (stack.length > 0) {
        let { k, t } = stack[stack.length - 1]
        let ts = adj.get(k)
        while (ts.length > 0 && used.has(ts[ts.length - 1].id)) {
            ts.pop()
        }
        if (ts.length === 0) {
            stack.pop()
            if (t !== null) {
                r.push(t)
            }
        }
        else {
            let u = ts.pop()
            used.add(u.id)
            stack.push({ k: u.to, t: u })
        }
    }
    return r.reverse()
}


/**
 * 將開放之邊連成折線(套件內部使用, 不公開)
 *
 * @param {Array} es 輸入開放之邊[a,b]之陣列, a與b為點編號
 * @param {Array} xs 輸入各點第一軸座標陣列
 * @param {Array} ys 輸入各點第二軸座標陣列
 * @param {Number} tol 輸入減點容許值
 * @returns {Array} 回傳折線陣列, 每條為點[x,y]之陣列
 */
function meshSectionLines(es, xs, ys, tol) {
    let chains = getChains(es)

    //at, 各節點相連之鏈
    let at = new Map()
    chains.forEach((ps, c) => {
        let [a, b] = [ps[0], ps[ps.length - 1]]
        for (let [k, t] of [[a, { to: b, c, isRev: false, id: c }], [b, { to: a, c, isRev: true, id: c }]]) {
            if (!at.has(k)) {
                at.set(k, [])
            }
            at.get(k).push(t)
        }
    })

    //各鏈減點, 相會之點為鏈之兩端而必保留
    let paths = chains.map((ps) => {
        let r = simplifyPath(ps.map((k) => xs[k]), ps.map((k) => ys[k]), tol)
        return r.xs.map((x, i) => [x + 0, r.ys[i] + 0]) //加0使-0成為0
    })

    let seen = new Set()
    let lines = []
    for (let k of [...at.keys()].sort((a, b) => a - b)) {
        if (seen.has(k)) {
            continue
        }
        let line = []
        for (let { c, isRev } of getTour(k, at, seen)) {
            let ps = isRev ? [...paths[c]].reverse() : paths[c]
            for (let i = line.length === 0 ? 0 : 1; i < ps.length; i++) {
                line.push([...ps[i]])
            }
        }
        lines.push(line)
    }
    return lines
}


export default meshSectionLines
