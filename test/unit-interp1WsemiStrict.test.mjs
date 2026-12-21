/* eslint-disable no-new-wrappers */ //測試刻意以new Number(...)作為無效輸入(包裝物件)
import assert from 'assert'
import { spawnSync } from 'child_process'
import { fileURLToPath, pathToFileURL } from 'url'
import { dirname, resolve } from 'path'
import interp1Strict from './tools/wsemiInterp1Strict.mjs'


//wsemi interp1之較嚴版本: px陣列之無效元素原位輸出{err}(長度恆等於px), 資料點有相鄰重複x者整組回{err}。本檔以替身(test/tools/wsemiInterp1Strict.mjs)
//驗證本套件src/interp1.mjs交給wsemi之值皆已清理: 嚴格版下結果不變、不拋錯, 交付值皆為原始型別number之有限數且不含相鄰重複x。
//子行程以ESM載入鉤(test/tools/registerWsemiStrict.mjs)把src/interp1.mjs與src/_interp1DupX.mjs對wsemi/src/interp1.mjs之引用導向替身。
//環境變數W_GIS_INTERP1_SRC可指定其他interp1.mjs路徑(供修前碼對照與變異驗證)。

const dirTest = dirname(fileURLToPath(import.meta.url))
const MARK = '@@interp1Child@@'


function runChild({ strict, variant }) {
    let args = []
    if (strict) {
        args.push('--import', pathToFileURL(resolve(dirTest, 'tools/registerWsemiStrict.mjs')).href)
    }
    args.push(resolve(dirTest, 'tools/runInterp1Child.mjs'))
    if (process.env.W_GIS_INTERP1_SRC) {
        args.push(resolve(process.env.W_GIS_INTERP1_SRC))
    }
    let env = { ...process.env }
    delete env.W_GIS_WSEMI_STRICT
    if (variant) {
        env.W_GIS_WSEMI_STRICT = variant
    }
    let p = spawnSync(process.execPath, args, { env, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024, timeout: 150000 })
    let line = String(p.stdout).split('\n').find((s) => s.startsWith(MARK))
    if (!line) {
        throw new Error(`child failed: status=${p.status}, stderr=${String(p.stderr).slice(0, 2000)}`)
    }
    return JSON.parse(line.slice(MARK.length))
}


describe(`interp1 with strict wsemi stand-in`, function() {

    describe(`stand-in contract`, function() {
        let envOld
        let ps = [[0, 0], [10, 10]]

        beforeEach(function() {
            envOld = process.env.W_GIS_WSEMI_STRICT
            delete globalThis.__interp1Spy
        })

        afterEach(function() {
            if (envOld === undefined) {
                delete process.env.W_GIS_WSEMI_STRICT
            }
            else {
                process.env.W_GIS_WSEMI_STRICT = envOld
            }
            delete globalThis.__interp1Spy
        })

        it(`should output err in place and keep length when px has invalid elements (faithful)`, function() {
            process.env.W_GIS_WSEMI_STRICT = 'faithful'
            let px = [1, Infinity, '0x10', null, 'abc', '2', { x: 3 }, [4], new Number(5), -Infinity, 'Infinity', NaN]
            let r = interp1Strict(ps, px)
            assert.strict.equal(r.length, px.length)
            let bad = (i) => ({ err: `invalid px[${i}]: must be a valid number` })
            assert.strict.deepStrictEqual(r, [1, bad(1), bad(2), bad(3), bad(4), 2, 3, 4, bad(8), bad(9), bad(10), bad(11)])
        })

        it(`should treat object and array elements as invalid (numberOnly)`, function() {
            process.env.W_GIS_WSEMI_STRICT = 'numberOnly'
            let r = interp1Strict(ps, [1, { x: 3 }, [4], '2'])
            assert.strict.deepStrictEqual(r, [1, { err: 'invalid px[1]: must be a valid number' }, { err: 'invalid px[2]: must be a valid number' }, 2])
        })

        it(`should return err when px is a single invalid value`, function() {
            for (let v of [Infinity, '0x10', null, 'abc', NaN]) {
                let r = interp1Strict(ps, v)
                assert.strict.equal(typeof r.err, 'string', String(v))
            }
            assert.strict.equal(interp1Strict(ps, '5'), 5)
        })

        it(`should return a dataset err when effective data points have adjacent duplicate x`, function() {
            let r = interp1Strict([{ x: 1, y: 2 }, { x: null, y: 0 }, { x: 1, y: 3 }, { x: 5, y: 7 }], [3])
            assert.strict.deepStrictEqual(r, { err: 'invalid ps[1]: must have a distinct x' })
            assert.strict.deepStrictEqual(globalThis.__interp1Spy.dupPs, [{ call: 0, i: 1 }])
        })

        it(`should record values that are not finite primitive numbers (spy sanity)`, function() {
            interp1Strict([{ x: Infinity, y: 1 }, { x: '2', y: 3 }, { x: 4, y: 5 }, { x: 6, y: 7 }], [{ x: 1 }, 2, '3', Infinity, new Number(4)], {})
            let spy = globalThis.__interp1Spy
            assert.strict.equal(spy.calls, 1)
            assert.strict.deepStrictEqual(spy.badPs.map((o) => `${o.i}:${o.type}`), ['0:x:Infinity', '1:x:string'])
            assert.strict.deepStrictEqual(spy.badPx.map((o) => `${o.i}:${o.type}`), ['0:object', '2:string', '3:Infinity', '4:object'])
        })
    })

    describe(`src/interp1.mjs under real and strict wsemi`, function() {
        let real
        let faithful
        let numberOnly
        let datasetErr

        before(function() {
            this.timeout(600000)
            real = runChild({ strict: false })
            faithful = runChild({ strict: true, variant: 'faithful' })
            numberOnly = runChild({ strict: true, variant: 'numberOnly' })
            datasetErr = runChild({ strict: true, variant: 'datasetErr' })
        })

        let pick = (o, name) => o.rs.find((r) => r.name === name)

        //規則帳本R-I2: 交給wsemi之資料點不得含相鄰重複x
        it(`should never hand adjacent duplicate x to wsemi interp1`, function() {
            for (let [name, o] of [['faithful', faithful], ['numberOnly', numberOnly]]) {
                assert.strict.ok(o.spy.calls > 100, `${name}: stand-in must be used, calls=${o.spy.calls}`)
                assert.strict.deepStrictEqual(o.spy.dupPs, [], name)
            }
        })

        //規則帳本R-I2: 重複x沿用wsemi 1.9.108之取值, 期望值為改版前本套件搭該版之實際輸出
        it(`should keep the output for duplicate x when wsemi rejects duplicate x`, function() {
            let exp = {
                'duplicate x points': '[ { x: 1, y: null }, { x: 3, y: 5 } ]',
                'duplicate x group linear': '[ { x: 0, y: 0 }, { x: 1, y: 5 }, { x: 2, y: 10 }, { x: 3, y: 35 }, { x: 4, y: 40 }, { x: 5, y: null } ]',
                'duplicate x group stairs': '[ { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 10 }, { x: 3, y: 30 }, { x: 4, y: 40 }, { x: 5, y: null } ]',
                'duplicate x group blocks': '[ { x: 0, y: 10 }, { x: 1, y: 10 }, { x: 2, y: 10 }, { x: 3, y: 40 }, { x: 4, y: 40 }, { x: 5, y: null } ]',
            }
            for (let [name, o] of [['faithful', faithful], ['numberOnly', numberOnly]]) {
                for (let [k, v] of Object.entries(exp)) {
                    assert.strict.equal(pick(o, k).sync, v, `${name}: ${k}`)
                    assert.strict.equal(pick(o, k).async, 'ok ' + v, `${name}: ${k} (async)`)
                }
            }
        })

        //規則帳本R-I2、R-I3: wsemi回整組{err}時以本套件錯誤通道回報(同步拋出Error, 非同步reject同一字串), 不得靜默成null; 僅1個數據點時沿用各點null
        it(`should report a whole err from wsemi through throw and reject`, function() {
            assert.strict.ok(datasetErr.spy.calls > 100)
            assert.strict.equal(pick(datasetErr, 'two points').sync, `THROW 'invalid ps: stand-in dataset error'`)
            assert.strict.equal(pick(datasetErr, 'two points').async, `rej 'invalid ps: stand-in dataset error'`)
            assert.strict.equal(pick(datasetErr, 'scalar number').sync, `THROW 'invalid ps: stand-in dataset error'`)
            assert.strict.equal(pick(datasetErr, 'scalar number').async, `rej 'invalid ps: stand-in dataset error'`)
            assert.strict.equal(pick(datasetErr, 'one point only').sync, '{ x: 1, y: null }')
            assert.strict.equal(pick(datasetErr, 'one point only').async, 'ok { x: 1, y: null }')
        })

        it(`should hand only finite primitive numbers to wsemi interp1 (px, data points)`, function() {
            for (let [name, o] of [['faithful', faithful], ['numberOnly', numberOnly]]) {
                assert.strict.ok(o.spy.calls > 100, `${name}: stand-in must be used, calls=${o.spy.calls}`)
                assert.strict.deepStrictEqual(o.spy.badPx, [], `${name}: px`)
                assert.strict.deepStrictEqual(o.spy.badPs, [], `${name}: data points`)
            }
        })

        //規則帳本R-I3-e: 交給wsemi之opt只含其讀取之mode、keyX、keyY、xMin、xMax, 不展開整個opt(否則useSync等存取器會被再讀一次), 且keyX、keyY為已正規化之'x'、'y'
        //(僅重複x之2點線段呼叫wsemi時不帶opt, 為空鍵集)
        it(`should hand wsemi only the five options it reads, with keyX x and keyY y`, function() {
            let five = ['keyX', 'keyY', 'mode', 'xMax', 'xMin']
            for (let [name, o] of [['faithful', faithful], ['numberOnly', numberOnly]]) {
                let seen = o.spy.optSeen
                assert.strict.equal(seen.length, o.spy.calls, `${name}: every call recorded`)
                let nFive = 0
                for (let s of seen) {
                    if (s.keys.length === 0) {
                        continue
                    }
                    nFive++
                    assert.strict.deepStrictEqual(s.keys, five, `${name}: keys`)
                    assert.strict.equal(s.keyX, 'x', `${name}: keyX`)
                    assert.strict.equal(s.keyY, 'y', `${name}: keyY`)
                }
                assert.strict.ok(nFive > 100, `${name}: calls with options=${nFive}`)
            }
        })

        it(`should give the same results as real wsemi for all cases when wsemi turns strict`, function() {
            assert.strict.ok(real.rs.length > 100)
            for (let [name, o] of [['faithful', faithful], ['numberOnly', numberOnly]]) {
                assert.strict.equal(o.rs.length, real.rs.length, name)
                for (let i = 0; i < real.rs.length; i++) {
                    assert.strict.equal(o.rs[i].name, real.rs[i].name)
                    assert.strict.equal(o.rs[i].sync, real.rs[i].sync, `${name}: ${real.rs[i].name} (sync)`)
                    assert.strict.equal(o.rs[i].async, real.rs[i].async, `${name}: ${real.rs[i].name} (async)`)
                }
            }
        })

        //規則帳本R-I3: 失敗只有本套件之固定訊息(參數無效), 兩種模式同為失敗且訊息相同(同步拋出Error之message、非同步reject之字串), 不回傳{ err }; 其餘案例皆為成功
        it(`should fail only with the fixed parameter messages, the same in both modes, for any case under real and strict wsemi`, function() {
            let known = ['psSrc is not an effective array', 'psTar is not a number or an effective object or array', 'psSrc has no effective data', 'psTar has no effective data'].map((s) => `'${s}'`)
            let nFail = 0
            for (let [name, o] of [['real', real], ['faithful', faithful], ['numberOnly', numberOnly]]) {
                for (let r of o.rs) {
                    let thr = r.sync.startsWith('THROW ')
                    let rej = r.async.startsWith('rej ')
                    assert.strict.equal(thr, rej, `${name}: ${r.name} (both modes must fail or succeed together)`)
                    assert.strict.ok(!/\{ err:/.test(r.sync) && !/\{ err:/.test(r.async), `${name}: ${r.name} (no { err })`)
                    if (thr) {
                        nFail++
                        assert.strict.equal(r.sync.slice('THROW '.length), r.async.slice('rej '.length), `${name}: ${r.name} (message)`)
                        assert.strict.ok(known.includes(r.sync.slice('THROW '.length)), `${name}: ${r.name} (message ${r.sync})`)
                    }
                }
            }
            assert.strict.ok(nFail >= 30, `failing cases ${nFail}`) //案例集含參數無效之案, 各變體各有十數案
        })
    })

})
