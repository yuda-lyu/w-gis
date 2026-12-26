import { orient2d } from 'robust-predicates'


//本檔為套件內部使用(不公開): 平面圖形之精確判定與並查集


//orient, c在有向線a->b之左側為正, 右側為負, 共線為0; 正負號精確(robust-predicates之正負號以y向下為準, 故取負)
let orient = (ax, ay, bx, by, cx, cy) => -orient2d(ax, ay, bx, by, cx, cy)


//isCross, 線段a-b與c-d是否真正相交(交點在兩線段之內部)
function isCross(ax, ay, bx, by, cx, cy, dx, dy) {
    let o1 = orient(ax, ay, bx, by, cx, cy)
    let o2 = orient(ax, ay, bx, by, dx, dy)
    if (!((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0))) {
        return false
    }
    let o3 = orient(cx, cy, dx, dy, ax, ay)
    let o4 = orient(cx, cy, dx, dy, bx, by)
    return (o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0)
}


//isTouch, 線段a-b與c-d是否有共同點(含端點相觸與共線重疊)
function isTouch(ax, ay, bx, by, cx, cy, dx, dy) {
    if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) {
        return false
    }
    let o1 = orient(ax, ay, bx, by, cx, cy)
    let o2 = orient(ax, ay, bx, by, dx, dy)
    let o3 = orient(cx, cy, dx, dy, ax, ay)
    let o4 = orient(cx, cy, dx, dy, bx, by)
    return !(o1 > 0 && o2 > 0) && !(o1 < 0 && o2 < 0) && !(o3 > 0 && o4 > 0) && !(o3 < 0 && o4 < 0)
}


//getArea, 封閉輪廓(首尾不重複)之有號面積, 逆時針為正; 以首點為原點計算, 座標極大時不失精度
function getArea(xs, ys) {
    let r = 0
    for (let i = 1; i < xs.length - 1; i++) {
        r += (xs[i] - xs[0]) * (ys[i + 1] - ys[0]) - (xs[i + 1] - xs[0]) * (ys[i] - ys[0])
    }
    return r / 2
}


//makeUnion, 並查集, find為迴圈式
function makeUnion(n) {
    let par = new Int32Array(n)
    for (let i = 0; i < n; i++) {
        par[i] = i
    }
    let find = (i) => {
        while (par[i] !== i) {
            par[i] = par[par[i]]
            i = par[i]
        }
        return i
    }
    let join = (a, b) => {
        a = find(a)
        b = find(b)
        if (a === b) {
            return false
        }
        par[Math.max(a, b)] = Math.min(a, b)
        return true
    }
    return { find, join }
}


export { orient, isCross, isTouch, getArea, makeUnion }
