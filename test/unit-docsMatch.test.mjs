import fs from 'fs'
import path from 'path'
import assert from 'assert/strict'
import { fileURLToPath } from 'url'
import * as w from '../src/WGis.mjs'
import { readText, parseFunction, getFunctions, getWords, recordOpt, getImports, getImportsByText } from './tools/docParams.mjs'


//文件與程式相符(規則帳本R-DOC): 簽名與@param、選項與所讀之鍵、README之API表、範例之匯入路徑
//選項之比對以執行期記錄為準: opt之各鍵皆為存取器, 被取值者即為所讀之鍵, 不以正規式判讀程式
describe(`unit-docsMatch`, function() {

    let root = fileURLToPath(new URL('../', import.meta.url))
    let fns = getFunctions()
    let kpFn = new Map(fns.map((f) => [f.name, f]))
    let words = [...new Set([...getWords(), ...fns.flatMap((f) => f.keys || [])])]
    let readme = readText(path.join(root, 'README.md'))

    //COMMON, 由wsemi getOptReader提供之共通選項, 只於README〈共通選項〉說明
    let COMMON = ['debug', 'funLog']

    //NO_OPT, 有opt參數而不讀任何鍵者
    let NO_OPT = ['fixClosePolygon', 'getAreaPolygon']

    //輸入
    let A = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
    let B = [[2, 2], [14, 2], [14, 14], [2, 14], [2, 2]]
    let PS = [{ x: 0, y: 0, z: 1 }, { x: 10, y: 0, z: 2 }, { x: 0, y: 10, z: 3 }, { x: 10, y: 10, z: 5 }]
    let FT = { type: 'Feature', properties: { name: 'a' }, geometry: { type: 'Polygon', coordinates: [A] } }
    let FC = { type: 'FeatureCollection', features: [FT] }
    let MESH = { positions: [0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4], indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3] }
    let PLANE = { origin: [0, 0, 1], normal: [0, 0, 1] }
    let KP = { a: [A] }
    let KPBOX = { a: { box: { xmin: 0, ymin: 0, xmax: 10, ymax: 10 }, pgs: [A] } }
    let one = (fn, ...rest) => ({ run: (o) => w[fn]([A], ...rest, o) })
    let two = (fn) => ({ run: (o) => w[fn]([A], [B], o) })
    let pts = (fn) => ({ run: (o) => w[fn]([[1, 2, 3, 4], { x: 1, y: 2, z: 3, v: 4 }], o) })

    //calls, 各公開函數以記錄用之opt呼叫, base為須給予才會走到全部讀取處之值
    let calls = {
        aggregatePoints: { run: (o) => w.aggregatePoints(PS, 0, 5, 0, 5, o) },
        bufferMultiPolygon: one('bufferMultiPolygon', 0.1),
        calcContours: { base: { withStyle: true }, run: (o) => w.calcContours(PS, o) },
        calcDelaunay: { run: (o) => w.calcDelaunay(PS, o) },
        calcMeshSection: { run: (o) => w.calcMeshSection(MESH, PLANE, o) },
        calcVoronoi: { run: (o) => w.calcVoronoi(PS, o) },
        clipMultiPolygon: two('clipMultiPolygon'),
        clipPolygon: two('clipPolygon'),
        findPointInKpBoxPolygons: { run: (o) => w.findPointInKpBoxPolygons({ x: 1, y: 1 }, KPBOX, o) },
        findPointInKpFeature: { run: (o) => w.findPointInKpFeature({ x: 1, y: 1 }, { a: FT }, o) },
        findPointInKpPolygons: { run: (o) => w.findPointInKpPolygons({ x: 1, y: 1 }, KP, o) },
        fixCloseMultiPolygon: one('fixCloseMultiPolygon'),
        fixClosePolygon: one('fixClosePolygon'),
        fixGeometryMultiPolygon: one('fixGeometryMultiPolygon'),
        flattenMultiPolygon: one('flattenMultiPolygon'),
        geojsonToMultiPolygon: { run: (o) => w.geojsonToMultiPolygon(FC, o) },
        getAreaMultiPolygon: one('getAreaMultiPolygon'),
        getAreaMultiPolygonSm: one('getAreaMultiPolygonSm'),
        getAreaPolygon: one('getAreaPolygon'),
        getAreaRingString: { run: (o) => w.getAreaRingString(A, o) },
        getBoxFromGeojson: { run: (o) => w.getBoxFromGeojson(FC, o) },
        getCenterOfMassMultiPolygon: one('getCenterOfMassMultiPolygon'),
        getCentroidMultiPolygon: one('getCentroidMultiPolygon'),
        getKpFeatureFromGeojson: { run: (o) => w.getKpFeatureFromGeojson(FC, o) },
        interp1: { run: (o) => w.interp1([[0, 1], [2, 3]], [1], o) },
        interp2Kriging: { run: (o) => w.interp2Kriging(PS, [{ x: 5, y: 5 }], o) },
        interp2NaturalNeighbor: { run: (o) => w.interp2NaturalNeighbor(PS, [{ x: 5, y: 5 }], o) },
        interp2Normalize: { run: (o) => w.interp2Normalize(PS, o) },
        intersectMultiPolygon: two('intersectMultiPolygon'),
        intersectPolygon: two('intersectPolygon'),
        isPointInPolygons: { run: (o) => w.isPointInPolygons({ x: 1, y: 1 }, [A], o) },
        ptXYtoObj: { run: (o) => w.ptXYtoObj({ x: 1, y: 2 }, o) },
        ptsXtoArr: pts('ptsXtoArr'),
        ptsXYtoArr: pts('ptsXYtoArr'),
        ptsXYZtoArr: pts('ptsXYZtoArr'),
        ptsXYZVtoArr: pts('ptsXYZVtoArr'),
        simplifyMultiPolygon: one('simplifyMultiPolygon'),
        splineMultiPolygon: one('splineMultiPolygon'),
        splitAndProcGeoJSON: { run: (o) => w.splitAndProcGeoJSON(FC, o) },
        toMultiPolygon: one('toMultiPolygon'),
        unionMultiPolygon: two('unionMultiPolygon'),
        unionPolygon: two('unionPolygon'),
        writeTiff: { run: (o) => w.writeTiff(0, 1, 1, 1, 0, 1, 1, 1, [], '', o).catch(() => {}) }, //grds沒有資料列, 讀完選項後reject, 不寫檔
    }

    //forwards, 把opt之全部自有鍵轉傳給下層之函數: 執行期讀取全部之鍵, 故以own(本函數自己之選項)與by(下層函數之選項)合成應列者; omit為下層有而不可經本函數使用者, extra為只供使用端自給之funKriging使用者
    let forwards = {
        interp2: { own: ['method', 'useSync'], by: ['interp2NaturalNeighbor', 'interp2Kriging'], omit: ['returnWithVariogram'], extra: [] },
        interp2Grid: { own: ['keyX', 'keyY', 'keyZ', 'funValid', 'funKriging', 'funAdjust', 'returnGrid', 'inverseKeyY'], by: ['interp2Kriging'], omit: ['returnWithVariogram'], extra: ['variogram_model', 'nlags'] },
        interp2Raster: { own: ['keyX', 'keyY', 'keyZ', 'dx', 'dy', 'dxAgr', 'dyAgr', 'modePick', 'funValid', 'funKriging', 'funAdjust'], by: ['interp2Kriging'], omit: ['returnWithVariogram'], extra: ['variogram_model', 'nlags'] },
    }

    //methods, build*所建物件之方法與funFindIn之opt, 說明於所屬函數之JSDoc: in為所屬函數, see為其JSDoc所指「詳見」之函數
    let methods = {
        'buildCalcMeshSection getSection': {
            in: 'buildCalcMeshSection',
            see: 'calcMeshSection',
            run: (o) => {
                let BD = w.buildCalcMeshSection
                let bd = new BD()
                bd.init(MESH)
                return bd.getSection(PLANE, o)
            },
        },
        'buildFindPointInGeojson init': { in: 'buildFindPointInGeojson', see: 'getKpFeatureFromGeojson', run: (o) => newOf('buildFindPointInGeojson').init(FC, o) },
        'buildFindPointInGeojson getPoint': {
            in: 'buildFindPointInGeojson',
            see: 'findPointInKpFeature',
            run: async (o) => {
                let bd = newOf('buildFindPointInGeojson')
                await bd.init(FC, {})
                return bd.getPoint({ x: 1, y: 1 }, o)
            },
        },
        'buildFindPointInKpPolygons getPoint': {
            in: 'buildFindPointInKpPolygons',
            see: 'findPointInKpPolygons',
            run: async (o) => {
                let bd = newOf('buildFindPointInKpPolygons')
                await bd.init(KP)
                return bd.getPoint({ x: 1, y: 1 }, o)
            },
        },
        'buildFindPointInKpBoxPolygons add': { in: 'buildFindPointInKpBoxPolygons', see: null, run: (o) => newOf('buildFindPointInKpBoxPolygons').add('a', [A], o) },
        'buildFindPointInKpBoxPolygons getPoint': {
            in: 'buildFindPointInKpBoxPolygons',
            see: 'findPointInKpBoxPolygons',
            unread: ['toTurfMultiPolygon'], //已於add轉換, 查詢時不讀
            run: async (o) => {
                let bd = newOf('buildFindPointInKpBoxPolygons')
                await bd.add('a', [A])
                return bd.getPoint({ x: 1, y: 1 }, o)
            },
        },
        'buildFindPointInTiff init': { in: 'buildFindPointInTiff', see: null, run: (o) => newOf('buildFindPointInTiff').init(new Uint8Array(0), o).catch(() => {}) },
        'calcDelaunay funFindIn': { in: 'calcDelaunay', see: null, run: (o) => w.calcDelaunay(PS, { withFinder: true }).funFindIn({ x: 1, y: 1 }, o) },
        'calcVoronoi funFindIn': { in: 'calcVoronoi', see: null, run: (o) => w.calcVoronoi(PS, { withFinder: true }).funFindIn({ x: 1, y: 1 }, o) },
    }

    //newOf, 建立build*之物件
    function newOf(name) {
        let BD = w[name]
        return new BD()
    }

    //readsOf, 呼叫一次並取所讀之鍵
    let readsOf = async (c) => {
        let { opt, reads } = recordOpt(words, c.base)
        await c.run(opt)
        return reads
    }
    let sorted = (ks) => [...new Set(ks)].sort()


    //工具自測: 記錄用之opt須能分辨有讀與未讀, 解析須能取出參數與簽名
    it(`should detect reads and undocumented parameters by the tools themselves`, async function() {
        let { opt, reads } = recordOpt(['a', 'b'], { b: 1 })
        assert.equal(opt.b, 1)
        assert.deepEqual([...reads], ['b'])
        let t = `/**\n * d\n * @param {Array} a 說明\n * @param {Object} [opt={}] 說明\n * @param {Function} [opt.f=(x)=>{return x}] 說明\n * @example\n * @param {Array} no 範例內\n */\nfunction foo(a, b = [], opt = {}) {}\nexport default foo`
        let f = parseFunction(t, 'foo')
        assert.deepEqual([f.params, f.names, f.keys], [['a', 'b', 'opt'], ['a', 'opt'], ['f']])
        assert.equal(parseFunction(`let x = 1\nexport default x`, 'x'), null)
        assert.ok(words.includes('keyX') && words.includes('supposeType') && words.includes('returnWithVariogram'), 'words')
        assert.ok(fns.length > 60, `functions ${fns.length}`)
    })


    //簽名與@param: 名稱與次序皆同
    for (let f of fns.filter((v) => v.params)) {
        it(`should document every parameter of ${f.name} in the order of the signature`, function() {
            assert.deepEqual(f.names, f.params)
        })
    }
    it(`should have only importTurf as the export that is not a function declaration`, function() {
        assert.deepEqual(fns.filter((v) => !v.params).map((v) => v.name), ['importTurf'])
    })


    //有opt之函數須全在案例表內, 不可遺漏
    it(`should cover every function with opt`, function() {
        let ns = fns.filter((v) => v.params && v.params.includes('opt')).map((v) => v.name)
        assert.deepEqual(sorted(ns), sorted([...Object.keys(calls), ...Object.keys(forwards)]))
        assert.deepEqual(sorted(fns.map((v) => v.name).filter((v) => /^build/.test(v))), sorted([...Object.values(methods).map((v) => v.in).filter((v) => /^build/.test(v))]))
    })


    //所讀之鍵與@param所列之鍵, 雙向相同
    for (let [name, c] of Object.entries(calls)) {
        it(`should document exactly the options read by ${name}`, async function() {
            let reads = await readsOf(c)
            let own = (ks) => sorted([...ks].filter((k) => !COMMON.includes(k)))
            assert.deepEqual(own(reads), own(kpFn.get(name).keys))

            //共通選項
            assert.equal(reads.has('debug'), !NO_OPT.includes(name))
        })
    }
    for (let [name, c] of Object.entries(forwards)) {
        it(`should document exactly the own and forwarded options of ${name}`, function() {
            let ks = c.by.flatMap((v) => kpFn.get(v).keys)
            assert.ok(c.omit.every((k) => ks.includes(k)), 'omit')
            assert.deepEqual(sorted(kpFn.get(name).keys), sorted([...c.own, ...c.extra, ...ks.filter((k) => !c.omit.includes(k))]))
        })
    }

    //方法之選項: 所讀之鍵須出現於所屬函數之說明, 或於其「詳見」之函數列出; 後者所列之鍵須皆有讀取
    for (let [name, c] of Object.entries(methods)) {
        it(`should document the options read by ${name}`, async function() {
            let reads = [...await readsOf(c)].filter((k) => !COMMON.includes(k))
            assert.ok(reads.length > 0, 'no read')
            let doc = kpFn.get(c.in).head
            let see = c.see === null ? [] : kpFn.get(c.see).keys
            assert.deepEqual(reads.filter((k) => !see.includes(k) && !new RegExp(`\\b${k}\\b`).test(doc)), [])
            if (c.see !== null) {
                assert.ok(doc.includes(`詳見${c.see}`), 'see')
                assert.deepEqual(see.filter((k) => !reads.includes(k)), c.unread || [])
            }
        })
    }


    //README: API表之參數與JSDoc相同, 共通選項有說明
    it(`should list the same parameters in the API table of README`, function() {
        let api = readme.slice(readme.indexOf('<!-- wpt:api:start'), readme.indexOf('<!-- wpt:api:end'))
        let rows = new Map(api.split('\n').filter((s) => /^\| \w+ \|/.test(s)).map((s) => s.split('|').map((v) => v.trim())).map((v) => [v[1], v[2]]))
        for (let f of fns.filter((v) => v.params)) {
            let ns = (rows.get(f.name) || '').split(',').map((s) => s.replace(/[[\]\s]/g, '')).filter((s) => s !== '' && (!s.includes('.') || s.startsWith('opt.')))
            assert.deepEqual(sorted(ns), sorted([...f.names, ...f.keys.map((k) => `opt.${k}`)]), f.name)
        }
        let sec = readme.slice(readme.indexOf('### 共通選項'), readme.indexOf('### 各函數之注意事項'))
        for (let k of COMMON) {
            assert.ok(sec.includes(`\`opt.${k}\``), k)
        }
        for (let name of NO_OPT) {
            assert.ok(sec.includes(`\`${name}\``), name)
        }
    })


    //範例之匯入路徑: 相對路徑、'w-gis'與'w-gis/'起首者須存在於本套件, 其他套件之檔案須存在於node_modules
    let inModules = (p) => {
        for (let d = path.resolve(root); ; d = path.dirname(d)) { //依Node之解析逐層往上找node_modules
            if (fs.existsSync(path.join(d, 'node_modules', p))) {
                return true
            }
            if (path.dirname(d) === d) {
                return false
            }
        }
    }
    let existsImport = (from, fd) => {
        if (from.startsWith('.')) {
            return fs.existsSync(path.resolve(fd, from))
        }
        if (from === 'w-gis') {
            return true
        }
        if (from.startsWith('w-gis/')) {
            return fs.existsSync(path.join(root, from.slice('w-gis/'.length)))
        }
        let n = from.startsWith('@') ? 2 : 1
        if (from.split('/').length > n) {
            return inModules(from)
        }
        return process.getBuiltinModule(from) !== undefined || inModules(from)
    }
    it(`should only import existing files in the examples`, function() {
        let bads = []
        let st = { doc: 0, g: 0, readme: 0 }
        let check = (kind, name, froms, fd) => {
            st[kind] += froms.length
            bads.push(...froms.filter((v) => !existsImport(v, fd)).map((v) => `${name}: ${v}`))
        }
        for (let f of fns.filter((v) => v.doc)) {
            check('doc', f.name, getImportsByText(f.doc), root)
        }
        for (let fn of fs.readdirSync(root).filter((v) => /^g(_.*)?\.mjs$/.test(v))) {
            check('g', fn, getImports(readText(path.join(root, fn))), root)
        }
        check('readme', 'README.md', getImportsByText(readme), root)
        assert.deepEqual(bads, [])
        assert.ok(st.doc >= 4 && st.g >= 59 && st.readme >= 2, JSON.stringify(st))

        //自測: 不存在者須查得到
        assert.equal(existsImport('wsemi/src/buildFindPointInTiff.mjs', root), false)
        assert.equal(existsImport('./src/none.mjs', root), false)
        assert.equal(existsImport('w-gis/src/none.mjs', root), false)
    })


    //範例所用之fs須有匯入
    it(`should import fs in the examples that use it`, function() {
        let ns = fns.filter((v) => v.doc && /\bfs\.\w+\(/.test(v.doc.split('@example')[1] || ''))
        assert.ok(ns.length > 0, 'no example uses fs')
        for (let f of ns) {
            assert.ok(getImportsByText(f.doc).includes('fs'), f.name)
        }
    })


    //說明文字須與實際行為相同者
    it(`should describe the value returned by funAdjust and the last element of the point arrays`, async function() {
        for (let name of ['interp2Grid', 'interp2Raster']) {
            let s = kpFn.get(name).head.split('\n').find((v) => v.includes('[opt.funAdjust='))
            assert.ok(s.includes('回傳值即為該格點之值') && !s.includes('回傳布林值'), name)
        }
        for (let [name, n] of [['ptsXtoArr', 1], ['ptsXYtoArr', 2], ['ptsXYZtoArr', 3], ['ptsXYZVtoArr', 4]]) {
            assert.ok(kpFn.get(name).head.includes('末元素ind為該點於輸入ps之原始索引'), name)

            //第2點無效而略過, 末元素仍為原始索引
            let row = [1, 2, 3, 4].slice(0, n)
            assert.deepEqual(w[name]([row, row.map(() => 'abc'), row], { returnObjArray: false }), [[...row, 0], [...row, 2]], name)
        }

        //interp2Grid之同座標點以最後一筆為準, interp2Raster可取最大或最小者
        assert.ok(kpFn.get('interp2Grid').head.includes('座標相同之點以最後一筆為準') && readme.includes('座標相同之點以最後一筆為準'), 'pts')
        let ps = [{ x: 0, y: 0, z: 90 }, { x: 0, y: 0, z: 10 }, { x: 4, y: 0, z: 1 }, { x: 0, y: 4, z: 2 }, { x: 4, y: 4, z: 3 }]
        for (let q of [ps, [ps[1], ps[0], ...ps.slice(2)]]) {
            let r = await w.interp2Grid(q, 0, 4, 4, 0, 4, 4)
            assert.equal(r.grds[0][0], q[1].z)
        }
        for (let [modePick, z] of [['min', 10], ['max', 90]]) {
            let r = await w.interp2Raster(ps, { dx: 4, dy: 4, dxAgr: 1, dyAgr: 1, modePick })
            assert.deepEqual(r.pts.filter((p) => p.x < 1 && p.y < 1).map((p) => p.z), [z])
        }
    })

})
