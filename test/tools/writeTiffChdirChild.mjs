import writeTiff from '../../src/writeTiff.mjs'


//子行程(由test/unit-writeTiff.test.mjs以spawnSync執行, 起始工作目錄為甲夾): 以所給路徑呼叫writeTiff後隨即切換工作目錄至乙夾, 再等候完成
//切換工作目錄影響整個行程, 故不在測試行程內為之
//argv: <寫出路徑之JSON> <乙夾之絕對路徑>
//輸出: 一行JSON, { ok, code, message, cwd }, cwd為完成後之工作目錄(供確認切換已生效)
let [json, fdTo] = process.argv.slice(2)
let pm = writeTiff(10, 12, 3, 1, 20, 21, 2, 1, [[1, 2, 3], [4, 5, 255]], JSON.parse(json))
process.chdir(fdTo)

let out
try {
    await pm
    out = { ok: true }
}
catch (err) {
    out = { ok: false, code: err.code, message: err.message }
}
process.stdout.write(JSON.stringify({ ...out, cwd: process.cwd() }))
