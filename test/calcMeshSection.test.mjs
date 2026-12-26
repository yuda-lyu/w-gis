import assert from 'assert'
import vm from 'vm'
import calcMeshSection from '../src/calcMeshSection.mjs'
import buildCalcMeshSection from '../src/buildCalcMeshSection.mjs'
import getAreaMultiPolygon from '../src/getAreaMultiPolygon.mjs'
import cases, { simplifyCases } from './tools/meshSectionCases.mjs'
import { makeRnd, concat, flip, grid, box, prism, cylinder, sphere, knot, shuffle, move, makeRot, unit, dot, cross, toIndexed, isInRing, getSignedArea, getRelation, getArea, getPerimeter, getCover, getRefArea, getConvexArea, openWalls, holeChain, crossHoles, combHoles } from './tools/meshSectionKit.mjs'


//期望值皆為解析值或meshSectionKit之獨立參考解, 不取自被測函數之輸出; 案例表見meshSectionCases
describe(`calcMeshSection`, function() {

    let px = (x, u = [0, 1, 0]) => ({ origin: [x, 0, 0], normal: [1, 0, 0], u })
    let near = (a, b, tol, msg) => assert.strict.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} vs ${b}, tol ${tol}`)
    let findCase = (s) => {
        let c = cases.filter((v) => v.name.startsWith(s))
        assert.strict.ok(c.length > 0, `no case: ${s}`)
        return c
    }

    //isCrossed, 兩線段是否真正相交
    let side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    let isCrossed = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0

    //checkPolygons, polygons之結構: 首尾同點、外環逆時針、內環順時針、內環在其外環內、環不自交
    let checkPolygons = (pgs, name) => {
        for (let pg of pgs) {
            pg.forEach((ring, i) => {
                assert.strict.ok(ring.length >= 4, name)
                assert.strict.deepStrictEqual(ring[0], ring[ring.length - 1], name)
                assert.strict.equal(Math.sign(getSignedArea(ring)), i === 0 ? 1 : -1, name)
                for (let j = 0; j + 1 < ring.length; j++) {
                    assert.strict.ok(ring[j].length === 2 && ring[j].every((x) => Number.isFinite(x) && !Object.is(x, -0)), name)
                    for (let k = j + 1; k + 1 < ring.length; k++) {
                        assert.strict.ok(!isCrossed(ring[j], ring[j + 1], ring[k], ring[k + 1]), `${name}: self crossing`)
                    }
                }
                if (i > 0) {
                    let p = [(ring[0][0] + ring[1][0]) / 2, (ring[0][1] + ring[1][1]) / 2]
                    assert.strict.ok(isInRing(pg[0], ...p), `${name}: hole outside`)
                }
            })
        }
    }

    //getDist, 點至折線之最短距離
    let getDist = (p, line) => {
        let r = Infinity
        for (let i = 0; i + 1 < line.length; i++) {
            let [a, b] = [line[i], line[i + 1]]
            let d = [b[0] - a[0], b[1] - a[1]]
            let w = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1])
            w = Math.max(0, Math.min(1, w))
            r = Math.min(r, Math.hypot(a[0] + d[0] * w - p[0], a[1] + d[1] * w - p[1]))
        }
        return r
    }

    //runLimited, 執行f並限時, 不結束之迴圈於逾時後拋錯
    let runLimited = (f) => vm.runInNewContext('f()', { f }, { timeout: 20000 })

    describe(`degenerate cases`, function() {

        it(`should list every kind of case`, function() {
            let nos = [...new Set(cases.map((c) => c.name.split(' ')[0]))]
            assert.strict.deepStrictEqual(nos, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '另'])
        })

        for (let c of cases) {
            it(`should return area ${Number(c.area.toFixed(3))}, ${c.open} open lines, repeated ${c.repeated}, regardless of the triangle order and the axis: ${c.name}`, function() {
                let r = calcMeshSection({ positions: c.soup }, px(0.3))
                near(c.isRect ? getCover(r.polygons) : getArea(r.polygons), c.area, 1e-6 * Math.max(1, c.area), 'area')
                assert.strict.equal(r.openLines.length, c.open)
                assert.strict.equal(r.repeated, c.repeated)
                checkPolygons(r.polygons, c.name)

                //三角形次序與起始頂點不同時, 結果逐位相同
                let rnd = makeRnd(3)
                for (let k = 0; k < 20; k++) {
                    assert.strict.deepStrictEqual(calcMeshSection({ positions: shuffle(c.soup, rnd) }, px(0.3)), r)
                }

                //平面內旋轉
                let a = getArea(r.polygons)
                for (let w of [0.6, 1, 2.1, 4]) {
                    let q = calcMeshSection({ positions: c.soup }, px(0.3, [0, Math.cos(w), Math.sin(w)]))
                    near(getArea(q.polygons), a, 1e-6 * Math.max(1, a), `rotate ${w}`)
                    assert.strict.equal(q.openLines.length, c.open)
                    assert.strict.equal(q.repeated, c.repeated)
                }
            })
        }

        it(`should not report repeated when the duplicated faces do not affect the filled region`, function() {
            //同一面正反各多一份, 或整個網格重複兩份: 填滿結果明確
            let s = box(0, 1, 0, 10, 0, 10)
            for (let c of [s, concat(s, s.slice(0, 18), flip(s.slice(0, 18))), concat(s, s)]) {
                for (let x of [0.3, 1]) {
                    let r = calcMeshSection({ positions: c }, px(x))
                    near(getArea(r.polygons), 100, 1e-9)
                    assert.strict.deepStrictEqual([r.openLines.length, r.repeated], [0, false])
                }
            }
        })

        it(`should give the same area as getAreaMultiPolygon with supposeType 'ringStrings' when polygons do not overlap`, function() {
            for (let no of ['1 ', '2 ', '3 ', '8 ', '22 ', '25 ', '31 ']) {
                for (let c of findCase(no)) {
                    let r = calcMeshSection({ positions: c.soup }, px(0.3))
                    let copy = structuredClone(r.polygons)
                    near(getAreaMultiPolygon(copy, { supposeType: 'ringStrings' }), c.area, 1e-6 * c.area, c.name)
                }
            }
        })

        it(`should keep polygons separate and assign a hole to the smallest solid when solids interpenetrate`, function() {
            //10×10之塊與12×9之塊互相穿插, 重疊區內有一空腔: 空腔同時在兩塊內, 歸給較小者
            let s = concat(box(0, 1, 0, 10, 0, 10), box(0, 1, 5.3, 17.3, 2.2, 11.2), flip(box(0.1, 0.9, 6, 8, 4, 7)))
            let r = calcMeshSection({ positions: s }, px(0.3))
            assert.strict.deepStrictEqual(r.polygons.map((pg) => [Math.round(getSignedArea(pg[0])), pg.length]), [[108, 1], [100, 2]])
        })

    })

    describe(`geometry`, function() {

        it(`should return polygons in plane coordinates and unit axes with n = u × v`, function() {
            let rnd = makeRnd(21)
            for (let k = 0; k < 50; k++) {
                let origin = [rnd() * 4, rnd() * 3, rnd() * 2]
                let normal = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5].map((x) => x * 100)
                let r = calcMeshSection({ positions: box(0, 4, 0, 3, 0, 2, 2, 2, 2) }, { origin, normal })
                let { u, v, n } = r.axes
                for (let [a, b, c] of [[u, v, n], [v, n, u], [n, u, v]]) {
                    near(dot(a, a), 1, 1e-12)
                    near(dot(a, b), 0, 1e-12)
                    cross(a, b).forEach((x, i) => near(x, c[i], 1e-12))
                }
                unit(normal).forEach((x, i) => near(x, n[i], 1e-12))

                //原點在實體內故必有切面; 各點還原至三維須在長方體表面上
                assert.strict.equal(r.polygons.length, 1)
                for (let p of r.polygons[0][0]) {
                    let q = origin.map((x, i) => x + p[0] * u[i] + p[1] * v[i])
                    let d = Math.min(...q.map((x, i) => Math.min(Math.abs(x), Math.abs(x - [4, 3, 2][i]))))
                    near(d, 0, 1e-9)
                    assert.strict.ok(q.every((x, i) => x > -1e-9 && x < [4, 3, 2][i] + 1e-9))
                }
            }
        })

        it(`should choose the horizontal axis from the normal only when u is not given`, function() {
            let f = (normal, origin = [0, 0, 0]) => calcMeshSection({ positions: [] }, { origin, normal }).axes
            assert.strict.deepStrictEqual(f([0, 0, 1]), { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] })
            assert.strict.deepStrictEqual(f([0, 0, -2]), { u: [1, 0, 0], v: [0, -1, 0], n: [0, 0, -1] })
            assert.strict.deepStrictEqual(f([3, 0, 0]), { u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0] })
            assert.strict.deepStrictEqual(f([0, 5, 0]), { u: [-1, 0, 0], v: [0, 0, 1], n: [0, 1, 0] })
            assert.strict.deepStrictEqual(f([1, 2, 3], [7, 8, 9]), f([1, 2, 3]))
            let a = f([1, 2, 3])
            assert.strict.equal(a.u[2], 0)
            assert.strict.ok(a.v[2] > 0)
        })

        it(`should use the in-plane component of u`, function() {
            let r = calcMeshSection({ positions: box(0, 4, 0, 3, 0, 2) }, { origin: [0, 0, 1], normal: [0, 0, 2], u: [0, 5, 7] })
            assert.strict.deepStrictEqual(r.axes, { u: [0, 1, 0], v: [-1, 0, 0], n: [0, 0, 1] })
            near(getArea(r.polygons), 12, 1e-9)
            let us = r.polygons[0][0].map((p) => p[0])
            let vs = r.polygons[0][0].map((p) => p[1])
            near(Math.max(...us), 3, 1e-9)
            near(Math.min(...vs), -4, 1e-9)
        })

        it(`should equal the analytic area for oblique planes through a box and a cylinder`, function() {
            let zs = [{ p: [0, 0, 1000], n: [0, 0, -1] }, { p: [0, 0, 1600], n: [0, 0, 1] }]
            let bs = [[50, 0, 0], [-50, 0, 0], [0, 40, 0], [0, -40, 0]].map((p) => ({ p, n: unit(p) }))
            let n = 64
            let cs = Array.from({ length: n }, (_, i) => {
                let w = Math.PI * 2 * (i + 0.5) / n
                let d = 50 * Math.cos(Math.PI / n)
                return { p: [d * Math.cos(w), d * Math.sin(w), 0], n: [Math.cos(w), Math.sin(w), 0] }
            })
            let ms = [[box(-50, 50, -40, 40, 1000, 1600, 3, 4, 5), [...bs, ...zs]], [cylinder(50, 1000, 1600, n, 4), [...cs, ...zs]]]
            for (let az = 0; az < 360; az += 45) {
                for (let dip of [30, 45, 60, 90]) {
                    let [a, d] = [az * Math.PI / 180, dip * Math.PI / 180]
                    let plane = { origin: [3, 2, 1300], normal: [Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)], u: [Math.sin(a), Math.cos(a), 0] }
                    for (let [soup, faces] of ms) {
                        let e = getConvexArea(faces, plane, 5000)
                        assert.strict.ok(e > 0)
                        near(getArea(calcMeshSection({ positions: soup }, plane).polygons), e, e * 1e-9, `azimuth ${az}, dip ${dip}`)
                    }
                }
            }
        })

        it(`should equal the independent reference for 120 random planes through a torus knot`, function() {
            let rnd = makeRnd(7)
            let num = 0
            for (let i = 0; i < 120; i++) {
                let s = Float32Array.from(move(knot(3, 0.8, 80, 10), makeRot(rnd() * 6, rnd() * 6, rnd() * 6)))
                let plane = { origin: [(rnd() - 0.5) * 3, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3], normal: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] }
                let r = calcMeshSection({ positions: s }, plane)
                let e = getRefArea(s, { ...plane, u: r.axes.u })
                assert.strict.equal(r.openLines.length, 0)
                assert.strict.equal(r.repeated, false)
                near(getArea(r.polygons), e, e * 1e-5, `plane ${i}`)
                num += e > 1 ? 1 : 0
            }
            assert.strict.ok(num > 100, `effective planes: ${num}`)
        })

        it(`should equal the union of random boxes`, function() {
            let rnd = makeRnd(77)
            let ri = (n) => Math.floor(rnd() * n)
            let num = 0
            for (let k = 0; k < 400; k++) {
                let bs = Array.from({ length: 2 + ri(4) }, () => {
                    let y = ri(9)
                    let z = ri(9)
                    return [y, y + 1 + ri(6), z, z + 1 + ri(6)]
                })
                let s = concat(...bs.map((b) => box(0, 1, ...b, 1, 1 + ri(2), 1 + ri(2))))

                //某塊(含其邊界外一圈)完全在其他塊之聯集內者, 可能依規則視為孔洞, 不在本性質之範圍
                let isIn = (js, y, z) => js.some((b) => y > b[0] && y < b[1] && z > b[2] && z < b[3])
                let isNested = bs.some((b, i) => {
                    let js = bs.filter((_, j) => j !== i)
                    for (let y = b[0] - 0.5; y <= b[1] + 0.5; y++) {
                        for (let z = b[2] - 0.5; z <= b[3] + 0.5; z++) {
                            if (!isIn(js, y, z)) {
                                return false
                            }
                        }
                    }
                    return true
                })
                if (isNested) {
                    continue
                }
                let e = 0
                for (let y = 0; y < 16; y++) {
                    for (let z = 0; z < 16; z++) {
                        e += isIn(bs, y + 0.5, z + 0.5) ? 1 : 0
                    }
                }
                let r = calcMeshSection({ positions: s }, px(0.3))
                near(getCover(r.polygons), e, 1e-6, JSON.stringify(bs))
                checkPolygons(r.polygons, JSON.stringify(bs))
                assert.strict.equal(r.openLines.length, 0)
                assert.strict.equal(r.repeated, false)
                num++
            }
            assert.strict.ok(num >= 380, `compared: ${num}`)
        })

        it(`should return exactly the mirrored points when the normal is reversed`, function() {
            //頂點皆不在平面上時, 法向反轉只使v反向: 各點逐位相同
            let getPoints = (r, s) => r.polygons.flat().flatMap((g) => g.slice(1).map(([u, v]) => `${u},${v * s + 0}`)).sort()
            let comp = (positions, plane, name) => {
                let [a, b] = [1, -1].map((s) => calcMeshSection({ positions }, { ...plane, normal: plane.normal.map((x) => x * s) }, { tolPlane: 0, tolMerge: 1e-12 }))
                assert.strict.ok(a.polygons.length > 0, name)
                assert.strict.deepStrictEqual(getPoints(b, -1), getPoints(a, 1), name)
            }
            let rnd = makeRnd(41)
            for (let k = 0; k < 40; k++) {
                let positions = move(knot(3, 0.8, 40, 8), makeRot(rnd() * 6, rnd() * 6, rnd() * 6))
                comp(positions, { origin: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], normal: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], u: [1, 2, 3] }, `${k}`)
            }

            //兩端至平面等距: 由任一端起算皆須相同
            comp([0.1, 0.1, 1, 0.7, 0.3, -1, 0.3, 0.7, -1, 0.1, 0.1, 1, 0.3, 0.7, -1, -0.9, -0.3, -1, 0.1, 0.1, 1, -0.9, -0.3, -1, 0.7, 0.3, -1], { origin: [0, 0, 0], normal: [0, 0, 1], u: [1, 0, 0] }, 'equal distances')
        })

        it(`should keep the section when a vertex is very close to the plane compared with the length of its edges`, function() {
            //四面體之一頂點在平面下方2^-32, 其餘三點在上方2^23: 切面為兩股約2^-32之直角三角形
            let [len, d] = [2 ** 23, 2 ** -32]
            let mesh = { positions: [0, 0, len, len, 0, len, 0, len, len, 0, 0, -d], indices: [0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0] }
            for (let s of [1, -1]) {
                let r = calcMeshSection(mesh, { origin: [0, 0, 0], normal: [0, 0, s] }, { tolPlane: 0, tolMerge: 2 ** -40 })
                near(getArea(r.polygons), d * d / 2, d * d * 1e-9, `normal ${s}`)
            }
        })

        it(`should return empty arrays and the axes when the plane misses the mesh or the mesh is empty`, function() {
            let e = { polygons: [], openLines: [], repeated: false, axes: { u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0] } }
            let s = box(0, 1, 0, 1, 0, 1)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: s }, px(5)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: s }, px(-5)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: [] }, px(0)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: s, indices: [] }, px(0.5)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: [1, 1, 1, 1, 1, 1, 1, 1, 1] }, px(1)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: [1, 1, 1, 1, 1, 1, 1, 1, 1] }, px(1), { tolPlane: 1, tolMerge: 1 }), e)
        })

        it(`should treat vertices on the plane as on the positive side`, function() {
            //平面與長方體末端之面共面: 該面為切面; 與起端之面共面: 全部頂點皆在正側而無切面
            let s = box(0, 10, 0, 10, 0, 10, 2, 2, 2)
            near(getArea(calcMeshSection({ positions: s }, px(10)).polygons), 100, 1e-9)
            assert.strict.equal(calcMeshSection({ positions: s }, px(0)).polygons.length, 0)

            //預設之平面判定容許值為10×1e-6
            near(getArea(calcMeshSection({ positions: s }, px(10 + 0.9e-5)).polygons), 100, 1e-9)
            assert.strict.equal(calcMeshSection({ positions: s }, px(10 + 1.1e-5)).polygons.length, 0)
            assert.strict.equal(calcMeshSection({ positions: s }, px(0.9e-5)).polygons.length, 0)
            near(getArea(calcMeshSection({ positions: s }, px(1.1e-5)).polygons), 100, 1e-9)

            //給定之平面判定容許值; 0代表只有恰在平面上者
            assert.strict.equal(calcMeshSection({ positions: s }, px(0.1), { tolPlane: 0.2 }).polygons.length, 0)
            near(getArea(calcMeshSection({ positions: s }, px(10.1), { tolPlane: 0.2 }).polygons), 100, 1e-9)
            near(getArea(calcMeshSection({ positions: s }, px(1e-9), { tolPlane: 0 }).polygons), 100, 1e-9)
            near(getArea(calcMeshSection({ positions: s }, px(10), { tolPlane: 0 }).polygons), 100, 1e-9)
        })

    })

    describe(`open lines`, function() {

        it(`should connect open edges into one line with the original end points`, function() {
            let c = findCase('10 加一片單面曲面')[0]
            let line = calcMeshSection({ positions: c.soup }, px(0.3)).openLines[0]
            assert.strict.deepStrictEqual([line[0], line[line.length - 1]].map((p) => p.map((x) => Math.round(x * 1e9) / 1e9)).sort((a, b) => a[1] - b[1]), [[20, 0], [20, 10]])
            for (let i = 0; i < line.length; i++) {
                near(line[i][0], 20, 1e-9)
                assert.strict.ok(i === 0 || Math.abs(line[i][1] - line[i - 1][1]) > 1e-9)
            }
        })

        it(`should cover every branch with one line when open edges branch`, function() {
            let c = findCase('21 兩片交叉隔面')[0]
            let { openLines } = calcMeshSection({ positions: c.soup }, px(0.3))
            let line = openLines[0]

            //兩片隔面各長10, 交叉於(3,4): 沿線取樣之每一點皆須在折線上, 折線之點亦皆須在隔面上
            for (let k = 0; k <= 100; k++) {
                near(getDist([3, k / 10], line), 0, 1e-9)
                near(getDist([k / 10, 4], line), 0, 1e-9)
            }
            for (let i = 0; i + 1 < line.length; i++) {
                let m = [(line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2]
                near(Math.min(Math.abs(m[0] - 3), Math.abs(m[1] - 4)), 0, 1e-9)
                assert.strict.ok(Math.hypot(line[i][0] - line[i + 1][0], line[i][1] - line[i + 1][1]) > 1e-9)
            }

            //只重複經過成為一條所需之部分: 總長20, 四端點中兩個為起訖, 另兩個之間至多重複經過10
            let len = line.reduce((s, p, i) => i === 0 ? 0 : s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]), 0)
            assert.strict.ok(len > 20 && len <= 30 + 1e-9, `${len}`)
        })

        it(`should cover all open edges of a comb with one line`, function() {
            //梳狀: 底邊長10, 於2、4、6、8處各伸出長3之分支, 共用頂點; 節點之邊數為奇數者共10個(底邊兩端、4個分岔點、4個分支末端)
            let bs = [2, 4, 6, 8]
            let s = concat(grid(1, 5, (a, b) => [a, b * 2, 0]), ...bs.map((y) => grid(1, 1, (a, b) => [a, y, b * 3])))
            let { openLines, polygons } = calcMeshSection({ positions: s }, px(0.3))
            assert.strict.equal(polygons.length, 0)
            assert.strict.equal(openLines.length, 1)
            let line = openLines[0]
            for (let k = 0; k <= 100; k++) {
                near(getDist([k / 10, 0], line), 0, 1e-9)
                for (let y of bs) {
                    near(getDist([y, k * 0.03], line), 0, 1e-9)
                }
            }

            //總長22, 每條邊至多走兩次
            let len = line.reduce((s, p, i) => i === 0 ? 0 : s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]), 0)
            assert.strict.ok(len > 22 && len <= 44, `${len}`)

            //只補走使起訖點以外之節點成為偶數所需者, 故起點與訖點不同
            assert.strict.notDeepStrictEqual(line[0], line[line.length - 1])
        })

        it(`should fill the enclosed part of a net of crossing sheets and return the rest as open lines`, function() {
            //共用頂點之3×3網(各片由-1至3): 圍成之[0,2]×[0,2]為封閉區域而填滿, 其外框之邊為區域之邊界; 其餘開放邊依相連分為5條: 四個角外各一條, 中央十字(含伸出網外者)一條
            let w = [0, 1, 2]
            let ps = w.flatMap((i) => [grid(1, 4, (a, b) => [a, i, b - 1]), grid(1, 4, (a, b) => [a, b - 1, i])])
            let { openLines, polygons } = calcMeshSection({ positions: concat(...ps) }, px(0.3))
            near(getArea(polygons), 4, 1e-9)
            assert.strict.equal(openLines.length, 5)
            let rings = polygons.flat()
            for (let i of w) {
                for (let k = -10; k <= 30; k++) {
                    //區域之邊界在polygons之環上, 其餘在openLines上
                    let isEdge = i !== 1 && k > 0 && k < 20
                    for (let p of [[i, k / 10], [k / 10, i]]) {
                        near(Math.min(...(isEdge ? rings : openLines).map((l) => getDist(p, l))), 0, 1e-9)
                    }
                }
            }
        })

    })

    describe(`tolerance`, function() {

        it(`should close every contour when vertices carry noise of 1e-8, 1e-7, 1e-6 and 3e-6 of the size`, function() {
            for (let am of [1e-8, 1e-7, 1e-6, 3e-6]) {
                let rnd = makeRnd(5)
                for (let k = 0; k < 300; k++) {
                    let s = move(sphere(0.5, 24, 16), makeRot(rnd() * 6, rnd() * 6, rnd() * 6)).map((v) => v + (rnd() - 0.5) * 2 * am)
                    let plane = px((rnd() - 0.5) * 0.8)
                    let r = calcMeshSection({ positions: s }, plane)
                    assert.strict.deepStrictEqual([r.polygons.length, r.openLines.length, r.repeated], [1, 0, false], `noise ${am}, ${k}`)
                    let e = getRefArea(s, plane)
                    near(getArea(r.polygons), e, e * 1e-4, `noise ${am}, ${k}`)
                }
            }
        })

        it(`should merge points across cells: vertices differing by up to the tolerance are the same point`, function() {
            //兩塊之共用面錯開0.9倍容許值, 位置遍及一個格子: 仍為一塊且無縫
            for (let k = 0; k < 40; k++) {
                let y = 5 + k * 1e-5
                let s = concat(box(0, 1, 0, y, 0, 10), box(0, 1, y + 0.9e-4, 10, 0, 10))
                let r = calcMeshSection({ positions: s }, px(0.3))
                assert.strict.deepStrictEqual([r.polygons.length, r.openLines.length, r.repeated], [1, 0, false], `${k}`)
            }

            //錯開3倍者為兩塊
            let s = concat(box(0, 1, 0, 5, 0, 10), box(0, 1, 5 + 3e-4, 10, 0, 10))
            assert.strict.equal(calcMeshSection({ positions: s }, px(0.3)).polygons.length, 2)
        })

        it(`should apply a single tolMerge to three axes, and an array to each axis`, function() {
            let gap = concat(box(0, 1, 0, 5, 0, 10), box(0, 1, 5.02, 10, 0, 10))
            let num = (tolMerge) => calcMeshSection({ positions: gap }, px(0.3), { tolMerge }).polygons.length
            assert.strict.equal(num(undefined), 2)
            assert.strict.equal(num(0.03), 1)
            assert.strict.equal(num([0.001, 0.03, 0.001]), 1)
            assert.strict.equal(num([0.03, 0.001, 0.03]), 2)
            assert.strict.equal(num(new Float64Array([0.001, 0.03, 0.001])), 1)
        })

        it(`should fill layers thicker than about 2e-5 of the size`, function() {
            for (let h of [2.5e-5, 5e-5, 1e-3]) {
                let r = calcMeshSection({ positions: box(0, 1, 0, 10, 0, h * 10) }, px(0.3))
                near(getArea(r.polygons), h * 100, h * 100 * 1e-6, `${h}`)
            }

            //更薄者(小於合點容許值)併為一線而無切面
            let r = calcMeshSection({ positions: box(0, 1, 0, 10, 0, 0.5e-5 * 10) }, px(0.3))
            assert.strict.deepStrictEqual([r.polygons.length, r.openLines.length], [0, 0])
        })

        it(`should keep the result for Float32Array coordinates around (170000, 2540000)`, function() {
            let big = [170123.4, 2540071.7, -35.2]
            let rnd = makeRnd(9)
            let cs = ['1 ', '4 ', '20 ', '21 '].flatMap(findCase)
            cs.push(findCase('7 T接點, 切於0.3')[0])
            for (let k of [3.3, 80]) {
                for (let c of cs) {
                    let s = Float32Array.from(c.soup.map((x, i) => x * k + big[i % 3]))
                    for (let j = 0; j < 20; j++) {
                        let r = calcMeshSection({ positions: s }, px(big[0] + k * (0.02 + 0.96 * rnd())))
                        assert.strict.deepStrictEqual([r.openLines.length, r.repeated], [c.open, c.repeated], c.name)

                        //y之單精度間距0.25, 每側至多差半個間距
                        near(getArea(r.polygons), c.area * k * k, 10 * k * 0.25, c.name)
                        checkPolygons(r.polygons, c.name)
                    }
                }
            }
        })

        it(`should use the float32 spacing of each axis when positions is not a Float32Array`, function() {
            //y之間距為0.25, z之間距極小: 兩塊於y向錯開0.25者相接, 於z向錯開0.25者不相接
            let at = (y, z) => concat(box(0, 1, 2540000, 2540010, 0, 10), box(0, 1, 2540000 + y, 2540010 + y, z, z + 10))
            assert.strict.equal(calcMeshSection({ positions: at(10.25, 0) }, px(0.3)).polygons.length, 1)
            assert.strict.equal(calcMeshSection({ positions: at(0, 10.25) }, px(0.3)).polygons.length, 2)
        })

        it(`should finish when a coordinate minus the tolerance exceeds the range of numbers`, function() {
            //平面座標為-1e308, 減合點容許值8e307後為負無限大: 一片三角形之交線長2, 為一條開放線
            let f = () => calcMeshSection({ positions: [0, 0, 0, 0, 2, 0, 0, 0, -1] }, { origin: [1e308, 0, 0], normal: [0, 0, 1] }, { tolPlane: 0, tolMerge: [8e307, 1e-8, 1e-8] })
            let r = runLimited(f)
            assert.strict.deepStrictEqual([r.polygons.length, r.repeated], [0, false])
            assert.strict.deepStrictEqual(r.openLines.map((l) => l.map((p) => [...p]).sort((a, b) => a[1] - b[1])), [[[-1e308, 0], [-1e308, 2]]])
        })

        it(`should skip triangles whose coordinates on the plane are not finite`, function() {
            //座標有限, 投影至斜向之平面軸後超出數字範圍; 容許值明給, 不受範圍影響
            let s = box(-1, 1, -1, 1, -1, 1)
            let plane = { origin: [0, 0, 0.3], normal: [0, 0, 1], u: [1, 1, 0] }
            let opt = { tolPlane: 1e-9, tolMerge: 1e-9 }
            let e = calcMeshSection({ positions: s }, plane, opt)
            near(getArea(e.polygons), 4, 1e-9)
            let w = 1.7e308
            for (let t of [[w, w, 1, w, w, -1, 0, 0, 1], [0, 0, 1, w, w, -1, w, w, 1], [-w, w, 1, w, w, -1, w, -w, -1], [-w, 0, 1, w, 0, -1, w, 0, 1]]) {
                assert.strict.deepStrictEqual(runLimited(() => calcMeshSection({ positions: [...s, ...t] }, plane, opt)), e, `${t}`)
            }

            //頂點至平面之距離超出數字範圍而投影座標有限(約為0)者亦略過
            let po = { origin: [0, 0, 0], normal: [1, 1, 1], u: [1, -1, 0] }
            assert.strict.deepStrictEqual(calcMeshSection({ positions: [...s, w, w, w, -1, 0, 0, 0, -1, 0] }, po, opt), calcMeshSection({ positions: s }, po, opt))

            //兩端至平面之距離相加超出數字範圍而投影座標有限者不略過: 端點為兩邊之中點(0,0.5)、(0.5,0)
            let r = calcMeshSection({ positions: [...s, 0, 0, w, 0, 1, -w, 1, 0, -w] }, plane, opt)
            assert.strict.deepStrictEqual([r.polygons, r.openLines.length, r.openLines[0].length], [e.polygons, 1, 2])
            r.openLines[0].forEach((p) => p.forEach((x) => near(Math.abs(x), Math.SQRT2 / 4, 1e-12)))
        })

    })

    describe(`simplify`, function() {

        it(`should not simplify by default`, function() {
            let r = calcMeshSection({ positions: box(0, 1, 0, 10, 0, 10, 1, 4, 4) }, px(0.3))
            assert.strict.ok(r.polygons[0][0].length > 17)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: box(0, 1, 0, 10, 0, 10, 1, 4, 4) }, px(0.3), { tolSimplify: 0 }), r)
        })

        it(`should drop collinear points and start from a corner`, function() {
            let r = calcMeshSection({ positions: box(0, 1, 0, 10, 0, 10, 1, 4, 4) }, px(0.3), { tolSimplify: 1e-6 })
            assert.strict.deepStrictEqual(r.polygons.map((pg) => pg.map((g) => g.map((p) => p.map((x) => Math.round(x * 1e9) / 1e9)))), [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]])
        })

        it(`should start every ring from its point of the smallest coordinates, including holes made of a flipped solid`, function() {
            let r = calcMeshSection({ positions: concat(box(0, 1, 0, 10, 0, 10), flip(box(0, 1, 2, 4, 5, 7))) }, px(0.3))
            assert.strict.deepStrictEqual([r.polygons.length, r.polygons[0].length], [1, 2])
            assert.strict.deepStrictEqual(r.polygons[0].map((ring) => ring[0]), [[0, 0], [2, 5]])
        })

        it(`should ignore dangling chains whose triangles appear an even number of times`, function() {
            //多段相連之隔板, 每個三角形出現兩次: 不是開放線, 亦不影響實體區之判定
            let ps = [[20, 0], [22, 1], [24, 5], [25, 9]]
            let wall = ps.slice(1).flatMap(([y1, z1], i) => {
                let [y0, z0] = ps[i]
                return [0, y0, z0, 1, y0, z0, 1, y1, z1, 0, y0, z0, 1, y1, z1, 0, y1, z1]
            })
            for (let same of [wall, flip(wall)]) {
                let r = calcMeshSection({ positions: concat(wall, same) }, px(0.3))
                assert.strict.deepStrictEqual([r.polygons, r.openLines, r.repeated], [[], [], false])
            }
            assert.strict.equal(calcMeshSection({ positions: wall }, px(0.3)).openLines.length, 1)
        })

        it(`should keep the deviation within tolSimplify`, function() {
            //起伏之輪廓, 點距遠小於容許值: 若先以點距抽點, 偏離會超過容許值
            let n = 3000
            let ps = Array.from({ length: n }, (_, i) => {
                let a = Math.PI * 2 * i / n
                let d = 10 + Math.sin(a * 7) + 0.05 * Math.sin(a * 90)
                return [d * Math.cos(a), d * Math.sin(a)]
            })
            let sheet = grid(400, 1, (i, j) => [j, 20 + i * 0.01, Math.sin(i * 0.05) + 0.02 * Math.sin(i * 0.9)])
            let s = concat(prism(ps), sheet)
            let r = calcMeshSection({ positions: s }, px(0.3))
            for (let tol of [0.01, 0.03, 0.1]) {
                let q = calcMeshSection({ positions: s }, px(0.3), { tolSimplify: tol })
                assert.strict.ok(q.polygons[0][0].length < r.polygons[0][0].length / 4)
                assert.strict.ok(q.openLines[0].length < r.openLines[0].length)
                for (let [a, b] of [[r.polygons[0][0], q.polygons[0][0]], [r.openLines[0], q.openLines[0]]]) {
                    let d = a.reduce((m, p) => Math.max(m, getDist(p, b)), 0)
                    assert.strict.ok(d <= tol * (1 + 1e-9), `tolSimplify ${tol}, deviation ${d}`)
                }
            }
        })

        it(`should bound the area change by tolSimplify × perimeter`, function() {
            let ss = ['1 ', '2 ', '31 '].flatMap(findCase).map((c) => [c.soup, px(0.3)])
            ss.push([knot(3, 0.8, 80, 10), { origin: [0.1, 0.2, 0.1], normal: [0.3, 0.2, 1] }])
            for (let [soup, plane] of ss) {
                let a = calcMeshSection({ positions: soup }, plane)
                for (let tol of [1e-3, 1e-2, 0.1]) {
                    let b = calcMeshSection({ positions: soup }, plane, { tolSimplify: tol })
                    checkPolygons(b.polygons, `tolSimplify ${tol}`)
                    let [p, q] = [getArea(a.polygons), getArea(b.polygons)]
                    assert.strict.ok(Math.abs(p - q) / p <= tol * getPerimeter(a.polygons) / p + 1e-12)
                }
            }
        })

        it(`should simplify rings that cross or contain others when these relations stay the same`, function() {
            //兩塊互相穿插, 其一含孔洞, 各邊皆有共線之點: 減點後每環只留4個角點與閉合點
            let s = concat(box(0, 1, 0, 10, 0, 10, 1, 4, 4), box(0, 1, 6.3, 16.3, 6.3, 16.3, 1, 4, 4), flip(box(0, 1, 1, 3, 1, 3, 1, 2, 2)))
            let getLens = (tolSimplify) => calcMeshSection({ positions: s }, px(0.3), { tolSimplify }).polygons.map((pg) => pg.map((ring) => ring.length)).sort((p, q) => q.length - p.length)
            assert.strict.deepStrictEqual(getLens(1e-6), [[5, 5], [5]])
            assert.strict.ok(getLens(0).flat().every((n) => n >= 9))
        })

        it(`should keep the original ring when simplifying makes it self-crossing, cross another ring, vanish or swap sides`, function() {
            let run = (s, tol) => {
                let a = calcMeshSection({ positions: s }, px(0.3))
                let b = calcMeshSection({ positions: s }, px(0.3), { tolSimplify: tol })
                return { a: a.polygons, b: b.polygons }
            }

            //自交: 下緣中央之凸起(高0.9)低於容許值而被拉直, 上緣伸下之尖角(底部離下緣0.5)則保留, 拉直後尖角穿過下緣
            let r = run(prism([[0, 0], [9, 0], [10, -0.9], [11, 0], [20, 0], [20, 10], [11, 10], [10, -0.4], [9, 10], [0, 10]]), 1)
            checkPolygons(r.b, 'self crossing')
            assert.strict.deepStrictEqual(r.b, r.a)

            //互相交叉: 孔洞伸入外框之凸起, 外框之凸起被拉直
            r = run(concat(prism([[0, 0], [9, 0], [10, -0.9], [11, 0], [20, 0], [20, 10], [0, 10]]), flip(prism([[10, -0.4], [15, 5], [5, 5]]))), 1)
            assert.strict.deepStrictEqual(r.b, r.a)

            //面積為0: 整個輪廓小於容許值; 另一個不受影響者仍減點
            r = run(concat(prism([[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]]), box(0, 1, 10, 20, 0, 10, 1, 4, 4)), 1)
            assert.strict.deepStrictEqual(r.b.map((pg) => pg[0].length), [5, 9]) //未減點者含4個角點、4個側面對角線之點與閉合點
            assert.strict.deepStrictEqual(r.b[1], r.a[1])
            near(getArea(r.b), 100.25, 1e-9)

            //換側: 小孔洞整個位於外框之凸起內, 凸起被拉直後孔洞落在外框之外
            r = run(concat(prism([[0, 0], [5, 0], [10, -0.9], [15, 0], [20, 0], [20, 10], [0, 10]]), flip(prism([[9.8, -0.6], [10.2, -0.6], [10, -0.4]]))), 1)
            assert.strict.deepStrictEqual(r.b, r.a)

            //原本相交者不再相交: 右緣之尖角伸入相鄰之塊, 尖角被減去後兩塊分離; 不受影響之第三塊仍減點
            r = run(concat(prism([[0, 0], [10, 0], [10, 4], [10.8, 5], [10, 6], [10, 10], [0, 10]]), prism([[10.4, 0], [20, 0], [20, 10], [10.4, 10]]), box(0, 1, 0, 9, 20, 29, 1, 4, 4)), 1)
            assert.strict.equal(r.a.length, 3)
            assert.strict.deepStrictEqual(r.b.slice(0, 2), r.a.slice(0, 2))
            assert.strict.ok(r.a[2][0].length > 17)
            assert.strict.equal(r.b[2][0].length, 5)

            //同上, 尖角被減去後落入另一塊之內(相交變為包含)
            r = run(concat(prism([[0, 0], [10, 0], [10, 10], [0, 10]]), prism([[2, 2], [4, 2], [5, 2], [5.5, 10.5], [6, 2], [8, 2], [8, 5], [2, 5]])), 9)
            assert.strict.deepStrictEqual(r.b, r.a)
        })

        for (let c of simplifyCases) {
            it(`should keep the original rings only when the relation of two rings changes: ${c.name}`, function() {
                //關係以精確之參考解判定; 各案另以8種鏡射與轉置驗, 結果不得取決於方位
                for (let k = 0; k < 8; k++) {
                    let turn = ([y, z]) => {
                        let p = [(k & 1) === 0 ? y : -y, (k & 2) === 0 ? z : -z]
                        return (k & 4) === 0 ? p : [p[1], p[0]]
                    }
                    let keys = Object.keys(c.loops)
                    let soups = keys.map((key) => {
                        let ps = c.loops[key].map(turn)
                        let s = prism(ps)
                        return (getSignedArea([...ps, ps[0]]) < 0) !== key.startsWith('n') ? flip(s) : s
                    })
                    let run = (soup, tolSimplify) => calcMeshSection({ positions: soup }, px(0.3), { tolSimplify }).polygons
                    let [r0, r1] = [0, c.tol].map((tol) => run(concat(...soups), tol))
                    checkPolygons(r1, c.name)
                    assert.strict.deepStrictEqual(r1.map((pg) => pg.length), r0.map((pg) => pg.length))
                    let [a, b] = [r0.flat(), r1.flat()]

                    //ids, 各輪廓為第幾個環; ones, 各輪廓單獨減點之結果
                    let ids = keys.map((key) => a.findIndex((ring) => c.loops[key].map(turn).every((p) => ring.some((q) => p[0] === q[0] && p[1] === q[1]))))
                    assert.strict.deepStrictEqual([...ids].sort((p, q) => p - q), a.map((ring, i) => i))
                    let ones = soups.map((s) => run(s, c.tol)[0][0])

                    //該案確為所列之情形
                    assert.strict.equal(getRelation(a[ids[0]], a[ids[1]]), c.from)
                    assert.strict.equal(getRelation(ones[0], ones[1]), c.to)
                    assert.strict.equal(ones[0].some((p, i) => i > 0 && ones[1].some((q, j) => j > 0 && isCrossed(ones[0][i - 1], p, ones[1][j - 1], q))), c.isProper)

                    //任兩環之關係皆與未減點者相同
                    for (let i = 0; i < a.length; i++) {
                        for (let j = i + 1; j < a.length; j++) {
                            assert.strict.equal(getRelation(b[i], b[j]), getRelation(a[i], a[j]), `rings ${i} and ${j}, turn ${k}`)
                        }
                    }

                    //可減點而未減點者
                    let kept = keys.filter((key, i) => ones[i].length < a[ids[i]].length && b[ids[i]].length === a[ids[i]].length)
                    assert.strict.deepStrictEqual(kept, c.keep, `turn ${k}`)
                }
            })
        }

    })

    describe(`input`, function() {

        let s = box(0, 10, 0, 10, 0, 10, 2, 2, 2)
        let e = calcMeshSection({ positions: s }, px(3))
        let getMsg = (f) => {
            try {
                f()
            }
            catch (err) {
                assert.strict.ok(err instanceof Error)
                return err.message
            }
            return 'no error'
        }
        let throwing = (key) => Object.defineProperty({}, key, {
            enumerable: true,
            get() {
                throw new Error('SECRET')
            },
        })

        it(`should give the same result for each type of positions and indices`, function() {
            let { positions, indices } = toIndexed(s)
            for (let f of [(v) => v, (v) => Float32Array.from(v), (v) => Float64Array.from(v), (v) => v.map(String)]) {
                assert.strict.deepStrictEqual(calcMeshSection({ positions: f(s) }, px(3)), e)
                for (let g of [(v) => v, (v) => Uint16Array.from(v), (v) => Uint32Array.from(v), (v) => v.map(String)]) {
                    assert.strict.deepStrictEqual(calcMeshSection({ positions: f(positions), indices: g(indices) }, px(3)), e)
                }
            }
            for (let indices of [undefined, null]) {
                assert.strict.deepStrictEqual(calcMeshSection({ positions: s, indices }, px(3)), e)
            }
        })

        it(`should throw a fixed message when mesh is invalid`, function() {
            let mp = 'invalid mesh.positions: must be an array, Float32Array or Float64Array whose length is a multiple of 3'
            let mi = 'invalid mesh.indices: must be an array, Uint16Array or Uint32Array of vertex indices whose length is a multiple of 3'
            let f = (mesh) => getMsg(() => calcMeshSection(mesh, px(3)))
            for (let positions of [undefined, null, 'SECRET', 1, {}, [1, 2], new Float32Array(4), new Float64Array(2), new Int32Array(9), new DataView(new ArrayBuffer(9))]) {
                assert.strict.equal(f({ positions }), mp)
            }
            assert.strict.equal(f(throwing('positions')), mp)
            for (let mesh of [undefined, null]) {
                assert.strict.equal(f(mesh), mp)
            }
            for (let mesh of ['SECRET', 1, [], () => {}, new Map()]) {
                assert.strict.equal(f(mesh), 'invalid mesh: must be a readable object')
            }
            let positions = [0, 0, 0, 1, 0, 0, 0, 1, 0]
            for (let indices of ['SECRET', 1, {}, [0, 1], [0, 1, 3], [0, 1, -1], [0, 1, 1.5], [0, 1, NaN], [0, 1, null], [0, 1, 'a'], new Uint16Array([0, 1, 3]), new Uint32Array([0, 1, 3]), new Uint16Array(2), new Uint32Array(4), new Int32Array(3), new Float32Array(3)]) {
                assert.strict.equal(f({ positions, indices }), mi)
            }
            assert.strict.equal(f(Object.assign(throwing('indices'), { positions })), mi)
            assert.strict.equal(f({ positions, indices: [0, 1, 2] }), 'no error')
        })

        it(`should check mesh after reading plane and opt, so that a getter in them can not invalidate the checked mesh`, function() {
            let mi = 'invalid mesh.indices: must be an array, Uint16Array or Uint32Array of vertex indices whose length is a multiple of 3'
            let { positions, indices } = toIndexed(s)
            for (let [who, key, val] of [['plane', 'origin', [3, 0, 0]], ['plane', 'normal', [1, 0, 0]], ['plane', 'u', [0, 1, 0]], ['opt', 'tolPlane', 1e-5], ['opt', 'tolMerge', 1e-4], ['opt', 'tolSimplify', 0]]) {
                let mesh = { positions, indices: Uint16Array.from(indices) }
                let args = { plane: px(3), opt: {} }
                Object.defineProperty(args[who], key, {
                    enumerable: true,
                    get() {
                        mesh.indices.fill(65535)
                        return val
                    },
                })
                assert.strict.equal(getMsg(() => calcMeshSection(mesh, args.plane, args.opt)), mi, `${who}.${key}`)
            }
        })

        it(`should read both keys of mesh before checking them, so that reading one can not invalidate the other`, function() {
            let mi = 'invalid mesh.indices: must be an array, Uint16Array or Uint32Array of vertex indices whose length is a multiple of 3'
            let q = toIndexed(s)
            let Build = buildCalcMeshSection

            //within, 於陣列v之第一個元素被讀取時執行f
            let within = (v, f) => Object.defineProperty([...v], 0, {
                enumerable: true,
                get() {
                    f()
                    return v[0]
                },
            })
            let detach = (v) => structuredClone(v.buffer, { transfer: [v.buffer] })
            let makes = {
                'getter of indices detaches positions': () => {
                    let positions = Float64Array.from(q.positions)
                    return {
                        positions,
                        get indices() {
                            detach(positions)
                            return q.indices
                        },
                    }
                },
                'element of indices detaches positions': () => {
                    let positions = Float32Array.from(q.positions)
                    return { positions, indices: within(q.indices, () => detach(positions)) }
                },
                'getter of positions changes indices': () => {
                    let indices = Uint32Array.from(q.indices)
                    return {
                        get positions() {
                            indices.fill(65535)
                            return Float64Array.from(q.positions)
                        },
                        indices,
                    }
                },
                'element of positions changes indices': () => {
                    let indices = Uint16Array.from(q.indices)
                    return { positions: within(q.positions, () => indices.fill(65535)), indices }
                },
            }
            for (let [name, make] of Object.entries(makes)) {
                assert.strict.equal(getMsg(() => calcMeshSection(make(), px(3))), mi, name)
                let bd = new Build()
                assert.strict.equal(getMsg(() => bd.init(make())), mi, `${name}, init`)
                assert.strict.equal(bd.isInit(), false)
            }

            //讀取元素拋錯者同無效; 兩鍵同時無效時先報positions
            let bad = within(q.indices, () => {
                throw new Error('SECRET')
            })
            assert.strict.equal(getMsg(() => calcMeshSection({ positions: q.positions, indices: bad }, px(3))), mi)
            assert.strict.ok(getMsg(() => calcMeshSection({ positions: [1], indices: bad }, px(3))).startsWith('invalid mesh.positions: '))

            //一般陣列之編號超出32位元者無效, 不得取其餘數
            assert.strict.equal(getMsg(() => calcMeshSection({ positions: q.positions, indices: [0, 1, 2 ** 32 + 2] }, px(3))), mi)
        })

        it(`should report plane first when mesh and plane are both invalid`, function() {
            for (let mesh of [undefined, 'SECRET', { positions: [1] }, { positions: s, indices: [-1, 0, 1] }]) {
                assert.strict.equal(getMsg(() => calcMeshSection(mesh, null)), 'invalid plane.origin: must be an array of 3 finite numbers')
                assert.strict.equal(getMsg(() => calcMeshSection(mesh, { origin: [0, 0, 0], normal: [0, 0, 0] })), 'invalid plane.normal: must be an array of 3 finite numbers with a length greater than 0')
            }
        })

        it(`should not call the own length of typed arrays`, function() {
            let { positions, indices } = toIndexed(s)
            let fake = (v) => Object.defineProperty(v, 'length', {
                get() {
                    throw new Error('SECRET')
                },
            })
            assert.strict.deepStrictEqual(calcMeshSection({ positions: fake(Float64Array.from(positions)), indices: fake(Uint32Array.from(indices)) }, px(3)), e)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: fake(Float32Array.from(s)) }, px(3)), e)
        })

        it(`should throw a fixed message when plane is invalid`, function() {
            let mo = 'invalid plane.origin: must be an array of 3 finite numbers'
            let mn = 'invalid plane.normal: must be an array of 3 finite numbers with a length greater than 0'
            let mu = 'invalid plane.u: must be an array of 3 finite numbers not parallel to plane.normal'
            let f = (plane) => getMsg(() => calcMeshSection({ positions: s }, plane))
            let ok = { origin: [3, 0, 0], normal: [1, 0, 0] }
            let bads = ['SECRET', 1, {}, [], [1, 2], [1, 2, 3, 4], [1, 2, NaN], [1, 2, Infinity], [1, 2, null], [1, 2, 'a'], new Float32Array(2)]
            for (let v of [undefined, null, ...bads]) {
                assert.strict.equal(f({ ...ok, origin: v }), mo)
                assert.strict.equal(f({ ...ok, normal: v }), mn)
            }
            for (let v of [...bads, [0, 0, 0], [2, 0, 0], [-1e-3, 0, 0]]) {
                assert.strict.equal(f({ ...ok, u: v }), mu)
            }
            assert.strict.equal(f({ ...ok, normal: [0, 0, 0] }), mn)
            assert.strict.equal(f(Object.assign(throwing('origin'), { normal: [1, 0, 0] })), mo)
            assert.strict.equal(f(Object.assign(throwing('normal'), { origin: [3, 0, 0] })), mn)
            assert.strict.equal(f(Object.assign(throwing('u'), ok)), mu)
            for (let plane of [undefined, null]) {
                assert.strict.equal(f(plane), mo)
            }
            assert.strict.equal(f('SECRET'), 'invalid plane: must be a readable object')
        })

        it(`should accept valid boundary values of plane`, function() {
            let f = (plane) => calcMeshSection({ positions: s }, plane)
            for (let k of [1e-200, 1, 1e200]) {
                assert.strict.deepStrictEqual(f({ origin: [3, 0, 0], normal: [k, 0, 0], u: [0, k, 0] }), e)
            }
            for (let u of [undefined, null]) {
                assert.strict.deepStrictEqual(f({ origin: [3, 0, 0], normal: [1, 0, 0], u }), e)
            }
            assert.strict.deepStrictEqual(f({ origin: ['3', 0, 0], normal: new Float32Array([1, 0, 0]) }), e)

            //與法向近平行而仍可決定方向者
            let r = f({ origin: [3, 0, 0], normal: [1, 0, 0], u: [1, 1e-6, 0] })
            r.axes.u.forEach((x, i) => near(x, [0, 1, 0][i], 1e-12))

            //夾角之正弦不小於1e-12者可用, 小於者視為平行
            assert.strict.deepStrictEqual(f({ origin: [3, 0, 0], normal: [1, 0, 0], u: [1, 1.01e-12, 0] }).axes.u, [0, 1, 0])
            assert.strict.throws(() => f({ origin: [3, 0, 0], normal: [1, 0, 0], u: [1, 0.99e-12, 0] }), { message: 'invalid plane.u: must be an array of 3 finite numbers not parallel to plane.normal' })
        })

        it(`should fall back to the default of each opt key when it is invalid`, function() {
            //有鑑別力之輸入: 三個鍵之有效非預設值皆改變結果
            //與0亦不同(tolPlane之0使共面之末端無切面, tolMerge極小者使錯開5e-5之兩塊分開), 故無效值被轉為0者亦可分辨; tolSimplify之預設值即為0
            let q = concat(box(0, 10, 0, 5, 0, 10, 1, 1, 4), box(0, 10, 5 + 5e-5, 10, 0, 10, 1, 1, 4), box(0, 10, 10.02, 15, 0, 10, 1, 1, 4))
            let f = (opt) => calcMeshSection({ positions: q }, px(10 + 0.9e-5), opt)
            let d = f()
            assert.strict.equal(d.polygons.length, 2)
            for (let opt of [{ tolPlane: 0 }, { tolPlane: 0.95e-5 }, { tolMerge: 1e-12 }, { tolMerge: 0.03 }, { tolMerge: [0.01, 0.03, 0.01] }, { tolSimplify: 0.01 }, { tolSimplify: 5 }]) {
                (opt.tolPlane === 0.95e-5 ? assert.strict.deepStrictEqual : assert.strict.notDeepStrictEqual)(f(opt), d, JSON.stringify(opt))
            }
            let bads = {
                tolPlane: [null, undefined, -1, NaN, Infinity, 'a', '', ' ', '0x10', 'Infinity', {}, [], [0], [1e-7], true, false, Object(1e-7), Object('0')],
                tolMerge: [null, undefined, 0, -1, NaN, Infinity, 'a', '', ' ', '0x10', 'Infinity', {}, [], true, false, Object(0.03), Object('0.03'), [0.03], [0.03, 0.03], [0.03, 0.03, 0.03, 0.03], [0.03, 0, 0.03], [0.03, 0.03, -1], [0.03, 0.03, NaN], [0.03, 0.03, null], [0.03, 0.03, ''], [0.03, 0.03, '0x10'], [0.03, 0.03, 'Infinity'], [0.03, 0.03, Object(0.03)], ['', '', '']],
                tolSimplify: [null, undefined, -1, NaN, Infinity, 'a', '', ' ', '0x10', 'Infinity', {}, [], [5], true, Object(5), Object('5')],
            }
            for (let [key, vs] of Object.entries(bads)) {
                for (let v of vs) {
                    assert.strict.deepStrictEqual(f({ [key]: v }), d, `${key}: ${String(v)}`)
                }
                assert.strict.deepStrictEqual(f(throwing(key)), d, key)
            }
            assert.strict.deepStrictEqual(f(null), d)
            assert.strict.deepStrictEqual(f({ tolPlane: '0', tolMerge: '0.03', tolSimplify: '0.01' }), f({ tolPlane: 0, tolMerge: 0.03, tolSimplify: 0.01 }))
            assert.strict.deepStrictEqual(f({ tolPlane: '1e-3', tolMerge: '0.03', tolSimplify: '0.01' }), f({ tolPlane: 1e-3, tolMerge: 0.03, tolSimplify: 0.01 }))
        })

        it(`should skip triangles that use non-finite vertices`, function() {
            //多出之三角形跨過平面且用到非有限座標: 略過後與原網格相同, 範圍亦不受影響
            for (let x of [NaN, Infinity, -Infinity, 'a', null, undefined]) {
                assert.strict.deepStrictEqual(calcMeshSection({ positions: [...s, 0, 20, 0, 10, 20, 0, 5, 20, x] }, px(3)), e)
                assert.strict.deepStrictEqual(calcMeshSection({ positions: [...s, x, 20, 0, 10, 20, 0, 0, 20, 5] }, px(3)), e)
            }
            for (let x of [NaN, Infinity]) {
                assert.strict.deepStrictEqual(calcMeshSection({ positions: Float32Array.from([...s, 1e9, x, 0, 10, 20, 0, 5, 20, 5]) }, px(3)), e)
            }

            //未被任何三角形用到之頂點不影響範圍(容許值由範圍決定)
            let { positions, indices } = toIndexed(s)
            assert.strict.deepStrictEqual(calcMeshSection({ positions: [...positions, 1e9, 1e9, 1e9], indices }, px(3)), e)
        })

        it(`should not modify the inputs and should return independent arrays`, function() {
            let fz = (v) => {
                Object.values(v).forEach((x) => x !== null && typeof x === 'object' && !ArrayBuffer.isView(x) && fz(x))
                return Object.freeze(v)
            }
            let mesh = fz({ ...toIndexed(s) })
            let plane = fz({ origin: [3, 0, 0], normal: [2, 0, 0], u: [1, 3, 0] })
            let opt = fz({ tolPlane: 1e-5, tolMerge: [1e-4, 1e-4, 1e-4], tolSimplify: 1e-3 })
            let copy = structuredClone([mesh, plane, opt])
            let r = calcMeshSection(mesh, plane, opt)
            assert.strict.deepStrictEqual([mesh, plane, opt], copy)

            let pos = Float32Array.from(mesh.positions)
            let ind = Uint32Array.from(mesh.indices)
            calcMeshSection({ positions: pos, indices: ind }, plane, opt)
            assert.strict.deepStrictEqual([[...pos], [...ind]], [mesh.positions, mesh.indices])

            //首尾同點為兩個陣列; 改動回傳值不影響下一次
            let ring = r.polygons[0][0]
            assert.strict.notEqual(ring[0], ring[ring.length - 1])
            let keep = structuredClone(r)
            r.axes.u[0] = 99
            ring[0][0] = 99
            assert.strict.deepStrictEqual(calcMeshSection(mesh, plane, opt), keep)
        })

    })

    //getWedges, 共用一點之放射狀細三角柱, 約m條線段; 外緣半徑1000
    let getWedges = (m) => {
        let n = Math.round(m / 6)
        let at = (i) => [1000 * Math.cos(Math.PI * i / n), 1000 * Math.sin(Math.PI * i / n)]
        return concat(...Array.from({ length: n }, (_, i) => prism([[0, 0], at(i * 2), at(i * 2 + 1)])))
    }

    //getFins, 斜向之平行柵片, 約m條線段; 每片長1000, 總厚500, 片與間隙等厚
    let getFins = (m) => {
        let n = Math.round(m / 8)
        let d = 250 / n
        let turn = (x, y) => [x * Math.cos(0.7) - y * Math.sin(0.7), x * Math.sin(0.7) + y * Math.cos(0.7)]
        return concat(...Array.from({ length: n }, (_, i) => prism([turn(0, i * d * 2), turn(1000, i * d * 2), turn(1000, i * d * 2 + d), turn(0, i * d * 2 + d)])))
    }

    describe(`thin oblique shapes`, function() {

        it(`should return every wedge sharing one point and every oblique fin as a separate polygon`, function() {
            let r1 = calcMeshSection({ positions: getWedges(600) }, px(0.3))
            assert.strict.equal(r1.polygons.length, 100)
            near(getArea(r1.polygons), 100 * 500000 * Math.sin(Math.PI / 100), 1e-3)
            let r2 = calcMeshSection({ positions: getFins(800) }, px(0.3))
            assert.strict.equal(r2.polygons.length, 100)
            near(getArea(r2.polygons), 250000, 1e-3)
            for (let r of [r1, r2]) {
                checkPolygons(r.polygons, 'thin')
                assert.strict.ok(r.polygons.every((pg) => pg.length === 1))
                assert.strict.equal(r.openLines.length, 0)
                assert.strict.equal(r.repeated, false)
            }
        })

        it(`should keep fins inside an outer contour as holes`, function() {
            let r = calcMeshSection({ positions: concat(prism([[-900, -900], [900, -900], [900, 1200], [-900, 1200]]), flip(getFins(800))) }, px(0.3))
            assert.strict.deepStrictEqual(r.polygons.map((pg) => pg.length), [101])
            near(getArea(r.polygons), 1800 * 2100 - 250000, 1e-3)
        })

    })

    describe(`complexity`, function() {

        //getNow, 主執行緒之CPU時間(毫秒), 不含被其他行程搶走之時間
        let getNow = () => {
            let c = process.threadCpuUsage()
            return (c.user + c.system) / 1000
        }

        //getTimes, 兩種大小輪流量測各取最小值, 回傳[小者執行8次, 大者執行1次]之耗時
        //CPU時間之計時單位約16毫秒, 故兩者同乘次數c使小者之耗時達100毫秒以上, 否則計時單位所致之誤差可逾5成
        let getTimes = (f, g) => {
            let run = (fun, n) => {
                let t = getNow()
                for (let i = 0; i < n; i++) {
                    fun()
                }
                return getNow() - t
            }
            let c = 1
            while (run(f, 8 * c) < 100) {
                c *= 2
            }
            let r = [Infinity, Infinity]
            for (let k = 0; k < 4; k++) {
                r = [Math.min(r[0], run(f, 8 * c) / c), Math.min(r[1], run(g, c) / c)]
            }
            return r
        }

        //線段數約2,000與16,000(8倍)之耗時比: 平方者為64倍, 每次加倍不超過3倍者為27倍
        let ring = (y0, y1, z0, z1) => prism([[y0, z0], [y1, z0], [y1, z1], [y0, z1]])
        let kinds = {
            'one large contour': (m) => prism(Array.from({ length: m / 2 }, (_, i) => {
                let a = Math.PI * 4 * i / m
                let d = 10 + Math.sin(a * 40)
                return [d * Math.cos(a), d * Math.sin(a)]
            })),
            'many holes in one contour': (m) => {
                let k = Math.round(Math.sqrt(m / 8))
                let ss = [ring(0, k * 2 + 1, 0, k * 2 + 1)]
                for (let i = 0; i < k * k; i++) {
                    let [y, z] = [1 + (i % k) * 2, 1 + Math.floor(i / k) * 2]
                    ss.push(flip(ring(y, y + 1, z, z + 1)))
                }
                return concat(...ss)
            },
            'adjacent blocks': (m) => {
                let k = Math.round(Math.sqrt(m / 8))
                return concat(...Array.from({ length: k * k }, (_, i) => ring(i % k, i % k + 1, Math.floor(i / k), Math.floor(i / k) + 1)))
            },
            'nested contours': (m) => concat(...Array.from({ length: m / 8 }, (_, i) => ring(i, m / 4 + 1 - i, i, m / 4 + 1 - i))),
            'interpenetrating blocks': (m) => {
                let rnd = makeRnd(5)
                let w = Math.sqrt(m / 8)
                return concat(...Array.from({ length: m / 8 }, () => {
                    let [y, z] = [rnd() * w, rnd() * w]
                    return ring(y, y + 0.4 + rnd(), z, z + 0.4 + rnd())
                }))
            },
            'one open line': (m) => grid(m / 2, 1, (i, j) => [j, i * 0.01, Math.sin(i * 0.01)]),
            'open lines connected with each other': (m) => openWalls(m / 2),
            'overlapping holes in a chain': (m) => holeChain(m / 8),

            //細長而不與軸平行者, 其範圍盒彼此重疊
            'wedges sharing one point': getWedges,
            'oblique fins': getFins,
            'one contour with long oblique teeth': (m) => prism(Array.from({ length: m / 2 }, (_, i) => {
                let a = Math.PI * 4 * i / m
                let d = i % 2 === 0 ? 10 : 1000
                return [d * Math.cos(a), d * Math.sin(a)]
            })),
        }
        for (let [name, f] of Object.entries(kinds)) {
            it(`should take less than 27 times when segments grow 8 times: ${name}`, function() {
                let [f1, f2] = [2000, 16000].map((m) => {
                    let mesh = { positions: Float64Array.from(f(m)) }
                    return () => calcMeshSection(mesh, px(0.3), { tolSimplify: 1e-3 })
                })
                let [a, b] = getTimes(f1, f2)
                assert.strict.ok(b * 8 / a < 27, `${(a / 8).toFixed(1)}ms, ${b.toFixed(1)}ms`)
            })
        }

        it(`should return every connected open line, the hole of the chain, and every hole of a contour crossed by others`, function() {
            let r = calcMeshSection({ positions: openWalls(300) }, px(0.3))
            near(getArea(r.polygons), 301, 1e-6)
            assert.strict.deepStrictEqual([r.polygons.length, r.openLines.length, r.repeated], [1, 300, false])
            r = calcMeshSection({ positions: crossHoles(100) }, px(0.3))
            near(getArea(r.polygons), 2080, 1e-6)
            assert.strict.deepStrictEqual([r.polygons.length, r.polygons[0].length, r.openLines.length, r.repeated], [101, 101, 0, false])
            r = calcMeshSection({ positions: combHoles(100) }, px(0.3))
            near(getArea(r.polygons), 1178.85, 1e-6)
            assert.strict.deepStrictEqual([r.polygons.length, r.polygons[0].length, r.openLines.length, r.repeated], [1, 101, 0, false])
            r = calcMeshSection({ positions: holeChain(100) }, px(0.3))
            near(getArea(r.polygons), 514, 1e-6)
            assert.strict.deepStrictEqual([r.polygons.length, r.polygons[0].length, r.openLines.length, r.repeated], [1, 2, 0, false])
        })

        it(`should not recurse with the number of points when simplifying`, function() {
            //振幅遞減之鋸齒線: 每次最遠點皆為下一點, 遞迴減點之深度等於點數
            let n = 20000
            let s = Float64Array.from(grid(n, 1, (i, j) => [j, i, (i % 2 === 0 ? 1 : -1) * (n - i) * 0.5]))
            let r = calcMeshSection({ positions: s }, px(0.3), { tolSimplify: 0.01 })
            assert.strict.equal(r.openLines.length, 1)
            assert.strict.ok(r.openLines[0].length >= n)
        })

    })

})
