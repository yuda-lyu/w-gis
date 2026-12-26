import assert from 'assert/strict'
import vm from 'vm'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import makePointMerger from '../src/_makePointMerger.mjs'
import meshSectionCore from '../src/_meshSectionCore.mjs'
import meshSectionGraph from '../src/_meshSectionGraph.mjs'
import meshSectionGroup from '../src/_meshSectionGroup.mjs'
import meshSectionRegion from '../src/_meshSectionRegion.mjs'
import meshSectionRelate from '../src/_meshSectionRelate.mjs'
import { makeMeshState } from '../src/_meshSectionSegs.mjs'
import meshSectionLines from '../src/_meshSectionLines.mjs'
import { isCross, isTouch } from '../src/_planarKit.mjs'
import { concat, flip, prism, makeRnd, makeGridPolygon, getRelation, getSignedArea } from './tools/meshSectionKit.mjs'


//規則帳本: sgud/rule/rulebook.md R-MS1. 本檔驗切面計算之內部函數中, 由公開函數不易觸及者: 次數上限、大量資料、極大座標
describe(`_meshSection`, function() {

    //rect, 長方形之四個角, 逆時針
    let rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

    //toLoop, 輪廓物件, dir為三角形方向
    let toLoop = (x0, x1, y0, y1, dir) => ({ xs: [x0, x1, x1, x0], ys: [y0, y0, y1, y1], area: (x1 - x0) * (y1 - y0), dir })

    //toSegs, 首尾相接之線段
    let toSegs = (ps) => {
        let qs = ps.flatMap((p, i) => [p, ps[(i + 1) % ps.length]])
        return { xs: qs.map((p) => p[0]), ys: qs.map((p) => p[1]) }
    }

    //run, 以soup於x=0.3切割, lims為次數上限
    let run = (soup, lims) => {
        let ms = makeMeshState({ pos: Float64Array.from(soup), ind: null, nt: soup.length / 9 })
        return meshSectionCore(ms, { o: [0.3, 0, 0], u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0] }, { tolPlane: null, tolMerge: null, tolSimplify: 0 }, lims)
    }

    describe(`limits of rounds`, function() {

        //同一輪廓自交, 須切開一輪
        let bow = [[0, 0], [2, 2], [2, 0], [0, 2]]

        //外框內兩個同向且相交之長方形, 須合併一輪
        let pair = [toLoop(0, 10, 0, 10, 1), toLoop(2, 5, 2, 5, 1), toLoop(4, 7, 4, 7, 1)]

        //兩個重疊之實體, 重疊處一孔洞屬較小之實體, 另一孔洞與其相交且只在較小之實體內: 前者須改派至較大之實體, 深度1
        let moved = [toLoop(0, 10, 0, 10, 1), toLoop(5, 14, 2, 11, 1), toLoop(6, 9, 4, 7, -1), toLoop(8, 12, 5, 6, -1)]

        //兩個重疊之實體, 重疊處兩個相交之孔洞: 後者須使前者改派至較大之實體, 深度1; 不改派時後者可直接歸給較大之實體
        let other = [toLoop(5, 20, 5, 20, 1), toLoop(0, 10, 0, 10, 1), toLoop(5.5, 8.5, 5.5, 8.5, -1), toLoop(7, 9.5, 7, 9.5, -1)]

        it(`should report whether crossings remain when the rounds of splitting are used up`, function() {
            let f = (n) => meshSectionGraph(toSegs(bow), 1e-9, 1e-9, false, n)
            let r = f(undefined)
            assert.deepEqual([r.es.length, r.isLimited], [6, false])

            //恰足夠之輪數不算到達上限
            r = f(1)
            assert.deepEqual([r.es.length, r.isLimited], [6, false])
            r = f(0)
            assert.deepEqual([r.es.length, r.isLimited], [4, true])
        })

        it(`should report whether crossing holes remain when the rounds of merging are used up`, function() {
            let f = (lims) => meshSectionGroup(pair, 1e-9, 1e-9, lims)
            for (let lims of [undefined, { numMerge: 1 }]) {
                let r = f(lims)
                assert.deepEqual([r.loops.length, r.owner, r.isLimited], [2, [-1, 0], false])
            }
            let r = f({ numMerge: 0 })
            assert.deepEqual([r.loops.length, r.isLimited], [3, true])
        })

        it(`should report whether crossings remain between the holes to be merged when the rounds of splitting are used up`, function() {
            let r = meshSectionGroup(pair, 1e-9, 1e-9, { numCut: 1 })
            assert.deepEqual([r.loops.length, r.owner, r.isLimited], [2, [-1, 0], false])
            assert.equal(meshSectionGroup(pair, 1e-9, 1e-9, { numCut: 0 }).isLimited, true)

            //切開處合點(容許值1)後又產生相交而須兩輪者: 只切一輪時其後雖無須再合併, 仍為未完成
            let toLoop = (p, area) => ({ xs: p.map((v) => v[0]), ys: p.map((v) => v[1]), area, dir: 1 })
            let loops = [toLoop(rect(0, 20, 0, 20), 400), toLoop([[6, 7], [4, 2], [16, 14]], 18), toLoop([[1, 17], [6, 1], [4, 12]], 11.5)]
            assert.deepEqual([undefined, 2, 1].map((numCut) => meshSectionGroup(loops, 1, 1, { numCut }).isLimited), [false, false, true])
        })

        it(`should report when holes can not be reassigned within the depth`, function() {
            let f = (lims) => meshSectionGroup(moved, 1e-9, 1e-9, lims)
            for (let lims of [undefined, { depth: 1 }]) {
                let r = f(lims)
                assert.deepEqual([r.owner, r.isLimited], [[-1, -1, 0, 1], false])
            }

            //深度不足者取聯集, 結果不確定
            let r = f({ depth: 0 })
            assert.deepEqual([r.loops.length, r.isLimited], [3, true])

            //深度不足而仍可直接歸組者不受影響
            r = meshSectionGroup(moved.slice(0, 3), 1e-9, 1e-9, { depth: 0 })
            assert.deepEqual([r.owner, r.isLimited], [[-1, -1, 1], false])
        })

        it(`should report when a hole is assigned to a larger solid because of the depth`, function() {
            for (let lims of [undefined, { depth: 1 }]) {
                let r = meshSectionGroup(other, 1e-9, 1e-9, lims)
                assert.deepEqual([r.owner, r.isLimited], [[-1, -1, 0, 1], false])
            }
            let r = meshSectionGroup(other, 1e-9, 1e-9, { depth: 0 })
            assert.deepEqual([r.owner, r.isLimited], [[-1, -1, 1, 0], true])
        })

        it(`should return repeated as true when any limit is reached`, function() {
            let hole = (ps) => flip(prism(ps))
            let pairs = concat(prism(rect(0, 10, 0, 10)), prism(rect(2, 5, 2, 5)), prism(rect(4, 7, 4, 7)))
            let soups = [
                ['numCut', prism(bow)],
                ['numCut', pairs],
                ['numMerge', pairs],
                ['depth', concat(prism(rect(0, 10, 0, 10)), prism(rect(5, 14, 2, 11)), hole(rect(6, 9, 4, 7)), hole(rect(8, 12, 5, 6)))],
                ['depth', concat(prism(rect(5, 20, 5, 20)), prism(rect(0, 10, 0, 10)), hole(rect(5.5, 8.5, 5.5, 8.5)), hole(rect(7, 9.5, 7, 9.5)))],
            ]
            for (let [key, soup] of soups) {
                assert.equal(run(soup).repeated, false, key)
                assert.equal(run(soup, { [key]: 1 }).repeated, false, key)
                assert.equal(run(soup, { [key]: 0 }).repeated, true, key)
            }
        })

    })

    describe(`solids crossing each other`, function() {

        it(`should give all solids of a group the same result when only some of them lie in a cavity of another solid`, function() {
            //前兩者為外框且互相穿插, 第三者為第二者之空腔而穿出第一者; 後兩者互相穿插, 其一穿過該空腔, 另一整個在該空腔內, 皆為實體而不取聯集
            let loops = [toLoop(1, 22, 3, 9, 1), toLoop(0, 10, 0, 10, 1), toLoop(4, 7, 2, 6, -1), toLoop(4.5, 9, 4, 5, 1), toLoop(5, 6, 3.5, 5.5, 1)]
            let r = meshSectionGroup(loops, 1e-9, 1e-9)
            assert.deepEqual([r.loops.length, r.owner, r.isLimited], [5, [-1, -1, 1, -1, -1], false])
        })

    })

    describe(`amount`, function() {

        it(`should return 150000 open edges of one component`, function() {
            //梯狀: 兩側直桿各n段, n-1條橫桿各出現一次而為開放之邊
            let n = 150001
            let xs = Array.from({ length: n * 2 + 2 }, (_, i) => i % 2)
            let ys = Array.from({ length: n * 2 + 2 }, (_, i) => i >> 1)
            let es = [{ a: 0, b: 1, num: 1, net: 1 }, { a: n * 2, b: n * 2 + 1, num: 1, net: -1 }]
            for (let i = 0; i < n; i++) {
                es.push({ a: i * 2, b: i * 2 + 2, num: 1, net: -1 }, { a: i * 2 + 1, b: i * 2 + 3, num: 1, net: 1 })
            }
            for (let i = 1; i < n; i++) {
                es.push({ a: i * 2, b: i * 2 + 1, num: 1, net: 1 })
            }
            let r = meshSectionRegion({ xs, ys, es, comps: es.map(() => 0) })
            assert.deepEqual([r.opens.length, r.loops.length, r.loops[0].area, r.isRepeated], [n - 1, 1, n, false])
        })

    })

    describe(`complexity`, function() {

        //以執行次數判定, 與機器負載無關; 以耗時判定者(calcMeshSection.test.mjs)於這些形狀之規模不足以分辨平方之步驟
        for (let [name, num] of [['openWalls', 1000], ['holeChain', 400], ['crossHoles', 400], ['combHoles', 300]]) {
            it(`should execute less than 2.6 times the code in total, and less than 3 times in every function taking over 1%, when the shape doubles: ${name}`, function() {
                let file = fileURLToPath(new URL('./tools/meshSectionCountChild.mjs', import.meta.url))
                let p = spawnSync(process.execPath, [file, 'grow', name, String(num)], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
                assert.equal(p.status, 0, p.stderr)
                let { total, items, worst, name: at } = JSON.parse(p.stdout)
                assert.ok(total < 2.6 && worst < 3, `total ${total}, ${at} ${worst}`)

                //逐項走訪或展開陣列之元素數: 與形狀之大小成正比
                assert.ok(items > 1.5 && items < 2.2, `items ${items}`)
            })
        }

    })

    describe(`_meshSectionRelate`, function() {

        it(`should tell the relation of polygons touching or running along each other exactly like the reference`, function() {
            //整數格上之多邊形: 頂點落在他邊上、共用頂點、共邊、經由頂點穿過者皆常出現; 參考解以有理數計算
            let rnd = makeRnd(9)
            let nums = {}
            let sets = Array.from({ length: 400 }, (v, k) => {
                let ps = Array.from({ length: 6 }, (v, i) => makeGridPolygon(rnd, 4).map((p) => p.map((x) => i < 2 ? x * 3 : x + 4)))
                if (k % 8 === 0) {
                    ps[5] = [...ps[4]]
                }
                return k % 3 === 0 ? ps : ps.sort((p, q) => Math.abs(getSignedArea([...q, q[0]])) - Math.abs(getSignedArea([...p, p[0]])))
            })

            //後者之頂點全部落在前者之邊上: 填滿有開口之內部、填滿凹口、各邊中段有凹口而角點相同, 另加兩者相同; 各以兩種走向、由各頂點起、兩種次序
            let s = [[0, 0], [12, 0], [12, 12], [0, 12]]
            for (let [p, q] of [
                [[[0, 0], [12, 0], [12, 12], [7, 12], [7, 9], [9, 9], [9, 3], [3, 3], [3, 9], [5, 9], [5, 12], [0, 12]], [[3, 3], [9, 3], [9, 9], [3, 9]]],
                [[[0, 0], [12, 0], [12, 12], [8, 12], [8, 6], [4, 6], [4, 12], [0, 12]], [[4, 6], [8, 6], [8, 12], [4, 12]]],
                [[[0, 0], [5, 0], [6, 1], [7, 0], [12, 0], [12, 5], [11, 6], [12, 7], [12, 12], [7, 12], [6, 11], [5, 12], [0, 12], [0, 7], [1, 6], [0, 5]], s],
                [s, [...s]],
            ]) {
                for (let k = 0; k < 4; k++) {
                    let t = [...q.slice(k), ...q.slice(0, k)]
                    sets.push([p, t], [t, p], [p, [...t].reverse()], [[...t].reverse(), p])
                }
            }

            sets.forEach((ps, k) => {
                let loops = ps.map((p) => ({ xs: p.map((v) => v[0]), ys: p.map((v) => v[1]), area: getSignedArea([...p, p[0]]) }))
                let { crosses, nears, mores } = meshSectionRelate(loops, true)
                let refs = ps.map((p) => ps.map((q) => p === q ? '' : getRelation(q, p)))
                refs.flat().forEach((v) => {
                    nums[v] = (nums[v] || 0) + 1
                })

                //有被編號較大者包住(或與其相同)者時, 只須查到其中之一(減點時據此還原)
                let swaps = [...nears].filter((j, i) => j > i)
                assert.ok([...nears].every((j, i) => j < 0 || ['in', 'same'].includes(refs[i][j])), `set ${k}`)
                assert.equal(swaps.length > 0, refs.some((rs, i) => rs.some((r, j) => j > i && ['in', 'same'].includes(r))), `set ${k}`)
                if (swaps.length > 0) {
                    nums.swap = (nums.swap || 0) + 1
                    return
                }

                //outs, 全部外圍者: 最近者、與其相交者與包住最近者之全部
                let outs = []
                refs.forEach((rs, i) => {
                    outs.push(nears[i] < 0 ? [] : [...new Set([nears[i], ...mores[i], ...outs[nears[i]]])].sort((p, q) => p - q))
                    let find = (v) => rs.map((r, j) => r === v ? j : -1).filter((j) => j >= 0)
                    assert.deepEqual([[...crosses[i]].sort((p, q) => p - q), outs[i]], [find('cross'), find('in')], `set ${k}, polygon ${i}`)
                })
            })
            assert.ok(['cross', 'in', 'has', 'out', 'same', 'swap'].every((v) => nums[v] > 0), JSON.stringify(nums))
        })

        it(`should not look for passes through a polygon touching itself, which has no definite inside and is always restored`, function() {
            let toLoop = (p) => ({ xs: p.map((v) => v[0]), ys: p.map((v) => v[1]), area: getSignedArea([...p, p[0]]) })
            let f = (p) => {
                //兩者只經由頂點(2,2)與落在邊上之(3,3)穿過
                let { selfs, crosses } = meshSectionRelate([p, [[2, 2], [3, 2], [3, 3], [2.5, 3.5]]].map(toLoop), true)
                return [[...selfs], crosses.map((v) => v.size)]
            }
            assert.deepEqual(f([[2, 2], [4, 4], [0, 4]]), [[0, 0], [1, 1]])
            assert.deepEqual(f([[2, 2], [0, 0], [4, 0], [2, 2], [4, 4], [0, 4]]), [[1, 0], [0, 0]])
        })

    })

    describe(`_makePointMerger`, function() {

        let find = (mg, ...p) => vm.runInNewContext('f()', { f: () => mg.find(...p) }, { timeout: 20000 })

        it(`should look up a fixed number of cells for any coordinate and tolerance`, function() {
            for (let [t, ext] of [[8e307, 1e308], [1e308, 1e308], [1e-300, 1e308], [1, 1e308], [1e308, 1]]) {
                let mg = makePointMerger([t, t, t], ext, 4)
                for (let x of [ext, -ext, Infinity, -Infinity, NaN]) {
                    for (let p of [[x, 0, 0], [0, x, 0], [0, 0, x], [x, x, x]]) {
                        assert.equal(find(mg, ...p), -1, `${t}, ${ext}, ${p}`)
                    }
                }
            }
        })

        it(`should find the nearest point within the tolerance of each axis, wherever it lies in a cell`, function() {
            for (let k = 0; k < 200; k++) {
                let x = 100 + k * 0.0137
                let mg = makePointMerger([0.5, 0.25, 0.125], 200, 4)
                assert.equal(mg.add(x, -x, x), 0)
                for (let s of [-1, 1]) {
                    assert.equal(mg.find(x + s * 0.499, -x - s * 0.249, x + s * 0.124), 0)
                    assert.equal(mg.find(x + s * 0.501, -x, x), -1)
                    assert.equal(mg.find(x, -x + s * 0.251, x), -1)
                    assert.equal(mg.find(x, -x, x + s * 0.126), -1)
                }
                assert.equal(mg.add(x + 0.51, -x, x), 1)
                assert.equal(mg.find(x + 0.3, -x, x), 1)
                assert.equal(mg.find(x + 0.2, -x, x), 0)
            }
        })

        it(`should return the point of the smallest index when the distances are equal, and never add a point within the tolerance of an existing one`, function() {
            //兩點相距1.5倍容許值, 查其中點; 格子邊長為容許值之2倍, 前兩組在同一格, 後兩組分在相鄰兩格
            for (let [a, b] of [[0, 1.5], [1.5, 0], [1.25, 2.75], [2.75, 1.25]]) {
                for (let to of [(x) => [x, 0, 0], (x) => [0, x, 0], (x) => [0, 0, x]]) {
                    let mg = makePointMerger([1, 1, 1], 10, 4)
                    assert.deepEqual([mg.add(...to(a)), mg.add(...to(b)), mg.find(...to((a + b) / 2))], [0, 1, 0])
                    assert.deepEqual([mg.add(...to(a)), mg.add(...to(b)), mg.add(...to((a + b) / 2)), mg.xs.length], [0, 1, 0, 2])
                }
            }
        })

    })

    describe(`_meshSectionLines`, function() {

        let xs = [0, 1, 2, 1, 5, 6, 7, 3, 3]
        let ys = [0, 0, 1, 2, 0, 1, 0, 0, 2]
        let toIds = (line) => line.map(([x, y]) => xs.findIndex((v, i) => v === x && ys[i] === y))

        //toEdges, 折線經過之邊, 兩端由小到大
        let toEdges = (ids) => ids.slice(1).map((k, i) => [ids[i], k].sort((a, b) => a - b).join('-')).sort()

        it(`should return a closed ring as one line from its point of the smallest index, and each separate group as its own line`, function() {
            let ring = [[3, 1], [1, 2], [3, 2]]
            let r = meshSectionLines(ring, xs, ys, 0).map(toIds)
            assert.deepEqual([r.length, r[0][0], r[0][3], toEdges(r[0])], [1, 1, 1, ['1-2', '1-3', '2-3']])
            r = meshSectionLines([[5, 6], ...ring, [4, 5]], xs, ys, 0).map(toIds)
            assert.deepEqual(r.map(toEdges), [['1-2', '1-3', '2-3'], ['4-5', '5-6']])
        })

        it(`should walk each edge once when at most two points have an odd number of edges`, function() {
            //兩個環共用點2; 再加一條由點2伸出之邊
            let eight = [[1, 2], [2, 3], [3, 1], [2, 7], [7, 8], [8, 2]]
            for (let es of [eight, [...eight, [0, 2]], [...eight, [0, 1]]]) {
                let r = meshSectionLines(es, xs, ys, 0).map(toIds)
                assert.equal(r.length, 1)
                assert.deepEqual(toEdges(r[0]), es.map((e) => [...e].sort((a, b) => a - b).join('-')).sort())
            }
        })

    })

    describe(`_planarKit`, function() {

        it(`should tell crossing, touching and separate segments apart, regardless of the order of points and the axes`, function() {
            //[線段1, 線段2, 是否真正相交, 是否有共同點]
            let cs = [
                [[0, 0, 4, 0], [2, -1, 2, 1], true, true],
                [[0, 0, 4, 2], [1, 2, 3, -1], true, true],
                [[0, 0, 4, 0], [2, 0, 2, 3], false, true], //端點落在另一線段內部
                [[0, 0, 4, 0], [4, 0, 6, 1], false, true], //共用端點
                [[0, 0, 4, 0], [1, 0, 3, 0], false, true], //共線重疊
                [[0, 0, 4, 0], [2, 0, 6, 0], false, true],
                [[0, 0, 4, 0], [4, 0, 6, 0], false, true], //共線而端點相接
                [[0, 0, 4, 0], [5, 0, 6, 0], false, false], //共線而分開
                [[0, 0, 4, 4], [5, 5, 6, 6], false, false],
                [[0, 0, 4, 0], [1, 1, 3, 1], false, false],
                [[0, 0, 4, 4], [2, 1, 4, 2], false, false], //範圍盒重疊而分開
                [[0, 0, 4, 4], [2, 1, 3, 0], false, false],
                [[0, 0, 4, 0], [5, -1, 5, 1], false, false], //延長線才相交
            ]
            let turns = [
                (v) => v,
                ([a, b, c, d]) => [a, -b, c, -d],
                ([a, b, c, d]) => [-a, b, -c, d],
                ([a, b, c, d]) => [b, a, d, c],
                ([a, b, c, d]) => [-b, -a, -d, -c],
            ]
            let flips = [(v) => v, ([a, b, c, d]) => [c, d, a, b]]
            for (let [p, q, isC, isT] of cs) {
                for (let f of turns) {
                    for (let g of flips) {
                        for (let h of flips) {
                            let [v, w] = [g(f(p)), h(f(q))]
                            for (let args of [[...v, ...w], [...w, ...v]]) {
                                assert.deepEqual([isCross(...args), isTouch(...args)], [isC, isT], `${args}`)
                            }
                        }
                    }
                }
            }
        })

    })

})
