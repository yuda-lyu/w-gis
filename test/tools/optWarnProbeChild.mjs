import { buildCases } from './optWarnCases.mjs'


//optWarnCases.mjs之案例表執行器(供unit-optWarnText.test.mjs以子行程執行): 同一tag同一鍵之警告每個行程只輸出一次, 故獨立行程才不受其他測試先觸發之影響
//每案先以有效值再以無效值呼叫(opt.debug為true, 警告經opt.funLog收集), 結果以JSON輸出於標記「@@JSON@@」之後(其餘輸出忽略)
//用法: node optWarnProbeChild.mjs <writeTiff寫出檔案之資料夾>


let dir = process.argv[2]
let out = []
for (let c of buildCases(dir)) {
    let r = { name: c.name }
    for (let phase of ['good', 'bad']) {
        let warns = []
        let opt = {
            debug: true,
            funLog: (msg, info) => warns.push({ msg, fn: info && info.fn, reason: info && info.reason, key: info && info.key }),
            [c.key]: c[phase],
        }
        try {
            await c.run(opt)
        }
        catch (err) {
            //呼叫本身可拋錯(例如有效值使後續輸入不符), 警告於讀取opt時已輸出, 不影響判定
        }
        r[phase] = warns
    }
    out.push(r)
}
process.stdout.write('@@JSON@@' + JSON.stringify(out))
