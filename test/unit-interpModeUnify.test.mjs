import assert from 'assert'
import interp1 from '../src/interp1.mjs'
import interp2 from '../src/interp2.mjs'
import { runBothModes, assertSameValue, assertSameFail } from './tools/bothModes.mjs'


//interp1、interp2同步與非同步模式之統一, 對應主控跨套件規格〈同步與非同步模式之統一〉S2、S4、S5、S8與驗收, 規則帳本R-I3:
//S4 成功之值相同(同步直接回傳, 非同步resolve, 型別內容次序相同);
//S5 失敗對應: 非同步reject字串, 同步拋出Error且message等於該字串, 不以{ err }表示失敗, 非同步不同步拋錯且必為Promise;
//S2 useSync給了而非布林、或讀取拋錯者取預設false;
//S8 共用一份邏輯: 兩種模式之檢測訊息與順序相同, 非同步路徑不輸出console.log
describe(`unit-interpModeUnify`, function() {

    let ps1 = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 28 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371 }, { x: 814, y: 252 }]
    let ps2 = [{ x: 243, y: 206, z: 95 }, { x: 233, y: 225, z: 146 }, { x: 21, y: 325, z: 22 }, { x: 953, y: 28, z: 223 }, { x: 1092, y: 290, z: 39 }, { x: 744, y: 200, z: 191 }, { x: 174, y: 3, z: 22 }, { x: 537, y: 368, z: 249 }, { x: 1151, y: 371, z: 86 }, { x: 814, y: 252, z: 125 }]
    let psDesc = [{ x: 4, y: 2 }, { x: 3, y: 1.2 }, { x: 1, y: 0.2 }]

    //throwingProp, 屬性描述子: 讀取時拋出err(用於Object.defineProperty, 模擬讀取opt之鍵時拋錯)
    let throwingProp = (err) => {
        let get = () => {
            throw err
        }
        return { enumerable: true, get }
    }

    //MSG1、MSG2, interp1與interp2各自之固定訊息(現行reject之字串, 不得改變)
    let M1 = {
        srcArr: 'psSrc is not an effective array',
        tarType: 'psTar is not a number or an effective object or array',
        srcNone: 'psSrc has no effective data',
        tarNone: 'psTar has no effective data',
    }
    let M2 = {
        srcArr: 'psSrc is not an effective array',
        tarType: 'psTar is not an effective object or array',
        srcNone: 'psSrc has no effective data',
        tarNone: 'psTar has no effective data',
    }

    describe(`valid input: sync value equals async value (S4)`, function() {

        //每案: [名稱, 函數, ps, p, opt, 預期同步值(只釘住關鍵點, 其餘由兩模式相等保證)]
        let cases1 = [
            ['interp1 scalar number', interp1, ps1, 283, {}, { x: 283, y: 228.0408163265306 }],
            ['interp1 object', interp1, ps1, { x: 243 }, {}, { x: 243, y: 206 }],
            ['interp1 array out of range', interp1, ps1, [{ x: 243 }, { x: 1160 }, { x: 5 }], {}, [{ x: 243, y: 206 }, { x: 1160, y: null }, { x: 5, y: null }]],
            ['interp1 blocks', interp1, psDesc, [1.9, 3.5], { method: 'blocks' }, [{ x: 1.9, y: 1.2 }, { x: 3.5, y: 2 }]],
            ['interp1 stairs', interp1, psDesc, [1.9, 3.5], { method: 'stairs' }, [{ x: 1.9, y: 0.2 }, { x: 3.5, y: 1.2 }]],
            ['interp1 single data point', interp1, [{ x: 1, y: 2 }], { x: 1 }, {}, { x: 1, y: null }],
            ['interp1 duplicate x', interp1, [{ x: 0, y: 0 }, { x: 2, y: 10 }, { x: 2, y: 20 }, { x: 4, y: 40 }], [1, 2, 3], {}, [{ x: 1, y: 5 }, { x: 2, y: 10 }, { x: 3, y: 30 }]],
            ['interp1 custom keys', interp1, [{ a: 1, b: 2 }, { a: 3, b: 6 }], { a: 2 }, { keyX: 'a', keyY: 'b' }, { a: 2, b: 4 }],
        ]
        for (let [name, f, ps, p, opt, exp] of cases1) {
            it(`should give the same value in both modes when ${name}`, async function() {
                let v = assertSameValue(await runBothModes(f, ps, p, opt), name)
                assert.strict.deepStrictEqual(v, exp)
            })
        }

        let cases2 = [
            ['interp2 point', ps2, { x: 243, y: 207 }, {}],
            ['interp2 array', ps2, [{ x: 243, y: 207 }, { x: 283, y: 207 }], {}],
            ['interp2 out of hull default', ps2, { x: 1160, y: 380 }, {}],
            ['interp2 out of hull limitInsideHull=false', ps2, { x: 600, y: 500 }, { limitInsideHull: false }],
            ['interp2 kriging', ps2, [{ x: 243, y: 207 }, { x: 1160, y: 380 }], { method: 'kriging' }],
            ['interp2 custom keys', [{ a: 0, b: 0, c: 1 }, { a: 4, b: 0, c: 2 }, { a: 0, b: 4, c: 3 }, { a: 4, b: 4, c: 4 }], { a: 1, b: 1 }, { keyX: 'a', keyY: 'b', keyZ: 'c' }],
            ['interp2 scale', ps2, { x: 243, y: 207 }, { scale: 1000 }],
        ]
        for (let [name, ps, p, opt] of cases2) {
            it(`should give the same value in both modes when ${name}`, async function() {
                let v = assertSameValue(await runBothModes(interp2, ps, p, opt), name)
                assert.strict.ok(v !== null && typeof v === 'object' && v.err === undefined, `${name}: must be a result`)
            })
        }

        //interp2之out of hull預設為null(釘住成功值之一, 凸包外不是失敗)
        it(`should give null z outside the hull (not a failure) in both modes when interp2(default limitInsideHull)`, async function() {
            let v = assertSameValue(await runBothModes(interp2, ps2, { x: 1160, y: 380 }), 'out of hull')
            assert.strict.deepStrictEqual(v, { x: 1160, y: 380, z: null })
        })

        //interp1只交付wsemi讀取之選項: xMin、xMax仍生效(期望值為改版前本函數實跑之輸出, 2026-12-21), 其餘未知鍵不影響結果
        it(`should keep opt.xMin and opt.xMax effective and ignore unknown keys when interp1(method='stairs')`, async function() {
            let tx = [-1, 0, 0.49, 0.5, 1.9, 2, 3.5, 4, 4.5, 5]
            let ys = (ts) => ts.map((v) => v.y)
            let v1 = assertSameValue(await runBothModes(interp1, psDesc, tx, { method: 'stairs', xMin: 0, xMax: 4.5 }), 'xMin xMax')
            assert.strict.deepStrictEqual(ys(v1), [null, 0.2, 0.2, 0.2, 0.2, 0.2, 1.2, 2, 2, null])
            let v2 = assertSameValue(await runBothModes(interp1, psDesc, tx, { method: 'stairs', xMin: 0 }), 'xMin')
            assert.strict.deepStrictEqual(ys(v2), [null, 0.2, 0.2, 0.2, 0.2, 0.2, 1.2, 2, null, null])
            let v3 = assertSameValue(await runBothModes(interp1, psDesc, tx, { method: 'linear', foo: 1, mode: 'blocks', ps: 5, px: 6, ind: 7 }), 'unknown keys')
            assert.strict.deepStrictEqual(ys(v3), [null, null, null, null, 0.6499999999999999, 0.7, 1.6, 2, null, null])
        })
    })

    describe(`failing input: reject string equals thrown message (S5)`, function() {

        //interp1: 參數無效(原於非同步模式直接回{ err }而不reject)
        let bad1 = [
            ['psSrc string', 'abc', { x: 1 }, M1.srcArr],
            ['psSrc undefined', undefined, { x: 1 }, M1.srcArr],
            ['psSrc null', null, { x: 1 }, M1.srcArr],
            ['psSrc empty array', [], { x: 1 }, M1.srcArr],
            ['psSrc object', { x: 1, y: 2 }, { x: 1 }, M1.srcArr],
            ['psTar undefined', ps1, undefined, M1.tarType],
            ['psTar null', ps1, null, M1.tarType],
            ['psTar string', ps1, 'abc', M1.tarType],
            ['psTar Infinity', ps1, Infinity, M1.tarType],
            ['psTar empty array', ps1, [], M1.tarType],
            ['psTar empty object', ps1, {}, M1.tarType],
            ['psTar boolean', ps1, true, M1.tarType],
            ['psSrc no effective point', [{ x: Infinity, y: 1 }, { x: 2, y: 'abc' }, null], { x: 1 }, M1.srcNone],
            ['psSrc no effective point, array target', [{ x: 'a', y: 1 }], [1, 2], M1.srcNone],
            ['psTar object invalid x', ps1, { x: Infinity }, M1.tarNone],
            ['psTar array no effective', ps1, [{ x: 'abc' }, null, 'z', { x: '0x10' }], M1.tarNone],
        ]
        for (let [name, ps, p, msg] of bad1) {
            it(`should reject and throw the same message in both modes when interp1(${name})`, async function() {
                assertSameFail(await runBothModes(interp1, ps, p, {}), msg, name)
            })
        }

        //interp2: 兩種方法之檢測訊息
        let bad2 = [
            ['psSrc string', 'abc', { x: 1, y: 1 }, M2.srcArr],
            ['psSrc undefined', undefined, { x: 1, y: 1 }, M2.srcArr],
            ['psSrc empty array', [], { x: 1, y: 1 }, M2.srcArr],
            ['psTar string', ps2, 'abc', M2.tarType],
            ['psTar undefined', ps2, undefined, M2.tarType],
            ['psTar empty array', ps2, [], M2.tarType],
            ['psTar empty object', ps2, {}, M2.tarType],
            ['psSrc no effective point', [{ x: 'a', y: 1, z: 1 }, { x: 1, y: null, z: 1 }], { x: 1, y: 1 }, M2.srcNone],
            ['psTar no effective point', ps2, [{ x: 'a', y: 1 }, { x: 1 }], M2.tarNone],
        ]
        for (let method of ['naturalNeighbor', 'kriging']) {
            for (let [name, ps, p, msg] of bad2) {
                it(`should reject and throw the same message in both modes when interp2(${name}, ${method})`, async function() {
                    assertSameFail(await runBothModes(interp2, ps, p, { method }), msg, name)
                })
            }
        }

        //interp1: wsemi對整組資料回報之{ err }(無法以真實wsemi構造, 見test/unit-interp1WsemiStrict.test.mjs之替身案)不在此重複
    })

    describe(`failure while running: message is String(thrown value) in both modes (S5, S8)`, function() {

        //數據點(psSrc、psTar之元素)之存取器於參數檢測通過後被讀取時拋錯(執行中失敗); opt之鍵讀取拋錯不屬此類, 依規格V11視為無效而取預設(見下方useSync與敵意opt之案)
        //boomPt, 建立一個指定鍵讀取即拋錯之數據點
        let boomPt = (base, key, err) => {
            let pt = { ...base }
            Object.defineProperty(pt, key, throwingProp(err))
            return pt
        }

        //數據點之存取器會被structuredClone先行讀取, 故此處不經runBothModes, 以工廠函數每次建立全新輸入再直接呼叫
        let both = async (f, psFun, pFun, optFun) => {
            let sync
            try {
                let optSync = optFun()
                Object.defineProperty(optSync, 'useSync', { value: true, enumerable: true, configurable: true })
                sync = { ok: f(psFun(), pFun(), optSync) }
            }
            catch (err) {
                sync = { thr: err }
            }
            let pr
            try {
                pr = f(psFun(), pFun(), optFun())
            }
            catch (err) {
                return { sync, asy: { throwsSync: err } }
            }
            let asy
            try {
                asy = { isPromise: pr instanceof Promise, ok: await pr }
            }
            catch (err) {
                asy = { isPromise: pr instanceof Promise, rej: err }
            }
            return { sync, asy }
        }

        let src1 = (key, err) => () => [boomPt(ps1[0], key, err), ...ps1.slice(1)]
        let src2 = (key, err) => () => [boomPt(ps2[0], key, err), ...ps2.slice(1)]
        let tar1 = () => ({ x: 283 })
        let tar2 = () => ({ x: 243, y: 207 })
        let noOpt = () => ({})
        let krigingOpt = () => ({ method: 'kriging' })
        let cases = [
            ['interp1 psSrc x getter throws TypeError', interp1, src1('x', new TypeError('boom x')), tar1, noOpt, 'TypeError: boom x'],
            ['interp1 psSrc y getter throws RangeError', interp1, src1('y', new RangeError('boom y')), tar1, noOpt, 'RangeError: boom y'],
            ['interp1 psTar element x getter throws Error', interp1, () => ps1.map((v) => ({ ...v })), () => [{ x: 283 }, boomPt({}, 'x', new Error('boom tar x'))], noOpt, 'Error: boom tar x'],
            ['interp1 psSrc y getter throws a string', interp1, src1('y', 'plain string'), tar1, noOpt, 'plain string'],
            ['interp2(naturalNeighbor) psSrc z getter throws TypeError', interp2, src2('z', new TypeError('boom z')), tar2, noOpt, 'TypeError: boom z'],
            ['interp2(naturalNeighbor) psSrc x getter throws Error', interp2, src2('x', new Error('boom x')), tar2, noOpt, 'Error: boom x'],
            ['interp2(naturalNeighbor) psTar y getter throws a string', interp2, () => ps2.map((v) => ({ ...v })), () => [boomPt({ x: 243 }, 'y', 'plain string')], noOpt, 'plain string'],
            ['interp2(kriging) psSrc z getter throws RangeError', interp2, src2('z', new RangeError('boom z')), tar2, krigingOpt, 'RangeError: boom z'],
        ]
        for (let [name, f, psFun, pFun, optFun, msg] of cases) {
            it(`should reject and throw the same message in both modes when ${name}`, async function() {
                let r = await both(f, psFun, pFun, optFun)
                assertSameFail(r, msg, name)
                assert.strict.equal(Object.getPrototypeOf(r.sync.thr), Error.prototype, `${name}: thrown error is a plain Error`)
                assert.strict.equal(r.sync.thr.code, undefined)
            })
        }

        //參數檢測先於數據點讀取: 參數無效時存取器不被讀取, 訊息為固定詞彙
        it(`should report the parameter check message first when interp1 and interp2 get an invalid parameter and a throwing getter`, async function() {
            assertSameFail(await both(interp1, src1('x', new Error('never')), () => 'abc', noOpt), M1.tarType, 'interp1')
            assertSameFail(await both(interp2, src2('x', new Error('never')), () => 'abc', noOpt), M2.tarType, 'interp2')
        })
    })

    describe(`opt.useSync detection (S2)`, function() {

        let exp1 = { x: 283, y: 228.0408163265306 }
        let vals = [
            ['\'true\'', 'true'],
            ['1', 1],
            ['0', 0],
            ['null', null],
            ['undefined', undefined],
            ['\'false\'', 'false'],
            ['{}', {}],
            ['[]', []],
            ['new Boolean(true)', new Boolean(true)], // eslint-disable-line no-new-wrappers
            ['NaN', NaN],
            ['function', () => true],
            ['Symbol', Symbol('s')],
            ['false', false],
        ]

        for (let [name, v] of vals) {
            it(`should take the async default when useSync=${name}`, async function() {
                //有效輸入: 回Promise, 值正確
                let p1 = interp1(ps1, { x: 283 }, { useSync: v })
                assert.strict.ok(p1 instanceof Promise, 'interp1 valid must return a Promise')
                assert.strict.deepStrictEqual(await p1, exp1)
                let p2 = interp2(ps2, { x: 243, y: 207 }, { useSync: v })
                assert.strict.ok(p2 instanceof Promise, 'interp2 valid must return a Promise')
                assert.strict.equal(typeof (await p2).z, 'number')
                //失敗輸入: 不同步拋錯, 回Promise且reject字串
                for (let [f, ps, p, msg] of [[interp1, ps1, 'abc', M1.tarType], [interp2, ps2, 'abc', M2.tarType]]) {
                    let pr = f(ps, p, { useSync: v })
                    assert.strict.ok(pr instanceof Promise, 'failing must return a Promise')
                    let rej
                    try {
                        await pr
                    }
                    catch (err) {
                        rej = err
                    }
                    assert.strict.equal(rej, msg)
                }
            })
        }

        it(`should use the sync mode only when useSync=true`, function() {
            let r1 = interp1(ps1, { x: 283 }, { useSync: true })
            assert.strict.ok(!(r1 instanceof Promise))
            assert.strict.deepStrictEqual(r1, exp1)
            let r2 = interp2(ps2, { x: 243, y: 207 }, { useSync: true })
            assert.strict.ok(!(r2 instanceof Promise))
            assert.strict.equal(typeof r2.z, 'number')
            assert.throws(() => interp1(ps1, 'abc', { useSync: true }), (err) => err instanceof Error && err.message === M1.tarType)
            assert.throws(() => interp2(ps2, 'abc', { useSync: true }), (err) => err instanceof Error && err.message === M2.tarType)
        })

        //讀取拋錯之存取器取預設false, 且不影響其後之計算(interp1不再展開整個opt交給wsemi, 否則會再讀它一次)
        it(`should take the async default and still compute when the useSync getter throws`, async function() {
            let mk = (extra = {}) => {
                let opt = { ...extra }
                Object.defineProperty(opt, 'useSync', throwingProp(new Error('boom useSync')))
                return opt
            }
            let p1 = interp1(ps1, { x: 283 }, mk())
            assert.strict.ok(p1 instanceof Promise)
            assert.strict.deepStrictEqual(await p1, exp1)
            let p1s = interp1(psDesc, [1.9, 3.5, 4.5], mk({ method: 'stairs', xMin: 0, xMax: 4.5 }))
            assert.strict.ok(p1s instanceof Promise)
            assert.strict.deepStrictEqual(await p1s, [{ x: 1.9, y: 0.2 }, { x: 3.5, y: 1.2 }, { x: 4.5, y: 2 }])
            let p2 = interp2(ps2, { x: 243, y: 207 }, mk())
            assert.strict.ok(p2 instanceof Promise)
            assert.strict.equal(typeof (await p2).z, 'number')
            let p2k = interp2(ps2, { x: 243, y: 207 }, mk({ method: 'kriging' }))
            assert.strict.ok(p2k instanceof Promise)
            assert.strict.equal(typeof (await p2k).z, 'number')
            //失敗輸入亦為reject而非同步拋錯
            for (let [f, ps, msg] of [[interp1, ps1, M1.tarType], [interp2, ps2, M2.tarType]]) {
                let pr = f(ps, 'abc', mk())
                assert.strict.ok(pr instanceof Promise)
                let rej
                try {
                    await pr
                }
                catch (err) {
                    rej = err
                }
                assert.strict.equal(rej, msg)
            }
        })

        //opt本身讀取即拋錯(已撤銷之Proxy、get陷阱拋錯): 依規格V4/V11所有鍵視為未給, 取預設(useSync取false, 回Promise)並照常計算, 不拒絕(舊版以get(opt, ...)讀取而reject, 見README改版須知)
        it(`should return a Promise and compute with the defaults when the whole opt cannot be read`, async function() {
            let revoked = Proxy.revocable({}, {})
            revoked.revoke()
            let boomGet = () => {
                throw new Error('boom get')
            }
            let boomDesc = () => {
                throw new Error('boom desc')
            }
            let hostile = new Proxy({}, { get: boomGet, getOwnPropertyDescriptor: boomDesc })
            for (let opt of [revoked.proxy, hostile]) {
                for (let f of [interp1, interp2]) {
                    let pr = f(f === interp1 ? ps1 : ps2, f === interp1 ? { x: 283 } : { x: 243, y: 207 }, opt)
                    assert.strict.ok(pr instanceof Promise)
                    let r = await pr
                    if (f === interp1) {
                        assert.strict.deepStrictEqual(r, exp1)
                    }
                    else {
                        assert.strict.equal(typeof r.z, 'number')
                    }
                    //同步模式不可能給(useSync讀不到), 故opt本身壞掉時只有非同步一種結果
                }
            }
        })

        it(`should work when opt is null or not given`, async function() {
            assert.strict.deepStrictEqual(await interp1(ps1, { x: 283 }, null), exp1)
            assert.strict.deepStrictEqual(await interp1(ps1, { x: 283 }), exp1)
            assert.strict.equal(typeof (await interp2(ps2, { x: 243, y: 207 }, null)).z, 'number')
            assert.strict.equal(typeof (await interp2(ps2, { x: 243, y: 207 })).z, 'number')
        })
    })

    describe(`no console output on failure in the async path (S8)`, function() {

        it(`should not call console.log when interp1 and interp2 reject (parameter failure and failure while running)`, async function() {
            let boomPt1 = { x: 243 }
            Object.defineProperty(boomPt1, 'y', throwingProp(new TypeError('boom')))
            let boomPt2 = { x: 243, y: 206 }
            Object.defineProperty(boomPt2, 'z', throwingProp(new TypeError('boom')))
            let calls = [
                () => interp1(ps1, 'abc'),
                () => interp1([boomPt1, ...ps1.slice(1)], { x: 283 }),
                () => interp2(ps2, 'abc'),
                () => interp2([boomPt2, ...ps2.slice(1)], { x: 243, y: 207 }),
            ]
            let logs = []
            let rejs = []
            let orig = console.log
            console.log = (...args) => {
                logs.push(args)
            }
            try {
                for (let c of calls) {
                    try {
                        await c()
                        rejs.push(undefined)
                    }
                    catch (err) {
                        rejs.push(err)
                    }
                }
            }
            finally {
                console.log = orig
            }
            assert.strict.deepStrictEqual(rejs, [M1.tarType, 'TypeError: boom', M2.tarType, 'TypeError: boom'])
            assert.strict.deepStrictEqual(logs, [])
        })
    })

})
