import assert from 'assert/strict'
import makeSegTree from '../src/_makeSegTree.mjs'
import { orient, isTouch } from '../src/_planarKit.mjs'
import { makeRnd } from './tools/meshSectionKit.mjs'


//規則帳本: sgud/rule/rulebook.md R-MS1-h(src/_makeSegTree.mjs: 切面計算之查找). 期望值皆由逐一比對全部線段求得
describe(`_makeSegTree`, function() {

    let rnd = makeRnd(11)
    let range = (n, f) => Array.from({ length: n }, (_, i) => f(i))
    let rot = ([x, y], w) => [x * Math.cos(w) - y * Math.sin(w), x * Math.sin(w) + y * Math.cos(w)]

    //makeNear, 自點(x,y)起、兩軸長度各至多為s之線段
    let makeNear = (x, y, s) => [x, y, x + (rnd() - 0.5) * s, y + (rnd() - 0.5) * s]

    //各種分布之線段, 每線段[ax,ay,bx,by]
    let sets = {
        'short segments': range(300, () => makeNear(rnd() * 20, rnd() * 20, 1)),
        'long segments in random directions': range(200, () => [rnd() * 10, rnd() * 10, rnd() * 10, rnd() * 10]),
        'oblique parallel fins': range(300, (i) => [...rot([0, i * 0.01], 0.7), ...rot([10, i * 0.01], 0.7)]).map((s, i) => i % 2 ? [...s.slice(2), ...s.slice(0, 2)] : s),
        'wedges sharing one point': range(300, (i) => i % 3 === 2 ? [...rot([10, 0], i * 0.02), ...rot([10, 0], i * 0.02 + 0.02)] : i % 3 === 1 ? [0, 0, ...rot([10, 0], i * 0.02)] : [...rot([10, 0], i * 0.02), 0, 0]),
        'integer grid with overlaps and touches': range(300, () => range(4, () => Math.floor(rnd() * 8))),
        'points only': range(200, () => makeNear(Math.floor(rnd() * 30) / 3, rnd() * 10, 0)),
        'far from the origin': range(200, () => makeNear(2540000 + rnd() * 10, 170000 + rnd() * 10, 5)),
        'one segment': [[0, 0, 3, 4]],

        //兩段遞增之座標前後相接: 每次取中間者為分割值時, 恰取到最大者
        'points in two ascending runs': range(600, (i) => [i < 300 ? 0 : 1, i % 300, i < 300 ? 0 : 1, i % 300]),
    }
    let isShare = (p, q) => [[0, 0], [0, 2], [2, 0], [2, 2]].some(([i, j]) => p[i] === q[j] && p[i + 1] === q[j + 1])

    //getDist, 點至線段之距離
    let getDist = ([ax, ay, bx, by], x, y) => {
        let len2 = (bx - ax) ** 2 + (by - ay) ** 2
        let w = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2))
        return Math.hypot(ax + (bx - ax) * w - x, ay + (by - ay) * w - y)
    }
    let ids = (ss, f) => range(ss.length, (i) => i).filter((i) => f(ss[i], i))
    let make = (ss, rs) => makeSegTree(Float64Array.from(ss.flat()), rs)

    for (let [name, ss] of Object.entries(sets)) {

        //查詢線段: 各線段本身, 與連接任兩端點者(恰接觸者多)
        let pick = () => ss[Math.floor(rnd() * ss.length)]
        let qs = [...ss.slice(0, 80), ...range(80, () => [...pick().slice(0, 2), ...pick().slice(2)])]

        it(`should list every touching segment, and others only when their distance is within rounding (1e-9 relative): ${name}`, function() {
            let tree = make(ss)
            let out = []
            for (let q of qs) {
                let r = tree.query(...q, 0, 0, false, out)
                assert.equal(r, out)
                let hits = new Set(r)
                assert.equal(hits.size, r.length)
                let ts = new Set(ids(ss, (s) => isTouch(...q, ...s)))
                assert.deepEqual([...ts].filter((i) => !hits.has(i)), [], `missed by ${q}`)

                //多列者只限捨入範圍內之恰接觸者
                let gaps = r.filter((i) => !ts.has(i)).map((i) => Math.min(...[[q, ss[i]], [ss[i], q]].flatMap(([a, b]) => [getDist(b, a[0], a[1]), getDist(b, a[2], a[3])])))
                assert.ok(gaps.every((d) => d <= 1e-9 * Math.max(1, Math.abs(q[0]))), `extra ${Math.max(...gaps)} from ${q}`)

                //isSkip: 只少了共用端點者
                let skips = [...tree.query(...q, 0, 0, true, [])].sort((a, b) => a - b)
                assert.deepEqual(skips, [...hits].filter((i) => !isShare(q, ss[i])).sort((a, b) => a - b))
            }
        })

        it(`should list every segment touched by the query segment moved within the tolerance: ${name}`, function() {
            let tree = make(ss)
            let [tu, tv] = [0.3, 0.05]
            for (let q of [...qs.slice(0, 40), ...qs.slice(0, 40).map((s) => [s[0], s[1], s[0], s[1]])]) {
                let hits = new Set(tree.query(...q, tu, tv, false, []))
                for (let [u, v] of [[0, 0], [tu, tv], [tu, -tv], [-tu, tv], [-tu, -tv], [tu * 0.4, tv * -0.9]]) {
                    let ms = ids(ss, (s, i) => !hits.has(i) && isTouch(q[0] + u, q[1] + v, q[2] + u, q[3] + v, ...s))
                    assert.deepEqual(ms, [], `missed by ${q} moved ${u}, ${v}`)
                }
            }
        })

        it(`should count the segments crossed by the ray to +x: ${name}`, function() {
            let tree = make(ss)
            let ps = [...qs.map((q) => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]), ...qs.map((q) => [q[0], q[1]]), ...qs.map((q) => [q[0] - 1, q[3]])]
            for (let [x, y] of ps) {
                let n = ids(ss, ([ax, ay, bx, by]) => (ay > y) !== (by > y) && (orient(ax, ay, bx, by, x, y) > 0) === (by > ay)).length
                assert.equal(tree.countRight(x, y), n, `${x}, ${y}`)
            }
        })

        it(`should find the last segment within its half width that passes the test: ${name}`, function() {
            let rs = Float64Array.from(ss, () => rnd() < 0.3 ? 0 : rnd())
            let tree = make(ss, rs)
            for (let [k, q] of qs.entries()) {
                let [x, y] = [q[0] + 0.1, q[1] - 0.1]
                let lim = k % 4 === 0 ? ss.length : Math.floor(rnd() * (ss.length + 1))
                let test = (i) => i % 5 !== 0 && getDist(ss[i], x, y) <= rs[i]
                assert.equal(tree.findLast(x, y, lim, test), Math.max(-1, ...ids(ss, (s, i) => i < lim && test(i))))
            }
        })

    }

    it(`should leave out segments sharing an end point only, not those sharing one coordinate of it`, function() {
        //整個節點之起點或終點相同時一次略過: 各組之起點或終點同為(2,2), 或只有一軸同為2
        let fans = [
            range(60, (i) => [2, 2, 12, i - 20]),
            range(60, (i) => [2, 2, -8, i - 20]),
            range(60, (i) => [i * 0.1 - 5, -3, 2 + i, 2]),
            range(60, (i) => [-5, i * 0.1, 2, 2 + i]),
            range(60, (i) => [2 - i, 2, 62 + i * 0.1, -3]),
            range(60, (i) => [2, 2 - i, 9, i * 0.1]),
        ]
        let ps = [[2, 2], [2, 5], [2, -3], [5, 2], [-3, 2]]
        let gs = [[12, 7], [-8, 6], [0, -5], [7, 20], [4, -1], [30, 1.5], [1, 1.5]]
        for (let ss of fans) {
            let tree = make(ss)
            for (let q of ps.flatMap((p) => gs.flatMap((g) => [[...p, ...g], [...g, ...p]]))) {
                let hits = new Set(tree.query(...q, 0, 0, true, []))
                assert.deepEqual(ids(ss, (s, i) => !hits.has(i) && !isShare(q, s) && isTouch(...q, ...s)), [], `missed by ${q}`)
                assert.deepEqual([...hits].filter((i) => isShare(q, ss[i])), [])
            }
        }
    })

    it(`should accept no segments`, function() {
        let tree = make([])
        assert.deepEqual(tree.query(0, 0, 1, 1, 1, 1, false, [5]), [])
        assert.equal(tree.findLast(0, 0, 9, () => true), -1)
        assert.equal(tree.countRight(0, 0), 0)
    })

    it(`should not test every pair of long oblique segments`, function() {
        //以findLast呼叫test之次數與query之列出數計, 皆與線段數無關
        for (let n of [500, 4000]) {
            let ss = range(n, (i) => [...rot([0, i], 0.7), ...rot([1000, i], 0.7)])
            let tree = make(ss, Float64Array.from(ss, () => 0.4))
            let num = 0
            for (let i = 0; i < n; i += 50) {
                let p = rot([300, i], 0.7)
                let test = (j) => {
                    num++
                    return j === i
                }
                assert.equal(tree.findLast(...p, n, test), i)
                assert.equal(tree.query(...ss[i], 0, 0, false, []).length, 1)
            }
            assert.ok(num <= n / 50 * 2, `${num} tests for ${n} segments`)
        }
    })

})
