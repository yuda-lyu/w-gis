import assert from 'assert'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import findPointInKpBoxPolygons from '../src/findPointInKpBoxPolygons.mjs'
import fixCloseMultiPolygon from '../src/fixCloseMultiPolygon.mjs'
import toMultiPolygon from '../src/toMultiPolygon.mjs'
import clipMultiPolygon from '../src/clipMultiPolygon.mjs'
import getKpFeatureFromGeojson from '../src/getKpFeatureFromGeojson.mjs'
import calcContours from '../src/calcContours.mjs'
import interp1DupX from '../src/_interp1DupX.mjs'
import ptsXtoArr from '../src/ptsXtoArr.mjs'
import ptsXYtoArr from '../src/ptsXYtoArr.mjs'
import ptsXYZtoArr from '../src/ptsXYZtoArr.mjs'
import ptsXYZVtoArr from '../src/ptsXYZVtoArr.mjs'
import { getReaderHot, forwardAll, rdKey } from '../src/_readOpt.mjs'


//套件內部共用模組(_findPointInKpBoxPolygonsCore、_fixCloseMultiPolygonCore、_toMultiPolygonCore、_interp1DupX、_ptsToArr、_readOpt)之分支與邊界(規則帳本R-OPT)
//期望值皆為改版前(逐一讀opt之各函數)之輸出, 改版後須相同; 本檔由變異驗證(mutcheck)之存活案補入, 每案註明其釘住之判定


//單位正方形(環已閉合), 輸入形式同findPointInKpBoxPolygons.test.mjs
let SQ = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]
let BOX_SQ = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }

//讀取即拋錯之存取器或陷阱
let throwErr = () => {
    throw new Error('x')
}


describe(`unit-optCoreBranches`, function() {

    describe(`findPointInKpBoxPolygons(box核心之判定)`, function() {

        //spec: 逐點核心須先確認kpPgs為有效物件, 否則拋錯(沒有鍵之一般物件不是錯誤, 見unit-dictOwnKey.test.mjs)
        for (let v of [undefined, null, [], 'abc', 123]) {
            it(`should throw when kpPgs is not an effective object(${JSON.stringify(v)})`, function() {
                assert.throws(() => findPointInKpBoxPolygons([0.5, 0.5], v), { message: 'kpPgs is not an effective object' })
            })
        }

        //spec: box不是有效物件之項目略過, 換下一項(不中止整個比對)
        it(`should skip entries whose box is not an effective object and use the next entry`, function() {
            let kpPgs = {
                noBox: { pgs: SQ },
                strBox: { box: 'abc', pgs: SQ },
                emptyBox: { box: {}, pgs: SQ },
                ok: { box: BOX_SQ, pgs: SQ },
            }
            assert.strict.equal(findPointInKpBoxPolygons([0.5, 0.5], kpPgs), 'ok')
        })

        //spec: pgs不是有效陣列或物件之項目略過, 換下一項
        it(`should skip entries whose pgs is not an effective array or object and use the next entry`, function() {
            let kpPgs = {
                strPgs: { box: BOX_SQ, pgs: 'abc' },
                numPgs: { box: BOX_SQ, pgs: 123 },
                noPgs: { box: BOX_SQ },
                emptyPgs: { box: BOX_SQ, pgs: [] },
                ok: { box: BOX_SQ, pgs: SQ },
            }
            assert.strict.equal(findPointInKpBoxPolygons([0.5, 0.5], kpPgs), 'ok')
        })

        //spec: 點在box外即不命中(box比多邊形小時, 於box外但在多邊形內之點不得命中; 四個方向各一點)
        let boxSm = { xmin: 0.2, ymin: 0.2, xmax: 0.8, ymax: 0.8 }
        for (let [name, p] of [['left of box', [0.1, 0.5]], ['right of box', [0.9, 0.5]], ['below box', [0.5, 0.1]], ['above box', [0.5, 0.9]]]) {
            it(`should return def when the point is inside the polygon but ${name}`, function() {
                assert.strict.equal(findPointInKpBoxPolygons(p, { pgs1: { box: boxSm, pgs: SQ } }), 'unknow')
            })
        }
        it(`should return the key when the point is inside both the box and the polygon`, function() {
            assert.strict.equal(findPointInKpBoxPolygons([0.5, 0.5], { pgs1: { box: boxSm, pgs: SQ } }), 'pgs1')
        })

        //spec: box含邊界(等號), box與多邊形邊界重合時, 邊界與頂點之點命中
        for (let [name, p] of [['left edge', [0, 0.5]], ['right edge', [1, 0.5]], ['bottom edge', [0.5, 0]], ['top edge', [0.5, 1]], ['corner (0,0)', [0, 0]], ['corner (1,1)', [1, 1]]]) {
            it(`should return the key when the point is on the ${name} of the box`, function() {
                assert.strict.equal(findPointInKpBoxPolygons(p, { pgs1: { box: BOX_SQ, pgs: SQ } }), 'pgs1')
            })
        }

        //spec: 每個多邊形各有自己之box, 只有box與多邊形皆包含該點者命中
        it(`should return the key of the entry whose box and polygon contain the point`, function() {
            let SQ2 = [[2, 0], [2, 1], [3, 1], [3, 0], [2, 0]]
            let kpPgs = {
                a: { box: BOX_SQ, pgs: SQ },
                b: { box: { xmin: 2, ymin: 0, xmax: 3, ymax: 1 }, pgs: SQ2 },
            }
            assert.strict.equal(findPointInKpBoxPolygons([2.5, 0.5], kpPgs), 'b')
            assert.strict.equal(findPointInKpBoxPolygons([0.5, 0.5], kpPgs), 'a')
            assert.strict.equal(findPointInKpBoxPolygons([1.5, 0.5], kpPgs), 'unknow')
        })

    })

    describe(`fixCloseMultiPolygon(核心之輸入檢查)`, function() {

        //spec: pgs須為有效陣列, 否則拋no pgs
        for (let v of [undefined, null, {}, 'abc', 123, []]) {
            it(`should throw no pgs when pgs is not an effective array(${JSON.stringify(v)})`, function() {
                assert.throws(() => fixCloseMultiPolygon(v), { message: 'no pgs' })
            })
        }

    })

    describe(`toMultiPolygon(深度與supposeType)`, function() {
        let A = [[0, 0], [4, 0], [4, 4], [0, 4]]
        let B = [[10, 10], [14, 10], [14, 14], [10, 14]]
        let polygonsOut = [[A], [B]]
        let ringsOut = [[A, B]]

        //spec: 單一座標(深度0)沒有可轉之幾何, 回傳空陣列
        it(`should return [] when the input is a single coordinate(depth 0)`, function() {
            assert.strict.deepStrictEqual(toMultiPolygon([1, 2]), [])
            assert.strict.deepStrictEqual(toMultiPolygon([5]), [])
            assert.strict.deepStrictEqual(toMultiPolygon([1, 2], { supposeType: 'ringStrings' }), [])
        })

        //spec: supposeType限'polygons'與'ringStrings', 其餘取預設'polygons'
        it(`should treat each ring as a polygon when supposeType is polygons or not valid`, function() {
            assert.strict.deepStrictEqual(toMultiPolygon([A, B]), polygonsOut)
            assert.strict.deepStrictEqual(toMultiPolygon([A, B], { supposeType: 'polygons' }), polygonsOut)
            assert.strict.deepStrictEqual(toMultiPolygon([A, B], { supposeType: 'ringStrings' }), ringsOut)
            for (let v of ['abc', '', 123, null, undefined, true, [], {}, 'Polygons', 'ringstrings']) {
                assert.strict.deepStrictEqual(toMultiPolygon([A, B], { supposeType: v }), polygonsOut, `supposeType=${String(v)}`)
            }
        })

    })

    describe(`clipMultiPolygon(pgs2為空時之supposeType)`, function() {
        let A = [[0, 0], [4, 0], [4, 4], [0, 4]]
        let B = [[10, 10], [14, 10], [14, 14], [10, 14]]

        //spec: pgs2為空陣列時只整理pgs1, 且依supposeType解讀(ringStrings時多環屬同一個polygon)
        it(`should interpret pgs1 by supposeType when pgs2 is an empty array`, function() {
            let rDef = clipMultiPolygon([A, B], [])
            let rRing = clipMultiPolygon([A, B], [], { supposeType: 'ringStrings' })
            assert.strict.deepStrictEqual(rDef, fixCloseMultiPolygon([A, B]))
            assert.strict.deepStrictEqual(rRing, fixCloseMultiPolygon([A, B], { supposeType: 'ringStrings' }))
            assert.strict.equal(rDef.length, 2)
            assert.strict.equal(rRing.length, 1)
        })

    })

    describe(`getKpFeatureFromGeojson(keysPick取複本失敗)`, function() {
        let geo = {
            type: 'FeatureCollection',
            features: [
                { type: 'Feature', properties: { name: 'pgs1' }, geometry: { type: 'MultiPolygon', coordinates: [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]] } },
            ],
        }

        //spec: keysPick為陣列時取複本; 取複本即拋錯者改用預設(未給)
        it(`should use the default keysPick when copying the array throws`, function() {
            let bad = new Proxy(['properties.name'], {
                get: (t, k, r) => {
                    if (k === Symbol.iterator) {
                        throw new Error('hostile iterator')
                    }
                    return Reflect.get(t, k, r)
                },
            })
            let rDef = getKpFeatureFromGeojson(structuredClone(geo))
            let rPick = getKpFeatureFromGeojson(structuredClone(geo), { keysPick: ['properties.name'] })
            assert.notDeepStrictEqual(rDef, rPick) //對照: keysPick確實改變輸出
            assert.strict.deepStrictEqual(getKpFeatureFromGeojson(structuredClone(geo), { keysPick: bad }), rDef)
        })

    })

    describe(`calcContours(點座標鍵)`, function() {
        let ptsArr = [
            [24.325, 120.786, 0], [23.944, 120.968, 10], [24.884, 121.234, 20], [24.579, 121.345, 80], [24.664, 121.761, 40], [23.803, 121.397, 30],
            [23.727, 120.772, 0], [23.539, 120.975, 0], [23.612, 121.434, 0],
            [23.193, 120.355, 22], [23.456, 120.890, 42], [23.280, 120.551, 25], [23.162, 121.247, 5],
        ]

        //spec: keyX、keyY、keyZ指定物件點之欄位名, 結果與陣列點相同
        it(`should read the points of objects by keyX, keyY and keyZ`, function() {
            let rArr = calcContours(ptsArr, {})
            let ptsObj = ptsArr.map(([a, b, c]) => ({ p: a, q: b, r: c }))
            let rObj = calcContours(ptsObj, { keyX: 'p', keyY: 'q', keyZ: 'r' })
            assert.ok(Array.isArray(rArr), JSON.stringify(rArr).slice(0, 80))
            assert.strict.deepStrictEqual(rObj, rArr)
            //對照: 未給鍵名時物件點讀不到座標
            assert.strict.deepStrictEqual(calcContours(ptsObj, {}), { err: 'points has no effective data' })
        })

    })

    describe(`interp1DupX(重複x之範圍外訊息)`, function() {
        let ps = [{ x: 0, y: 0 }, { x: 2, y: 10 }, { x: 2, y: 20 }, { x: 4, y: 40 }]

        //spec: 範圍外之px元素回{ err, msg }, msg含其索引
        it(`should report the index of the out-of-range element in px array`, function() {
            let r = interp1DupX(ps, [1, 9, 2, -3], {})
            assert.strict.equal(r[0], 5)
            assert.strict.equal(r[2], 10)
            assert.strict.equal(r[1].err, 'out of x-range')
            assert.strict.equal(r[1].msg, 'invalid px[1]: must be within the x range of ps')
            assert.strict.equal(r[3].err, 'out of x-range')
            assert.strict.equal(r[3].msg, 'invalid px[3]: must be within the x range of ps')
        })

        it(`should report px when px is a number out of range`, function() {
            let r = interp1DupX(ps, 9, {})
            assert.strict.equal(r.err, 'out of x-range')
            assert.strict.equal(r.msg, 'invalid px: must be within the x range of ps')
        })

        it(`should report the index of the invalid element in px array`, function() {
            assert.strict.deepStrictEqual(interp1DupX(ps, [1, 'a'], {}), [5, { err: 'invalid px[1]: must be a valid number' }])
        })

    })

    describe(`ptsXtoArr、ptsXYtoArr、ptsXYZtoArr、ptsXYZVtoArr(共用實作之各形式輸入)`, function() {

        //spec: 只有ptsXtoArr接受單一數值之元素
        it(`should accept bare numbers only in ptsXtoArr`, function() {
            assert.strict.deepStrictEqual(ptsXtoArr([1, 2, 3]), [{ x: 1, ind: 0 }, { x: 2, ind: 1 }, { x: 3, ind: 2 }])
            assert.strict.deepStrictEqual(ptsXtoArr([1, 2, 3], { returnObjArray: false }), [[1, 0], [2, 1], [3, 2]])
            assert.strict.deepStrictEqual(ptsXYtoArr([1, 2, 3]), [])
            assert.strict.deepStrictEqual(ptsXYZtoArr([1, 2, 3]), [])
            assert.strict.deepStrictEqual(ptsXYZVtoArr([1, 2, 3]), [])
        })

        //spec: returnObjArray為false時回傳[欄位值..., 序號]之陣列
        it(`should return array form when returnObjArray is false`, function() {
            let ps = [[1, 2, 3, 4], [5, 6, 7, 8]]
            let opt = { returnObjArray: false }
            assert.strict.deepStrictEqual(ptsXtoArr(ps, opt), [[1, 0], [5, 1]])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, opt), [[1, 2, 0], [5, 6, 1]])
            assert.strict.deepStrictEqual(ptsXYZtoArr(ps, opt), [[1, 2, 3, 0], [5, 6, 7, 1]])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(ps, opt), [[1, 2, 3, 4, 0], [5, 6, 7, 8, 1]])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, { returnObjArray: false, keyInd: 'id' }), [[1, 2, 0], [5, 6, 1]]) //陣列形式不含鍵名
        })

        //spec: keyInd為序號之欄位名
        it(`should name the index field by keyInd`, function() {
            let ps = [[1, 2, 3, 4]]
            assert.strict.deepStrictEqual(ptsXtoArr(ps, { keyInd: 'id' }), [{ x: 1, id: 0 }])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, { keyInd: 'id' }), [{ x: 1, y: 2, id: 0 }])
            assert.strict.deepStrictEqual(ptsXYZtoArr(ps, { keyInd: 'id' }), [{ x: 1, y: 2, z: 3, id: 0 }])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(ps, { keyInd: 'id' }), [{ x: 1, y: 2, z: 3, v: 4, id: 0 }])
        })

        //keyInd與輸出欄位同名時以序號覆蓋(沿用改版前之輸出)
        it(`should overwrite the output field with the index when keyInd has the same name`, function() {
            let ps = [[1, 2, 3, 4]]
            assert.strict.deepStrictEqual(ptsXtoArr(ps, { keyInd: 'x' }), [{ x: 0 }])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, { keyInd: 'x' }), [{ x: 0, y: 2 }])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(ps, { keyInd: 'x' }), [{ x: 0, y: 2, z: 3, v: 4 }])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, { keyInd: 'x', returnObjArray: false }), [[0, 2, 0]])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, { keyInd: 'y', returnObjArray: false }), [[1, 0, 0]])
        })

        //keyInd為'__proto__'時設為自有之資料屬性(同物件字面值之計算鍵), 不改變原型
        it(`should set an own data property named __proto__ for keyInd '__proto__' without changing the prototype`, function() {
            for (let f of [ptsXtoArr, ptsXYtoArr, ptsXYZtoArr, ptsXYZVtoArr]) {
                let r = f([[1, 2, 3, 4], [5, 6, 7, 8]], { keyInd: '__proto__' })
                assert.strict.equal(r.length, 2)
                for (let i = 0; i < r.length; i++) {
                    assert.strict.equal(Object.getPrototypeOf(r[i]), Object.prototype)
                    assert.strict.deepStrictEqual(Object.getOwnPropertyDescriptor(r[i], '__proto__'), { value: i, writable: true, enumerable: true, configurable: true })
                }
            }
        })

        //spec: n個以上元素之陣列取前n個; 元素不足之陣列改取物件之鍵(陣列無該鍵而略過)
        it(`should use the first n elements of a longer array and skip a shorter array`, function() {
            let ps = [[1], [1, 2], [1, 2, 3], [1, 2, 3, 4]]
            assert.strict.deepStrictEqual(ptsXtoArr(ps), [{ x: 1, ind: 0 }, { x: 1, ind: 1 }, { x: 1, ind: 2 }, { x: 1, ind: 3 }])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps), [{ x: 1, y: 2, ind: 1 }, { x: 1, y: 2, ind: 2 }, { x: 1, y: 2, ind: 3 }])
            assert.strict.deepStrictEqual(ptsXYZtoArr(ps), [{ x: 1, y: 2, z: 3, ind: 2 }, { x: 1, y: 2, z: 3, ind: 3 }])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(ps), [{ x: 1, y: 2, z: 3, v: 4, ind: 3 }])
        })

        //spec: 陣列點只讀前n個元素, 不讀其後之元素(變異驗證補入: 迴圈上界多一格時會讀到索引n)
        it(`should read only the first n elements of an array point`, function() {
            let ks = ['x', 'y', 'z', 'v']
            for (let [f, n] of [[ptsXtoArr, 1], [ptsXYtoArr, 2], [ptsXYZtoArr, 3], [ptsXYZVtoArr, 4]]) {
                let reads = 0
                let readCount = () => {
                    reads++
                    return 99
                }
                let p = []
                let e = { ind: 0 }
                for (let i = 0; i < n; i++) {
                    p.push(i + 1)
                    e[ks[i]] = i + 1
                }
                Object.defineProperty(p, n, { get: readCount, enumerable: true, configurable: true }) //索引n為計數用存取器, 陣列長度變為n+1
                assert.strict.equal(p.length, n + 1)
                let r = f([p])
                assert.strict.equal(reads, 0, `n=${n}`)
                assert.strict.deepStrictEqual(r, [e])
            }
        })

        //spec: 物件點依keyX等取值, 缺任一鍵之點略過(序號仍依原位置)
        it(`should take the keys of objects and skip points missing any key`, function() {
            let opt = { keyX: 'a', keyY: 'b', keyZ: 'c', keyV: 'd' }
            let ps = [{ a: 1, b: 2, c: 3, d: 4 }, { a: 5, b: 6, c: 7 }, [9]]
            assert.strict.deepStrictEqual(ptsXtoArr(ps, opt), [{ x: 1, ind: 0 }, { x: 5, ind: 1 }, { x: 9, ind: 2 }])
            assert.strict.deepStrictEqual(ptsXYtoArr(ps, opt), [{ x: 1, y: 2, ind: 0 }, { x: 5, y: 6, ind: 1 }])
            assert.strict.deepStrictEqual(ptsXYZtoArr(ps, opt), [{ x: 1, y: 2, z: 3, ind: 0 }, { x: 5, y: 6, z: 7, ind: 1 }])
            assert.strict.deepStrictEqual(ptsXYZVtoArr(ps, opt), [{ x: 1, y: 2, z: 3, v: 4, ind: 0 }])
        })

        //spec(R-NUM): 數字字串轉為數字, 無效值之點略過
        it(`should convert numeric strings to numbers and skip invalid values`, function() {
            assert.strict.deepStrictEqual(ptsXYZVtoArr([['1', '2', '3', '4'], ['1', 'a', '3', '4'], [NaN, 2, 3, 4]]), [{ x: 1, y: 2, z: 3, v: 4, ind: 0 }])
        })

        //spec: ps非有效陣列回傳[]
        it(`should return [] when ps is not an effective array`, function() {
            for (let f of [ptsXtoArr, ptsXYtoArr, ptsXYZtoArr, ptsXYZVtoArr]) {
                for (let v of ['abc', { x: 1 }, [], null, undefined, 123]) {
                    assert.strict.deepStrictEqual(f(v), [])
                }
            }
        })

    })

    describe(`_readOpt getReaderHot(熱路徑之共用reader)`, function() {

        //未給或空物件時回傳共用reader(各鍵皆為未給)
        it(`should return the same shared reader for undefined, null and an empty plain object`, function() {
            let r0 = getReaderHot('t', undefined)
            assert.strict.equal(getReaderHot('t', null), r0)
            assert.strict.equal(getReaderHot('t', {}), r0)
            assert.strict.equal(r0.opt, 'absent')
        })

        //有任一自有屬性即建立新reader並讀其鍵
        it(`should create a reader that reads the keys for a non-empty opt`, function() {
            let r0 = getReaderHot('t', {})
            let rd = getReaderHot('t', { keyX: 'a' })
            assert.strict.notEqual(rd, r0)
            assert.strict.equal(rdKey(rd, 'keyX'), 'a')
            assert.strict.equal(rdKey(rd, 'keyY'), 'y')
            assert.strict.equal(rd.opt, 'object')
        })

        it(`should create a reader for an object without prototype and for non-plain opt`, function() {
            let o = Object.create(null)
            o.keyX = 'a'
            assert.strict.equal(rdKey(getReaderHot('t', o), 'keyX'), 'a')
            assert.strict.equal(rdKey(getReaderHot('t', Object.create(null)), 'keyX'), 'x')
            assert.strict.equal(getReaderHot('t', []).opt, 'invalid')
            assert.strict.equal(getReaderHot('t', 'abc').opt, 'invalid')
        })

        //取原型即拋錯者(已撤銷之Proxy)不當作空物件
        it(`should not treat an unreadable opt as empty`, function() {
            let revoked = Proxy.revocable({}, {})
            revoked.revoke()
            assert.strict.equal(getReaderHot('t', revoked.proxy).opt, 'unreadable')
            let trap = new Proxy({}, { ownKeys: throwErr })
            let rd = getReaderHot('t', trap)
            assert.strict.notEqual(rd.opt, 'absent')
            assert.strict.equal(rdKey(rd, 'keyX'), 'x')
        })

    })

    describe(`_readOpt forwardAll(轉傳給第三方函數之opt複本)`, function() {

        //複本含全部自有可列舉鍵(值取自快照), 與展開運算子同義
        it(`should copy the own enumerable keys as data properties`, function() {
            let opt = { a: 1, b: 'x', c: null, d: undefined }
            let o = forwardAll(getOptReader('t', opt), opt)
            assert.strict.notEqual(o, opt)
            assert.strict.deepStrictEqual(o, { a: 1, b: 'x', c: null, d: undefined })
            assert.strict.deepStrictEqual(Object.getOwnPropertyDescriptor(o, 'a'), { value: 1, writable: true, enumerable: true, configurable: true })
        })

        //自有之'__proto__'鍵複製為自有資料屬性(同展開運算子), 不改變複本之原型
        it(`should copy an own __proto__ key as an own data property without changing the prototype`, function() {
            let opt = JSON.parse('{"__proto__":{"a":1},"b":2}')
            let o = forwardAll(getOptReader('t', opt), opt)
            assert.strict.equal(Object.getPrototypeOf(o), Object.prototype)
            assert.strict.deepStrictEqual(Object.getOwnPropertyNames(o), ['__proto__', 'b'])
            assert.strict.deepStrictEqual(Object.getOwnPropertyDescriptor(o, '__proto__'), { value: { a: 1 }, writable: true, enumerable: true, configurable: true })
            assert.strict.equal(o.a, undefined)
            assert.strict.deepStrictEqual({ ...opt }, JSON.parse(JSON.stringify(o))) //對照: 展開運算子之結果
        })

        //讀取拋錯之鍵不放入; 每個鍵對原opt只讀一次(讀過者取快照)
        it(`should skip an unreadable key and read each key only once`, function() {
            let reads = 0
            let opt = { a: 1 }
            Object.defineProperty(opt, 'bad', { enumerable: true, get: throwErr })
            Object.defineProperty(opt, 'cnt', { enumerable: true, get: () => ++reads })
            let rd = getOptReader('t', opt)
            assert.strict.equal(rd('cnt', 0, (v) => Number.isFinite(v), 'a number', '0'), 1)
            let o = forwardAll(rd, opt)
            assert.strict.deepStrictEqual(o, { a: 1, cnt: 1 })
            assert.strict.equal(reads, 1)
        })

        //opt非一般物件或不可列舉鍵名者回傳空物件
        it(`should return {} for non-plain opt and for an opt whose keys cannot be listed`, function() {
            for (let v of [undefined, null, [1], 'abc', 123, () => 1, new Map([['a', 1]])]) {
                assert.strict.deepStrictEqual(forwardAll(getOptReader('t', v), v), {})
            }
            let revoked = Proxy.revocable({ a: 1 }, {})
            revoked.revoke()
            assert.strict.deepStrictEqual(forwardAll(getOptReader('t', revoked.proxy), revoked.proxy), {})
            let trap = new Proxy({ a: 1 }, { ownKeys: throwErr })
            assert.strict.deepStrictEqual(forwardAll(getOptReader('t', trap), trap), {})
        })

    })

})
