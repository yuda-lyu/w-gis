import assert from 'assert'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import buildCalcMeshSection from '../src/buildCalcMeshSection.mjs'
import calcMeshSection from '../src/calcMeshSection.mjs'
import cases from './tools/meshSectionCases.mjs'
import { makeRnd, box, torus, knot, concat, move, makeRot, toIndexed, getArea } from './tools/meshSectionKit.mjs'


//結果以calcMeshSection為準(其正確性見calcMeshSection.test.mjs), 逐位相同
describe(`buildCalcMeshSection`, function() {

    let Build = buildCalcMeshSection
    let px = (x) => ({ origin: [x, 0, 0], normal: [1, 0, 0], u: [0, 1, 0] })

    it(`should be synchronous and return init, isInit, getSection`, function() {
        let bd = new Build()
        assert.strict.deepStrictEqual(Object.keys(bd), ['init', 'isInit', 'getSection'])
        assert.strict.equal(bd.isInit(), false)
        assert.strict.equal(bd.init({ positions: box(0, 4, 0, 3, 0, 2) }), undefined)
        assert.strict.equal(bd.isInit(), true)
        let r = bd.getSection({ origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
        assert.strict.deepStrictEqual(r, {
            polygons: [[[[0, 0], [4, 0], [4, 3], [0, 3], [0, 0]]]],
            openLines: [],
            repeated: false,
            axes: { u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] },
        })
    })

    it(`should return exactly the same as calcMeshSection for every degenerate case at the 1st, 2nd and 3rd call`, function() {
        for (let c of cases) {
            let bd = new Build()
            bd.init({ positions: c.soup })
            for (let x of [0.3, 0.3, 0.7, 0, 1, -1, 2]) {
                assert.strict.deepStrictEqual(bd.getSection(px(x)), calcMeshSection({ positions: c.soup }, px(x)), `${c.name} at ${x}`)
            }
        }
    })

    it(`should return exactly the same as calcMeshSection for random planes, with triangles spread over many blocks`, function() {
        let rnd = makeRnd(31)
        let parts = [knot(3, 0.8, 120, 12), move(torus(4, 1.2, 60, 24), makeRot(1, 2, 3), [1, 2, 0]), box(-6, 6, -1, 1, -1, 1, 20, 5, 5)]
        let mesh = toIndexed(concat(...parts))
        mesh.positions = Float32Array.from(mesh.positions)
        mesh.indices = Uint32Array.from(mesh.indices)
        let bd = new Build()
        bd.init(mesh)
        let num = 0
        for (let k = 0; k < 60; k++) {
            let plane = { origin: [rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 2 - 1], normal: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] }
            let opt = k % 3 === 0 ? { tolSimplify: 0.01 } : (k % 3 === 1 ? { tolPlane: 0.01, tolMerge: 0.001 } : undefined)
            let r = bd.getSection(plane, opt)
            assert.strict.deepStrictEqual(r, calcMeshSection(mesh, plane, opt), `plane ${k}`)
            num += r.polygons.length > 0 ? 1 : 0
        }
        assert.strict.ok(num > 50, `effective planes: ${num}`)
    })

    it(`should find triangles whose block only touches the plane within tolPlane`, function() {
        //平面在網格之外而距離小於平面判定容許值: 該面之頂點視為在平面上, 分塊之範圍須計入容許值
        let positions = box(0, 10, 0, 10, 0, 10, 12, 12, 12)
        let bd = new Build()
        bd.init({ positions })
        for (let k = 0; k < 3; k++) {
            assert.strict.ok(Math.abs(getArea(bd.getSection(px(10 + 0.9e-5)).polygons) - 100) < 1e-6)
            assert.strict.ok(Math.abs(getArea(bd.getSection(px(10.1), { tolPlane: 0.2 }).polygons) - 100) < 1e-6)
            assert.strict.equal(bd.getSection(px(10 + 1.1e-5)).polygons.length, 0)
        }
    })

    it(`should skip triangles that use non-finite vertices`, function() {
        let s = box(0, 10, 0, 10, 0, 10, 5, 5, 5)
        let positions = Float32Array.from([...s, 0, 20, 0, 10, 20, 0, 5, 20, NaN, Infinity, 1, 1, 0, 5, 5, 10, 5, 5])
        let bd = new Build()
        bd.init({ positions })
        for (let k = 0; k < 3; k++) {
            assert.strict.deepStrictEqual(bd.getSection(px(3)), calcMeshSection({ positions: s }, px(3)))
        }
    })

    it(`should accept an empty mesh and a mesh whose triangles are all skipped`, function() {
        for (let positions of [[], [NaN, 0, 0, 1, 1, 1, 2, 0, 1], [1, 1, 1, 1, 1, 1, 1, 1, 1]]) {
            let bd = new Build()
            bd.init({ positions })
            for (let k = 0; k < 3; k++) {
                assert.strict.deepStrictEqual(bd.getSection(px(1)), { polygons: [], openLines: [], repeated: false, axes: { u: [0, 1, 0], v: [0, 0, 1], n: [1, 0, 0] } })
            }
        }
    })

    it(`should not be affected by changes to the original arrays after init`, function() {
        let { positions, indices } = toIndexed(box(0, 10, 0, 10, 0, 10, 3, 3, 3))
        for (let [fp, fi] of [[(v) => [...v], (v) => [...v]], [(v) => Float32Array.from(v), (v) => Uint16Array.from(v)], [(v) => Float64Array.from(v), (v) => Uint32Array.from(v)]]) {
            //期望值以同型別之另一份網格計算(座標10/3於Float32Array有捨入, 與雙精度者不同)
            let e = calcMeshSection({ positions: fp(positions), indices: fi(indices) }, px(3))
            let mesh = { positions: fp(positions), indices: fi(indices) }
            let bd = new Build()
            bd.init(mesh)
            for (let k = 0; k < 3; k++) {
                mesh.positions.fill(k)
                mesh.indices.fill(0)
                let r = bd.getSection(px(3))
                assert.strict.deepStrictEqual(r, e)

                //改動回傳值不影響下一次
                r.polygons[0][0][0][0] = 99
                r.axes.n[0] = 99
            }
        }
    })

    it(`should not call the own slice, constructor or length of typed arrays when copying`, function() {
        let { positions, indices } = toIndexed(box(0, 10, 0, 10, 0, 10, 3, 3, 3))
        let e = calcMeshSection({ positions, indices }, px(4))
        for (let [P, I] of [[Float64Array, Uint16Array], [Float64Array, Uint32Array], [Float32Array, Uint32Array]]) {
            let mesh = { positions: P.from(positions.map((x) => Math.round(x * 4) / 4)), indices: I.from(indices) }
            let q = calcMeshSection({ positions: [...mesh.positions], indices }, px(4))
            for (let v of Object.values(mesh)) {
                v.slice = () => v
                v.constructor = {
                    [Symbol.species]: function() {
                        return v
                    },
                }
                Object.defineProperty(v, 'length', { get: () => 3 })
            }
            let bd = new Build()
            bd.init(mesh)
            for (let k = 0; k < 3; k++) {
                mesh.positions.fill(0)
                mesh.indices.fill(0)
                assert.strict.deepStrictEqual(bd.getSection(px(4)), q)
            }
        }
        assert.strict.equal(e.polygons.length, 1)
    })

    it(`should replace the mesh when init is called again`, function() {
        let bd = new Build()
        let [a, b] = [box(0, 10, 0, 10, 0, 10), box(0, 10, 0, 3, 0, 4)]
        bd.init({ positions: a })
        for (let k = 0; k < 3; k++) {
            bd.getSection(px(3))
        }
        bd.init({ positions: b })
        for (let k = 0; k < 3; k++) {
            assert.strict.deepStrictEqual(bd.getSection(px(3)), calcMeshSection({ positions: b }, px(3)))
        }
    })

    it(`should throw when getSection is called before init`, function() {
        let bd = new Build()
        assert.strict.throws(() => bd.getSection(px(3)), { name: 'Error', message: 'no init' })
        assert.strict.throws(() => bd.getSection(null), { name: 'Error', message: 'no init' })
    })

    it(`should throw when init receives an invalid mesh, and keep the previous state`, function() {
        let mp = 'invalid mesh.positions: must be an array, Float32Array or Float64Array whose length is a multiple of 3'
        let mi = 'invalid mesh.indices: must be an array, Uint16Array or Uint32Array of vertex indices whose length is a multiple of 3'
        let bd = new Build()
        for (let mesh of [undefined, null, {}, { positions: 'SECRET' }, { positions: [1] }]) {
            assert.strict.throws(() => bd.init(mesh), { name: 'Error', message: mp })
            assert.strict.equal(bd.isInit(), false)
        }
        let positions = box(0, 10, 0, 10, 0, 10)
        assert.strict.throws(() => bd.init({ positions, indices: [0, 1, 99999] }), { name: 'Error', message: mi })
        assert.strict.equal(bd.isInit(), false)

        bd.init({ positions })
        assert.strict.throws(() => bd.init({ positions: [1] }), { name: 'Error', message: mp })
        assert.strict.equal(bd.isInit(), true)
        assert.strict.deepStrictEqual(bd.getSection(px(3)), calcMeshSection({ positions }, px(3)))
    })

    it(`should throw when plane is invalid, and still work afterwards`, function() {
        let positions = box(0, 10, 0, 10, 0, 10)
        let bd = new Build()
        bd.init({ positions })
        assert.strict.throws(() => bd.getSection(), { name: 'Error', message: 'invalid plane.origin: must be an array of 3 finite numbers' })
        assert.strict.throws(() => bd.getSection({ origin: [0, 0, 0], normal: [0, 0, 0] }), { name: 'Error', message: 'invalid plane.normal: must be an array of 3 finite numbers with a length greater than 0' })
        assert.strict.deepStrictEqual(bd.getSection(px(3)), calcMeshSection({ positions }, px(3)))
    })

    it(`should build blocks at the 2nd call only, and test only the triangles near the plane from then on`, function() {
        //以子行程計各函數之呼叫次數: 第一次逐一檢查全部三角形, 第二次建立分塊, 其後只檢查平面經過之塊; 平面依序與x、x、y、z軸近乎垂直
        let file = fileURLToPath(new URL('./tools/meshSectionCountChild.mjs', import.meta.url))
        let p = spawnSync(process.execPath, [file, 'query'], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
        assert.strict.equal(p.status, 0, p.stderr)
        let rs = JSON.parse(p.stdout)
        assert.strict.deepStrictEqual(rs.map((r) => r.build), [0, 1, 0, 0])
        assert.strict.equal(rs[0].test, rs[0].nt)
        for (let r of rs.slice(1)) {
            assert.strict.ok(r.test > 0 && r.test < r.nt / 2, `${r.test} of ${r.nt}`)
        }
    })

})
