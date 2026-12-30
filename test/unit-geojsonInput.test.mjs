import fs from 'fs'
import assert from 'assert/strict'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import turf from '../src/importTurf.mjs'
import getBoxFromGeojson from '../src/getBoxFromGeojson.mjs'
import getKpFeatureFromGeojson from '../src/getKpFeatureFromGeojson.mjs'
import geojsonToMultiPolygon from '../src/geojsonToMultiPolygon.mjs'
import splitAndProcGeoJSON from '../src/splitAndProcGeoJSON.mjs'
import buildFindPointInGeojson from '../src/buildFindPointInGeojson.mjs'


//收GeoJSON之各函數: 字串之解析(規則帳本R-GJ2)、getBoxFromGeojson之走訪、splitAndProcGeoJSON含高程多邊形之環方向
describe(`unit-geojsonInput`, function() {

    //單位正方形(環已閉合)
    let SQ = [[0, 0], [0, 1], [1, 1], [1, 0], [0, 0]]

    //rev, 反轉環
    let rev = (rs) => [...rs].reverse()

    //area, 帶號面積(逆時針為正), 只取前兩個數值
    let area = (rs) => rs.slice(1).reduce((s, p, i) => s + (rs[i][0] * p[1] - p[0] * rs[i][1]) / 2, 0)

    describe(`getBoxFromGeojson(GeoJSON types)`, function() {

        //各型別之幾何與其範圍(人工讀座標而得)
        let geoms = [
            { g: { type: 'Point', coordinates: [121, 25] }, box: [121, 25, 121, 25] },
            { g: { type: 'MultiPoint', coordinates: [[1, 2], [3, -4]] }, box: [1, -4, 3, 2] },
            { g: { type: 'LineString', coordinates: [[1, 2], [3, 4], [2, 9]] }, box: [1, 2, 3, 9] },
            { g: { type: 'MultiLineString', coordinates: [[[1, 2], [3, 4]], [[-5, 6], [7, 8]]] }, box: [-5, 2, 7, 8] },
            { g: { type: 'Polygon', coordinates: [SQ] }, box: [0, 0, 1, 1] },
            { g: { type: 'MultiPolygon', coordinates: [[SQ], [[[5, 6], [7, 6], [7, 8], [5, 6]]]] }, box: [0, 0, 7, 8] },
            { g: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [9, 10] }, { type: 'LineString', coordinates: [[1, 2], [3, 4]] }] }, box: [1, 2, 9, 10] },
        ]
        let toBox = ([xmin, ymin, xmax, ymax]) => ({ xmin, ymin, xmax, ymax })

        //spec: Point、MultiPoint、LineString、MultiLineString、Polygon、MultiPolygon、GeometryCollection、Feature、FeatureCollection皆計入, 不受toTurfMultiPolygon影響
        for (let { g, box } of geoms) {
            for (let toTurfMultiPolygon of [undefined, true, false]) {
                it(`should include ${g.type} as a geometry, a Feature and a FeatureCollection (toTurfMultiPolygon: ${toTurfMultiPolygon})`, function() {
                    let ft = { type: 'Feature', properties: {}, geometry: g }
                    let fc = { type: 'FeatureCollection', features: [ft] }
                    for (let v of [g, ft, fc, JSON.stringify(fc)]) {
                        assert.deepEqual(getBoxFromGeojson(v, { toTurfMultiPolygon }), toBox(box))
                    }
                })
            }
        }

        //spec: FeatureCollection內混合各型別者, 範圍含全部特徵; 沒有幾何之特徵略過
        it(`should cover all features of a FeatureCollection with mixed types`, function() {
            let fc = {
                type: 'FeatureCollection',
                features: [
                    { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [SQ] } },
                    { type: 'Feature', properties: {}, geometry: null },
                    { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-3, 0.5] } },
                    { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0.5, 20] } },
                ],
            }
            assert.deepEqual(getBoxFromGeojson(fc), { xmin: -3, ymin: 0, xmax: 1, ymax: 20 })
        })

        //spec: 位置之第3個數值為高程, 不計入範圍
        it(`should ignore the elevation of positions`, function() {
            assert.deepEqual(getBoxFromGeojson({ type: 'Point', coordinates: [121, 25, 999] }), { xmin: 121, ymin: 25, xmax: 121, ymax: 25 })
            assert.deepEqual(getBoxFromGeojson({ type: 'LineString', coordinates: [[1, 2, 99], [3, 4, -99]] }), { xmin: 1, ymin: 2, xmax: 3, ymax: 4 })
            assert.deepEqual(getBoxFromGeojson({ type: 'Polygon', coordinates: [SQ.map((p) => [...p, 50])] }), { xmin: 0, ymin: 0, xmax: 1, ymax: 1 })
            assert.deepEqual(getBoxFromGeojson({ type: 'MultiPolygon', coordinates: [[SQ.map((p) => [...p, 50])]] }), { xmin: 0, ymin: 0, xmax: 1, ymax: 1 })
        })

        //spec: 依GeoJSON結構走訪, properties、bbox與其他成員一律不計
        it(`should not read coordinates from other members`, function() {
            let far = [[100, 100], [200, 200]]
            let geom = { type: 'Polygon', coordinates: [SQ], bbox: [-9, -9, 9, 9], extra: { coordinates: far } }
            let ft = {
                type: 'Feature',
                properties: { name: 'a', coordinates: far, geometry: { type: 'LineString', coordinates: far } },
                bbox: [-9, -9, 9, 9],
                coordinates: far,
                features: [{ type: 'Point', coordinates: [300, 300] }],
                geometry: geom,
            }
            let fc = { type: 'FeatureCollection', name: 'n', crs: { coordinates: far }, coordinates: far, geometry: { type: 'Point', coordinates: [300, 300] }, features: [ft] }
            let gc = { type: 'GeometryCollection', coordinates: far, geometries: [geom] }
            let want = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }
            for (let v of [geom, ft, fc, gc]) {
                assert.deepEqual(getBoxFromGeojson(v), want)
                assert.deepEqual(getBoxFromGeojson(v, { toTurfMultiPolygon: false }), want)
            }
        })

        //spec: coordinates為特徵或特徵集合之包裝形態(turf.multiPolygon所包)與未給type之幾何照常接受
        it(`should accept wrapped features and geometries without a type`, function() {
            let want = { xmin: 0, ymin: 0, xmax: 1, ymax: 1 }
            let fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [SQ] } }] }
            assert.deepEqual(getBoxFromGeojson(turf.multiPolygon(fc)), want)
            assert.deepEqual(getBoxFromGeojson(turf.multiPolygon(turf.multiPolygon([[SQ]]))), want)
            assert.deepEqual(getBoxFromGeojson({ coordinates: [SQ] }), want)
            assert.deepEqual(getBoxFromGeojson({ geometry: { coordinates: [[SQ]] } }), want)
            assert.deepEqual(getBoxFromGeojson({ features: fc.features }), want)
            assert.deepEqual(getBoxFromGeojson({ geometries: [{ coordinates: [0, 1] }, { coordinates: [1, 0] }] }), want)
            assert.deepEqual(getBoxFromGeojson({ type: 'custom', geometry: null, coordinates: [SQ] }), want)
        })

        //spec: 沒有可計之座標者四值皆為null
        it(`should return null bounds when there is no coordinate`, function() {
            let none = { xmin: null, ymin: null, xmax: null, ymax: null }
            for (let v of [
                { type: 'FeatureCollection', features: [] },
                { type: 'Feature', properties: { coordinates: [SQ] }, geometry: null },
                { type: 'Point', coordinates: [] },
                { type: 'Point', coordinates: [5] },
                { a: { type: 'Point', coordinates: [1, 2] } },
            ]) {
                assert.deepEqual(getBoxFromGeojson(v), none)
            }
        })

        //spec: 界值不是有限數者為null, 不把字串轉為數字(規則帳本R-NUM), 其餘界值不受影響
        it(`should return null for a bound that is not a number`, function() {
            let run = (p) => getBoxFromGeojson({ type: 'LineString', coordinates: [[0, 0], p, [1, 1]] })
            assert.deepEqual(run(['2', '3']), { xmin: 0, ymin: 0, xmax: null, ymax: null })
            assert.deepEqual(run('23'), { xmin: 0, ymin: 0, xmax: null, ymax: null })
        })

        //spec: 不是物件或字串者照舊拋錯
        it(`should throw when the input is not an object or a JSON text of an object`, function() {
            for (let v of [undefined, null, 123, [], [[0, 0], [1, 1]], '123', '[1,2]', {}]) {
                assert.throws(() => getBoxFromGeojson(v), { message: 'geojson is not an effective object or string from geojson' })
            }
        })

    })

    describe(`JSON text`, function() {

        let fc = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'a' }, geometry: { type: 'Polygon', coordinates: [SQ] } }] }
        let json = JSON.stringify(fc)
        let BOM = '\uFEFF'
        let texts = [
            ['JSON', json],
            ['JSON with a BOM', BOM + json],
            ['JSON5', json.replace(/"/g, `'`)],
            ['JSON5 with a BOM', BOM + json.replace(/"/g, `'`)],
        ]
        let bads = [['a broken text', '{"type":'], ['a broken text with a BOM', BOM + '{"type":'], ['blanks', '  '], ['a BOM only', BOM], ['two BOMs', BOM + BOM + '{"type":']]

        //全部收GeoJSON字串之函數, 各取可比較之結果
        let inPoint = async (v) => {
            let BD = buildFindPointInGeojson
            let bd = new BD()
            await bd.init(v, { keysPick: 'properties.name' })
            return bd.getPoint([0.5, 0.5])
        }
        let funs = {
            getBoxFromGeojson: { run: async (v) => getBoxFromGeojson(v), want: { xmin: 0, ymin: 0, xmax: 1, ymax: 1 } },
            getKpFeatureFromGeojson: { run: async (v) => getKpFeatureFromGeojson(v, { keysPick: 'properties.name' }), want: { a: fc.features[0] } },
            geojsonToMultiPolygon: { run: async (v) => geojsonToMultiPolygon(v), want: [[SQ]] },
            buildFindPointInGeojson: { run: inPoint, want: 'a' },
        }

        //spec: 收GeoJSON字串之函數皆收JSON與JSON5寫法, 開頭可帶BOM, 結果相同
        for (let [name, text] of texts) {
            for (let [fun, { run, want }] of Object.entries(funs)) {
                it(`should read ${name}: ${fun}`, async function() {
                    assert.deepEqual(await run(text), want)
                })
            }
            it(`should read ${name}: splitAndProcGeoJSON`, function() {
                assert.deepEqual(splitAndProcGeoJSON(text), splitAndProcGeoJSON(fc))
                assert.equal(splitAndProcGeoJSON(text).polygons.features.length, 1)
            })
        }

        //spec: 無法解析者拋固定訊息, 不含輸入內容; splitAndProcGeoJSON依其說明回傳空的分類結果
        for (let [name, text] of bads) {
            for (let [fun, { run }] of Object.entries(funs)) {
                it(`should throw a fixed message for ${name}: ${fun}`, async function() {
                    await assert.rejects(run(text), { name: 'Error', message: 'invalid geojson: must be a valid JSON text' })
                })
            }
            it(`should return an empty result for ${name}: splitAndProcGeoJSON`, function() {
                let empty = { type: 'FeatureCollection', features: [] }
                assert.deepEqual(splitAndProcGeoJSON(text), { points: empty, lines: empty, polygons: empty })
            })
        }

        //spec: 合於JSON之字串以原生解析, 開頭帶BOM者亦同(JSON5解析器遇字串內之U+2028會自行印出警告)
        it(`should not print anything for a JSON text having a line separator in a name`, async function() {
            let name = 'a\u2028b'
            let text = JSON.stringify({ ...fc, features: [{ ...fc.features[0], properties: { name } }] })
            assert.equal(text.includes('\u2028'), true)
            let logs = []
            let warn = console.warn
            console.warn = (...args) => logs.push(args)
            try {
                for (let v of [text, BOM + text]) {
                    for (let { run } of Object.values(funs)) {
                        await run(v)
                    }
                    assert.deepEqual(Object.keys(getKpFeatureFromGeojson(v, { keysPick: 'properties.name' })), [name])
                    assert.equal(splitAndProcGeoJSON(v).polygons.features[0].properties.name, name)
                }
            }
            finally {
                console.warn = warn
            }
            assert.deepEqual(logs, [])
        })

        //spec: JSON字串之解析集中於一處(規則帳本R-GJ2), 各函數不自行解析
        it(`should parse JSON texts only in the shared parser`, function() {
            let fd = new URL('../src/', import.meta.url)
            let parsers = fs.readdirSync(fd)
                .filter((fn) => fn.endsWith('.mjs'))
                .filter((fn) => /\bJSON5?\.parse\(|from 'json5'/.test(fs.readFileSync(new URL(fn, fd), 'utf8')))
            assert.deepEqual(parsers, ['_parseGeojson.mjs'])
        })

    })

    describe(`splitAndProcGeoJSON(opt.debug)`, function() {

        let getWarns = (v, o = {}) => {
            getOptReader.resetWarned()
            let warns = []
            splitAndProcGeoJSON(v, { funLog: (msg) => warns.push(msg), ...o })
            return warns
        }
        let MSG = '[w-gis splitAndProcGeoJSON] invalid geoIn: must be a valid JSON text, ignored'

        //spec: 字串無法解析時, 於opt.debug提示, 訊息不含輸入內容; 未開啟debug者不提示
        it(`should warn about a text that can not be parsed only when opt.debug is true`, function() {
            assert.deepEqual(getWarns('{"secret":', { debug: true }), [MSG])
            assert.deepEqual(getWarns('', { debug: true }), [MSG])
            assert.deepEqual(getWarns('{"secret":'), [])
            assert.deepEqual(getWarns('{"secret":', { debug: false }), [])
        })

        //spec: 可解析者與非字串之無效輸入不提示
        it(`should not warn about other inputs`, function() {
            for (let v of ['{"type":"Point","coordinates":[1,2]}', '123', null, undefined, 123, { type: 'Point', coordinates: [1, 2] }]) {
                assert.deepEqual(getWarns(v, { debug: true }), [])
            }
        })

        //spec: 沒有其他選項, 給了未宣告之鍵者提示
        it(`should warn about an unknown option`, function() {
            assert.deepEqual(getWarns(null, { debug: true, supposeType: 'polygons' }), ['[w-gis splitAndProcGeoJSON] invalid opt.supposeType: unknown option, ignored'])
        })

    })

    describe(`splitAndProcGeoJSON(polygons with elevation)`, function() {

        //外環與洞之位置各帶可辨識之高程; O為逆時針, H為順時針(RFC 7946之方向)
        let O = [[0, 0, 5], [10, 0, 8], [10, 10, 7], [0, 10, 6], [0, 0, 5]]
        let H = [[2, 2, 1], [2, 4, 4], [4, 4, 3], [4, 2, 2], [2, 2, 1]]
        let H2 = [[6, 6, 11], [6, 8, 14], [8, 8, 13], [8, 6, 12], [6, 6, 11]]
        let run = (geometry) => {
            let r = splitAndProcGeoJSON({ type: 'Feature', properties: { name: 'a' }, geometry })
            assert.equal(r.polygons.features.length, 1)
            return r.polygons.features[0].geometry
        }

        //輸入資料自驗: 方向如上所述
        it(`should have the winding order as described`, function() {
            assert.equal(area(O), 100)
            assert.equal(area(H), -4)
            assert.equal(area(H2), -4)
        })

        //spec: 外環為逆時針、洞為順時針; 反轉時每個位置整組保留(含高程); 方向已正確者不變
        for (let [name, o, h, h2] of [
            ['all rings are right', O, H, H2],
            ['the outer ring is clockwise', rev(O), H, H2],
            ['the holes are counterclockwise', O, rev(H), rev(H2)],
            ['all rings are reversed', rev(O), rev(H), rev(H2)],
        ]) {
            it(`should fix the winding order and keep the elevation of a Polygon when ${name}`, function() {
                assert.deepEqual(run({ type: 'Polygon', coordinates: [o, h, h2] }), { type: 'Polygon', coordinates: [O, H, H2] })
            })
        }

        //spec: MultiPolygon之各polygon各自處理
        it(`should fix each polygon of a MultiPolygon`, function() {
            let mv = (rs) => rs.map((p) => [p[0] + 100, p[1], p[2]])
            let r = run({ type: 'MultiPolygon', coordinates: [[rev(O), rev(H)], [mv(rev(O))]] })
            assert.deepEqual(r, { type: 'MultiPolygon', coordinates: [[O, H], [mv(O)]] })
        })

        //spec: 未閉合之環先補首點(含高程)再修正方向
        it(`should close the ring with the elevation of the first position`, function() {
            assert.deepEqual(run({ type: 'Polygon', coordinates: [rev(O).slice(0, -1)] }), { type: 'Polygon', coordinates: [O] })
        })

        //spec: 任一位置多於2個數值者, 不做多層環之合併重整(位置原樣保留)
        it(`should keep every position when only some of them have an elevation`, function() {
            let o = [[0, 0], [10, 0], [10, 10, 7], [0, 10], [0, 0]]
            assert.deepEqual(run({ type: 'Polygon', coordinates: [rev(o), H] }), { type: 'Polygon', coordinates: [o, H] })
            let inner = [[3, 3], [3, 3.5], [3.5, 3.5, 9], [3.5, 3], [3, 3]]
            assert.deepEqual(run({ type: 'Polygon', coordinates: [SQ.map((p) => [p[0] * 10, p[1] * 10]), inner] }).coordinates[1], inner)
        })

        //spec: 三層套疊而含高程者, 第1環為外環, 其餘皆依洞之方向, 環數不變
        it(`should not rebuild nested rings with elevation`, function() {
            let in3 = [[2.5, 2.5, 21], [2.5, 3, 24], [3, 3, 23], [3, 2.5, 22], [2.5, 2.5, 21]]
            assert.deepEqual(run({ type: 'Polygon', coordinates: [O, H, rev(in3)] }), { type: 'Polygon', coordinates: [O, H, in3] })
        })

        //spec: 離原點遠而小之環, 仍判定正確(面積相對於首點計算)
        it(`should judge a small ring far from the origin`, function() {
            let d = 1e-7
            let c = [[121, 25, 1], [121 + d, 25, 2], [121 + d, 25 + d, 3], [121, 25 + d, 4], [121, 25, 1]]
            let far = c.map(([x, y, z]) => [x * 1e6, y * 1e6, z])
            for (let rs of [c, far]) {
                assert.deepEqual(run({ type: 'Polygon', coordinates: [rs] }).coordinates, [rs])
                assert.deepEqual(run({ type: 'Polygon', coordinates: [rev(rs)] }).coordinates, [rs])
            }
        })

        //spec: 面積為0或座標無效之環不變, 不拋錯
        it(`should keep a ring without an area and a ring with invalid positions`, function() {
            let line = [[0, 0, 1], [1, 1, 2], [2, 2, 3], [0, 0, 1]]
            assert.notDeepEqual(line, rev(line))
            assert.deepEqual(run({ type: 'Polygon', coordinates: [line] }).coordinates, [line])
            assert.deepEqual(run({ type: 'Polygon', coordinates: [O, line] }).coordinates, [O, line])
            let nan = [[0, 0, 1], [NaN, 1, 2], [1, 1, 3], [0, 0, 1]]
            assert.deepEqual(run({ type: 'Polygon', coordinates: [nan] }).coordinates, [nan])
            let bad = [[0, 0, 1], null, [1, 1, 3], [0, 0, 1]]
            assert.deepEqual(run({ type: 'Polygon', coordinates: [bad, []] }).coordinates, [bad, []])
        })

        //spec: 只有兩個數值之多邊形而無法重整者(含座標無效之環), 只修正有效環之方向, 不拋錯
        it(`should only fix the winding order when a polygon without elevation can not be rebuilt`, function() {
            for (let bad of [[[0.2, 0.2], [NaN, 1], [0.3, 0.3], [0.2, 0.2]], [[0, 0], null, [1, 1], [0, 0]]]) {
                assert.equal(area(SQ), -1)
                assert.deepEqual(run({ type: 'Polygon', coordinates: [SQ, bad] }), { type: 'Polygon', coordinates: [rev(SQ), bad] })
            }
        })

        //spec: 只有兩個數值之多邊形照舊: 外環逆時針、洞順時針, 多層套疊者重整為MultiPolygon
        it(`should keep the handling of polygons without elevation`, function() {
            let to2 = (rs) => rs.map((p) => p.slice(0, 2))
            let r = run({ type: 'Polygon', coordinates: [rev(to2(O)), rev(to2(H))] })
            assert.equal(r.type, 'Polygon')
            assert.deepEqual(r.coordinates.map(area), [100, -4])
            let in3 = [[2.5, 2.5], [3, 2.5], [3, 3], [2.5, 3], [2.5, 2.5]]
            assert.equal(run({ type: 'Polygon', coordinates: [to2(O), to2(H), in3] }).type, 'MultiPolygon')
        })

    })

})
