import assert from 'assert/strict'
import buildFindPointInKpBoxPolygons from '../src/buildFindPointInKpBoxPolygons.mjs'
import buildFindPointInKpPolygons from '../src/buildFindPointInKpPolygons.mjs'
import buildFindPointInGeojson from '../src/buildFindPointInGeojson.mjs'
import findPointInKpBoxPolygons from '../src/findPointInKpBoxPolygons.mjs'
import findPointInKpPolygons from '../src/findPointInKpPolygons.mjs'
import findPointInKpFeature from '../src/findPointInKpFeature.mjs'
import getKpFeatureFromGeojson from '../src/getKpFeatureFromGeojson.mjs'
import convertCoordinate from '../src/convertCoordinate.mjs'


//名稱由使用端或資料給予者只認自有鍵(規則帳本R-OWNKEY), 與空字典之處置(規則帳本R-EMPTY)
describe(`unit-dictOwnKey`, function() {

    //與物件內建成員同名之名稱, 及一般名稱(對照)
    let names = ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf', 'pgs1']

    let A = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]
    let B = [[5, 5], [5, 6], [6, 6], [6, 5], [5, 5]]
    let toFt = (name, rs) => ({ type: 'Feature', properties: { name }, geometry: { type: 'Polygon', coordinates: [rs] } })
    let toFc = (...fts) => ({ type: 'FeatureCollection', features: fts })

    //以defineProperty建立含指定鍵之字典(__proto__不可用一般賦值)
    let toKp = (...kvs) => {
        let o = {}
        for (let [k, v] of kvs) {
            Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true })
        }
        return o
    }

    describe(`names`, function() {

        for (let name of names) {

            //spec: 加入、查詢、重複加入: 名稱與物件內建成員同名者同一般名稱
            it(`should add, find and reject a duplicate for the name ${name}: buildFindPointInKpBoxPolygons`, async function() {
                let BD = buildFindPointInKpBoxPolygons
                let bd = new BD()
                bd.add('other', B)
                bd.add(name, A)
                assert.equal(await bd.getPoint([0.5, 0.5]), name)
                assert.equal(await bd.getPoint([5.5, 5.5]), 'other')
                assert.equal(await bd.getPoint([3, 3]), 'unknow')
                assert.throws(() => bd.add(name, B), { message: 'name has existed' })
                assert.equal(await bd.getPoint([0.5, 0.5]), name)
            })

            it(`should init and find for the name ${name}: buildFindPointInKpPolygons`, async function() {
                let BD = buildFindPointInKpPolygons
                let bd = new BD()
                await bd.init(toKp(['other', B], [name, A]))
                assert.equal(await bd.getPoint([0.5, 0.5]), name)
                assert.equal(await bd.getPoint([5.5, 5.5]), 'other')
            })

            //spec: 回傳之字典為一般物件, 該名稱為自有鍵; 重複者以指標為後綴
            it(`should set an own key and suffix a duplicate for the name ${name}: getKpFeatureFromGeojson`, function() {
                let kp = getKpFeatureFromGeojson(toFc(toFt(name, A), toFt(name, B)), { keysPick: 'properties.name' })
                assert.equal(Object.getPrototypeOf(kp), Object.prototype)
                assert.deepEqual(Object.keys(kp), [name, `${name}_1`])
                assert.deepEqual(Object.getOwnPropertyDescriptor(kp, name), { value: toFt(name, A), writable: true, enumerable: true, configurable: true })
                assert.deepEqual(kp[`${name}_1`], toFt(name, B))
            })

            it(`should use the name ${name} as opt.def: getKpFeatureFromGeojson`, function() {
                let kp = getKpFeatureFromGeojson(toFc(toFt('a', A), toFt('b', B)), { keysPick: 'properties.none', def: name })
                assert.deepEqual(Object.keys(kp), [name])
                assert.deepEqual(Object.getOwnPropertyDescriptor(kp, name).value, toFt('b', B))
            })

            it(`should find the feature for the name ${name}: buildFindPointInGeojson`, async function() {
                let BD = buildFindPointInGeojson
                let bd = new BD()
                await bd.init(toFc(toFt('other', B), toFt(name, A)), { keysPick: 'properties.name' })
                assert.equal(await bd.getPoint([0.5, 0.5]), name)
                assert.equal(await bd.getPoint([5.5, 5.5]), 'other')
            })

            it(`should find the own key ${name} of a dictionary: findPointInKp*`, function() {
                let box = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }
                assert.equal(findPointInKpPolygons([0.5, 0.5], toKp([name, A])), name)
                assert.equal(findPointInKpFeature([0.5, 0.5], toKp([name, toFt(name, A)])), name)
                assert.equal(findPointInKpBoxPolygons([0.5, 0.5], toKp([name, { box, pgs: A }])), name)
            })

        }

        //spec: 查詢依加入之先後, 重疊者取先加入者
        it(`should return the name added first when polygons overlap`, async function() {
            let BD = buildFindPointInKpBoxPolygons
            let bd = new BD()
            bd.add('b', A)
            bd.add('a', A)
            assert.equal(await bd.getPoint([0.5, 0.5]), 'b')
        })

        //spec: 重疊或共用邊界者, 以add逐一加入者回傳先加入者(與名稱內容無關), 以物件給予者依物件鍵之次序(整數字串由小到大在前, 其餘依加入次序)
        for (let [names, nameAdd, nameObj] of [[['10', '2'], '10', '2'], [['b', '10', '2'], 'b', '2'], [['b', 'a'], 'b', 'b']]) {
            it(`should follow the order of adding for add, and the key order for an object, when ${names.join(', ')} overlap`, async function() {
                let box = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }
                let kpPgs = toKp(...names.map((name) => [name, A]))
                let fc = toFc(...names.map((name) => toFt(name, A)))
                for (let p of [[0.5, 0.5], [1, 0.5]]) { //內部, 邊界上

                    //add
                    let BD = buildFindPointInKpBoxPolygons
                    let bd = new BD()
                    for (let name of names) {
                        bd.add(name, A)
                    }
                    assert.equal(await bd.getPoint(p), nameAdd)

                    //object
                    assert.equal(findPointInKpPolygons(p, kpPgs), nameObj)
                    assert.equal(findPointInKpFeature(p, toKp(...names.map((name) => [name, toFt(name, A)]))), nameObj)
                    assert.equal(findPointInKpBoxPolygons(p, toKp(...names.map((name) => [name, { box, pgs: A }]))), nameObj)

                    //由物件或特徵集合初始化者亦依物件鍵之次序
                    let BP = buildFindPointInKpPolygons
                    let bp = new BP()
                    await bp.init(kpPgs)
                    assert.equal(await bp.getPoint(p), nameObj)
                    let BG = buildFindPointInGeojson
                    let bg = new BG()
                    await bg.init(fc, { keysPick: 'properties.name' })
                    assert.equal(await bg.getPoint(p), nameObj)

                }
            })
        }

        //spec: 本套件未提供之座標系統名稱(含與物件內建成員同名者)之錯誤皆同
        for (let name of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
            it(`should treat ${name} as an unknown coordinate system: convertCoordinate`, function() {
                for (let n of ['nosuch', name]) {
                    assert.throws(() => convertCoordinate(n, 'WGS84', [121, 24]), { name: 'Error', message: 'invalid cdFrom: must be a supported coordinate system' })
                    assert.throws(() => convertCoordinate('WGS84', n, [121, 24]), { name: 'Error', message: 'invalid cdTo: must be a supported coordinate system' })
                }
            })
        }

    })

    describe(`empty dictionary`, function() {

        let finds = { findPointInKpFeature, findPointInKpPolygons, findPointInKpBoxPolygons }

        //spec: 沒有任何區域之一般物件不是錯誤, 回傳opt.def(未給為'unknow')
        for (let [name, find] of Object.entries(finds)) {
            it(`should return opt.def for a plain object without keys: ${name}`, function() {
                for (let kp of [{}, Object.create(null)]) {
                    assert.equal(find([0.5, 0.5], kp), 'unknow')
                    assert.equal(find([0.5, 0.5], kp, { def: 'none' }), 'none')
                }
            })

            //spec: 不是一般物件者照舊拋錯; 點無效者照舊先拋點之錯誤
            it(`should throw for other values: ${name}`, function() {
                let message = `${name === 'findPointInKpFeature' ? 'kpFt' : 'kpPgs'} is not an effective object`
                for (let kp of [undefined, null, [], [A], '', 'abc', 0, 123, true, new Map([['a', A]]), new Date(), () => {}]) {
                    assert.throws(() => find([0.5, 0.5], kp), { message })
                }
                assert.throws(() => find('abc', {}), { message: 'p need to be [x,y] or {x,y}' })
            })
        }

        //spec: 有區域之字典不限一般物件(例如類別之實例), 照常查詢
        it(`should find in a dictionary that is an instance of a class`, function() {
            class Kp {
                constructor(v) {
                    this.a = v
                }
            }
            let box = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }
            for (let [name, v] of [['findPointInKpFeature', toFt('a', A)], ['findPointInKpPolygons', [A]], ['findPointInKpBoxPolygons', { box, pgs: [[A]] }]]) {
                assert.equal(finds[name]([0.5, 0.5], { a: v }), 'a')
                assert.equal(finds[name]([0.5, 0.5], new Kp(v)), 'a')
                assert.equal(finds[name]([3, 3], new Kp(v)), 'unknow')
            }
        })

        //spec: 沒有任何特徵之FeatureCollection可初始化, 查詢回傳opt.def
        it(`should init with a FeatureCollection without features: buildFindPointInGeojson`, async function() {
            for (let v of [toFc(), JSON.stringify(toFc())]) {
                let BD = buildFindPointInGeojson
                let bd = new BD()
                await bd.init(v)
                assert.equal(bd.isInit(), true)
                assert.equal(await bd.getPoint([0.5, 0.5]), 'unknow')
                assert.equal(await bd.getPoint([0.5, 0.5], { def: 'none' }), 'none')
            }
        })

        it(`should return an empty dictionary for a FeatureCollection without features: getKpFeatureFromGeojson`, function() {
            assert.deepEqual(getKpFeatureFromGeojson(toFc(), { keysPick: 'properties.name' }), {})
        })

        //spec: 取不到特徵陣列, 或陣列內無有效特徵者照舊拋錯
        it(`should throw when the features are missing or not effective: getKpFeatureFromGeojson`, function() {
            for (let v of [{ type: 'FeatureCollection' }, toFt('a', A), { features: 'abc' }, { features: {} }, { features: [{}] }, { features: [null] }]) {
                assert.throws(() => getKpFeatureFromGeojson(v), { message: 'features of geojson is not an effective array' })
            }
            assert.throws(() => getKpFeatureFromGeojson(toFc(), { keyFeatures: 'nosuch' }), { message: 'features of geojson is not an effective array' })
        })

        it(`should return opt.def before anything is added: buildFindPointInKpBoxPolygons`, async function() {
            let BD = buildFindPointInKpBoxPolygons
            let bd = new BD()
            assert.equal(await bd.getPoint([0.5, 0.5]), 'unknow')
            assert.equal(await bd.getPoint([0.5, 0.5], { def: 'none' }), 'none')
        })

        it(`should init with an empty dictionary: buildFindPointInKpPolygons`, async function() {
            let BD = buildFindPointInKpPolygons
            let bd = new BD()
            await bd.init({})
            assert.equal(await bd.getPoint([0.5, 0.5]), 'unknow')
        })

    })

})
