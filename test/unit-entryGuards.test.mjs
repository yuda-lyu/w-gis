/* eslint-disable no-new-wrappers */
//入口檢測與索引對位(帳本R-NUM、R-MSG、R-IDX、R-GRID); 部分案以new Number等包裝物件作無效輸入, 故停用no-new-wrappers
import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { spawnSync } from 'child_process'
import Delaunator from 'delaunator'
import polybooljs from 'polybooljs'
import aggregatePoints from '../src/aggregatePoints.mjs'
import bufferMultiPolygon from '../src/bufferMultiPolygon.mjs'
import buildFindPointInTiff from '../src/buildFindPointInTiff.mjs'
import calcContours from '../src/calcContours.mjs'
import calcDelaunay from '../src/calcDelaunay.mjs'
import calcVoronoi from '../src/calcVoronoi.mjs'
import clipPolygon from '../src/clipPolygon.mjs'
import convertCoordinate from '../src/convertCoordinate.mjs'
import findPointInKpBoxPolygons from '../src/findPointInKpBoxPolygons.mjs'
import findPointInKpPolygons from '../src/findPointInKpPolygons.mjs'
import fixGeometryMultiPolygon from '../src/fixGeometryMultiPolygon.mjs'
import flattenMultiPolygon from '../src/flattenMultiPolygon.mjs'
import getAreaRingString from '../src/getAreaRingString.mjs'
import getBox from '../src/getBox.mjs'
import getBoxFromGeojson from '../src/getBoxFromGeojson.mjs'
import getKpFeatureFromGeojson from '../src/getKpFeatureFromGeojson.mjs'
import getPointDepth from '../src/getPointDepth.mjs'
import interp2Grid from '../src/interp2Grid.mjs'
import interp2Kriging from '../src/interp2Kriging.mjs'
import interp2NaturalNeighbor from '../src/interp2NaturalNeighbor.mjs'
import interp2Normalize from '../src/interp2Normalize.mjs'
import interp2Raster from '../src/interp2Raster.mjs'
import intersectPolygon from '../src/intersectPolygon.mjs'
import isPointInPolygons from '../src/isPointInPolygons.mjs'
import normalizeArray from '../src/normalizeArray.mjs'
import ptsXtoArr from '../src/ptsXtoArr.mjs'
import ptsXYtoArr from '../src/ptsXYtoArr.mjs'
import ptsXYZtoArr from '../src/ptsXYZtoArr.mjs'
import ptsXYZVtoArr from '../src/ptsXYZVtoArr.mjs'
import ptXYtoObj from '../src/ptXYtoObj.mjs'
import simplifyMultiPolygon from '../src/simplifyMultiPolygon.mjs'
import splineMultiPolygon from '../src/splineMultiPolygon.mjs'
import unionPolygon from '../src/unionPolygon.mjs'
import writeTiff from '../src/writeTiff.mjs'


let fdTmp = path.resolve('test/_tmp/unit-entryGuards')


//以子行程呼叫src函數, 逾時即殺掉(舊碼對網格間距0等輸入不終止)
function callInChild(name, args) {
    let r = spawnSync(process.execPath, ['./test/tools/runCall.mjs', `./src/${name}.mjs`, JSON.stringify(args)], { encoding: 'utf8', timeout: 30000, windowsHide: true })
    assert.ok(!r.error, `子行程逾時或無法啟動: ${r.error && r.error.code}`)
    return JSON.parse(r.stdout)
}


//線性同餘產生器, 固定種子
function lcg(seed) {
    let s = seed
    return () => {
        s = (s * 48271) % 2147483647
        return s / 2147483647
    }
}


//凸包頂點數(monotone chain, 不含邊上共線點), 供尤拉公式之獨立參考
function hullSize(pts) {
    let ps = [...pts].sort((a, b) => a.x - b.x || a.y - b.y)
    let cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
    let half = (arr) => {
        let h = []
        for (let p of arr) {
            while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) {
                h.pop()
            }
            h.push(p)
        }
        h.pop()
        return h
    }
    return half(ps).length + half([...ps].reverse()).length
}


//點是否在多邊形內(射線法), 頂點為{x,y}陣列
function inPoly(p, poly) {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        let a = poly[i]
        let b = poly[j]
        if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) {
            c = !c
        }
    }
    return c
}


//擷取console.log輸出
function captureLog(fun) {
    let org = console.log
    let logs = []
    console.log = (...args) => {
        logs.push(args.map((v) => String(typeof v === 'object' ? JSON.stringify(v) : v)).join(' '))
    }
    try {
        fun()
    }
    finally {
        console.log = org
    }
    return logs.join('\n')
}


//各格值逐一相異之內插替身: z = x*100 + y
let funKrigingId = (psSrc, psTar) => psTar.map((p) => ({ x: p.x, y: p.y, z: p.x * 100 + p.y }))

//固定數據點
let PS = [{ x: 243, y: 206, z: 95 }, { x: 233, y: 225, z: 146 }, { x: 21, y: 325, z: 22 }, { x: 953, y: 28, z: 223 }, { x: 1092, y: 290, z: 39 }, { x: 744, y: 200, z: 191 }, { x: 174, y: 3, z: 22 }, { x: 537, y: 368, z: 249 }, { x: 1151, y: 371, z: 86 }, { x: 814, y: 252, z: 125 }]


describe(`unit-entryGuards`, function() {
    this.timeout(180000)

    before(function() {
        fs.rmSync(fdTmp, { recursive: true, force: true })
        fs.mkdirSync(fdTmp, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdTmp, { recursive: true, force: true })
    })

    describe(`interp2Grid遮罩格(R-IDX)`, function() {
        //spec: JSDoc: funValid回false之格點, grds為null(returnGrid為false時不列入); 其餘格點之值不因遮罩而改變
        let masked = new Set(['0,0', '2,3', '1,1'])
        let funValid = (x, y) => !masked.has(`${x},${y}`)
        let grdsRef = [
            [null, 100, 200],
            [1, null, 201],
            [2, 102, 202],
            [3, 103, null],
        ]

        it(`funValid任一格回false時不拋錯, 遮罩格為null, 其餘格值對位, zmin與zmax只取有效值`, async function() {
            let r = await interp2Grid(PS, 0, 2, 1, 0, 3, 1, { funValid, funKriging: funKrigingId })
            assert.strict.deepStrictEqual(r.grds, grdsRef)
            assert.strict.equal(r.xnum, 3)
            assert.strict.equal(r.ynum, 4)
            assert.strict.equal(r.zmin, 1)
            assert.strict.equal(r.zmax, 202)
        })

        it(`inverseKeyY為true時列序反轉而遮罩格仍對位`, async function() {
            let r = await interp2Grid(PS, 0, 2, 1, 0, 3, 1, { funValid, funKriging: funKrigingId, inverseKeyY: true })
            assert.strict.deepStrictEqual(r.grds, [...grdsRef].reverse())
        })

        it(`funValid回傳Promise時同樣遮罩; returnGrid為false時只回有效格點且不含null`, async function() {
            let r = await interp2Grid(PS, 0, 2, 1, 0, 3, 1, { funValid: async (x, y) => funValid(x, y), funKriging: funKrigingId, returnGrid: false })
            assert.strict.equal(r.length, 9)
            assert.strict.deepStrictEqual(r.map((v) => v.z), [1, 2, 3, 100, 102, 103, 200, 201, 202])
        })

        it(`內建克利金: 遮罩後有效格之值與未遮罩之同一網格逐位相同`, async function() {
            let args = [PS, 0, 1200, 400, 0, 400, 100]
            let full = await interp2Grid(...args)
            let fv = (x, y) => !((x === 0 && y === 0) || (x === 800 && y === 200))
            let part = await interp2Grid(...args, { funValid: fv })
            let want = full.grds.map((row, iy) => row.map((v, ix) => fv(ix * 400, iy * 100) ? v : null))
            assert.strict.deepStrictEqual(part.grds, want)
        })

        it(`funAdjust回null作遮罩時zmin不把null當0; 回數字字串時zmin與zmax為數值; 全部無效時zmin與zmax為null`, async function() {
            let r1 = await interp2Grid(PS, 1, 2, 1, 1, 2, 1, { funKriging: funKrigingId, funAdjust: (x, y, z) => (x === 1 && y === 1) ? null : z })
            assert.strict.equal(r1.grds[0][0], null)
            assert.strict.equal(r1.zmin, 102)
            assert.strict.equal(r1.zmax, 202)
            let r2 = await interp2Grid(PS, 1, 2, 1, 1, 2, 1, { funKriging: funKrigingId, funAdjust: (x, y, z) => (x === 1 && y === 1) ? '-' : `${z}` })
            assert.strict.equal(r2.zmin, 102)
            assert.strict.equal(r2.zmax, 202)
            let r3 = await interp2Grid(PS, 1, 2, 1, 1, 2, 1, { funKriging: funKrigingId, funAdjust: () => null })
            assert.strict.equal(r3.zmin, null)
            assert.strict.equal(r3.zmax, null)
        })

        it(`全部格點被遮罩時拋no vpts且不印出網格參數`, async function() {
            let err = null
            let logs = []
            let org = console.log
            console.log = (...args) => logs.push(args.join(' '))
            try {
                await interp2Grid(PS, 7001, 7002, 1, 9001, 9002, 1, { funValid: () => false })
            }
            catch (e) {
                err = e
            }
            finally {
                console.log = org
            }
            assert.strict.equal(err.message, 'no vpts')
            assert.ok(!logs.join('\n').includes('7001'), '不得印出輸入值')
        })

    })

    describe(`funKriging回{ err }之拒絕原因(R-MSG)`, function() {
        //spec: JSDoc @returns: funKriging回{ err }時reject, 內建interp2Kriging之固定原因附於訊息; 其他err不寫入訊息(可能含資料值); err一律置於Error之errKriging欄位
        let rejectsWith = async (pm, message, errKriging) => {
            await assert.rejects(pm, (e) => {
                assert.strict.equal(e.message, message)
                assert.strict.equal(e.errKriging, errKriging)
                return true
            })
        }

        it(`interp2Grid: 數據點全無效時(內建interp2Kriging)訊息帶其固定原因`, async function() {
            let pts = [{ x: '-', y: 1, z: 1 }, { x: 2, y: 'NP', z: 2 }]
            let m = 'funKriging returned an error: psSrc has no effective data'
            await rejectsWith(interp2Grid(pts, 0, 1, 1, 0, 1, 1), m, 'psSrc has no effective data')
            await rejectsWith(interp2Grid(pts, 0, 1, 1, 0, 1, 1, { returnGrid: false }), m, 'psSrc has no effective data')
        })

        it(`interp2Grid: 自給funKriging之err不寫入訊息, 原值置於errKriging, 且不呼叫funAdjust`, async function() {
            let adjusted = 0
            let funAdjust = (x, y, z) => {
                adjusted++
                return z
            }
            let errObj = { code: 7, row: 'SECRET' }
            await rejectsWith(interp2Grid(PS, 0, 1, 1, 0, 1, 1, { funKriging: () => ({ err: 'bad value SECRET at row 3' }), funAdjust }), 'funKriging returned an error', 'bad value SECRET at row 3')
            await rejectsWith(interp2Grid(PS, 0, 1, 1, 0, 1, 1, { funKriging: async () => ({ err: errObj }), funAdjust }), 'funKriging returned an error', errObj)
            assert.strict.equal(adjusted, 0)
        })

        it(`interp2Raster: funKriging回{ err }時同樣帶原因reject`, async function() {
            let ops = [{ x: 121, y: 25, z: 1 }, { x: 121.002, y: 25.002, z: 2 }]
            await rejectsWith(interp2Raster(ops, { funKriging: () => ({ err: 'psSrc has no effective data' }) }), 'funKriging returned an error: psSrc has no effective data', 'psSrc has no effective data')
            await rejectsWith(interp2Raster(ops, { funKriging: () => ({ err: 'SECRET' }) }), 'funKriging returned an error', 'SECRET')
        })

    })

    describe(`calcDelaunay與calcVoronoi之索引(R-IDX)`, function() {
        //spec: JSDoc: 三角網格列出全部三角形; 無效點略過, returnPoint回傳最近之有效原始點

        let rnd = lcg(12345)
        let pts25 = Array.from({ length: 25 }, (v, i) => ({ x: rnd() * 1000 + i * 0.001, y: rnd() * 1000, id: `p${i}` }))

        let setOf = (tris) => new Set(tris.map((t) => [t.n0, t.n1, t.n2].sort((a, b) => a - b).join('-')))

        it(`25點之三角形數等於尤拉公式2n-2-h, 且與delaunator直接輸出之三角形集合一致`, function() {
            let r = calcDelaunay(pts25)
            let h = hullSize(pts25)
            assert.strict.equal(r.triangles.length, 2 * 25 - 2 - h)
            let d = Delaunator.from(pts25, (p) => p.x, (p) => p.y)
            assert.strict.equal(r.triangles.length, d.triangles.length / 3)
            let ref = new Set()
            for (let i = 0; i < d.triangles.length; i += 3) {
                ref.add([d.triangles[i], d.triangles[i + 1], d.triangles[i + 2]].sort((a, b) => a - b).join('-'))
            }
            assert.strict.deepStrictEqual(setOf(r.triangles), ref)
            assert.ok(r.triangles.length > 25, '前提: 本資料三角形數大於點數')
        })

        it(`三角形少於點數時不出現undefined; 1點、2點、全部重合點時為空陣列`, function() {
            assert.strict.deepStrictEqual(calcDelaunay([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]).triangles.length, 1)
            for (let ps of [[{ x: 0, y: 0 }], [{ x: 0, y: 0 }, { x: 1, y: 1 }], [{ x: 2, y: 3 }, { x: 2, y: 3 }, { x: 2, y: 3 }], [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 1 }]]) {
                assert.strict.deepStrictEqual(calcDelaunay(ps).triangles, [])
            }
        })

        for (let [name, fun] of [['calcDelaunay', calcDelaunay], ['calcVoronoi', calcVoronoi]]) {
            it(`${name}: 無效點在前與穿插時returnPoint回傳最近之有效原始點`, function() {
                let ps = [{ x: '-', y: '-', tag: 'bad' }, { x: 0.1, y: 0.1, tag: 'a' }, { x: null, y: 2, tag: 'bad2' }, { x: 5, y: 0.2, tag: 'b' }, { x: 2, y: 4, tag: 'c' }, { x: 6, y: 5, tag: 'd' }]
                let o = fun(ps, { withFinder: true })
                for (let p of ps.filter((v) => typeof v.x === 'number')) {
                    assert.strict.deepStrictEqual(o.funFindIn({ x: p.x, y: p.y }, { returnPoint: true }), p)
                }
                assert.strict.deepStrictEqual(o.funFindIn({ x: '5.1', y: '0.1' }, { returnPoint: true }).tag, 'b')
            })
            it(`${name}: funFindIn之x、y須為有效數字, 訊息不含輸入值`, function() {
                let o = fun([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], { withFinder: true })
                assert.throws(() => o.funFindIn({ x: '0x10', y: 1 }), { message: 'invalid x: must be a valid number' })
                assert.throws(() => o.funFindIn({ x: 1, y: Infinity }), { message: 'invalid y: must be a valid number' })
                assert.throws(() => o.funFindIn('SECRET'), { message: 'invalid p: must be a non-empty object' })
            })
        }

        //spec: JSDoc @returns: polygons[i]對應第i個有效點(與funFindIn回傳之指標一致); 重合點只有其中一個有區塊, 整個落在外框外者亦無區塊, 無區塊者以[]佔位
        let polyOf = (r, i) => r.polygons[i].slice(0, -1).map((k) => r.nodes[k])

        //逐有效點斷言: funFindIn所得指標之區塊含該點; 非[]之區塊含其對應之有效點; 每個相異座標恰有一個非[]區塊
        let assertAligned = (eff, r) => {
            assert.strict.equal(r.polygons.length, eff.length)
            let has = new Map()
            eff.forEach((p, i) => {
                let k = `${p.x},${p.y}`
                if (r.polygons[i].length > 0) {
                    assert.ok(inPoly(p, polyOf(r, i)), `polygons[${i}]須含第${i}個有效點(${k})`)
                    has.set(k, (has.get(k) || 0) + 1)
                }
                else {
                    assert.strict.deepStrictEqual(r.polygons[i], [])
                }
                let j = r.funFindIn(p)
                assert.ok(r.polygons[j] && r.polygons[j].length > 0 && inPoly(p, polyOf(r, j)), `polygons[funFindIn(${k})]須含該點, funFindIn=${j}`)
            })
            assert.strict.deepStrictEqual([...has.values()], new Array(new Set(eff.map((p) => `${p.x},${p.y}`)).size).fill(1))
        }

        it(`calcVoronoi: 重複點以[]佔位, polygons[i]對應第i個有效點, polygons[funFindIn(p)]含p`, function() {
            let ps = [{ x: 0, y: 0 }, { x: 10, y: 1 }, { x: 0, y: 0 }, { x: 3, y: 8 }, { x: 9, y: 9 }, { x: 5, y: 4 }]
            let r = calcVoronoi(ps, { withFinder: true })
            assert.strict.deepStrictEqual(r.polygons.map((g) => g.length === 0), [false, false, true, false, false, false])
            assertAligned(ps, r)
        })

        it(`calcVoronoi: 無效點略過後之指標仍與polygons對位(多組重複)`, function() {
            let ps = [{ x: '-', y: 1 }, { x: 5, y: 4 }, { x: 0, y: 0 }, { x: 5, y: 4 }, { x: 10, y: 1 }, { x: null, y: 0 }, { x: 0, y: 0 }, { x: 3, y: 8 }, { x: 5, y: 4 }, { x: 9, y: 9 }]
            let eff = ps.filter((p) => typeof p.x === 'number')
            let r = calcVoronoi(ps, { withFinder: true })
            assertAligned(eff, r)
            for (let p of eff) {
                let i = r.funFindIn(p)
                assert.strict.deepStrictEqual(r.funFindIn(p, { returnPoint: true }), eff[i])
                assert.strict.deepStrictEqual([eff[i].x, eff[i].y], [p.x, p.y])
            }
        })

        it(`calcVoronoi: 超過20個重合點時仍只有funFindIn指向之一個區塊, 其餘[]`, function() {
            let ps = Array.from({ length: 30 }, () => ({ x: 3, y: 3 }))
            let r = calcVoronoi(ps, { withFinder: true, box: { xb0: -2, yb0: -2, xb1: 12, yb1: 12 } })
            assertAligned(ps, r)
        })

        it(`calcVoronoi: 區塊整個落在給定外框之外者以[]佔位, 其後之區塊仍對位`, function() {
            let ps = [{ x: 100, y: 100 }, { x: 0, y: 0 }, { x: 4, y: 1 }, { x: 1, y: 5 }, { x: 4, y: 4 }]
            let r = calcVoronoi(ps, { withFinder: true, box: { xb0: -1, yb0: -1, xb1: 6, yb1: 6 } })
            assert.strict.equal(r.polygons.length, ps.length)
            assert.strict.deepStrictEqual(r.polygons[0], [])
            for (let i = 1; i < ps.length; i++) {
                assert.ok(inPoly(ps[i], polyOf(r, i)), `polygons[${i}]須含第${i}個點`)
                assert.strict.equal(r.funFindIn(ps[i]), i)
            }
        })

        it(`calcVoronoi: scaleBox無效改用預設; box之值無效拋固定訊息`, function() {
            let ps = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: 8 }, { x: 9, y: 9 }]
            let def = calcVoronoi(ps)
            for (let scaleBox of ['0x10', Infinity, 'abc', -1, 0]) {
                assert.strict.deepStrictEqual(calcVoronoi(ps, { scaleBox }), def)
            }
            assert.throws(() => calcVoronoi(ps, { box: { xb0: '0x10', yb0: 0, xb1: 1, yb1: 1 } }), { message: 'invalid opt.box.xb0: must be a valid number' })
            assert.throws(() => calcVoronoi(ps, { box: { xb0: 0, yb0: 0, xb1: 1, yb1: 'SECRET' } }), { message: 'invalid opt.box.yb1: must be a valid number' })
        })

    })

    describe(`aggregatePoints逐點檢測(R-NUM)`, function() {
        //spec: JSDoc: x、y、z須為有效數字, 無效點略過; 分格與挑選以轉換值計算; 回傳原點物件
        it(`z為數字字串時依數值挑選`, function() {
            let ops = [{ x: 0.1, y: 0.1, z: '10', id: 'a' }, { x: 0.2, y: 0.2, z: '9', id: 'b' }]
            assert.strict.equal(aggregatePoints(ops, 0, 1, 0, 1, { modePick: 'min' })[0], ops[1])
            assert.strict.equal(aggregatePoints(ops, 0, 1, 0, 1, { modePick: 'max' })[0], ops[0])
        })

        it(`x、y或z無效之點略過, 不輸出`, function() {
            let ops = [
                { x: null, y: 0.5, z: 1 },
                { x: '-', y: 0.5, z: 2 },
                { x: 5.5, y: 0.5, z: '-' },
                { x: 6.5, y: 0.5, z: NaN },
                { x: 7.5, y: 0.5, z: Infinity },
                { x: 8.5, y: '0x1', z: 3 },
                { x: 9.5, y: undefined, z: 3 },
                null,
                { x: 3.5, y: 0.5, z: 4, id: 'ok' },
                { x: '4.5', y: ' 0.5 ', z: '7', id: 'str' },
            ]
            assert.strict.deepStrictEqual(aggregatePoints(ops, 0, 1, 0, 1), [ops[8], ops[9]])
        })

        it(`全部點無效時回傳空陣列`, function() {
            assert.strict.deepStrictEqual(aggregatePoints([{ x: '-', y: 1, z: 1 }, null], 0, 1, 0, 1), [])
        })

        it(`必給參數無效即拋固定訊息; dx與dy須大於0`, function() {
            let ops = [{ x: 1, y: 1, z: 1 }]
            for (let v of [0, -1, '0x10', Infinity, 'abc']) {
                assert.throws(() => aggregatePoints(ops, 0, v, 0, 1), { message: 'invalid dx: must be a positive number' })
                assert.throws(() => aggregatePoints(ops, 0, 1, 0, v), { message: 'invalid dy: must be a positive number' })
            }
            assert.throws(() => aggregatePoints(ops, 'SECRET', 1, 0, 1), { message: 'invalid xmin: must be a valid number' })
            assert.throws(() => aggregatePoints(ops, 0, 1, Infinity, 1), { message: 'invalid ymin: must be a valid number' })
        })

        it(`opt只讀自有屬性, 繼承之modePick不生效`, function() {
            let ops = [{ x: 0.1, y: 0.1, z: 1 }, { x: 0.2, y: 0.2, z: 2 }]
            assert.strict.equal(aggregatePoints(ops, 0, 1, 0, 1, Object.create({ modePick: 'max' }))[0], ops[0])
        })

    })

    describe(`convertCoordinate座標守門(R-NUM)`, function() {
        //spec: JSDoc: ps為座標(x,y)陣列, 長度2且兩元素為有效數字(數字字串轉值後使用), 其餘拋錯, 先於proj4
        let msg = 'invalid ps: must be an array of 2 valid numbers'
        it(`非長度2之有效數字陣列一律拋固定訊息`, function() {
            let bads = ['ab', [121], [121, 24, 5], [121, 24, 5, 6], { x: 121, y: 24 }, null, undefined, 121, [121, 'abc'], [NaN, 24], [Infinity, 24], ['0x10', 24], [new Number(121), 24], [121, null], new Float64Array([121, 24]), []]
            for (let ps of bads) {
                assert.throws(() => convertCoordinate('WGS84', 'TWD97TM2', ps), { message: msg })
            }
        })

        it(`守門先於proj4(座標系統代碼無效時仍先拋座標之訊息)`, function() {
            assert.throws(() => convertCoordinate('NOT_A_CODE', 'TWD97TM2', [121]), { message: msg })
        })

        it(`數字字串轉值後使用, 結果同數值輸入`, function() {
            assert.strict.deepStrictEqual(convertCoordinate('WGS84', 'TWD97TM2', ['121', ' 24 ']), convertCoordinate('WGS84', 'TWD97TM2', [121, 24]))
        })

    })

    describe(`網格間距須大於0(R-GRID)`, function() {
        //spec: JSDoc: xmin、xmax、ymin、ymax為有效數字, dx、dy須大於0且足以使座標累加前進, 否則拋錯
        let pts = [{ x: 0, y: 0, z: 1 }, { x: 1, y: 1, z: 2 }, { x: 0, y: 1, z: 3 }]

        for (let [name, args, message] of [
            ['dx為0', [pts, 0, 1, 0, 0, 1, 1], 'invalid dx: must be a positive number'],
            ['dx為負值', [pts, 0, 1, -1, 0, 1, 1], 'invalid dx: must be a positive number'],
            ['dx為字串0', [pts, 0, 1, '0', 0, 1, 1], 'invalid dx: must be a positive number'],
            ['dy為0', [pts, 0, 1, 1, 0, 1, 0], 'invalid dy: must be a positive number'],
            ['dy為負值', [pts, 0, 1, 1, 0, 1, -0.5], 'invalid dy: must be a positive number'],
            ['xmax為Infinity', [pts, 0, '__Infinity__', 1, 0, 1, 1], 'invalid xmax: must be a valid number'],
            ['xmin為十六進位字串', [pts, '0x1', 2, 1, 0, 1, 1], 'invalid xmin: must be a valid number'],
            ['ymin為NaN', [pts, 0, 1, 1, '__NaN__', 1, 1], 'invalid ymin: must be a valid number'],
            ['dx相對座標過小而無法前進', [pts, 1e20, 1e20, 1, 0, 1, 1], 'invalid dx: must be large enough to advance the x coordinate'],
            ['dy相對座標過小而無法前進', [pts, 0, 1, 1, -1e20, -1e20, 1], 'invalid dy: must be large enough to advance the y coordinate'],
        ]) {
            it(`interp2Grid: ${name}即reject固定訊息(子行程)`, function() {
                assert.strict.deepStrictEqual(callInChild('interp2Grid', args), { ok: false, message })
            })
        }

        it(`interp2Grid: xmin大於xmax之訊息不含值; 數字字串之網格參數結果同數值`, async function() {
            await assert.rejects(interp2Grid(pts, 2, 1, 1, 0, 1, 1), { message: 'invalid xmin: must be less than or equal to xmax' })
            await assert.rejects(interp2Grid(pts, 0, 1, 1, 2, 1, 1), { message: 'invalid ymin: must be less than or equal to ymax' })
            let a = await interp2Grid(pts, '0', '1', '0.5', '0', '1', '0.5', { funKriging: funKrigingId })
            let b = await interp2Grid(pts, 0, 1, 0.5, 0, 1, 0.5, { funKriging: funKrigingId })
            assert.strict.deepStrictEqual(a, b)
        })

        it(`interp2Grid之opt只讀自有屬性, 繼承之returnGrid不生效`, async function() {
            let r = await interp2Grid(pts, 0, 1, 1, 0, 1, 1, Object.create({ returnGrid: false }))
            assert.strict.equal(r.xnum, 2)
        })

        //spec: interp2Raster: opt之dx、dy、dxAgr、dyAgr無效改用預設; dxAgr預設dx*2、dyAgr預設dy*2
        let ops = []
        let r2 = lcg(777)
        for (let i = 0; i < 60; i++) {
            ops.push({ x: 121 + r2() * 0.06, y: 25 + r2() * 0.05, z: Math.floor(r2() * 1000) + i })
        }
        let funK = (psSrc, psTar) => psTar.map((p) => ({ x: p.x, y: p.y, z: psSrc.length }))

        it(`interp2Raster: opt.dx、dy非正或無效改用預設`, async function() {
            let def = await interp2Raster(ops, { funKriging: funK })
            for (let v of [0, -1, '0x1', Infinity]) {
                let r = await interp2Raster(ops, { funKriging: funK, dx: v, dy: v })
                assert.strict.deepStrictEqual(r, def)
            }
            assert.strict.equal(def.dx, 0.000979087)
            assert.strict.equal(def.dy, 0.000906247)
        })

        it(`interp2Raster: dxAgr預設為dx*2(非dy*2); dxAgr與dyAgr非正改用預設`, async function() {
            let opt = { funKriging: funK, dx: 0.004, dy: 0.002 }
            let r = await interp2Raster(ops, opt)
            let xmin = Math.min(...ops.map((p) => p.x))
            let ymin = Math.min(...ops.map((p) => p.y))
            let want = aggregatePoints(ops, xmin, 0.008, ymin, 0.004)
            let old = aggregatePoints(ops, xmin, 0.004, ymin, 0.004)
            assert.ok(JSON.stringify(want) !== JSON.stringify(old), '前提: dx*2與dy*2之聚合結果不同')
            assert.strict.deepStrictEqual(r.pts, want)
            let r0 = await interp2Raster(ops, { ...opt, dxAgr: 0, dyAgr: -1 })
            assert.strict.deepStrictEqual(r0.pts, want)
            let r1 = await interp2Raster(ops, { ...opt, dxAgr: 0.012, dyAgr: 0.006 })
            assert.strict.deepStrictEqual(r1.pts, aggregatePoints(ops, xmin, 0.012, ymin, 0.006))
        })

        it(`interp2Raster: 座標為數字字串時範圍同數值, 全無有效座標拋固定訊息`, async function() {
            let sops = ops.map((p) => ({ x: `${p.x}`, y: `${p.y}`, z: `${p.z}` }))
            let a = await interp2Raster(sops, { funKriging: funK, dx: 0.004, dy: 0.002 })
            let b = await interp2Raster(ops, { funKriging: funK, dx: 0.004, dy: 0.002 })
            assert.strict.deepStrictEqual({ ...a, pts: null }, { ...b, pts: null })
            assert.strict.equal(a.pts.length, b.pts.length)
            await assert.rejects(interp2Raster([{ x: '-', y: 'NP', z: 1 }]), { message: 'invalid ops: must contain valid x and y coordinates' })
        })

    })

    describe(`等值線樣式之零值(R-NUM)`, function() {
        //spec: JSDoc: fillOpacity、lineOpacity為0至1, lineWidth為0以上, 0為有效值; 無效改用預設0.2、1、1
        let styleOf = (opt) => {
            let r = calcContours(PS, { withStyle: true, ...opt })
            return r[0].style
        }

        it(`0為有效值, 超出範圍或非數字改用預設`, function() {
            let s0 = styleOf({ fillOpacity: 0, lineOpacity: 0, lineWidth: 0 })
            assert.strict.equal(s0['fill-opacity'], 0)
            assert.strict.equal(s0['stroke-opacity'], 0)
            assert.strict.equal(s0['stroke-width'], 0)
            let s1 = styleOf({ fillOpacity: 5, lineOpacity: -0.1, lineWidth: -1 })
            assert.strict.equal(s1['fill-opacity'], 0.2)
            assert.strict.equal(s1['stroke-opacity'], 1)
            assert.strict.equal(s1['stroke-width'], 1)
            let s2 = styleOf({ fillOpacity: '0.5', lineWidth: '0x2' })
            assert.strict.equal(s2.fillOpacity, 0.5)
            assert.strict.equal(s2.weight, 1)
        })

        it(`清理後無有效數據點時回傳{ err }而不拋TypeError`, function() {
            assert.strict.deepStrictEqual(calcContours([{ x: '-', y: 1, z: 1 }]), { err: 'points has no effective data' })
        })

        it(`裁切失敗時回傳{ err }而不拋錯(帳本R-CT1之d、f), 訊息指明鍵名`, function() {
            assert.strict.deepStrictEqual(
                calcContours(PS, { clipInner: [[[['a', 'b']]]] }),
                { err: 'can not clip contours by opt.clipInner, must be a polygon or multipolygon of effective numbers without empty rings' }
            )
        })

    })

    describe(`數值入口以有效數字判定(R-NUM)`, function() {
        //spec: 帳本R-NUM: Infinity、'Infinity'、'0x10'、'0b11'、'1e400'、'1e-400'、包裝物件為無效
        let bad = [Infinity, 'Infinity', '0x10', '0b11', '1e400', '1e-400', new Number(1)]

        it(`ptsXtoArr系列略過含無效值之點, 非陣列回[]`, function() {
            for (let v of bad) {
                assert.strict.deepStrictEqual(ptsXtoArr([[v], [3]]), [{ x: 3, ind: 1 }])
                assert.strict.deepStrictEqual(ptsXYtoArr([[v, 1], [3, 4]]), [{ x: 3, y: 4, ind: 1 }])
                assert.strict.deepStrictEqual(ptsXYZtoArr([[1, 2, v], [3, 4, 5]]), [{ x: 3, y: 4, z: 5, ind: 1 }])
                assert.strict.deepStrictEqual(ptsXYZVtoArr([[1, 2, 3, v], [3, 4, 5, 6]]), [{ x: 3, y: 4, z: 5, v: 6, ind: 1 }])
            }
            assert.strict.deepStrictEqual(ptsXtoArr('123'), [])
            assert.strict.deepStrictEqual(ptsXYtoArr('12'), [])
            assert.strict.deepStrictEqual(ptsXYZtoArr({ a: { x: 1, y: 2, z: 3 } }), [])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(5), [])
            assert.strict.deepStrictEqual(ptsXYtoArr([[' 1 ', '2']]), [{ x: 1, y: 2, ind: 0 }])
        })

        it(`查詢點含無效值時拋既有之訊息`, function() {
            let pgs = [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]
            assert.strict.deepStrictEqual(ptXYtoObj(['0x10', 1]), {})
            assert.strict.deepStrictEqual(ptXYtoObj({ x: 1, y: Infinity }), {})
            assert.strict.deepStrictEqual(ptXYtoObj(['3', '4']), { x: 3, y: 4 })
            assert.throws(() => findPointInKpPolygons([Infinity, 1], { a: pgs }), { message: 'p need to be [x,y] or {x,y}' })
            assert.throws(() => findPointInKpBoxPolygons(['0x1', 1], {}), { message: 'p need to be [x,y] or {x,y}' })
            assert.throws(() => isPointInPolygons([1, '1e400'], pgs), { message: 'p needs to be [x,y] or {x,y}' })
        })

        it(`normalizeArray剔除Infinity與非十進位字串`, function() {
            assert.strict.deepStrictEqual(normalizeArray([1, 2, Infinity, '0x10']), normalizeArray([1, 2]))
            assert.strict.deepStrictEqual(normalizeArray([[1, 5], [2, 6], [3, Infinity]]), normalizeArray([[1, 5], [2, 6]]))
            assert.strict.deepStrictEqual(normalizeArray(['1', '2']), normalizeArray([1, 2]))
        })

        it(`interp2Normalize: 數字字串之值正規化, scale無效改用預設`, function() {
            let r = interp2Normalize([{ x: 0, y: 0, z: '1' }, { x: '1', y: 1, z: '3' }])
            assert.strict.deepStrictEqual(r.ps.map((p) => [p.x, p.y, p.z]), [[0, 0, 0], [1, 1, 1]])
            assert.strict.equal(r.nv('0.5', 'x'), 0.5)
            assert.strict.equal(r.inv('0.5', 'z'), 2)
            assert.strict.equal(r.nv(Infinity, 'x'), null)
            let s = interp2Normalize([{ x: 0, y: 0, z: 1 }, { x: 1, y: 1, z: 3 }], { scale: '0x10' })
            assert.strict.equal(s.ps[1].x, 1)
        })

        it(`interp2Kriging與interp2NaturalNeighbor之scale為'0x10'時改用預設`, function() {
            let psTar = [{ x: 500, y: 200 }]
            assert.strict.deepStrictEqual(interp2Kriging(PS, psTar, { scale: '0x10' }), interp2Kriging(PS, psTar))
            assert.strict.deepStrictEqual(interp2Kriging(PS, psTar, { ls: 'abc', noise: Infinity }), interp2Kriging(PS, psTar))
            let zs = []
            let funInterpFragment = (m) => {
                zs.push(m.z)
                return m.v
            }
            interp2NaturalNeighbor(PS, psTar, { scale: '0x10', funInterpFragment })
            assert.ok(zs.length > 0 && zs.every((z) => z >= 0 && z <= 1), '正規化值須落於0至1')
        })

        it(`interp2Kriging: 內插值非有限數時z為null`, function() {
            //兩個同座標而值相異之數據點使半變異圖擬合得NaN
            let r = interp2Kriging([{ x: 1, y: 1, z: 5 }, { x: 1, y: 1, z: 7 }], { x: 1.5, y: 1.2 }, { method: 'invall' })
            assert.strict.deepStrictEqual(r, { x: 1.5, y: 1.2, z: null })
        })

        it(`getAreaRingString: 字串不再當座標點, 數字字串座標仍可用`, function() {
            assert.strict.equal(getAreaRingString(['00', '90', '09']), 0)
            assert.strict.equal(getAreaRingString([[0, 0], ['10', 0], [10, '10'], [0, 10]]), 100)
        })

        it(`bufferMultiPolygon之w無效拋固定訊息; 多邊形簡化平滑與修復之數值opt無效改用預設`, function() {
            let pgs = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
            for (let w of ['Infinity', Infinity, '0x1', 'SECRET']) {
                assert.throws(() => bufferMultiPolygon(pgs, w), { message: 'invalid w: must be a valid number' })
            }
            assert.strict.deepStrictEqual(fixGeometryMultiPolygon(pgs, { w: Infinity }), fixGeometryMultiPolygon(pgs))
            assert.strict.deepStrictEqual(simplifyMultiPolygon(pgs, { tolerance: '0x1' }), simplifyMultiPolygon(pgs))
            assert.strict.deepStrictEqual(splineMultiPolygon(pgs, { resolution: '0x100', sharpness: Infinity }), splineMultiPolygon(pgs))
        })

        it(`getBox與getBoxFromGeojson: 非有限之範圍回null`, function() {
            let pgs = [[[0, 0], [Infinity, 1], [1, 2]]]
            assert.strict.deepStrictEqual(getBox(pgs), { xmin: 0, ymin: 0, xmax: null, ymax: 2 })
            let gj = { type: 'MultiPolygon', coordinates: [[[[0, 0], [Infinity, 1], [1, 2]]]] }
            assert.strict.deepStrictEqual(getBoxFromGeojson(gj, { toTurfMultiPolygon: false }), { xmin: 0, ymin: 0, xmax: null, ymax: 2 })
        })

        //spec: JSDoc: 範圍值須為有限number, 否則null; 字串座標參與比較而成字串之界值不得轉為數字回傳(字典序之'9'大於'10', 轉值得錯誤界值)
        it(`getBox與getBoxFromGeojson: 座標混有數字字串時, 字典序比較所得之界值回null而非錯誤之數字`, function() {
            let ring = [[1, 0], ['9', 1], ['10', 2]]
            assert.strict.deepStrictEqual(getBox([ring]), { xmin: 1, ymin: 0, xmax: null, ymax: 2 })
            let gj = { type: 'MultiPolygon', coordinates: [[ring]] }
            assert.strict.deepStrictEqual(getBoxFromGeojson(gj, { toTurfMultiPolygon: false }), { xmin: 1, ymin: 0, xmax: null, ymax: 2 })
        })

        it(`opt.epsilon無效時改用預設1e-12, 數字字串轉值後使用`, function() {
            let a = [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]]
            let b = [[[1, 1], [3, 1], [3, 3], [1, 3], [1, 1]]]
            for (let fun of [clipPolygon, intersectPolygon, unionPolygon, flattenMultiPolygon]) {
                let args = fun === flattenMultiPolygon ? [[a, b]] : [a, b]
                polybooljs.epsilon(0.123)
                fun(...args, { epsilon: 'abc' })
                assert.strict.equal(polybooljs.epsilon(), 1e-12)
                fun(...args, { epsilon: '1e-9' })
                assert.strict.equal(polybooljs.epsilon(), 1e-9)
                polybooljs.epsilon(0.123)
                fun(...args, { epsilon: -1 })
                assert.strict.equal(polybooljs.epsilon(), 1e-12)
            }
            polybooljs.epsilon(1e-12)
        })

    })

    describe(`GeoTIFF讀寫(R-NUM)`, function() {

        let fp = path.join(fdTmp, 'g.tif')

        before(async function() {
            await writeTiff(10, 11, 2, 1, 20, 20, 1, 1, [[Infinity, 5]], fp)
        })

        it(`init收Uint8Array子陣列時只讀其所視範圍`, async function() {
            let u8 = new Uint8Array(fs.readFileSync(fp))
            let big = new Uint8Array(u8.length + 64)
            big.set(u8, 32)
            let BD = buildFindPointInTiff
            let bd = new BD()
            await bd.init(big.subarray(32, 32 + u8.length))
            assert.strict.equal(await bd.getPoint([11, 20]), 5)
        })

        it(`格值為Infinity時回def; 查詢點無效拋既有訊息; opt.def只讀自有屬性`, async function() {
            let BD = buildFindPointInTiff
            let bd = new BD()
            await bd.init(new Uint8Array(fs.readFileSync(fp)))
            assert.strict.equal(await bd.getPoint([10, 20]), 'unknow')
            assert.strict.equal(await bd.getPoint([10, 20], { def: 'none' }), 'none')
            assert.strict.equal(await bd.getPoint([99, 99], Object.create({ def: 'x' })), 'unknow')
            await assert.rejects(bd.getPoint(['0x10', 20]), { message: 'p need to be [x,y] or {x,y}' })
        })

        it(`init之type不支援時拋固定訊息, u8a類型須為Uint8Array`, async function() {
            let BD = buildFindPointInTiff
            let bd = new BD()
            await assert.rejects(bd.init(new Uint8Array(1), { type: 'SECRET' }), { message: `invalid opt.type: must be one of 'ab', 'u8a', 'blob'` })
            await assert.rejects(bd.init(new ArrayBuffer(1), { type: 'u8a' }), { message: 'invalid inp: must be a Uint8Array' })
        })

        it(`writeTiff: 十六進位、Infinity之網格參數即reject, 訊息不含值且不留檔`, async function() {
            let out = path.join(fdTmp, 'bad.tif')
            for (let [args, message] of [
                [['0x10', 11, 2, 1, 20, 20, 1, 1], 'invalid xmin: must be a valid number'],
                [[10, 11, '0x2', 1, 20, 20, 1, 1], 'invalid xnum: must be a positive integer'],
                [[10, 11, 2, Infinity, 20, 20, 1, 1], 'invalid dx: must be a positive number'],
                [[10, 11, 2, 1, Infinity, 20, 1, 1], 'invalid ymin: must be a valid number'],
                [[10, 11, 2, 1, 20, 20, 1, '0b1'], 'invalid dy: must be a positive number'],
            ]) {
                await assert.rejects(writeTiff(...args, [[1, 2]], out), { message })
                assert.ok(!fs.existsSync(out))
            }
        })

    })

    describe(`錯誤訊息與console不回顯輸入值(R-MSG)`, function() {

        it(`getPointDepth之訊息只寫種類`, function() {
            for (let p of [[{ x: 'SECRET', y: 1 }], [[[[[1, 2]]]]]]) {
                assert.throws(() => getPointDepth(p), { message: 'invalid p: must be coordinates with a point depth from 0 to 3' })
            }
        })

        it(`getKpFeatureFromGeojson之重複鍵提示不含資料值`, function() {
            let ft = (name) => ({ type: 'Feature', properties: { name }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } })
            let gj = { type: 'FeatureCollection', features: [ft('SECRETKEY'), ft('SECRETKEY')] }
            let kp = null
            let logs = captureLog(() => {
                kp = getKpFeatureFromGeojson(gj, { keysPick: 'properties.name' })
            })
            assert.strict.deepStrictEqual(Object.keys(kp), ['SECRETKEY', 'SECRETKEY_1'])
            assert.ok(logs.length > 0, '前提: 有提示輸出')
            assert.ok(!logs.includes('SECRETKEY'), '不得印出鍵或圖徵內容')
        })

    })

})
