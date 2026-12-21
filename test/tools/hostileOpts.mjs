import assert from 'assert'


/**
 * 敵意opt之共用資料驅動工具(規則帳本R-OPT, 主控跨套件規格〈輸入參數之檢測機制〉V4、V11、V19、V20)
 *
 * 每個被測函數以一筆案例描述: 一個「給了就會改變輸出」之鍵與值(key, val), 可選之base(讓該鍵之效果可被觀察之其他鍵, 為一般物件), 與以opt呼叫它之函數call(opt)
 * 對每種敵意opt(null、陣列、函數、字串、類別實例、Map、已撤銷之Proxy、陷阱拋錯之Proxy、繼承鍵、讀取拋錯之存取器)皆斷言: 結果等於預期之預設結果
 *   非一般物件與陷阱拋錯之Proxy: 整個opt視為未給, 等於call(undefined); 讀取拋錯之存取器(一般物件, 帶base各鍵): 只有該鍵取預設, 等於call(base)
 * 另以一般物件{ ...base, [key]: val }為對照, 斷言它確實會改變輸出, 防止案例本身無鑑別力(敵意opt因此看似通過)
 */

//訊息中不得出現之機密字串, 用於敵意存取器與Proxy陷阱拋出之錯誤, 以檢查結果與警告皆不外洩被拋出之值(V20)
let SECRET = 'SECRET-HOSTILE-OPT'


/**
 * 建立敵意opt清單
 *
 * @param {String} key 輸入會改變輸出之鍵
 * @param {*} val 輸入該鍵之非預設有效值
 * @param {Object} [base={}] 輸入其他鍵(只放進仍為一般物件之敵意opt)
 * @returns {Array} 回傳[{ name, opt, whole }]陣列, whole為true者代表整個opt視為未給, 否則只有該鍵取預設
 */
function makeHostileOpts(key, val, base = {}) {
    let revoked = Proxy.revocable({ [key]: val }, {})
    revoked.revoke()
    let trap = () => {
        throw new Error(SECRET)
    }
    let trapProxy = new Proxy({ [key]: val }, { get: trap, getOwnPropertyDescriptor: trap, ownKeys: trap, has: trap, getPrototypeOf: trap })
    class Foo {
        constructor() {
            this[key] = val
        }
    }
    let throwing = Object.defineProperty({ ...base }, key, {
        enumerable: true,
        get: trap,
    })
    return [
        { name: 'null', opt: null, whole: true },
        { name: 'array with own key', opt: Object.assign([], { [key]: val }), whole: true },
        { name: 'function with own key', opt: Object.assign(function() {}, { [key]: val }), whole: true },
        { name: 'string', opt: 'abc', whole: true },
        { name: 'class instance', opt: new Foo(), whole: true },
        { name: 'Map', opt: new Map([[key, val]]), whole: true },
        { name: 'revoked Proxy', opt: revoked.proxy, whole: true },
        { name: 'Proxy whose traps throw', opt: trapProxy, whole: true },
        { name: 'inherited key', opt: Object.create({ [key]: val }), whole: true },
        { name: 'throwing accessor', opt: throwing, whole: false },
    ]
}


//outcome, 執行並收斂為{ ok }或{ thr }(只取訊息字串, 不比對錯誤物件), 支援同步與非同步
async function outcome(fn) {
    try {
        return { ok: await fn() }
    }
    catch (err) {
        return { thr: err instanceof Error ? err.message : String(err) }
    }
}


//catchConsole, 執行期間攔截console.warn、console.log之輸出
async function catchConsole(fn) {
    let warns = []
    let logs = []
    let w = console.warn
    let l = console.log
    console.warn = (...a) => warns.push(a.join(' '))
    console.log = (...a) => logs.push(a.join(' '))
    try {
        return { r: await outcome(fn), warns, logs }
    }
    finally {
        console.warn = w
        console.log = l
    }
}


/**
 * 斷言一筆案例: 對照組會改變輸出, 敵意opt皆等於預設, 且不外洩被拋出之值
 *
 * @param {Object} c 輸入案例{ name, key, val, base, run }
 * @returns {Promise} 回傳Promise
 */
async function assertHostileCase(c) {
    let base = c.base ?? {}
    let none = await catchConsole(() => c.run(undefined))
    let def = await catchConsole(() => c.run({ ...base }))
    let ctl = await catchConsole(() => c.run({ ...base, [c.key]: c.val }))
    if (!c.noControl) {
        assert.notDeepStrictEqual(ctl.r, def.r, `${c.name}: control opt { ${c.key}: ... } should change the output (else the case proves nothing)`)
    }
    for (let h of makeHostileOpts(c.key, c.val, base)) {
        let r = await catchConsole(() => c.run(h.opt))
        assert.deepStrictEqual(r.r, h.whole ? none.r : def.r, `${c.name} / ${h.name}: should equal the output with the default`)
        let all = JSON.stringify([r.r, r.warns, r.logs])
        assert.ok(!all.includes(SECRET), `${c.name} / ${h.name}: must not leak the thrown value`)
    }
}


export { SECRET, makeHostileOpts, outcome, catchConsole, assertHostileCase }
