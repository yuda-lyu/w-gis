import fs from 'fs'
import assert from 'assert/strict'
import * as w from '../src/WGis.mjs'
import getIndexNames from './tools/getIndexNames.mjs'
import { cases, excluded, deepFreeze } from './tools/frozenCases.mjs'


//全部公開函數不改寫輸入(規則帳本R-PURE): 以深層凍結之輸入呼叫須成功、結果同未凍結者, 且輸入內容不變
//案例表在test/tools/frozenCases.mjs
describe(`unit-inputFrozen`, function() {

    //getOutcome, 執行並收斂為{ ok }或{ thr }(訊息)
    let getOutcome = async (c, args) => {
        try {
            return { ok: await c.run(w, ...args) }
        }
        catch (err) {
            return { thr: String(err) }
        }
    }

    for (let c of cases) {

        //spec: 不改寫輸入, 呼叫前後之輸入內容相同
        it(`should not change its input: ${c.name}`, async function() {
            let args = c.args()
            let before = structuredClone(args)
            let r = await getOutcome(c, args)
            assert.deepEqual(Object.keys(r), ['ok'], r.thr)
            assert.deepEqual(args, before)
        })

        //spec: 深層凍結之輸入可用, 結果同未凍結者
        it(`should accept a deeply frozen input: ${c.name}`, async function() {
            let want = await getOutcome(c, c.args())
            let args = deepFreeze(c.args())
            let got = await getOutcome(c, args)
            assert.deepEqual(got, want)
        })

    }

    //spec: 須補首點之環才複製, 不須補者回傳之環即輸入之環(不多做複製)
    it(`should copy only the rings that need to be closed`, function() {
        let open = [[0, 0], [10, 0], [10, 10], [0, 10]]
        let closed = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
        let r = w.fixCloseMultiPolygon([[closed], [open]])
        assert.ok(r[0][0] === closed, 'closed ring')
        assert.ok(r[1][0] !== open, 'open ring')
        assert.deepEqual(r[1][0], closed)
        assert.equal(open.length, 4)
        let rp = w.fixClosePolygon([closed, open])
        assert.ok(rp[0] === closed, 'closed ring')
        assert.ok(rp[1] !== open, 'open ring')
        assert.deepEqual(rp[1], closed)
        assert.equal(open.length, 4)
    })

    //spec: 同一輸入重複呼叫之結果相同(改寫輸入者第2次之輸入已不同)
    it(`should give the same result when the same input is used again`, function() {
        let pgs = [[[0, 0], [10, 0], [10, 10], [0, 10]]]
        let r1 = JSON.stringify(w.toMultiPolygon(pgs))
        w.getAreaMultiPolygonSm(pgs)
        w.isPointInPolygons([1, 1], pgs)
        assert.equal(JSON.stringify(w.toMultiPolygon(pgs)), r1)
    })

    //writeTiff寫出檔案, 只驗grds不變
    it(`should not change its input: writeTiff`, async function() {
        let fd = './test/_tmp/unit-inputFrozen'
        fs.rmSync(fd, { recursive: true, force: true })
        fs.mkdirSync(fd, { recursive: true })
        try {
            let grds = deepFreeze([[1, 2, 3], [4, 5, 255]])
            await w.writeTiff(10, 12, 3, 1, 20, 21, 2, 1, grds, `${fd}/a.tif`)
            assert.deepEqual(grds, [[1, 2, 3], [4, 5, 255]])
            assert.ok(fs.statSync(`${fd}/a.tif`).size > 0)
        }
        finally {
            fs.rmSync(fd, { recursive: true, force: true })
        }
    })

    //守門: 新增公開函數而漏列者轉紅
    it(`should have a case for every public function`, function() {
        let names = getIndexNames('./src/')
        let had = new Set([...cases.map((c) => c.fn), ...Object.keys(excluded)])
        assert.deepEqual(names.filter((n) => !had.has(n)), [])
        assert.deepEqual([...had].filter((n) => !names.includes(n)), [])
        assert.equal(new Set(cases.map((c) => c.name)).size, cases.length)
    })

})
