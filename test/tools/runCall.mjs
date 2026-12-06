import path from 'path'
import { pathToFileURL } from 'url'


//子行程呼叫器: 供可能不終止之輸入(如網格間距0)使用, 由呼叫端以spawnSync加逾時執行, 逾時即殺掉子行程, 不會卡住測試行程
//argv: <模組路徑> <JSON陣列引數>; 引數中之字串'__Infinity__'、'__-Infinity__'、'__NaN__'還原為對應之數值
//輸出: 一行JSON, { ok: true, r } 或 { ok: false, message }
let SPECIAL = { '__Infinity__': Infinity, '__-Infinity__': -Infinity, '__NaN__': NaN }
let [fp, json] = process.argv.slice(2)
let args = JSON.parse(json, (k, v) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(SPECIAL, v)) ? SPECIAL[v] : v)
let mod = await import(pathToFileURL(path.resolve(fp)).href)

let out
try {
    let r = await mod.default(...args)
    out = { ok: true, r }
}
catch (err) {
    out = { ok: false, message: err.message }
}
process.stdout.write(JSON.stringify(out))
