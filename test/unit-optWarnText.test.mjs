import fs from 'fs'
import assert from 'assert'
import { spawnSync } from 'child_process'
import { fileURLToPath } from 'url'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import interp2Grid from '../src/interp2Grid.mjs'
import { buildCases } from './tools/optWarnCases.mjs'


//opt警告之固定文字(規則帳本R-OPT、R-MSG; 主控跨套件規格〈輸入參數之檢測機制〉K3、K9、V20)
//opt.debug為true且該鍵給了無效值時, 輸出一則'[tag] invalid opt.<key>: must be <desc>, using default <defDesc>', 只含程式常數、不含傳入之值; 給了有效值不警告
//案例表在test/tools/optWarnCases.mjs, 以子行程執行(同一tag同一鍵之警告每個行程只輸出一次, 子行程不受其他測試檔先觸發之影響)
describe(`unit-optWarnText`, function() {

    let fd = './test/_tmp/unit-optWarnText'
    let cases = buildCases(fd)
    let results = {}

    before(function() {
        this.timeout(120000)
        fs.rmSync(fd, { recursive: true, force: true })
        fs.mkdirSync(fd, { recursive: true })
        let child = fileURLToPath(new URL('./tools/optWarnProbeChild.mjs', import.meta.url))
        let r = spawnSync(process.execPath, [child, fd], { encoding: 'utf8', windowsHide: true, timeout: 110000, maxBuffer: 64 * 1024 * 1024 })
        assert.strict.equal(r.status, 0, `child exit ${r.status}: ${String(r.stderr).slice(0, 500)}`)
        let i = r.stdout.lastIndexOf('@@JSON@@')
        assert.strict.ok(i >= 0, `child output: ${r.stdout.slice(0, 300)}`)
        for (let x of JSON.parse(r.stdout.slice(i + 8))) {
            results[x.name] = x
        }
    })

    after(function() {
        fs.rmSync(fd, { recursive: true, force: true })
    })

    for (let c of cases) {
        it(`should warn once with the fixed text for an invalid value and not warn for a valid one: ${c.name} (opt.${c.key})`, function() {
            let r = results[c.name]
            assert.strict.ok(r, 'no result')

            //有效值不警告
            assert.strict.deepStrictEqual(r.good.filter((w) => w.key === c.key), [])

            //無效值: 恰一則, 文字固定, 出口之fn為tag、reason為invalid
            let ws = r.bad.filter((w) => w.key === c.key)
            assert.strict.deepStrictEqual(ws, [{
                msg: `[${c.tag}] invalid opt.${c.key}: must be ${c.desc}, using default ${c.defDesc}`,
                fn: c.tag,
                reason: 'invalid',
                key: c.key,
            }])
        })
    }

    //variogram_model、nlags只供使用端自給之funKriging使用: 原樣轉傳(含無效值), interp2Grid不檢測亦不得宣稱改用預設
    it(`should forward variogram_model and nlags to the given funKriging as they are, without any warning`, async function() {
        getOptReader.resetWarned()
        let warns = []
        let got = null
        await interp2Grid([{ x: 0, y: 0, z: 1 }, { x: 2, y: 0, z: 2 }, { x: 0, y: 2, z: 3 }], 0, 2, 1, 0, 2, 1, {
            variogram_model: 123,
            nlags: 0,
            debug: true,
            funLog: (msg) => warns.push(msg),
            funKriging: (pts, vpts, o) => {
                got = { variogram_model: o.variogram_model, nlags: o.nlags }
                return vpts.map((p) => ({ ...p, z: 1 }))
            },
        })
        assert.strict.deepStrictEqual(got, { variogram_model: 123, nlags: 0 })
        assert.strict.deepStrictEqual(warns, [])
    })

    //數量守門: 案例表壞了(被清空或少收)時紅燈; 案例名不得重複(結果以名稱為鍵)
    it(`should keep every case name unique and the (tag, key) pairs unique`, function() {
        assert.strict.ok(cases.length >= 22, `cases: ${cases.length}`)
        assert.strict.equal(new Set(cases.map((c) => c.name)).size, cases.length)
        assert.strict.equal(new Set(cases.map((c) => `${c.tag}|${c.key}`)).size, cases.length)
        assert.strict.equal(Object.keys(results).length, cases.length)
    })

})
