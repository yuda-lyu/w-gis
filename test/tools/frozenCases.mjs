/**
 * 不改寫輸入之案例表(規則帳本R-PURE): 每個公開函數至少一案, 多邊形類另含「環首尾未閉合」之輸入(須由函數補首點者)
 *
 * 各案: name為案名(以公開函數名起首), fn為公開函數名, args為產生輸入之函數(每次皆為新建之值), run(w, ...args)以套件物件w執行並回傳可比較之結果(可為Promise)
 */


//多邊形
let OPEN = [[0, 0], [10, 0], [10, 10], [0, 10]] //未閉合
let CLOSED = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
let OPEN2 = [[5, 5], [15, 5], [15, 15], [5, 15]]
let OPENZ = [[0, 0, 1], [0, 10, 2], [10, 10, 3], [10, 0, 4]]
let cl = (v) => structuredClone(v)

//散點
let PS = [{ x: 243, y: 206, z: 95 }, { x: 233, y: 225, z: 146 }, { x: 21, y: 325, z: 22 }, { x: 953, y: 28, z: 223 }, { x: 1092, y: 290, z: 39 }, { x: 744, y: 200, z: 191 }, { x: 174, y: 3, z: 22 }, { x: 537, y: 368, z: 249 }]
let PSA = [[24.325, 120.786, 0], [23.944, 120.968, 10], [24.884, 121.234, 20], [24.579, 121.345, 80], [24.664, 121.761, 40], [23.803, 121.397, 30], [23.727, 120.772, 0], [23.539, 120.975, 0], [23.612, 121.434, 0], [23.193, 120.355, 22], [23.456, 120.890, 42], [23.280, 120.551, 25], [23.162, 121.247, 5]]
let CLIP = [[[24.0, 120.5], [24.0, 121.5], [23.4, 121.5], [23.4, 120.5]]]

//GeoJSON
let ft = (name, geometry) => ({ type: 'Feature', properties: { name }, geometry })
let FC = {
    type: 'FeatureCollection',
    features: [
        ft('pt', { type: 'Point', coordinates: [1, 2] }),
        ft('ls', { type: 'LineString', coordinates: [[1, 2], [3, 4]] }),
        ft('pg', { type: 'Polygon', coordinates: [OPEN] }),
        ft('mpg', { type: 'MultiPolygon', coordinates: [[OPEN], [OPEN2]] }),
        ft('pgz', { type: 'Polygon', coordinates: [OPENZ] }),
    ],
}
let FCA = { type: 'FeatureCollection', features: [ft('a', { type: 'Polygon', coordinates: [CLOSED] }), ft('b', { type: 'MultiPolygon', coordinates: [[CLOSED]] })] }

//三維網格(四面體)與切面
let MESH = { positions: [0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4], indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3] }
let PLANE = { origin: [0, 0, 1], normal: [0, 0, 1] }


//一個多邊形參數之函數, 以各種深度與未閉合之環呼叫
let polyShapes = [
    ['open ring', () => [cl(OPEN)]],
    ['open rings', () => [[cl(OPEN), cl(OPEN2)]]],
    ['open multi', () => [[[cl(OPEN)], [cl(OPEN2)]]]],
    ['closed ring', () => [cl(CLOSED)]],
]
let one = (fn, ...rest) => polyShapes.map(([s, args]) => ({ name: `${fn} ${s}`, fn, args: () => [...args(), ...rest.map(cl)], run: (w, ...a) => w[fn](...a) }))

//兩個多邊形參數之函數, 另含第2個為空陣列者(只整理第1個)
let two = (fn) => [
    { name: `${fn} open`, fn, args: () => [[[cl(OPEN)]], [[cl(OPEN2)]]], run: (w, a, b) => w[fn](a, b) },
    { name: `${fn} open with empty pgs2`, fn, args: () => [[cl(OPEN)], []], run: (w, a, b) => w[fn](a, b) },
    { name: `${fn} open ringStrings`, fn, args: () => [[cl(OPEN)], [cl(OPEN2)], { supposeType: 'ringStrings' }], run: (w, a, b, o) => w[fn](a, b, o) },
]

//newOf, 建立build*之物件
let newOf = (w, name) => {
    let BD = w[name]
    return new BD()
}


let cases = [

    //多邊形
    ...['fixCloseMultiPolygon', 'fixClosePolygon', 'flattenMultiPolygon', 'fixGeometryMultiPolygon', 'getAreaMultiPolygon', 'getAreaMultiPolygonSm', 'getAreaPolygon', 'getCenterOfMassMultiPolygon', 'getCentroidMultiPolygon', 'simplifyMultiPolygon', 'splineMultiPolygon', 'toMultiPolygon', 'toPolygon', 'toMultiPoint', 'getBox', 'getBoxPolygon', 'getPointDepth'].flatMap((fn) => one(fn)),
    ...one('bufferMultiPolygon', 0.1),
    ...['clipMultiPolygon', 'intersectMultiPolygon', 'unionMultiPolygon', 'clipPolygon', 'intersectPolygon', 'unionPolygon'].flatMap(two),
    { name: 'getAreaRingString', fn: 'getAreaRingString', args: () => [cl(OPEN)], run: (w, a) => w.getAreaRingString(a) },
    { name: 'distilMultiPolygon', fn: 'distilMultiPolygon', args: () => [{ type: 'Feature', geometry: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', coordinates: [cl(OPEN)] }] } }], run: (w, a) => w.distilMultiPolygon(a) },
    ...['invCoordMultiPolygon', 'invCoordMultiPolyline', 'invCoordMultiPolygonOrMultiPolyline'].map((fn) => ({ name: fn, fn, args: () => [[[cl(OPEN)]]], run: (w, a) => w[fn](a) })),
    ...['invCoordPolygon', 'invCoordPolyline', 'invCoordPolygonOrPolyline'].map((fn) => ({ name: fn, fn, args: () => [[cl(OPEN)]], run: (w, a) => w[fn](a) })),

    //點位查詢
    { name: 'isPointInPolygons open', fn: 'isPointInPolygons', args: () => [[1, 1], [cl(OPEN)]], run: (w, p, a) => w.isPointInPolygons(p, a) },
    { name: 'findPointInKpPolygons open', fn: 'findPointInKpPolygons', args: () => [{ x: 1, y: 1 }, { a: [cl(OPEN2)], b: [cl(OPEN)] }], run: (w, p, kp) => w.findPointInKpPolygons(p, kp) },
    { name: 'findPointInKpBoxPolygons open', fn: 'findPointInKpBoxPolygons', args: () => [[1, 1], { b: { box: { xmin: 0, ymin: 0, xmax: 10, ymax: 10 }, pgs: [cl(OPEN)] } }], run: (w, p, kp) => w.findPointInKpBoxPolygons(p, kp) },
    { name: 'findPointInKpFeature', fn: 'findPointInKpFeature', args: () => [[1, 1], { a: cl(FCA.features[0]) }], run: (w, p, kp) => w.findPointInKpFeature(p, kp) },
    {
        name: 'buildFindPointInKpBoxPolygons open',
        fn: 'buildFindPointInKpBoxPolygons',
        args: () => [[1, 1], [cl(OPEN)]],
        run: async (w, p, a) => {
            let bd = newOf(w, 'buildFindPointInKpBoxPolygons')
            await bd.add('a', a)
            return bd.getPoint(p)
        },
    },
    {
        name: 'buildFindPointInKpPolygons open',
        fn: 'buildFindPointInKpPolygons',
        args: () => [[1, 1], { a: [cl(OPEN)] }],
        run: async (w, p, kp) => {
            let bd = newOf(w, 'buildFindPointInKpPolygons')
            await bd.init(kp)
            return bd.getPoint(p)
        },
    },
    {
        name: 'buildFindPointInGeojson',
        fn: 'buildFindPointInGeojson',
        args: () => [[1, 1], cl(FCA), { keysPick: ['properties.name'] }],
        run: async (w, p, gj, o) => {
            let bd = newOf(w, 'buildFindPointInGeojson')
            await bd.init(gj, o)
            return bd.getPoint(p)
        },
    },
    { name: 'ptXYtoObj', fn: 'ptXYtoObj', args: () => [{ a: 1, b: '2' }, { keyX: 'a', keyY: 'b' }], run: (w, p, o) => w.ptXYtoObj(p, o) },

    //GeoJSON
    { name: 'splitAndProcGeoJSON', fn: 'splitAndProcGeoJSON', args: () => [cl(FC)], run: (w, a) => w.splitAndProcGeoJSON(a) },
    { name: 'geojsonToMultiPolygon', fn: 'geojsonToMultiPolygon', args: () => [cl(FC), { nonAreal: 'skip' }], run: (w, a, o) => w.geojsonToMultiPolygon(a, o) },
    { name: 'getBoxFromGeojson', fn: 'getBoxFromGeojson', args: () => [cl(FCA)], run: (w, a) => w.getBoxFromGeojson(a) },
    { name: 'getKpFeatureFromGeojson', fn: 'getKpFeatureFromGeojson', args: () => [cl(FCA), { keysPick: ['properties.name'] }], run: (w, a, o) => w.getKpFeatureFromGeojson(a, o) },

    //內插、三角網、等值線
    { name: 'interp1', fn: 'interp1', args: () => [cl(PS), [100, 300]], run: (w, a, b) => w.interp1(a, b) },
    { name: 'interp1 duplicate x', fn: 'interp1', args: () => [[{ x: 0, y: 1 }, { x: 2, y: 3 }, { x: 2, y: 4 }], [1, 2]], run: (w, a, b) => w.interp1(a, b) },
    ...['naturalNeighbor', 'kriging'].map((method) => ({ name: `interp2 ${method}`, fn: 'interp2', args: () => [cl(PS), [{ x: 243, y: 207 }], { method }], run: (w, a, b, o) => w.interp2(a, b, o) })),
    { name: 'interp2NaturalNeighbor', fn: 'interp2NaturalNeighbor', args: () => [cl(PS), { x: 243, y: 207 }], run: (w, a, b) => w.interp2NaturalNeighbor(a, b) },
    ...['friedrich', 'invall'].map((method) => ({ name: `interp2Kriging ${method}`, fn: 'interp2Kriging', args: () => [cl(PS), [{ x: 243, y: 207 }], { method }], run: (w, a, b, o) => w.interp2Kriging(a, b, o) })),
    { name: 'interp2Normalize', fn: 'interp2Normalize', args: () => [cl(PS)], run: (w, a) => w.interp2Normalize(a).ps },
    { name: 'interp2Grid', fn: 'interp2Grid', args: () => [cl(PS), { returnGrid: false }], run: (w, a, o) => w.interp2Grid(a, 0, 1200, 400, 0, 400, 200, o) },
    { name: 'interp2Raster', fn: 'interp2Raster', args: () => [cl(PS), { dx: 400, dy: 200 }], run: (w, a, o) => w.interp2Raster(a, o) },
    { name: 'aggregatePoints', fn: 'aggregatePoints', args: () => [cl(PS), { modePick: 'max' }], run: (w, a, o) => w.aggregatePoints(a, 0, 100, 0, 100, o) },
    { name: 'calcDelaunay', fn: 'calcDelaunay', args: () => [cl(PS)], run: (w, a) => w.calcDelaunay(a) },
    { name: 'calcVoronoi', fn: 'calcVoronoi', args: () => [cl(PS), { box: { xb0: 0, yb0: 0, xb1: 1200, yb1: 400 } }], run: (w, a, o) => w.calcVoronoi(a, o) },
    ...['containInner', 'clipInner', 'clipOuter'].map((k) => ({ name: `calcContours ${k} open`, fn: 'calcContours', args: () => [cl(PSA), { [k]: cl(CLIP), thresholds: [40, 0, 20, 80], returnGeojson: true, inverseCoordinate: true }], run: (w, a, o) => w.calcContours(a, o) })),

    //其他
    ...['ptsXtoArr', 'ptsXYtoArr', 'ptsXYZtoArr', 'ptsXYZVtoArr'].map((fn) => ({ name: fn, fn, args: () => [[[1, 2, 3, 4], { x: 1, y: 2, z: 3, v: 4 }]], run: (w, a) => w[fn](a) })),
    { name: 'normalizeArray', fn: 'normalizeArray', args: () => [[{ a: 1, b: 2 }, { a: 3, b: 5 }], ['a', 'b']], run: (w, a, ks) => JSON.stringify(w.normalizeArray(a, ks)) },
    { name: 'convertCoordinate', fn: 'convertCoordinate', args: () => [[121, 24]], run: (w, a) => w.convertCoordinate('WGS84', 'TWD97TM2', a) },
    { name: 'calcMeshSection', fn: 'calcMeshSection', args: () => [cl(MESH), cl(PLANE), { tolMerge: [0.001, 0.001, 0.001] }], run: (w, m, p, o) => w.calcMeshSection(m, p, o) },
    {
        name: 'buildCalcMeshSection',
        fn: 'buildCalcMeshSection',
        args: () => [cl(MESH), cl(PLANE)],
        run: (w, m, p) => {
            let bd = newOf(w, 'buildCalcMeshSection')
            bd.init(m)
            return bd.getSection(p)
        },
    },

]


//deepFreeze, 深層凍結(陣列與一般物件)
function deepFreeze(v) {
    if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) {
        Object.freeze(v)
        for (let k of Object.keys(v)) {
            deepFreeze(v[k])
        }
    }
    return v
}


//須以檔案、位元組或模組為輸入而不適用凍結者, 各附理由
let excluded = {
    buildFindPointInTiff: '輸入為位元組, 有元素之型別陣列不能凍結; 不改寫輸入由unit-writeTiff之讀寫案涵蓋',
    writeTiff: '寫出檔案, 另見本測試檔之grds一案',
    importTurf: '不是函數, 為載入turf之模組',
}


export { cases, excluded, deepFreeze }
