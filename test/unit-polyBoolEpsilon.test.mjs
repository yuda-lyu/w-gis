import assert from 'assert/strict'
import get from 'lodash-es/get.js'
import polybooljs from 'polybooljs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import clipPolygon from '../src/clipPolygon.mjs'
import intersectPolygon from '../src/intersectPolygon.mjs'
import unionPolygon from '../src/unionPolygon.mjs'
import flattenMultiPolygon from '../src/flattenMultiPolygon.mjs'
import splitAndProcGeoJSON from '../src/splitAndProcGeoJSON.mjs'
import runPolyBool, { calcPolyBool } from '../src/_runPolyBool.mjs'


//多邊形布林運算之容許值(規則帳本R-EPS): 未給opt.epsilon時依多邊形範圍決定, 結果不因座標單位或尺度而異; 有給者為座標單位之絕對值
describe(`unit-polyBoolEpsilon`, function() {

    //sq, 正方形(逆時針, 未閉合)
    let sq = (x, y, w) => [[x, y], [x + w, y], [x + w, y + w], [x, y + w]]

    //mv, 平移縮放
    let mv = (rs, s, ox = 0, oy = 0) => rs.map(([x, y]) => [ox + x * s, oy + y * s])

    //ringArea, 帶號面積, 相對首點計算
    let ringArea = (rs) => {
        let [ox, oy] = rs[0]
        let a = 0
        for (let i = 0; i < rs.length; i++) {
            let p = rs[i]
            let q = rs[(i + 1) % rs.length]
            a += ((p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy)) / 2
        }
        return a
    }
    let sumArea = (rgs) => rgs.reduce((s, rs) => s + Math.abs(ringArea(rs)), 0)

    //flattenMultiPolygon之各polygon第1環為外環, 其後為洞
    let mpArea = (pgs) => pgs.reduce((s, pg) => s + pg.reduce((t, rs, i) => t + (i === 0 ? 1 : -1) * Math.abs(ringArea(rs)), 0), 0)

    //near, 相對差
    let near = (v, want, tol, msg) => assert.ok(Math.abs(v - want) <= tol * Math.abs(want), `${msg}: ${v}, want ${want}`)

    //固定種子之亂數
    let toRnd = (seed) => () => {
        seed = (seed * 1103515245 + 12345) % 2147483648
        return seed / 2147483648
    }

    //A為[0,4]×[0,4], B為[2,6]×[2,6]: 差集12、交集4、聯集28、互斥(xor)24
    let A = sq(0, 0, 4)
    let B = sq(2, 2, 4)

    describe(`scale of coordinates`, function() {

        //spec: 同一形狀於各尺度(含極小與極大)之面積皆正確, 不拋錯
        for (let e of [-300, -100, -20, -12, -9, -7, -6, -3, 0, 3, 7, 20, 100, 150]) {
            it(`should give the right area at the scale of 1e${e}`, function() {
                let s = Number(`1e${e}`)
                let a = mv(A, s)
                let b = mv(B, s)
                let un = (rgs) => rgs.map((rs) => rs.map(([x, y]) => [x / s, y / s])) //還原後才計算面積, 避免平方溢位或下溢
                near(sumArea(un(clipPolygon([a], [b]))), 12, 1e-9, 'clip')
                near(sumArea(un(intersectPolygon([a], [b]))), 4, 1e-9, 'intersect')
                near(sumArea(un(unionPolygon([a], [b]))), 28, 1e-9, 'union')
                near(mpArea(flattenMultiPolygon([[a, b]]).map(un)), 24, 1e-9, 'flatten')
            })
        }

        //spec: 小地塊離原點遠(經緯度座標、二度分帶座標)者面積正確; 相對誤差來自座標本身之捨入
        for (let [name, s, ox, oy, tol] of [
            ['a parcel of 1e-5 degrees', 1e-5, 121.5, 25.05, 1e-8],
            ['a parcel of 1e-7 degrees', 1e-7, 121.5, 25.05, 1e-5],
            ['a parcel of 1 m in TM2 coordinates', 1, 250000, 2700000, 1e-8],
            ['a parcel of 1 cm in TM2 coordinates', 0.01, 250000, 2700000, 1e-6],
        ]) {
            it(`should give the right area of ${name}`, function() {
                let a = mv(A, s, ox, oy)
                let b = mv(B, s, ox, oy)
                near(sumArea(clipPolygon([a], [b])), 12 * s * s, tol, 'clip')
                near(sumArea(intersectPolygon([a], [b])), 4 * s * s, tol, 'intersect')
                near(sumArea(unionPolygon([a], [b])), 28 * s * s, tol, 'union')
                near(mpArea(flattenMultiPolygon([[a, b]])), 24 * s * s, tol, 'flatten')
            })
        }

        //spec: 縮放以2之冪次為之, 結果之頂點與輸入之頂點逐位元相同
        it(`should return the vertices of the input without rounding`, function() {
            for (let s of [0.1, 0.3e-6, 0.7e-9, 1234.5678, 3.3e9]) {
                let a = mv(sq(0.1, 0.7, 4), s)
                let far = mv(sq(10.3, 0.9, 4), s)
                let keys = (rgs) => new Set(rgs.flat().map((p) => p.join()))
                assert.deepEqual(keys(unionPolygon([a], [far])), keys([a, far]))
                assert.deepEqual(keys(flattenMultiPolygon([[a, far]]).flat()), keys([a, far]))
            }
        })

    })

    describe(`random polygons`, function() {

        //poly, 隨機星形多邊形
        let poly = (rnd, cx, cy, r) => {
            let as = Array.from({ length: 3 + Math.floor(rnd() * 10) }, () => rnd() * Math.PI * 2).sort((a, b) => a - b)
            return as.map((a) => {
                let k = r * (0.3 + 0.7 * rnd())
                return [cx + k * Math.cos(a), cy + k * Math.sin(a)]
            })
        }

        //spec: 座標量級1至1e7者, 結果與固定容許值1e-12相同(相對差小於1e-9); 小尺度者與放大後之結果相同
        it(`should agree with the fixed tolerance for coordinates of 1 to 1e7`, function() {
            let rnd = toRnd(20261230)
            for (let i = 0; i < 300; i++) {
                let s = 10 ** (rnd() * 7)
                let a = [poly(rnd, 0, 0, s)]
                let b = [poly(rnd, (rnd() - 0.5) * s, (rnd() - 0.5) * s, s)]
                polybooljs.epsilon(1e-12)
                let want = sumArea(polybooljs.union({ regions: a }, { regions: b }).regions)
                near(sumArea(unionPolygon(a, b)), want, 1e-9, `#${i}`)
            }
        })
        for (let s of [1e-3, 1e-6, 1e-9]) {
            it(`should agree with the same polygons enlarged to 1 at the scale of ${s}`, function() {
                let rnd = toRnd(7)
                for (let i = 0; i < 200; i++) {
                    let a = poly(rnd, 0, 0, 1)
                    let b = poly(rnd, rnd() - 0.5, rnd() - 0.5, 1)
                    let want = sumArea(unionPolygon([a], [b]))
                    near(sumArea(unionPolygon([mv(a, s)], [mv(b, s)])) / s / s, want, 1e-9, `#${i}`)
                }
            })
        }

        //split, 凸多邊形以弦切成兩塊, 兩塊於弦上各自插點(位置經浮點捨入), 如相鄰地塊
        let split = (rnd, ox, oy, s) => {
            let n = 5 + Math.floor(rnd() * 6)
            let ps = Array.from({ length: n }, (_, i) => (i + 0.2 + 0.6 * rnd()) / n * Math.PI * 2).map((a) => [ox + s * Math.cos(a), oy + s * Math.sin(a)])
            let j = 2 + Math.floor(rnd() * (n - 3))
            let p = ps[0]
            let q = ps[j]
            let ins = () => Array.from({ length: Math.floor(rnd() * 3) }, () => rnd()).sort((a, b) => a - b).map((t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
            return { a: [...ps.slice(0, j + 1), ...ins().reverse()], b: [q, ...ps.slice(j + 1), p, ...ins()], whole: ps }
        }

        //spec: 相鄰地塊(共邊, 邊上之點有捨入誤差)之聯集為整塊, 不拋錯
        for (let [name, ox, oy, s] of [
            ['the origin and the size of 1', 0, 0, 1],
            ['the origin and the size of 1e-6', 0, 0, 1e-6],
            ['the origin and the size of 1e4', 0, 0, 1e4],
            ['longitude and latitude and the size of 1e-2', 121, 24, 1e-2],
            ['longitude and latitude and the size of 1e-5', 121, 24, 1e-5],
            ['TM2 coordinates and the size of 10', 250000, 2700000, 10],
            ['TM2 coordinates and the size of 1e4', 250000, 2700000, 1e4],
        ]) {
            it(`should union adjacent parcels at ${name}`, function() {
                let rnd = toRnd(777)
                for (let i = 0; i < 300; i++) {
                    let { a, b, whole } = split(rnd, ox, oy, s)
                    near(sumArea(unionPolygon([a], [b])), Math.abs(ringArea(whole)), 1e-5, `#${i}`)
                }
            })
        }

        //spec: 座標只留有限小數位之相鄰地塊(共邊上之點不在邊上), 聯集之面積為整塊、交集近於0、差集為原地塊, 不拋錯也不缺環; 容許差為頂點取整所致者
        for (let [name, ox, oy, s, dg] of [
            ['longitude and latitude with 6 decimals', 121, 24, 1e-3, 6],
            ['longitude and latitude with 9 decimals', 121, 24, 1e-3, 9],
            ['TM2 coordinates with 2 decimals', 250000, 2700000, 100, 2],
            ['TM2 coordinates with 4 decimals', 250000, 2700000, 10, 4],
            ['TM2 coordinates with 6 decimals', 250000, 2700000, 10, 6],
            ['TM2 coordinates with 7 decimals', 250000, 2700000, 10, 7],
        ]) {
            it(`should handle adjacent parcels of ${name}`, function() {
                let rnd = toRnd(778)
                let fix = (rs) => rs.map((p) => p.map((v) => Number(v.toFixed(dg))))
                let tol = 20 * 10 ** -dg / s + 1e-9
                for (let i = 0; i < 400; i++) {
                    let { a, b, whole } = split(rnd, ox, oy, s)
                    a = fix(a)
                    b = fix(b)
                    let w = Math.abs(ringArea(fix(whole)))
                    let u = unionPolygon([a], [b])
                    assert.ok(Math.abs(sumArea(u) - w) <= tol * w, `union #${i}: ${sumArea(u) / w}`)
                    assert.ok(sumArea(intersectPolygon([a], [b])) <= tol * w, `intersect #${i}`)
                    assert.ok(Math.abs(sumArea(clipPolygon([a], [b])) - Math.abs(ringArea(a))) <= tol * w, `clip #${i}`)
                }
            })
        }

    })

    describe(`shapes that one tolerance can not handle`, function() {

        //noRepeat, 閉合環除首尾點外, 頂點不重複
        let noRepeat = (rs) => new Set(rs.slice(1).map(String)).size === rs.length - 1

        //spec: 結果之兩個環只相接於一點者各為一個環(此例為整塊之外環2與兩塊間之縫隙0.01), 不串成面積相減之一個環
        it(`should separate the rings that touch at one point`, function() {
            let a = [[0, 0], [0.7, 0], [1, 1], [0, 1]]
            let b = [[2, 0], [2, 1], [1, 1], [0.9, 0.6], [0.7, 0]]
            let r = unionPolygon([a], [b])
            let areas = r.map((rs) => Math.abs(ringArea(rs))).sort((x, y) => x - y)
            assert.equal(r.length, 2)
            assert.ok(r.every(noRepeat), JSON.stringify(r))
            near(areas[0], 0.01, 1e-9, 'gap')
            near(areas[1], 2, 1e-9, 'whole')
        })

        //spec: 差集切成只相接於一點之兩塊者亦同, 環之頂點不重複
        it(`should separate the rings that touch at one point: clipPolygon`, function() {
            let r = clipPolygon([[[0, 0], [4, 0], [2, 2], [4, 4], [0, 4], [2, 2]]], [sq(10, 10, 1)])
            assert.equal(r.length, 2)
            assert.ok(r.every(noRepeat), JSON.stringify(r))
            assert.equal(sumArea(r), 8)
        })

        //spec: 共邊上之點偏離量與容許值相近而拋錯者, 改用其他容許值計算
        it(`should use another tolerance when the calculation fails`, function() {
            let a = [[0, 0], [1.68, 0], [0.45, 1], [0, 1]]
            let b = [[2, 0], [2, 1], [0.45, 1], [0.61, 0.87], [1.68, 0]]
            near(sumArea(unionPolygon([a], [b])), 2, 1e-3, 'union')
            assert.ok(sumArea(intersectPolygon([a], [b])) < 1e-3, 'intersect')
            near(sumArea(clipPolygon([a], [b])), Math.abs(ringArea(a)), 1e-3, 'clip')
        })

        //spec: 無法閉合而會缺環者, 改用其他容許值計算, 不回傳缺環之結果
        it(`should use another tolerance when some rings can not be closed`, function() {
            let a = [[0, 0], [1.572, 0], [1.929, 1], [0, 1]]
            let b = [[2, 0], [2, 1], [1.929, 1], [1.602, 0.084], [1.572, 0]]
            near(sumArea(unionPolygon([a], [b])), 2, 1e-3, 'union')
        })

        //spec: 離原點遠者先試最小之容許值, 不因放大容許值而把鄰近之頂點併至邊上
        it(`should try the smallest tolerance before the larger ones`, function() {
            let a = [[121.499993083265, 24.100003610813], [121.499989001761, 24.099995332025], [121.499996239697, 24.099987914351]]
            let b = [[121.500011078946, 24.10000350561], [121.499998322922, 24.100005842781], [121.499993907735, 24.099999510005], [121.500005347948, 24.099996793826]]
            let u = sumArea(unionPolygon([a], [b]))
            let i = sumArea(intersectPolygon([a], [b]))
            near(u + i, sumArea([a]) + sumArea([b]), 1e-6, 'union')
        })

    })

    describe(`result without any area`, function() {

        let line = [[0, 0], [1, 1], [0, 0]]

        //spec: 沒有任何區域者回空陣列而不拋錯(規則帳本R-EMPTY), 與clipMultiPolygon等同
        it(`should return an empty array`, function() {
            for (let epsilon of [undefined, 1e-9]) {
                assert.deepEqual(intersectPolygon([sq(0, 0, 1)], [sq(5, 5, 1)], { epsilon }), []) //相離
                assert.deepEqual(intersectPolygon([sq(0, 0, 1)], [sq(1, 0, 1)], { epsilon }), []) //只有共邊
                assert.deepEqual(clipPolygon([sq(1, 1, 1)], [sq(0, 0, 4)], { epsilon }), []) //全部被切除
                assert.deepEqual(clipPolygon([sq(0, 0, 1)], [sq(0, 0, 1)], { epsilon }), []) //相同
                assert.deepEqual(unionPolygon([line], [line], { epsilon }), []) //皆無面積
            }
        })

        //spec: flattenMultiPolygon不列入沒有面積之多邊形, 其餘不受影響
        it(`should leave out the polygon without any area: flattenMultiPolygon`, function() {
            let ok = flattenMultiPolygon([[sq(0, 0, 1)]])
            assert.equal(mpArea(ok), 1)
            assert.deepEqual(flattenMultiPolygon([[line]]), [])
            assert.deepEqual(flattenMultiPolygon([[sq(0, 0, 1), sq(0, 0, 1)]]), []) //兩環相同
            assert.deepEqual(flattenMultiPolygon([[line], [sq(0, 0, 1)]]), ok)
            assert.deepEqual(flattenMultiPolygon([[sq(0, 0, 1)], [line]]), ok)
        })

        //spec: splitAndProcGeoJSON對沒有面積之Polygon保留座標, 只修正環方向(第1環逆時針, 其餘順時針)
        it(`should keep the coordinates: splitAndProcGeoJSON`, function() {
            let close = (rs) => [...rs, rs[0]]
            let ccw = close(sq(0, 0, 1))
            let cw = [...ccw].reverse()
            for (let [coordinates, want] of [[[line], [line]], [[ccw, ccw], [ccw, cw]], [[cw, cw], [ccw, cw]]]) {
                let r = splitAndProcGeoJSON({ type: 'Polygon', coordinates })
                assert.deepEqual(r.polygons.features[0].geometry, { type: 'Polygon', coordinates: want })
            }
        })

    })

    describe(`opt.epsilon`, function() {

        let direct = (fn, a, b, epsilon) => {
            polybooljs.epsilon(epsilon)
            return get(polybooljs[fn]({ regions: a }, { regions: b }), 'regions').map((rs) => [...rs, rs[0]])
        }

        //spec: 有給者為座標單位之絕對值, 原樣交給polybooljs, 不縮放
        it(`should be the absolute tolerance in the unit of coordinates when it is given`, function() {
            for (let s of [1e-3, 1, 1e3]) {
                for (let epsilon of [1e-6, '1e-6', 1e-9]) {
                    let a = [sq(0, 0, 4 * s)]
                    let b = [sq(4 * s + 1e-7, s, 4 * s)]
                    let e = Number(epsilon)
                    assert.deepEqual(clipPolygon(a, b, { epsilon }), direct('difference', a, b, e))
                    assert.deepEqual(unionPolygon(a, b, { epsilon }), direct('union', a, b, e))
                    let c = [sq(2 * s, 2 * s, 4 * s)]
                    assert.deepEqual(intersectPolygon(a, c, { epsilon }), direct('intersect', a, c, e))

                    //縫隙1e-7: 容許值大於縫隙者合為一塊, 小於者為兩塊; 不因尺度而異
                    let n = e > 1e-7 ? 1 : 2
                    assert.equal(unionPolygon(a, b, { epsilon }).length, n)
                    assert.equal(flattenMultiPolygon([[a[0], b[0]]], { epsilon }).length, n)
                }
            }
        })

        //spec: 未給或無效者依多邊形範圍決定; 不受前次呼叫之容許值影響
        it(`should not depend on the tolerance of the previous call`, function() {
            let a = [sq(0, 0, 4)]
            let b = [sq(4 + 1e-7, 1, 4)]
            for (let epsilon of [undefined, null, 0, -1, 'abc', '', NaN, Infinity, {}, []]) {
                assert.equal(unionPolygon(a, b, { epsilon: 1e-3 }).length, 1)
                assert.equal(unionPolygon(a, b, { epsilon }).length, 2, String(epsilon))
                assert.equal(flattenMultiPolygon([[a[0], b[0]]], { epsilon: 1e-3 }).length, 1)
                assert.equal(flattenMultiPolygon([[a[0], b[0]]], { epsilon }).length, 2, String(epsilon))
            }
        })

        //spec: 無效者於opt.debug提示, 預設以文字說明
        for (let [name, run] of Object.entries({
            clipPolygon: (o) => clipPolygon([A], [B], o),
            intersectPolygon: (o) => intersectPolygon([A], [B], o),
            unionPolygon: (o) => unionPolygon([A], [B], o),
            flattenMultiPolygon: (o) => flattenMultiPolygon([[A, B]], o),
        })) {
            it(`should warn about an invalid value: ${name}`, function() {
                getOptReader.resetWarned()
                let warns = []
                run({ debug: true, funLog: (msg) => warns.push(msg), epsilon: -1 })
                assert.deepEqual(warns, [`[w-gis ${name}] invalid opt.epsilon: must be a positive number, using default the value derived from the extent of the polygons`])
            })
        }

    })

    describe(`_runPolyBool`, function() {

        //run, 記錄交給計算函數之座標與當時之容許值
        let run = (rgss, epsilon = null) => {
            let got = null
            let r = runPolyBool(rgss, epsilon, (v) => {
                got = { v, e: polybooljs.epsilon() }
                return v[0]
            })
            return { ...got, r }
        }

        //spec: 以2之冪次縮放至範圍約為1(0.7至1.42之間), 容許值為1e-12, 結果還原為原座標
        it(`should scale by a power of 2 so that the extent is about 1`, function() {
            for (let s of [1e-300, 1e-9, 0.3, 1, 1.5, 3, 1e7, 1e300]) {
                let rs = mv([[0, 0], [1, 0], [0.5, 0.25]], s)
                let { v, e, r } = run([[rs]])
                let ext = v[0][0][1][0]
                assert.ok(ext > 0.7 && ext < 1.42, `${s}: ${ext}`)
                assert.ok(Number.isInteger(Math.log2(ext / s)), `${s}: ${ext / s}`)
                assert.equal(e, 1e-12)
                assert.deepEqual(r, [rs])
            }
        })

        //spec: 縮放之冪次限制於正負1000, 使其倒數為有限值; 超出者範圍不為1而結果仍還原為原座標
        it(`should limit the scale to 2 to the power of 1000`, function() {
            for (let [n, want] of [[-1010, -10], [1010, 10], [-1000, 0], [1000, 0]]) {
                let rs = mv([[0, 0], [1, 0], [0.5, 0.25]], 2 ** n)
                let { v, r } = run([[rs]])
                assert.equal(v[0][0][1][0], 2 ** want)
                assert.deepEqual(r, [rs])
            }
        })

        //spec: 範圍取x向與y向之較大者, 並計入全部組與全部環
        it(`should use the larger extent of all rings`, function() {
            let ext = (rgss) => {
                let { v } = run(rgss)
                return v.flat(2).map((p) => Math.max(...p.map(Math.abs))).reduce((a, b) => Math.max(a, b))
            }
            let t = [[0, 0], [1, 0], [0, 1]]
            assert.equal(ext([[t], [t, mv(t, 64)]]), 1)
            assert.equal(ext([[t, mv(t, 64)], [t]]), 1)
            assert.equal(ext([[[[0, 0], [1, 0], [0, 64]]]]), 1)
            assert.equal(ext([[[[0, 0], [64, 0], [0, 1]]]]), 1)
            assert.equal(ext([[[[0, 0], [-64, 0], [0, 1]]]]), 1)
            assert.equal(ext([[[[0, 0], [1, 0], [0, -64]]]]), 1)
        })

        //spec: 座標絕對值遠大於範圍者, 容許值為座標捨入誤差之16倍(相對於範圍), 上限1e-3
        it(`should enlarge the tolerance by the rounding error of coordinates`, function() {
            let u = 16 * Number.EPSILON
            for (let [rs, want] of [
                [[[1e6, 0], [1e6 + 1, 0], [1e6, 1]], u * (1e6 + 1)],
                [[[0, 1e6], [1, 1e6], [0, 1e6 + 1]], u * (1e6 + 1)],
                [[[-1e6, 0], [-1e6 + 1, 0], [-1e6, 1]], u * 1e6],
                [[[0, -1e6], [1, -1e6], [0, -1e6 + 1]], u * 1e6],
                [[[1e15, 0], [1e15 + 1, 0], [1e15, 1]], 1e-3],
                [[[100, 0], [101, 0], [100, 1]], 1e-12],
            ]) {
                assert.equal(run([[rs]]).e, want)
            }
        })

        //spec: 計算拋錯者依序改用1e-12與逐次100倍之容許值(至1e-5為止), 皆拋錯則拋第一次之錯誤, 第一個算得出者即為結果
        it(`should retry with other tolerances when the calculation throws`, function() {
            let near0 = [[[[0, 0], [1, 0], [0, 1]]]]
            let far = [[[[1e6, 0], [1e6 + 1, 0], [1e6, 1]]]]
            let veryFar = [[[[1e15, 0], [1e15 + 1, 0], [1e15, 1]]]]
            let e0 = 16 * Number.EPSILON * (1e6 + 1)
            let wants = [
                [near0, [1e-12, 1e-10, 1e-8, 1e-6]],
                [far, [e0, 1e-12, e0 * 100]],
                [veryFar, [1e-3, 1e-12]],
            ]
            for (let [rgss, es] of wants) {
                for (let n = 1; n <= es.length + 1; n++) {
                    let got = []
                    let f = () => runPolyBool(rgss, null, (v) => {
                        got.push(polybooljs.epsilon())
                        if (got.length < n) {
                            throw new Error(`e${got.length}`)
                        }
                        return v[0]
                    })
                    if (n > es.length) {
                        assert.throws(f, { message: 'e1' })
                    }
                    else {
                        assert.deepEqual(f(), rgss[0])
                    }
                    let want = es.slice(0, n)
                    assert.equal(got.length, want.length)
                    got.forEach((v, i) => near(v, want[i], 1e-12, `#${i}`))
                }
            }
        })

        //spec: 使用端指定容許值者只以該值計算一次, 錯誤照拋
        it(`should not retry when the tolerance is given`, function() {
            let n = 0
            assert.throws(() => runPolyBool([[sq(0, 0, 1)]], 0.5, () => {
                n++
                throw new Error('e')
            }), { message: 'e' })
            assert.equal(n, 1)
        })

        //spec: 有給容許值者, 或取不到範圍者(含非[數值,數值]之頂點, 或全部頂點同位置)不縮放
        it(`should not scale when the tolerance is given or the extent is not available`, function() {
            let given = [[[[0, 0], [1e6, 0], [0, 1e6]]]]
            let g = run(given, 0.5)
            assert.ok(g.v === given, 'same rings')
            assert.equal(g.e, 0.5)
            for (let rgss of [
                [[]],
                [[[]]],
                [[null]],
                [[[[0, 0], null]]],
                [[[[0, 0], [1e6, 0, 5]]]],
                [[[[0, 0], ['1e6', 0]]]],
                [[[[0, 0], [1e6, '5']]]],
                [[[[0, 0], [1e6, NaN]]]],
                [[[[0, 0], [Infinity, 0]]]],
                [[[[-1e308, 0], [1e308, 0]]]],
                [[[[5e6, 5e6], [5e6, 5e6]]]],
            ]) {
                let n = run(rgss)
                assert.ok(n.v === rgss, `same rings: ${JSON.stringify(rgss)}`)
                assert.equal(n.e, 1e-12)
            }
        })

        //spec: 不改寫輸入
        it(`should not change its input`, function() {
            let rgss = [[mv(A, 1e-6)], [mv(B, 1e-6)]]
            let before = structuredClone(rgss)
            run(rgss)
            assert.deepEqual(rgss, before)
        })

    })

    describe(`calcPolyBool`, function() {

        //spec: 選中之線段無法全部閉合者(polybooljs略去而不拋錯)為缺環, 拋錯並列出當時之容許值
        it(`should throw an error when some rings can not be closed`, function() {
            let a = [[0, 0], [1.572, 0], [1.929, 1], [0, 1]]
            let b = [[2, 0], [2, 1], [1.929, 1], [1.602, 0.084], [1.572, 0]]
            polybooljs.epsilon(2e-12)
            assert.deepEqual(polybooljs.union({ regions: [a] }, { regions: [b] }).regions, [])
            assert.throws(() => calcPolyBool('selectUnion', [a], [b]), { message: 'can not close all rings of the result, the tolerance[2e-12] is probably too small or too large' })
        })

        //spec: 頂點不足3點之環(面積小於容許值之碎片)不列入
        it(`should leave out the rings of less than 3 points`, function() {
            let a = [[0.36, 0.07], [0.31, 0.19], [0.82, 0.89]]
            let b = [[0.31, 0.08], [0.98, 0.1], [0.68, 0.01]]
            polybooljs.epsilon(1e-4)
            assert.deepEqual(polybooljs.difference({ regions: [a] }, { regions: [b] }).regions.map((rs) => rs.length), [0, 4])
            assert.deepEqual(calcPolyBool('selectDifference', [a], [b]).map((rs) => rs.length), [4])
        })

        //spec: 與polybooljs之對應函數結果相同
        it(`should agree with the functions of polybooljs`, function() {
            polybooljs.epsilon(1e-10)
            for (let [name, fun] of [['selectUnion', 'union'], ['selectIntersect', 'intersect'], ['selectDifference', 'difference'], ['selectXor', 'xor']]) {
                let want = polybooljs[fun]({ regions: [A] }, { regions: [B] }).regions
                assert.deepEqual(calcPolyBool(name, [A], [B]).flat().map(String).sort(), want.flat().map(String).sort())
            }
        })

    })

})
