/* eslint-disable no-new-wrappers */ //測試刻意以new Number(...)作為無效輸入(包裝物件)
import assert from 'assert'
import interp1 from '../src/interp1.mjs'
import interp1DupX from '../src/_interp1DupX.mjs'
import { runBothModes, assertSameValue, assertSameFail } from './tools/bothModes.mjs'


describe(`interp1`, function() {
    let k = -1
    let oin = {}
    let out = {}

    k++
    oin[k] = { ps: [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }], p: { x: 243 }, opt: {} }
    out[k] = { x: 243, y: 206 }
    it(`should return point value when interp1(p at known x)`, async function() {
        k = 0
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: { x: 283 }, opt: {} }
    out[k] = { x: 283, y: 228.0408163265306 }
    it(`should interpolate value when interp1(p at unknown x)`, async function() {
        k = 1
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: { x: 1160 }, opt: {} }
    out[k] = { x: 1160, y: null }
    it(`should return null y when interp1(p out of range)`, async function() {
        k = 2
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: [{ a: 243, b: 206 }, { a: 233, b: 225 }, { a: 21, b: 325 }, { a: 953, b: 28 }, { a: 1092, b: 290 }, { a: 744, b: 200 }, { a: 174, b: 3 }, { a: 537, b: 368 }, { a: 1151, b: 371 }, { a: 814, b: 252 }], p: { a: 243 }, opt: { keyX: 'a', keyY: 'b' } }
    out[k] = { a: 243, b: 206 }
    it(`should support custom keys when interp1(keyX/keyY)`, async function() {
        k = 3
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: [{ x: 243 }, { x: 283 }], opt: {} }
    out[k] = [{ x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }]
    it(`should interpolate array targets when interp1(psTar array)`, async function() {
        k = 4
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: [{ x: 0.000243, y: 0.000206 }, { x: 0.000233, y: 0.000225 }, { x: 0.000021, y: 0.000325 }, { x: 0.000953, y: 0.000028 }, { x: 0.001092, y: 0.00029 }, { x: 0.000744, y: 0.000200 }, { x: 0.000174, y: 0.000003 }, { x: 0.000537, y: 0.000368 }, { x: 0.001151, y: 0.000371 }, { x: 0.000814, y: 0.000252 }], p: { x: 0.000243 }, opt: {} }
    out[k] = { x: 0.000243, y: 0.00020600000000000002 }
    it(`should keep full float precision when interp1(small coordinates)`, async function() {
        k = 5
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: { x: 243 }, opt: { useSync: true } }
    out[k] = { x: 243, y: 206 }
    it(`should return sync result when interp1(useSync=true)`, function() {
        k = 6
        let r = interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    //有效數字: 原始型別number且為有限數, 或去頭尾空白後為十進位寫法之字串, 字串轉為數字後使用(JSDoc首段)
    k++
    oin[k] = { ps: oin[0].ps, p: ' 283 ', opt: {} }
    out[k] = { x: 283, y: 228.0408163265306 }
    it(`should accept padded numeric string as scalar target when interp1(psTar=' 283 ')`, async function() {
        k = 7
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: [243, '283', [300], { x: '  300' }, ['4e2'], { x: '+500' }, '.6e3', '5.'], opt: {} }
    out[k] = [{ x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }, { x: 300, y: 237.40816326530611 }, { x: 300, y: 237.40816326530611 }, { x: 400, y: 292.51020408163265 }, { x: 500, y: 347.61224489795916 }, { x: 600, y: 316.8695652173913 }, { x: 5, y: null }]
    it(`should accept numeric, numeric string, [x] and {x} targets when interp1(psTar mixed forms)`, async function() {
        k = 8
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: [{ x: '21', y: '325' }, { x: ' 174 ', y: '3' }, { x: '233', y: ' 225' }, { x: '243', y: '206' }, { x: '537.0', y: '3.68e2' }, { x: '+744', y: '200' }, { x: '814', y: '252' }, { x: '953', y: '28' }, { x: '1092', y: '290' }, { x: '1151', y: '371' }], p: [{ x: 243 }, { x: 283 }, { x: 600 }, { x: 1160 }], opt: {} }
    out[k] = [{ x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }, { x: 600, y: 316.8695652173913 }, { x: 1160, y: null }]
    it(`should accept numeric string data points when interp1(ps with numeric strings)`, async function() {
        k = 9
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    //內插點無效值略過、不輸出, 其餘各點與其內插值仍逐點對位(JSDoc無效值處置第3點)
    k++
    oin[k] = { ps: oin[0].ps, p: [{ x: 243 }, { x: Infinity }, { x: '0x10' }, { x: 'abc' }, { x: null }, { x: -Infinity }, { x: 'Infinity' }, { x: '1e400' }, { x: '1e-400' }, { x: '0b11' }, { x: NaN }, { x: new Number(300) }, { x: ' 283 ' }, { x: 600 }], opt: {} }
    out[k] = [{ x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }, { x: 600, y: 316.8695652173913 }]
    it(`should skip invalid targets and keep valid targets aligned when interp1(psTar with invalid values)`, async function() {
        k = 10
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
        let rSync = interp1(oin[k].ps, oin[k].p, { ...oin[k].opt, useSync: true })
        assert.strict.deepStrictEqual(rSync, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: [[Infinity], ['0x10'], [243], [], [283, 99]], opt: {} }
    out[k] = [{ x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }]
    it(`should skip invalid [x] targets when interp1(psTar array of arrays)`, async function() {
        k = 11
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: [{ a: Infinity }, { a: 'abc' }, { a: 283 }], opt: { keyX: 'a', keyY: 'b' } }
    out[k] = [{ a: 283, b: 228.0408163265306 }]
    it(`should skip invalid targets by custom key when interp1(keyX='a')`, async function() {
        k = 12
        let r = await interp1([{ a: 243, b: 206 }, { a: 233, b: 225 }, { a: 21, b: 325 }, { a: 953, b: 28 }, { a: 1092, b: 290 }, { a: 744, b: 200 }, { a: 174, b: 3 }, { a: 537, b: 368 }, { a: 1151, b: 371 }, { a: 814, b: 252 }], oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    //全無有效內插點(JSDoc無效值處置第3點與第5點: 失敗為reject(非同步)與拋出Error(同步), 訊息相同, 不回傳{ err })
    k++
    oin[k] = { ps: oin[0].ps, p: [{ x: Infinity }, { x: '0x10' }, { x: 'abc' }, { x: new Number(5) }, null, 'z'], opt: {} }
    out[k] = 'psTar has no effective data'
    it(`should reject and throw the message when interp1(psTar has no valid point)`, async function() {
        k = 13
        assertSameFail(await runBothModes(interp1, oin[k].ps, oin[k].p, oin[k].opt), out[k])
    })

    k++
    oin[k] = { ps: oin[0].ps, p: { x: Infinity }, opt: {} }
    out[k] = 'psTar has no effective data'
    it(`should reject and throw the message when interp1(psTar object with invalid x)`, async function() {
        k = 14
        assertSameFail(await runBothModes(interp1, oin[k].ps, oin[k].p, oin[k].opt), out[k])
        assertSameFail(await runBothModes(interp1, oin[k].ps, { x: '0x10' }, oin[k].opt), out[k])
    })

    //單值內插點無效(JSDoc無效值處置第2點與第5點)
    k++
    oin[k] = { ps: oin[0].ps, p: [Infinity, -Infinity, NaN, 'Infinity', '-Infinity', '0x10', '0b11', '0o7', '1e400', '1e-400', new Number(283), true, null, undefined, '', ' ', 'abc'], opt: {} }
    out[k] = 'psTar is not a number or an effective object or array'
    it(`should reject and throw the message when interp1(psTar scalar is not a valid number)`, async function() {
        k = 15
        for (let v of oin[k].p) {
            assertSameFail(await runBothModes(interp1, oin[k].ps, v, oin[k].opt), out[k], `psTar=${String(v)}`)
        }
    })

    //數據點x或y無效則該點略過, 結果同僅含有效點(JSDoc無效值處置第1點)
    k++
    oin[k] = { ps: [{ x: 243, y: 206 }, { x: Infinity, y: 1 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 1, y: -Infinity }, { x: 953, y: 28 }, { x: '0x10', y: 5 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: '9', y: 'Infinity' }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: new Number(77), y: 4 }, { x: 814, y: 252 }, { x: '1e400', y: 1 }, { x: '1e-400', y: 1 }, { x: '0b11', y: 1 }, { x: NaN, y: 1 }, { x: 55, y: new Number(3) }, { x: 66, y: null }, { x: 'abc', y: 1 }], p: [{ x: 5 }, { x: 12 }, { x: 55 }, { x: 77 }, { x: 100 }, { x: 243 }, { x: 283 }, { x: 1160 }], opt: {} }
    out[k] = [{ x: 5, y: null }, { x: 12, y: null }, { x: 55, y: 325 + (55 - 21) * (3 - 325) / (174 - 21) }, { x: 77, y: 325 + (77 - 21) * (3 - 325) / (174 - 21) }, { x: 100, y: 325 + (100 - 21) * (3 - 325) / (174 - 21) }, { x: 243, y: 206 }, { x: 283, y: 228.0408163265306 }, { x: 1160, y: null }]
    it(`should skip invalid data points when interp1(ps with Infinity, hex, wrapper, underflow points)`, async function() {
        k = 16
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.equal(r.length, out[k].length)
        for (let i = 0; i < r.length; i++) {
            assert.strict.equal(r[i].x, out[k][i].x)
            if (out[k][i].y === null) {
                assert.strict.equal(r[i].y, null)
            }
            else {
                assert.ok(Math.abs(r[i].y - out[k][i].y) < 1e-9, `x=${r[i].x}: ${r[i].y}`) //僅含有效點時之線性內插值
            }
        }
        //結果同僅含有效點
        let psEff = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
        let rEff = await interp1(psEff, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, rEff)
    })

    k++
    oin[k] = { ps: [[1, 2], [Infinity, 3], [3, 4], [5, '0x10'], [7, 8]], p: [{ x: 2 }, { x: 5 }, { x: 7 }], opt: {} }
    out[k] = [{ x: 2, y: 3 }, { x: 5, y: 6 }, { x: 7, y: 8 }]
    it(`should skip invalid array data points when interp1(ps array form with invalid values)`, async function() {
        k = 17
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    k++
    oin[k] = { ps: [{ x: Infinity, y: 1 }, { x: '0x10', y: 2 }, { x: 5, y: 'Infinity' }, { x: 6, y: new Number(1) }], p: { x: 5 }, opt: {} }
    out[k] = 'psSrc has no effective data'
    it(`should reject and throw the message when interp1(ps has no valid point)`, async function() {
        k = 18
        assertSameFail(await runBothModes(interp1, oin[k].ps, oin[k].p, oin[k].opt), out[k])
    })

    //無效y不得被轉成極值參與內插, 僅剩1個有效點時各點內插值為null
    k++
    oin[k] = { ps: [{ x: 1, y: '0x10' }, { x: 3, y: 4 }], p: [{ x: 1 }, { x: 2 }, { x: 3 }], opt: {} }
    out[k] = [{ x: 1, y: null }, { x: 2, y: null }, { x: 3, y: null }]
    it(`should not use invalid y value when interp1(ps with y='0x10')`, async function() {
        k = 19
        let r = await interp1(oin[k].ps, oin[k].p, oin[k].opt)
        assert.strict.deepStrictEqual(r, out[k])
    })

    //數據點有相同之x(JSDoc第6點)。期望值之來源: 改版前之本函數搭wsemi 1.9.108實跑之輸出(2026-12-08), 本函數須保持該輸出
    let psStart = [{ x: 1, y: 2 }, { x: 1, y: 3 }, { x: 5, y: 7 }]
    let psMid = [{ x: 0, y: 0 }, { x: 2, y: 10 }, { x: 2, y: 20 }, { x: 2, y: 30 }, { x: 4, y: 40 }]
    let psUnsorted = [{ x: 3, y: 5 }, { x: 1, y: 2 }, { x: 3, y: 9 }, { x: 5, y: 11 }]
    let psEnd = [{ x: 1, y: 2 }, { x: 5, y: 7 }, { x: 5, y: 9 }]
    let psAll = [{ x: 1, y: 2 }, { x: 1, y: 3 }]
    let pts = (xs, ys) => xs.map((x, i) => ({ x, y: ys[i] }))
    let dupCases = [
        ['group at start, linear', psStart, [1, 3], {}, pts([1, 3], [null, 5])],
        ['group at start, stairs', psStart, [1, 3, 5], { method: 'stairs' }, pts([1, 3, 5], [2, 3, 7])],
        ['group at start, blocks', psStart, [1, 3, 5], { method: 'blocks' }, pts([1, 3, 5], [3, 7, 7])],
        ['group in middle, linear', psMid, [0, 1, 2, 3, 4], {}, pts([0, 1, 2, 3, 4], [0, 5, 10, 35, 40])],
        ['group in middle, stairs', psMid, [0, 1, 2, 3, 4], { method: 'stairs' }, pts([0, 1, 2, 3, 4], [0, 0, 10, 30, 40])],
        ['group in middle, blocks', psMid, [0, 1, 2, 3, 4], { method: 'blocks' }, pts([0, 1, 2, 3, 4], [10, 10, 10, 40, 40])],
        ['group in middle, stairs with xMin and xMax', psMid, [-1, 0, 1, 2, 3, 6], { method: 'stairs', xMin: -1, xMax: 6 }, pts([-1, 0, 1, 2, 3, 6], [0, 0, 0, 10, 30, 40])],
        ['unsorted data, same x kept in input order', psUnsorted, [2, 3, 4], {}, pts([2, 3, 4], [3.5, 5, 10])],
        ['group at end, linear', psEnd, [1, 3, 5], {}, pts([1, 3, 5], [2, 4.5, 7])],
        ['group at end, stairs', psEnd, [1, 3, 5], { method: 'stairs' }, pts([1, 3, 5], [2, 2, 7])],
        ['group at end, blocks', psEnd, [1, 3, 5], { method: 'blocks' }, pts([1, 3, 5], [7, 7, 7])],
        ['all x equal, linear', psAll, [1, 2], {}, pts([1, 2], [null, null])],
        ['all x equal, stairs', psAll, [1, 2], { method: 'stairs' }, pts([1, 2], [2, null])],
        ['all x equal, blocks', psAll, [1, 2], { method: 'blocks' }, pts([1, 2], [3, null])],
    ]
    for (let [name, ps, p, opt, exp] of dupCases) {
        it(`should keep the output when interp1(ps with duplicate x: ${name})`, async function() {
            let r = await interp1(ps, p, opt)
            assert.strict.deepStrictEqual(r, exp)
            let rSync = interp1(ps, p, { ...opt, useSync: true })
            assert.strict.deepStrictEqual(rSync, exp)
        })
    }

    it(`should keep the output when interp1(ps with duplicate x, scalar target)`, async function() {
        assert.strict.deepStrictEqual(await interp1(psMid, 2), { x: 2, y: 10 })
        assert.strict.deepStrictEqual(await interp1(psMid, 3), { x: 3, y: 35 })
    })

    //計算結果只交付有限數或null(JSDoc無效值處置第5點, 規則帳本R-I1): 溢位之點為null而不是±Number.MAX_VALUE, 且不是失敗
    describe(`output is a finite number or null`, function() {
        let B = 1e308
        let M = Number.MAX_VALUE

        //rawClass, 內部計算(src/_interp1DupX.mjs, 含wsemi)對該點之原始輸出屬哪一類, 用以確認夾具確實走到該類
        let rawClass = (ps, x, method) => {
            let v = interp1DupX(ps, [x], { mode: method })[0]
            if (typeof v !== 'number') {
                return v.err
            }
            return Number.isFinite(v) ? 'finite' : String(v)
        }

        //每列: [方法, 有無重複x, 原始輸出之類別, 數據點, 內插點x, 預期y]; 有限類之預期值由定義手算
        //stairs、blocks之輸出直接取數據點之y(已清理為有限數), 不可能為±Infinity或NaN, 故只有有限與範圍外兩類
        let ps1 = [[0, 1], [10, 3]]
        let ps2 = [[0, 1], [5, 2], [5, 4], [10, 6]]
        let cases = [
            ['linear', false, 'finite', ps1, 5, 2],
            ['linear', false, 'Infinity', [[0, B], [10, B]], 5, null],
            ['linear', false, '-Infinity', [[0, -B], [10, -B]], 5, null],
            ['linear', false, 'NaN', [[0, B], [10, -B]], 5, null],
            ['linear', false, 'out of x-range', ps1, 11, null],
            ['linear', true, 'finite', ps2, 7.5, 5],
            ['linear', true, 'Infinity', [[0, B], [5, B], [5, 1], [10, B]], 7, null],
            ['linear', true, '-Infinity', [[0, -B], [5, -B], [5, 1], [10, -B]], 7, null],
            ['linear', true, 'NaN', [[0, B], [5, -B], [5, 1], [10, 2]], 2, null],
            ['linear', true, 'out of x-range', ps2, -1, null],
            ['stairs', false, 'finite', [[0, B], [10, -B]], 7, -B],
            ['stairs', false, 'out of x-range', [[0, B], [10, -B]], 11, null],
            ['stairs', true, 'finite', [[0, B], [5, 1], [5, -B], [10, 2]], 6, -B],
            ['stairs', true, 'out of x-range', [[0, B], [5, 1], [5, -B], [10, 2]], -1, null],
            ['blocks', false, 'finite', [[0, 1], [10, B]], 5, B],
            ['blocks', false, 'out of x-range', [[0, 1], [10, B]], 11, null],
            ['blocks', true, 'finite', [[0, 1], [5, -B], [5, 1], [10, B]], 7, B],
            ['blocks', true, 'out of x-range', [[0, 1], [5, -B], [5, 1], [10, B]], -1, null],
        ]
        for (let [method, dup, cls, ps, x, y] of cases) {
            it(`should return ${y === null ? 'null' : 'the value'} for scalar, object and array targets in both modes when interp1(${method}, ${dup ? 'duplicate x' : 'distinct x'}, computed ${cls})`, async function() {
                assert.strict.equal(rawClass(ps, x, method), cls)
                for (let [shape, p, exp] of [['scalar', x, { x, y }], ['object', { x }, { x, y }], ['array', [x], [{ x, y }]]]) {
                    let v = assertSameValue(await runBothModes(interp1, ps, p, { method }), shape)
                    assert.strict.deepStrictEqual(v, exp, shape)
                }
            })
        }

        it(`should return null only at the overflowed points and keep the order when interp1(array targets mix overflowed and normal points)`, async function() {
            let v1 = assertSameValue(await runBothModes(interp1, [[0, B], [10, B], [20, 1]], [5, 20, 30]))
            assert.strict.deepStrictEqual(v1, pts([5, 20, 30], [null, 1, null]))
            let v2 = assertSameValue(await runBothModes(interp1, [[0, B], [10, B], [20, 1], [30, 3]], [25, 5, 30, { x: 8 }, [20], '25'], {}))
            assert.strict.deepStrictEqual(v2, pts([25, 5, 30, 8, 20, 25], [2, null, 3, null, 1, 2]))
        })

        it(`should return null at every overflowed segment when interp1(ps with duplicate x and large y)`, async function() {
            let v = assertSameValue(await runBothModes(interp1, [[0, B], [5, B], [5, 1], [10, B]], [2, 5, 7]))
            assert.strict.deepStrictEqual(v, pts([2, 5, 7], [null, null, null]))
        })

        it(`should return null when interp1(target equals the x of a data point but the product overflows)`, async function() {
            let v = assertSameValue(await runBothModes(interp1, [[0, B], [10, -B]], [0, 10]))
            assert.strict.deepStrictEqual(v, pts([0, 10], [null, null]))
        })

        it(`should put null under the custom key when interp1(keyX, keyY and overflow)`, async function() {
            let ps = [{ a: 0, b: B }, { a: 10, b: B }, { a: 20, b: 1 }]
            let opt = { keyX: 'a', keyY: 'b' }
            assert.strict.deepStrictEqual(assertSameValue(await runBothModes(interp1, ps, { a: 5 }, opt)), { a: 5, b: null })
            assert.strict.deepStrictEqual(assertSameValue(await runBothModes(interp1, ps, 5, opt)), { a: 5, b: null })
            assert.strict.deepStrictEqual(assertSameValue(await runBothModes(interp1, ps, [{ a: 20 }, { a: 5 }], opt)), [{ a: 20, b: 1 }, { a: 5, b: null }])
        })

        //對照: 不溢位者與有限之極值照原值輸出(含真正之±Number.MAX_VALUE、-0、次正規數)
        it(`should keep large finite results when interp1(linear without overflow)`, async function() {
            let v = assertSameValue(await runBothModes(interp1, [[0, 1e305], [1000, 1e305]], [500, 0, 1000]))
            assert.strict.deepStrictEqual(v, pts([500, 0, 1000], [1e305, 1e305, 1e305]))
        })

        it(`should keep Number.MAX_VALUE, -0 and subnormal values when interp1(they are the finite results)`, async function() {
            for (let y of [M, -M, -0, 0, 5e-324, -5e-324]) {
                for (let method of ['stairs', 'blocks', 'linear']) {
                    let v = assertSameValue(await runBothModes(interp1, [[0, y], [1, y]], [0, 1], { method }), `${method} ${y}`)
                    assert.strict.deepStrictEqual(v, pts([0, 1], [y, y]), `${method} ${y}`) //x差為1, linear之乘積不溢位
                }
            }
        })

        it(`should return null when interp1(only one valid data point)`, async function() {
            let v = assertSameValue(await runBothModes(interp1, [[0, B]], [0, 1]))
            assert.strict.deepStrictEqual(v, pts([0, 1], [null, null]))
        })
    })

    //stairs之xMin、xMax(JSDoc之opt.xMin、opt.xMax, 規則帳本R-I1): 有效數字(含數字字串)才生效, 其餘視為未給; 有效而與數據矛盾者各點為null而不是失敗
    describe(`opt.xMin and opt.xMax of stairs`, function() {
        let psDis = [[0, 1], [10, 2]]
        let psDup = [[0, 1], [10, 2], [10, 3]] //x=10取該組第1個y
        let psDupMin = [[0, 1], [0, 4], [10, 2]] //x=0取該組第1個y
        let notGiven = [undefined, null, Infinity, -Infinity, NaN, 'abc', '', 'Infinity', '0x10', '1e400', true, false, new Number(20), new Number(-20)]
        let run = async (ps, p, opt) => assertSameValue(await runBothModes(interp1, ps, p, { method: 'stairs', ...opt }), `${JSON.stringify(ps)} ${Object.entries(opt).map(([k, v]) => `${k}=${typeof v}:${String(v)}`).join()}`)

        for (let [name, psMax, yMax, psMin, yMin] of [['distinct x', psDis, 2, psDis, 1], ['duplicate x', psDup, 3, psDupMin, 1]]) {

            it(`should treat a value that is not a valid number as not given when interp1(stairs, xMin or xMax, ${name})`, async function() {
                for (let v of notGiven) {
                    assert.strict.deepStrictEqual(await run(psMax, [15, 10], { xMax: v }), pts([15, 10], [null, 2]))
                    assert.strict.deepStrictEqual(await run(psMin, [-15, 0], { xMin: v }), pts([-15, 0], [null, 1]))
                }
            })

            it(`should extend the range to a valid number or numeric string when interp1(stairs, xMin or xMax, ${name})`, async function() {
                for (let v of [20, '20', ' 2e1 ']) {
                    assert.strict.deepStrictEqual(await run(psMax, [15, 20, 21, 10], { xMax: v }), pts([15, 20, 21, 10], [yMax, yMax, null, 2]))
                }
                for (let v of [-20, '-20', ' -2e1 ']) {
                    assert.strict.deepStrictEqual(await run(psMin, [-15, -20, -21, 0], { xMin: v }), pts([-15, -20, -21, 0], [yMin, yMin, null, 1]))
                }
            })

            it(`should return null at every point without failing when interp1(stairs, xMin or xMax contradicts the data, ${name})`, async function() {
                for (let v of [5, '5']) {
                    assert.strict.deepStrictEqual(await run(psMax, [15, 10, 0], { xMax: v }), pts([15, 10, 0], [null, null, null]))
                    assert.strict.deepStrictEqual(await run(psMax, 10, { xMax: v }), { x: 10, y: null })
                    assert.strict.deepStrictEqual(await run(psMin, [-15, 0, 10], { xMin: v }), pts([-15, 0, 10], [null, null, null]))
                    assert.strict.deepStrictEqual(await run(psMin, { x: 0 }, { xMin: v }), { x: 0, y: null })
                }
            })
        }

        it(`should ignore xMin and xMax when interp1(method is linear or blocks)`, async function() {
            for (let [method, y] of [['linear', 1.5], ['blocks', 2]]) {
                for (let opt of [{ xMin: -20, xMax: 20 }, { xMin: 5 }, { xMax: 5 }]) {
                    let v = assertSameValue(await runBothModes(interp1, psDis, [-15, 5, 15], { method, ...opt }))
                    assert.strict.deepStrictEqual(v, pts([-15, 5, 15], [null, y, null]), method)
                }
            }
        })
    })

    //JSDoc之opt.method: 只收'linear'、'stairs'、'blocks', 其餘視為未給而用'linear'
    it(`should use linear when interp1(opt.method is not one of the three names)`, async function() {
        let ps = [[0, 0], [10, 10]]
        for (let [method, y] of [['linear', 3], ['stairs', 0], ['blocks', 10], [undefined, 3], [null, 3], ['cubic', 3], ['Stairs', 3], ['', 3], [5, 3], [['blocks'], 3]]) {
            let v = assertSameValue(await runBothModes(interp1, ps, 3, { method }), `method=${String(method)}`)
            assert.strict.deepStrictEqual(v, { x: 3, y }, `method=${String(method)}`)
        }
    })

})
