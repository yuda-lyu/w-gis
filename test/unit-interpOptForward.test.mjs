import assert from 'assert/strict'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import interp2 from '../src/interp2.mjs'
import interp2Grid from '../src/interp2Grid.mjs'
import interp2Raster from '../src/interp2Raster.mjs'
import interp2Kriging from '../src/interp2Kriging.mjs'
import interp2Normalize from '../src/interp2Normalize.mjs'
import interp2NaturalNeighbor from '../src/interp2NaturalNeighbor.mjs'
import calcContours from '../src/calcContours.mjs'
import calcDelaunay from '../src/calcDelaunay.mjs'
import calcVoronoi from '../src/calcVoronoi.mjs'


//內插函數之回呼與轉傳(規則帳本R-OPT)、給了而不生效之選項之提示、點數不足與空陣列之處置(規則帳本R-EMPTY)
describe(`unit-interpOptForward`, function() {

    let ps = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 10 }, { x: 10, y: 10, z: 20 }, { x: 0, y: 10, z: 10 }]
    let p = { x: 5, y: 5 }

    //getWarns, 收集opt.debug之提示
    let getWarns = async (run) => {
        getOptReader.resetWarned()
        let warns = []
        let r = await run({ debug: true, funLog: (msg) => warns.push(msg) })
        return { r, warns }
    }

    describe(`interp2NaturalNeighbor(callbacks)`, function() {

        //calls, 記錄兩回呼之呼叫先後
        let run = (retFragment, retFragments) => {
            let calls = []
            let opt = {
                funInterpFragment: (m) => {
                    calls.push('fragment')
                    return retFragment(m, calls.length)
                },
                funInterpFragments: (m) => {
                    calls.push('fragments')
                    return retFragments(m)
                },
            }
            return { r: interp2NaturalNeighbor(ps, p, opt), calls }
        }

        //spec: 任一回呼回傳非有限數者該點為null, 不論funInterpFragments另給何值; 兩回呼之呼叫次數與先後不變
        for (let bad of [null, undefined, NaN, Infinity, '1', true, {}]) {
            it(`should give null when funInterpFragment returns ${String(bad)} and funInterpFragments returns a number`, function() {
                let want = run((m) => m.v, (m) => m.v)
                assert.equal(typeof want.r.z, 'number')
                assert.equal(want.calls.at(-1), 'fragments')
                assert.ok(want.calls.length > 2)

                //全部片段皆非有限數
                let all = run(() => bad, () => 0.5)
                assert.deepEqual(all, { r: { x: 5, y: 5, z: null }, calls: want.calls })

                //只有第1個片段為非有限數
                let one = run((m, n) => (n === 1 ? bad : m.v), () => 0.5)
                assert.deepEqual(one, { r: { x: 5, y: 5, z: null }, calls: want.calls })
            })

            it(`should give null when funInterpFragments returns ${String(bad)}`, function() {
                assert.equal(run((m) => m.v, () => bad).r.z, null)
            })
        }

        //spec: 兩回呼皆回傳有限數者, 該點為funInterpFragments之值還原後之值(z範圍0至20, 正規化值0.25即5)
        it(`should use the value of funInterpFragments when both return numbers`, function() {
            assert.equal(run((m) => m.v, () => 0.25).r.z, 5)
        })

    })

    describe(`interp2(options forwarded to interp2Kriging)`, function() {

        let UNKNOWN = '[w-gis interp2] invalid opt.returnWithVariogram: unknown option, ignored'

        //spec: 回傳之形狀不因returnWithVariogram改變, 同步與非同步、單點與陣列皆同
        for (let useSync of [true, false]) {
            it(`should return points no matter opt.returnWithVariogram is given (useSync: ${useSync})`, async function() {
                for (let tar of [p, [p, { x: 1, y: 2 }]]) {
                    let want = await interp2(ps, tar, { method: 'kriging', useSync })
                    assert.deepEqual(want, interp2Kriging(ps, tar))
                    assert.deepEqual(await interp2(ps, tar, { method: 'kriging', returnWithVariogram: true, useSync }), want)
                }
            })
        }

        //spec: returnWithVariogram不生效, 於opt.debug提示; method不交給interp2Kriging(同名異義), 不得提示其無效
        for (let method of ['kriging', 'naturalNeighbor']) {
            it(`should warn about opt.returnWithVariogram and not about opt.method (method: ${method})`, async function() {
                let given = await getWarns((o) => interp2(ps, p, { ...o, method, returnWithVariogram: true }))
                assert.deepEqual(given.warns, [UNKNOWN])
                for (let v of [undefined, null]) {
                    let none = await getWarns((o) => interp2(ps, p, { ...o, method, returnWithVariogram: v }))
                    assert.deepEqual(none.warns, [])
                }
            })
        }

        //spec: 未開啟opt.debug者不提示
        it(`should not warn without opt.debug`, async function() {
            getOptReader.resetWarned()
            let warns = []
            await interp2(ps, p, { method: 'kriging', returnWithVariogram: true, funLog: (msg) => warns.push(msg) })
            assert.deepEqual(warns, [])
        })

        //spec: 其餘選項照舊轉傳
        it(`should still forward the other options`, async function() {
            let opt = { model: 'gaussian', ls: 0.3, noise: 0.2, scale: 2 }
            let r = await interp2(ps, { x: 1, y: 2 }, { method: 'kriging', ...opt })
            assert.deepEqual(r, interp2Kriging(ps, { x: 1, y: 2 }, opt))
            assert.notDeepEqual(r, interp2Kriging(ps, { x: 1, y: 2 }))
        })

    })

    describe(`interp2Grid and interp2Raster(options forwarded to funKriging)`, function() {

        let grid = (o) => interp2Grid(ps, 0, 10, 5, 0, 10, 5, o)
        let raster = (o) => interp2Raster(ps, { dx: 5, dy: 5, dxAgr: 1, dyAgr: 1, ...o })

        //spec: 使用內建interp2Kriging時, returnWithVariogram不生效, 於opt.debug提示(改前因其回傳之形狀不同而拋出原生錯誤)
        for (let [name, run] of [['interp2Grid', grid], ['interp2Raster', raster]]) {
            for (let method of ['friedrich', 'invall']) {
                it(`should ignore opt.returnWithVariogram with the built-in kriging: ${name} (method: ${method})`, async function() {
                    let want = await run({ method })
                    let { r, warns } = await getWarns((o) => run({ ...o, method, returnWithVariogram: true }))
                    assert.deepEqual(r, want)
                    assert.deepEqual(warns, ['[w-gis interp2Grid] invalid opt.returnWithVariogram: unknown option, ignored'])
                })
            }

            //spec: 使用端自給之funKriging原樣收到全部自有鍵(含modePick與returnWithVariogram), 不提示其無效
            it(`should pass every own option to the given funKriging: ${name}`, async function() {
                let got = null
                let funKriging = (pts, vpts, o) => {
                    got = o
                    assert.deepEqual(pts.map((v) => v.z).sort((a, b) => a - b), ps.map((v) => v.z).sort((a, b) => a - b))
                    return vpts.map((v) => ({ ...v, z: 1 }))
                }
                let { warns } = await getWarns((o) => run({ ...o, funKriging, modePick: 'max', returnWithVariogram: true, nlags: 6 }))
                assert.equal(got.modePick, 'max')
                assert.equal(got.returnWithVariogram, true)
                assert.equal(got.nlags, 6)
                assert.deepEqual([got.keyX, got.keyY, got.keyZ], ['x', 'y', 'z'])
                assert.deepEqual(warns, name === 'interp2Grid' ? ['[w-gis interp2Grid] invalid opt.modePick: unknown option, ignored'] : [])
                await run({ funKriging })
                assert.equal('modePick' in got, false)
            })
        }

        //spec: interp2Grid不挑選, 座標相同之點以最後一筆為準; modePick不是其選項, 於opt.debug提示
        it(`should use the last one of the points at the same position: interp2Grid`, async function() {
            let dup = [{ x: 0, y: 0, z: 90 }, ...ps.slice(1), { x: 0, y: 0, z: 30 }, { x: 0, y: 0, z: 60 }]
            for (let modePick of [undefined, 'min', 'max']) {
                let { r, warns } = await getWarns((o) => interp2Grid(dup, 0, 10, 5, 0, 10, 5, { ...o, modePick }))
                assert.ok(Math.abs(r.grds[0][0] - 60) < 1e-9, String(r.grds[0][0]))
                assert.deepEqual(warns, modePick === undefined ? [] : ['[w-gis interp2Grid] invalid opt.modePick: unknown option, ignored'])
            }
        })

        //spec: interp2Raster之modePick有效, 不提示
        it(`should pick by opt.modePick without a warning: interp2Raster`, async function() {
            let dup = [{ x: 0, y: 0, z: 90 }, ...ps.slice(1), { x: 0, y: 0, z: 30 }, { x: 0, y: 0, z: 60 }]
            for (let [modePick, z] of [['min', 30], ['max', 90]]) {
                let { r, warns } = await getWarns((o) => interp2Raster(dup, { ...o, dx: 5, dy: 5, dxAgr: 1, dyAgr: 1, modePick }))
                assert.equal(r.pts.find((v) => v.x === 0 && v.y === 0).z, z)
                assert.deepEqual(warns, [])
            }
        })

    })

    describe(`interp2Kriging(method invall with few points)`, function() {

        let ERR = `invalid psSrc: must contain at least 2 valid points when opt.method is 'invall'`
        let one = [{ x: 1, y: 2, z: 3 }]

        //spec: 只有1個有效點時回傳錯誤訊息物件(固定訊息), 無效點不計入點數
        for (let model of ['exponential', 'gaussian', 'spherical']) {
            it(`should return an error message object for a single valid point (model: ${model})`, function() {
                for (let psSrc of [one, [...one, { x: 5, y: 'abc', z: 1 }], [...one, { x: 5, y: 6, z: null }]]) {
                    assert.deepEqual(interp2Kriging(psSrc, p, { method: 'invall', model }), { err: ERR })
                    assert.deepEqual(interp2Kriging(psSrc, [p], { method: 'invall', model, returnWithVariogram: true }), { err: ERR })
                }
            })
        }

        //spec: friedrich於1點有值
        it(`should calculate with a single point when the method is friedrich`, function() {
            assert.deepEqual(interp2Kriging(one, p), { x: 5, y: 5, z: 3 })
        })

        //spec: 2點與全部同位置點不是錯誤: 已知點為其值, 其餘無法擬合者為null
        it(`should not return an error for 2 points and for points at the same position`, function() {
            let two = [{ x: 0, y: 0, z: 1 }, { x: 10, y: 10, z: 2 }]
            assert.deepEqual(interp2Kriging(two, [{ x: 0, y: 0 }, { x: 10, y: 10 }, p], { method: 'invall' }), [{ x: 0, y: 0, z: 1 }, { x: 10, y: 10, z: 2 }, { x: 5, y: 5, z: null }])
            let same = [{ x: 1, y: 1, z: 3 }, { x: 1, y: 1, z: 5 }]
            assert.deepEqual(interp2Kriging(same, [{ x: 1, y: 1 }, p], { method: 'invall' }), [{ x: 1, y: 1, z: 5 }, { x: 5, y: 5, z: null }])
        })

        //spec: interp2Grid以此固定訊息拒絕
        it(`should reject with the fixed message: interp2Grid`, async function() {
            await assert.rejects(interp2Grid(one, 0, 2, 1, 0, 2, 1, { method: 'invall' }), { message: `funKriging returned an error: ${ERR}`, errKriging: ERR })
        })

        //spec: 經interp2者固定使用friedrich, 1點有值
        it(`should calculate with a single point: interp2`, async function() {
            assert.deepEqual(await interp2(one, p, { method: 'kriging' }), { x: 5, y: 5, z: 3 })
        })

    })

    describe(`interp2Kriging(method friedrich with opt.noise too small)`, function() {

        let ERR = 'invalid opt.noise: must be larger because points of psSrc are duplicated or too close'
        let dup = [...ps, { x: 4, y: 6, z: 2 }, { x: 4, y: 6, z: 7 }]
        let close = [...ps, { x: 4, y: 6, z: 2 }, { x: 4 + 1e-9, y: 6, z: 7 }]

        //spec: 數據點重複或過近而noise為0或過小時, 回傳錯誤訊息物件(固定訊息), 不拋原生錯誤
        for (let [name, psSrc] of Object.entries({ dup, close })) {
            it(`should return an error message object: ${name}`, function() {
                for (let noise of [0, 1e-9]) {
                    let opt = { model: 'gaussian', noise }
                    assert.deepEqual(interp2Kriging(psSrc, p, opt), { err: ERR })
                    assert.deepEqual(interp2Kriging(psSrc, [p], { ...opt, returnWithVariogram: true }), { err: ERR })
                }
            })

            //spec: 預設之noise與noise較大者有值
            it(`should calculate with the default opt.noise: ${name}`, function() {
                for (let noise of [undefined, 0.01, 1]) {
                    assert.ok(Number.isFinite(interp2Kriging(psSrc, p, { model: 'gaussian', noise }).z))
                }
            })
        }

        //spec: noise為0而點不重複者有值, 且通過各數據點
        it(`should calculate with opt.noise 0 when the points are apart`, function() {
            let near = [{ x: 1e-6, y: 0 }, { x: 10, y: 9.999999 }] //不恰為數據點, 避免取用已知值
            let r = interp2Kriging(ps, near, { noise: 0 })
            assert.ok(Math.abs(r[0].z - 0) < 1e-4 && Math.abs(r[1].z - 20) < 1e-4, JSON.stringify(r))
        })

        //spec: interp2、interp2Grid、interp2Raster以此固定訊息拒絕
        it(`should reject with the fixed message: interp2, interp2Grid, interp2Raster`, async function() {
            let opt = { model: 'gaussian', noise: 0 }
            await assert.rejects(interp2(dup, p, { ...opt, method: 'kriging' }), (err) => err === ERR)
            assert.throws(() => interp2(dup, p, { ...opt, method: 'kriging', useSync: true }), { message: ERR })
            await assert.rejects(interp2Grid(dup, 0, 10, 5, 0, 10, 5, opt), { message: `funKriging returned an error: ${ERR}`, errKriging: ERR })
            await assert.rejects(interp2Raster(close, { ...opt, dx: 5, dy: 5, dxAgr: 1e-10, dyAgr: 1e-10 }), { message: `funKriging returned an error: ${ERR}`, errKriging: ERR })
        })

        //spec: scale、ls須大於0, noise不可為負, 否則改用預設並於opt.debug提示
        for (let [key, bads, desc] of [['scale', [0, -1], 'a positive number'], ['ls', [0, -1], 'a positive number'], ['noise', [-1, -1e-9], 'a non-negative number']]) {
            it(`should use the default for an invalid opt.${key}`, async function() {
                let want = interp2Kriging(ps, { x: 3, y: 4 })
                for (let bad of bads) {
                    let { r, warns } = await getWarns((o) => interp2Kriging(ps, { x: 3, y: 4 }, { ...o, [key]: bad }))
                    assert.deepEqual(r, want)
                    assert.equal(warns.length, 1)
                    assert.ok(warns[0].startsWith(`[w-gis interp2Kriging] invalid opt.${key}: must be ${desc}, `), warns[0])
                }
            })
        }

        it(`should use the default for an invalid opt.scale: interp2Normalize`, function() {
            for (let scale of [0, -1, NaN]) {
                assert.deepEqual(interp2Normalize(ps, { scale }).ps, interp2Normalize(ps).ps)
            }
            assert.equal(interp2Normalize(ps, { scale: 2 }).ps[1].x, 2)
        })

    })

    describe(`calcContours(opt.inverseCoordinate)`, function() {

        let pts = [[0, 0, 0], [10, 0, 10], [10, 10, 20], [0, 10, 10]]
        let MSG = '[w-gis calcContours] invalid opt.inverseCoordinate: must be used with opt.returnGeojson true, ignored'

        //spec: 只作用於GeoJSON輸出; 未給returnGeojson:true者不生效, 於opt.debug提示
        it(`should warn when it is given without opt.returnGeojson and leave the result unchanged`, async function() {
            for (let returnGeojson of [undefined, false]) {
                let { r, warns } = await getWarns((o) => calcContours(pts, { ...o, inverseCoordinate: true, returnGeojson }))
                assert.deepEqual(warns, [MSG])
                assert.deepEqual(r, calcContours(pts))
            }
        })

        it(`should not warn when it takes effect or is not true`, async function() {
            let { r, warns } = await getWarns((o) => calcContours(pts, { ...o, inverseCoordinate: true, returnGeojson: true }))
            assert.deepEqual(warns, [])
            assert.notDeepEqual(r, calcContours(pts, { returnGeojson: true }))
            for (let inverseCoordinate of [undefined, false]) {
                assert.deepEqual((await getWarns((o) => calcContours(pts, { ...o, inverseCoordinate }))).warns, [])
            }
        })

    })

    describe(`calcDelaunay and calcVoronoi(no effective point)`, function() {

        for (let [name, fun] of Object.entries({ calcDelaunay, calcVoronoi })) {

            //spec: 沒有任何有效點之陣列(含空陣列)回傳錯誤訊息物件
            it(`should return an error message object for an array without an effective point: ${name}`, function() {
                for (let v of [[], [{}], [null], [undefined], ['a'], [{ x: 'a', y: 1 }], [[]]]) {
                    assert.deepEqual(fun(v), { err: 'points has no effective data' })
                }
            })

            //spec: 不是陣列者照舊拋錯
            it(`should throw when points is not an array: ${name}`, function() {
                for (let v of [undefined, null, {}, 'abc', 123, new Float64Array([1, 2])]) {
                    assert.throws(() => fun(v), { message: 'no points' })
                }
            })

        }

    })

})
