// unit: calcContours 之門檻值、裁切多邊形、梯度與退化之點(規則帳本 R-CONTOUR)
//
// 規格句(src/calcContours.mjs 之 JSDoc):
//   J-thr  thresholds: 「不拘順序，相同者只計一次，含非有效數字者視為未給而自動計算」
//   J-clip containInner、clipInner、clipOuter: 「空陣列視為未給，含空環(包括只有一個空環之[[]])或非有效數字而無法計算者回傳錯誤訊息物件」
//   J-grad kpGradientColor: 「無法內插者改用預設」
//   J-err  「無法計算時回傳錯誤訊息物件{err}而不拋錯，惟使用端所給之函數拋錯者照拋」
import assert from 'assert/strict'
import calcContours from '../src/calcContours.mjs'

describe('unit-calcContoursOpt', function() {

    let points = [
        [24.325, 120.786, 0], [23.944, 120.968, 10], [24.884, 121.234, 20], [24.579, 121.345, 80], [24.664, 121.761, 40], [23.803, 121.397, 30],
        [23.727, 120.772, 0], [23.539, 120.975, 0], [23.612, 121.434, 0], [23.193, 120.355, 22], [23.456, 120.890, 42], [23.280, 120.551, 25], [23.162, 121.247, 5],
    ]
    let ring = [[24.28, 120.842], [24.494, 121.203], [24.314, 121.190], [24.232, 121.109], [24.249, 120.910]]
    let errCenter = { err: 'can not calculate centroid of contour' }
    let texts = (r) => (r.err ? r : r.map((v) => v.range.text))
    let auto = calcContours(points)
    let throwMine = () => {
        throw new Error('mine')
    }

    it('J-thr 門檻值不拘順序、相同者只計一次、數字字串照收: 結果與由小到大者完全相同', function() {
        let want = calcContours(points, { thresholds: [0, 10, 30, 60, 90] })
        assert.deepEqual(texts(want), ['0 - 10', '10 - 30', '30 - 60', '60 - 90'])
        for (let thresholds of [[30, 0, 90, 10, 60], [90, 60, 30, 10, 0], [0, 10, 10, 30, 60, 90, 90], ['60', 0, '10', 90, '30']]) {
            let keep = [...thresholds]
            assert.deepEqual(calcContours(points, { thresholds }), want, JSON.stringify(thresholds)) //J-thr
            assert.deepEqual(thresholds, keep, '不改動輸入')
        }
    })

    it('J-thr 含非有效數字或非陣列者視為未給', function() {
        assert.equal(auto.length, 8)
        for (let thresholds of [[0, NaN, 30], [0, null, 30], [0, 'x'], [Infinity, 1], [], 'x', { a: 1 }, null, undefined]) {
            assert.deepEqual(calcContours(points, { thresholds }), auto, String(thresholds)) //J-thr
        }
    })

    it('J-err 門檻值全在資料之外、只有一個、點構不成三角形: 回錯誤訊息物件而不拋錯', function() {
        for (let thresholds of [[100, 200], [200, 100], [-20, -10], [10]]) assert.deepEqual(calcContours(points, { thresholds }), errCenter, String(thresholds)) //J-err
        for (let ps of [points.slice(0, 1), points.slice(0, 2), [[23, 120, 0], [23, 120, 5], [23, 120, 10]], [[23, 120, 5], [24, 120, 5], [23, 121, 5]]]) assert.deepEqual(calcContours(ps), errCenter, JSON.stringify(ps)) //J-err
    })

    it('J-err 首個門檻值低於全部資料而另有裁切者: 無資料之區不列, 其餘照算', function() {
        for (let key of ['containInner', 'clipOuter']) {
            assert.deepEqual(texts(calcContours(points, { thresholds: [-20, -10, 0, 30, 90], [key]: ring })), ['0 - 30', '30 - 90'], key)
        }
        assert.deepEqual(texts(calcContours(points, { thresholds: [-20, -10, 0, 30, 90], clipInner: ring })), ['0 - 30', '30 - 90'])
    })

    it('J-clip 裁切多邊形含空環、非有效數字、非座標: 回錯誤訊息物件, 指明是哪一鍵而不含輸入值', function() {
        for (let key of ['containInner', 'clipInner', 'clipOuter']) {
            let want = { err: `can not clip contours by opt.${key}, must be a polygon or multipolygon of effective numbers without empty rings` }
            for (let v of [[[[]]], [[[[]]]], [ring, []], [[ring], []], [[[NaN, 1], [2, 3], [4, 5]]], ['a', 'b']]) assert.deepEqual(calcContours(points, { [key]: v }), want, `${key} ${JSON.stringify(v)}`) //J-clip
            for (let v of ['x', { a: 1 }, [], null]) assert.deepEqual(calcContours(points, { [key]: v }), auto, `${key} ${JSON.stringify(v)} 視為未給`)
        }
    })

    it('J-clip 給了非空陣列即檢核: 只有一個元素而內容無效者(如[[]])同其他無效內容, 空陣列視為未給', function() {
        for (let key of ['containInner', 'clipInner', 'clipOuter']) {
            let want = { err: `can not clip contours by opt.${key}, must be a polygon or multipolygon of effective numbers without empty rings` }
            for (let [name, v] of [['[[]]', [[]]], ['[null]', [null]], ['[undefined]', [undefined]], ['[""]', ['']], ['[{}]', [{}]], ['[NaN]', [NaN]]]) assert.deepEqual(calcContours(points, { [key]: v }), want, `${key} ${name}`) //J-clip
            assert.deepEqual(calcContours(points, { [key]: [] }), auto, `${key} []`) //J-clip
        }
    })

    it('裁切有效者: 環、多邊形、多多邊形三種寫法結果相同; 範圍外之裁切無任何等值區', function() {
        for (let key of ['containInner', 'clipInner', 'clipOuter']) {
            let want = calcContours(points, { [key]: ring })
            assert.notDeepEqual(want, auto, key)
            for (let v of [[ring], [[ring]]]) assert.deepEqual(calcContours(points, { [key]: v }), want, key)
        }
        assert.deepEqual(calcContours(points, { containInner: [[0, 0], [0, 1], [1, 1]] }), errCenter)
    })

    it('J-grad 梯度無法內插者改用預設', function() {
        let want = calcContours(points, { withStyle: true })
        assert.equal(new Set(want.map((v) => v.style.fillColor)).size, 8)
        for (let kpGradientColor of [{ a: 1 }, { 0: 'x', 1: 'y' }, {}, 'red', null]) assert.deepEqual(calcContours(points, { withStyle: true, kpGradientColor }), want, JSON.stringify(kpGradientColor)) //J-grad
        let r = calcContours(points, { withStyle: true, kpGradientColor: { 0: 'rgb(1,2,3)', 1: 'rgb(1,2,3)' } })
        assert.deepEqual([...new Set(r.map((v) => v.style.fillColor.replace(/\s/g, '')))].length, 1, '有效者照用')
    })

    it('J-err 使用端所給之函數拋錯者照拋', function() {
        for (let key of ['funGetFillColor', 'funGetLineColor']) {
            assert.throws(() => calcContours(points, { withStyle: true, [key]: throwMine }), /^Error: mine$/, key) //J-err
        }
    })

})
