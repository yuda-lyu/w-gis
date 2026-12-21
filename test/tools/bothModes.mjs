import assert from 'assert'


/**
 * 同一組輸入跑兩種模式(同步與非同步模式之統一, 主控跨套件規格S4、S5; 規則帳本R-I3)
 *
 * 同步: f(ps, p, { ...opt, useSync: true }), 結果為{ ok }(直接回傳之值)或{ thr }(拋出之值)
 * 非同步: f(ps, p, opt), 結果為{ throwsSync }(同步拋錯, 不應發生)或{ isPromise, ok }(resolve之值)或{ isPromise, rej }(reject之值)
 * 每次呼叫皆以structuredClone給全新之輸入, 避免兩模式共用同一物件
 *
 * @param {Function} f 輸入被測函數(interp1或interp2)
 * @param {*} ps 輸入數據點
 * @param {*} p 輸入內插點
 * @param {Object} [opt={}] 輸入設定物件(不含useSync)
 * @returns {Promise<Object>} 回傳{ sync, asy }
 */
async function runBothModes(f, ps, p, opt = {}) {
    let cl = (v) => structuredClone(v)

    let sync
    try {
        sync = { ok: f(cl(ps), cl(p), { ...cl(opt), useSync: true }) }
    }
    catch (err) {
        sync = { thr: err }
    }

    let pr
    try {
        pr = f(cl(ps), cl(p), cl(opt))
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


/**
 * 斷言有效輸入: 同步直接回傳(不是Promise), 非同步為Promise且resolve之值與同步之值相同(規格S4)
 *
 * @param {Object} r 輸入runBothModes之結果
 * @param {String} [label=''] 輸入說明字串
 * @returns {*} 回傳同步之值
 */
function assertSameValue(r, label = '') {
    assert.strict.ok(r.sync.thr === undefined, `${label} sync must not throw: ${String(r.sync.thr)}`)
    assert.strict.ok(!(r.sync.ok instanceof Promise), `${label} sync must not return a Promise`)
    assert.strict.ok(r.asy.throwsSync === undefined, `${label} async must not throw synchronously: ${String(r.asy.throwsSync)}`)
    assert.strict.ok(r.asy.isPromise, `${label} async must return a Promise`)
    assert.strict.ok(r.asy.rej === undefined, `${label} async must not reject: ${String(r.asy.rej)}`)
    assert.strict.deepStrictEqual(r.asy.ok, r.sync.ok, `${label} async value must equal sync value`)
    return r.sync.ok
}


/**
 * 斷言失敗輸入: 非同步為Promise且reject訊息字串(不同步拋錯), 同步拋出Error且其message等於該字串, 皆不回傳{ err }(規格S5)
 *
 * @param {Object} r 輸入runBothModes之結果
 * @param {String} [msg] 輸入預期之訊息字串, 未給則只斷言兩模式之訊息相同且為非空字串
 * @param {String} [label=''] 輸入說明字串
 * @returns {String} 回傳訊息字串
 */
function assertSameFail(r, msg, label = '') {
    assert.strict.ok(r.asy.throwsSync === undefined, `${label} async must not throw synchronously: ${String(r.asy.throwsSync)}`)
    assert.strict.ok(r.asy.isPromise, `${label} async must return a Promise`)
    assert.strict.ok(r.asy.rej !== undefined, `${label} async must reject, but resolved: ${JSON.stringify(r.asy.ok)}`)
    assert.strict.equal(typeof r.asy.rej, 'string', `${label} reject value must be a string`)
    assert.strict.ok(r.sync.thr !== undefined, `${label} sync must throw, but returned: ${JSON.stringify(r.sync.ok)}`)
    assert.strict.ok(r.sync.thr instanceof Error, `${label} sync must throw an Error`)
    assert.strict.equal(r.sync.thr.message, r.asy.rej, `${label} thrown message must equal rejected string`)
    assert.strict.ok(r.asy.rej.length > 0, `${label} message must not be empty`)
    if (msg !== undefined) {
        assert.strict.equal(r.asy.rej, msg, `${label} message`)
    }
    return r.asy.rej
}


export { runBothModes, assertSameValue, assertSameFail }
