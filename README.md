# w-gis
A tool for geotech analysis.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-gis.svg?style=flat)](https://npmjs.org/package/w-gis) 
[![license](https://img.shields.io/npm/l/w-gis.svg?style=flat)](https://npmjs.org/package/w-gis) 
[![npm download](https://img.shields.io/npm/dt/w-gis.svg)](https://npmjs.org/package/w-gis) 
[![npm download](https://img.shields.io/npm/dm/w-gis.svg)](https://npmjs.org/package/w-gis) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-gis.svg)](https://www.jsdelivr.com/package/npm/w-gis)

## 定位
地理空間運算函數集:座標轉換、等值線、內插與多邊形運算

## 何時用 / 不適用
- 適用:臺灣常用座標互轉:WGS84、TWD97、TWD67 經緯度,TWD97／TWD67 二度分帶(121 帶;119 帶原始碼註明待驗證),虎子山 UTM 六度分帶(代號 `UTMTM6`,非 WGS84 之 UTM)
- 適用:由散點做內插(自然鄰點、克利金)、三角網、Voronoi 與等值線
- 適用:多邊形之裁切、聯集、交集、緩衝、面積與點位所在區域判斷
- 適用:由 GeoTIFF 查值或寫出 GeoTIFF
- 適用:三維三角網格被平面切割之切面形狀(剖面),只做計算、不含繪圖
- 不適用:網頁地圖顯示請用 `w-leaflet-vue` 或 `w-maplibregl-vue`
- 不適用:土壤分類、CPT 與液化分析請用 `w-geo`
- 不適用:三維克利金內插請用 `w-kriging`(僅限 Windows)

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| aggregatePoints | ops, xmin, dx, ymin, dy, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.modePick] | 依照規則網格提取點數據 |
| bufferMultiPolygon | pgs, w, [opt], [opt.supposeType], [opt.units] | 針對MultiPolygon進行Buffer處理 |
| buildCalcMeshSection |  | 建立可重複計算同一三維三角網格切面之函數物件，結果與calcMeshSection相同，同一網格須切很多次(例如拖曳切面)時使用，各函數皆為同步 |
| buildFindPointInGeojson |  | 判斷點陣列[x,y]或點物件{x,y}是否位於某一特徵(Feature)內之字典物件，若有則回傳該特徵之鍵名，若無則回傳def值 |
| buildFindPointInKpBoxPolygons |  | 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形與其邊界內之字典物件，若有則回傳該特徵之鍵名，若無則回傳def值 |
| buildFindPointInKpPolygons |  | 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形內之字典物件，若有則回傳該多邊形之鍵名，若無則回傳def值 |
| buildFindPointInTiff |  | 查詢點陣列[x,y]或點物件{x,y}於指定Tiff點陣圖內數值，若無則回傳def值 |
| calcContours | points, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.containInner], [opt.clipInner], [opt.clipOuter], [opt.thresholds], [opt.withStyle], [opt.kpGradientColor], [opt.funGetFillColor], [opt.fillOpacity], [opt.lineColor], [opt.funGetLineColor], [opt.lineOpacity], [opt.lineWidth], [opt.returnGeojson], [opt.inverseCoordinate] | 不規則點基於三角化網格計算等值線圖 |
| calcDelaunay | points, [opt], [opt.keyX], [opt.keyY], [opt.withFinder], [opt.withInst] | 計算Delaunay三角網格 |
| calcMeshSection | mesh, mesh.positions, [mesh.indices], plane, plane.origin, plane.normal, [plane.u], [opt], [opt.tolPlane], [opt.tolMerge], [opt.tolSimplify] | 計算三維三角網格被平面切割之切面，回傳切面之多邊形與不封閉處之折線，為同步函數 |
| calcVoronoi | points, [opt], [opt.keyX], [opt.keyY], [opt.scaleBox], [opt.box], [opt.withFinder], [opt.withInst] | 計算Voronoi多邊形網格 |
| clipMultiPolygon | pgs1, pgs2, [opt], [opt.supposeType] | 針對MultiPolygon進行差集(clip)處理，代表pgs1減去pgs2 |
| clipPolygon | pgs1, pgs2, [opt], [opt.epsilon] | 針對Polygon進行差集(clip)處理，代表pgs1減去pgs2 |
| convertCoordinate | cdFrom, cdTo, ps | 座標轉換 |
| distilMultiPolygon | r | 萃取為MultiPolygon座標陣列 |
| findPointInKpBoxPolygons | p, kpPgs, [opt], [opt.keyX], [opt.keyY], [opt.toTurfMultiPolygon], [opt.supposeType], [opt.def] | 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形與範圍之字典物件，若有則回傳該物件之鍵名，若無則回傳def值 |
| findPointInKpFeature | p, kpFt, [opt], [opt.keyX], [opt.keyY], [opt.def] | 判斷點陣列[x,y]或點物件{x,y}是否位於某一特徵(Feature)內之字典物件，若有則回傳該特徵之鍵名，若無則回傳def值 |
| findPointInKpPolygons | p, kpPgs, [opt], [opt.keyX], [opt.keyY], [opt.supposeType], [opt.toTurfMultiPolygon], [opt.def] | 判斷點陣列[x,y]或點物件{x,y}是否位於某一多邊形內之字典物件，若有則回傳該物件之鍵名，若無則回傳def值 |
| fixCloseMultiPolygon | pgs, [opt], [opt.supposeType] | 修復MultiPolygon內各RingString為閉合 |
| fixClosePolygon | pgs, [opt] | 修復Polygon內各RingString為閉合 |
| fixGeometryMultiPolygon | pgs, [opt], [opt.supposeType], [opt.w], [opt.units] | 針對MultiPolygon基於buffer技術進行修復交疊處理 |
| flattenMultiPolygon | pgs, [opt], [opt.supposeType], [opt.epsilon] | 針對MultiPolygon進行扁平化處理，適配GeoJSON規範要求 |
| geojsonToMultiPolygon | geojson, [opt], [opt.nonAreal], [opt.debug], [opt.funLog] | 依GeoJSON之type(而非座標深度)轉換成MultiPolygon，Polygon之第1環為外環、其後為內環(洞)，內環保留為洞 |
| getAreaMultiPolygon | pgs, [opt], [opt.supposeType] | 計算MultiPolygon面積 |
| getAreaMultiPolygonSm | pgs, [opt], [opt.supposeType] | 計算MultiPolygon面積，輸入各點為經緯度座標，輸出為平方公尺面積 |
| getAreaPolygon | pg, [opt] | 計算Polygon面積 |
| getAreaRingString | rs, [opt], [opt.useAbs] | 計算RingString面積 |
| getBox | fts | 計算點、線、面陣列之外接矩形範圍 |
| getBoxFromGeojson | geojson, [opt], [opt.toTurfMultiPolygon] | 計算Geojson的點、線、面陣列之外接矩形範圍 |
| getBoxPolygon | fts | 計算點、線、面陣列之外接矩形並轉出polygon陣列 |
| getCenterOfMassMultiPolygon | pgs, [opt], [opt.supposeType] | 計算MultiPolygon質心座標 |
| getCentroidMultiPolygon | pgs, [opt], [opt.supposeType] | 計算MultiPolygon形心座標 |
| getKpFeatureFromGeojson | geojson, [opt], [opt.keyFeatures], [opt.keysPick], [opt.sepKeysPick], [opt.def] | 由geojson內features提取指定key做鍵之字典物件 |
| getPointDepth | p | 計算數據內點物件深度 |
| interp1 | psSrc, psTar, [opt], [opt.method], [opt.keyX], [opt.keyY], [opt.xMin], [opt.xMax], [opt.useSync] | 針對不規則一維數據進行指定內插點數值 |
| interp2 | psSrc, psTar, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.scale], [opt.method], [opt.model], [opt.ls], [opt.noise], [opt.sigma2], [opt.alpha], [opt.limitInsideHull], [opt.funInterpFragment], [opt.funInterpFragments], [opt.funInterpError], [opt.useSync] | 針對不規則二維數據進行指定內插點數值 |
| interp2Grid | pts, xmin, xmax, dx, ymin, ymax, dy, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.funValid], [opt.funKriging], [opt.scale], [opt.method], [opt.model], [opt.sigma2], [opt.alpha], [opt.ls], [opt.noise], [opt.variogram_model], [opt.nlags], [opt.funAdjust], [opt.returnGrid], [opt.inverseKeyY] | 不規則點內插至規則網格 |
| interp2Kriging | psSrc, psTar, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.scale], [opt.method], [opt.model], [opt.sigma2], [opt.alpha], [opt.ls], [opt.noise], [opt.returnWithVariogram] | 克利金法(Kriging)內外插點數值 |
| interp2NaturalNeighbor | psSrc, psTar, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.scale], [opt.limitInsideHull], [opt.funInterpFragment], [opt.funInterpFragments], [opt.funInterpError] | 自然鄰點內插法(Natural Neighbor Interpolation, Sibson)內插點數值 |
| interp2Normalize | ps, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.keyInd], [opt.scale] | 內插用正規化數據 |
| interp2Raster | ops, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.modePick], [opt.dx], [opt.dy], [opt.dxAgr], [opt.dyAgr], [opt.funValid], [opt.funKriging], [opt.funAdjust], [opt.scale], [opt.method], [opt.model], [opt.sigma2], [opt.alpha], [opt.ls], [opt.noise], [opt.variogram_model], [opt.nlags] | 不規則點資料先聚合再內插至規則網格 |
| intersectMultiPolygon | pgs1, pgs2, [opt], [opt.supposeType] | 針對MultiPolygon進行交集(intersect)處理 |
| intersectPolygon | pgs1, pgs2, [opt], [opt.epsilon] | 針對Polygon進行交集(intersect)處理 |
| invCoordMultiPolygon | pgs | 針對MultiPolygon進行(x,y)座標交換 |
| invCoordMultiPolygonOrMultiPolyline | pgs | 針對MultiPolygon進行(x,y)座標交換，因為turf的point是先經再緯，於GeoJSON也是，但跟leaflet相反，故需交換座標 |
| invCoordMultiPolyline | pgs | 針對MultiPolyline進行(x,y)座標交換 |
| invCoordPolygon | pg | 針對Polygon進行(x,y)座標交換，主要因為turf的point是先經再緯，於GeoJSON也是，但跟leaflet相反，故需交換座標 |
| invCoordPolygonOrPolyline | pg | 針對Polygon進行(x,y)座標交換，主要因為turf的point是先經再緯，於GeoJSON也是，但跟leaflet相反，故需交換座標 |
| invCoordPolyline | pg | 針對Polyline進行(x,y)座標交換，主要因為turf的point是先經再緯，於GeoJSON也是，但跟leaflet相反，故需交換座標 |
| isPointInPolygons | p, pgs, [opt], [opt.keyX], [opt.keyY], [opt.supposeType], [opt.toTurfMultiPolygon] | 判斷點陣列[x,y]或點物件{x,y}是否位於多邊形陣列內 |
| normalizeArray | arr, [keys] | 針對一維或二維陣列正規化 |
| ptsXtoArr | ps, [opt], [opt.keyX], [opt.keyInd], [opt.returnObjArray] | 提取點陣列內之點[0]或{x}或指定鍵值成為點{x}物件陣列 |
| ptsXYtoArr | ps, [opt], [opt.keyX], [opt.keyY], [opt.keyInd], [opt.returnObjArray] | 提取點陣列內之點[0,1]或{x,y}或指定鍵值成為點{x,y}物件陣列 |
| ptsXYZtoArr | ps, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.keyInd], [opt.returnObjArray] | 提取點陣列內之點[0,1,2]或{x,y,z}或指定鍵值成為點{x,y,z}物件陣列 |
| ptsXYZVtoArr | ps, [opt], [opt.keyX], [opt.keyY], [opt.keyZ], [opt.keyV], [opt.keyInd], [opt.returnObjArray] | 提取點陣列內之點[0,1,2,3]或{x,y,z,v}或指定鍵值成為點{x,y,z,v}物件陣列 |
| ptXYtoObj | p, [opt], [opt.keyX], [opt.keyY] | 提取點陣列[x,y]或點物件{x,y}為點物件{x,y} |
| simplifyMultiPolygon | pgs, [opt], [opt.supposeType], [opt.tolerance], [opt.highQuality] | 針對MultiPolygon進行Simplify處理 |
| splineMultiPolygon | pgs, [opt], [opt.supposeType], [opt.resolution], [opt.sharpness] | 針對MultiPolygon進行BezierSpline處理 |
| splitAndProcGeoJSON | geoIn, [opt] | 將任意 GeoJSON 資料拆分為依幾何類型分類的多個 FeatureCollection， |
| toMultiPoint | v | 轉換點陣列成為MultiPoint |
| toMultiPolygon | v, [opt], [opt.supposeType] | 轉換RingString、polygon、MultiPolygon成為MultiPolygon |
| toPolygon | v | 轉換RingString、polygon、MultiPolygon成為Polygon |
| unionMultiPolygon | pgs1, pgs2, [opt], [opt.supposeType] | 針對MultiPolygon進行聯集(union)處理 |
| unionPolygon | pgs1, pgs2, [opt], [opt.epsilon] | 針對Polygon進行聯集(union)處理 |
| writeTiff | xmin, xmax, xnum, dx, ymin, ymax, ynum, dy, grds, fpOut, [opt], [opt.typeModel], [opt.typeGeoKey] | 將規則網格數據寫出為GeoTIFF檔案, 僅限Node.js使用 |

<!-- wpt:api:end -->

## Statement

This project is forked and adapted from the following open-source project:

- Forked from [kriging.js](https://github.com/oeo4b/kriging.js) by oeo4b

The original project is licensed under the MIT License, and this project is also distributed under the MIT License.

Special thanks to the original author for their valuable contribution, which made this project possible. 🙏

## Notes

### Interpolation range of `interp2NaturalNeighbor` (also `interp2` with `method: 'naturalNeighbor'`)
- Inside the convex hull of the source points the weights are Sibson's natural neighbor coordinates (unclipped Voronoi cells), computed with the Liang & Hale (2010) algorithm on a Delaunay triangulation built once (delaunator) and checked with robust predicates (robust-predicates). The internal coordinates are an exact (non-rounding) power-of-two scaling and, only when the subtraction is exact, a translation of the input coordinates, so the triangulation and the weights are those of the input coordinates themselves.
- Each point is checked (finite weights, a single closed cavity boundary, no negative areas beyond 1e-12 of the total, local-coordinate deviation |Σ w_i (p_i − x)| at most 1e-12 of the local scale Σ w_i |p_i − x|, and a condition estimate 8·ε·Σ(circumradius² of the conflict triangles)/area at most 1e-12). If the floating-point areas fail (for example when the query point lies between two very close source points, or the source points form an extremely thin strip), the point is recomputed with exact rational (BigInt) arithmetic (`method: 'sibsonExact'`). A point that still fails (or that needs the exact path in an environment without BigInt) returns `z: null` and is reported through `opt.funInterpError({ indTar, x, y, reason })`; without that callback a single `console.warn` gives the number of points and the reason codes only.
- On a hull edge, or outside the hull with a (Euclidean) distance to the hull of at most 1e-9 of the side of the normalized square, the two endpoints of the nearest hull edge are interpolated linearly (`method: 'hullEdge'`; 1.1.27 measured the tolerance against each edge's supporting line, which accepted points far beyond very acute hull corners); this is the limit of the Sibson weights on the hull edge, so values are continuous across the hull. This does not depend on `opt.limitInsideHull`.
- `opt.limitInsideHull` (boolean, default `true`): query points farther outside the hull return `z: null`, and `funInterpFragment` / `funInterpFragments` are not called for them. With `false` they are projected onto the nearest hull edge and the two endpoints of that edge are interpolated linearly (`method: 'projection'`, an extrapolation that depends only on that edge; the normalized square no longer limits anything). Any value other than `true` / `false` is treated as not given (default `true`).
- With fewer than 3 distinct source points, or all source points collinear (hull width at most 1e-9 of the square's side), every query point returns `z: null` by default, except a query point that coincides with a source point; with `opt.limitInsideHull: false` the values are interpolated linearly along the line of the source points (`method: 'line'`).
- A query point equal to a source point gets that point's `z` (weight 1, `method: 'vertex'`) and the callbacks are called; duplicate query points are each computed and each calls the callbacks; among duplicate source points the last one is used. The `ps` passed to `funInterpFragments` lists only the source points with a weight greater than 0; for the linear methods `area` equals `areaRatio` and `areaTotal` is 1.
- `interp2Kriging` (and `interp2` with `method: 'kriging'`) is not limited by the hull; points outside are extrapolated by kriging.

## Example
To view some examples for more understanding, visit examples:
> **convertCoordinate:** [ex-convertCoordinate.html](https://yuda-lyu.github.io/w-gis/examples/ex-convertCoordinate.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-convertCoordinate.html)]

> **getCentroidMultiPolygon:** [ex-getCentroidMultiPolygon.html](https://yuda-lyu.github.io/w-gis/examples/ex-getCentroidMultiPolygon.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-getCentroidMultiPolygon.html)]

> **getCenterOfMassMultiPolygon:** [ex-getCenterOfMassMultiPolygon.html](https://yuda-lyu.github.io/w-gis/examples/ex-getCenterOfMassMultiPolygon.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-getCenterOfMassMultiPolygon.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-gis
```

> **Note:** In Node.js ES modules, import the main entry with the default import, e.g. `import gis from 'w-gis'`; named imports from the main entry (a UMD bundle) are not supported. Functions can also be imported one by one, e.g. `import calcContours from 'w-gis/src/calcContours.mjs'`.

### In a browser(UMD module):

Add script for w-gis.
```alias
<script src="https://yuda-lyu.github.io/w-gis/dist/w-gis.umd.js"></script>

```

## 用法
範例取自 `g_convertCoordinate.mjs`、`g_interp2.mjs` 之同類呼叫(精簡)。
```alias
import wg from 'w-gis'

//經緯度(WGS84)轉TWD97二度分帶座標
console.log(wg.convertCoordinate('WGS84', 'TWD97TM2', [121, 24]))
// => [ 250000, 2655023.124957118 ]

//由散點內插指定位置之值
let ps = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 10 }, { x: 10, y: 10, z: 20 }, { x: 0, y: 10, z: 10 }]
console.log(await wg.interp2(ps, { x: 5, y: 5 }))
// => { x: 5, y: 5, z: 10 }
```

三維網格之切面(晚於 1.1.82),範例取自 `g_calcMeshSection.mjs`、`g_buildCalcMeshSection.mjs`(精簡)。
```alias
//長方體(4×3×2)之頂點與三角形
let mesh = {
    positions: [0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 3, 0, 0, 0, 2, 4, 0, 2, 4, 3, 2, 0, 3, 2],
    indices: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7],
}

//切一次, polygons為[[外環,內環,...],...], 座標為平面座標[u,v], 三維位置為origin + u × axes.u + v × axes.v
let r = wg.calcMeshSection(mesh, { origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
console.log(JSON.stringify(r))
// => {"polygons":[[[[0,0],[4,0],[4,3],[0,3],[0,0]]]],"openLines":[],"repeated":false,"axes":{"u":[1,0,0],"v":[0,1,0],"n":[0,0,1]}}

//同一網格切很多次(例如拖曳切面), 各函數皆為同步, 結果與calcMeshSection相同
let bd = new wg.buildCalcMeshSection()
bd.init(mesh)
console.log(JSON.stringify(bd.getSection({ origin: [1, 0, 0], normal: [1, 0, 0] }, { tolSimplify: 0.001 }).polygons))
// => [[[[0,0],[3,0],[3,2],[0,2],[0,0]]]]
```

`polygons` 內之塊可能重疊(網格含互相穿插之實體時),計算總面積前須先取聯集(例如 `unionMultiPolygon`);網格不封閉時不補面,不封閉處列於 `openLines`。

`repeated` 為 `true` 時,網格有重複或缺少之面且因此無法確定填滿之範圍,切面可能缺塊或多填;不影響填滿之重複面(例如同一面正反各多一份)不列入。預設之容許值由網格範圍盒之最大邊長決定,可辨識之最小厚度約為其 2e-5 倍;各項限制詳見 `calcMeshSection` 之說明。

輸入之注意事項:
- `mesh` 須為一般物件(類別之實例無效)。three.js 之 `geometry` 不可直接給,須取出陣列:`{ positions: geometry.attributes.position.array, indices: geometry.index ? geometry.index.array : null }`,`indices` 為 `null` 或不給時每三個頂點為一個三角形。
- `indices` 之型別陣列只收 `Uint16Array`、`Uint32Array`,`Uint8Array` 須先轉型,例如 `Uint16Array.from(arr)`。
- 切面座標、`tolPlane`、`tolMerge`、`tolSimplify` 之單位即輸入網格之長度單位。
- 未給 `plane.u` 時以 +z 為上:水平軸取水平方向且使 v 朝上,法向為鉛直時取 +x。
- `plane` 之 `origin`、`normal`、`u` 與 `tolMerge` 之三軸亦可為型別陣列,各數值亦可為有效數字之字串。
- `tolMerge` 於切面上以三軸容許值投影至 u、v 兩軸後之和判定:兩軸未皆與座標軸平行時,亦可能合併某軸之差超過其容許值之點(三軸相同者至多約 2.4 倍,三軸懸殊者可達較大者之量級)。
- `tolSimplify` 減點後,環與環之相交、包含關係有增減者用未減點之環;只相接於頂點或沿邊相接而未穿過者不算相交。

### 共通選項
API 一覽有 `opt` 之函數,以及 `build*` 所建物件之 `init`、`add`、`getPoint`、`getSection`,`calcDelaunay` 與 `calcVoronoi` 回傳之 `funFindIn`,其 `opt` 另收下列兩個選項,各函數之說明不逐一列出(`fixClosePolygon`、`getAreaPolygon` 沒有任何選項):
- `opt.debug`:布林值,預設 `false`。為 `true` 時,選項之值無效而改用預設者,以及給了而不生效之選項,各輸出一則警告。警告只含函數名、選項名與應有之種類,不含傳入之值;同一函數之同一選項,每個行程只警告一次。
- `opt.funLog`:警告之出口函數 `(msg, { fn, reason, key }) => {}`,只於 `opt.debug` 為 `true` 時使用,未給者以 `console.warn` 輸出。

### 各函數之注意事項
- `interp2Grid`:座標相同之點以最後一筆為準,沒有 `modePick` 選項;須取最大或最小者用 `interp2Raster`,其 `opt.modePick` 可選 `'min'`、`'max'`。
- `interp2Grid`、`interp2Raster` 之 `opt.funAdjust(x, y, z)`:回傳值即為該格點之值,`null` 代表無值。
- `interp2` 之 `method` 為內插方法(`'naturalNeighbor'`、`'kriging'`),與 `interp2Kriging` 之 `method`(引擎名稱 `'friedrich'`、`'invall'`)不同;`interp2` 不收 `returnWithVariogram`,須取得半變異圖或選用引擎者直接呼叫 `interp2Kriging`。
- `interp2Kriging` 以 `method: 'invall'` 計算時至少須 2 個有效點,不足者回傳 `{ err }`;`'friedrich'` 只有 1 個有效點時,各內插點皆為該點之值。
- `calcContours` 之 `opt.inverseCoordinate` 只作用於 `opt.returnGeojson` 為 `true` 時之 GeoJSON 輸出。回傳等值區物件陣列時,`latLngs`、`center` 等座標一律與輸入同序。
- `calcContours` 之 `opt.containInner`、`opt.clipInner`、`opt.clipOuter`:空陣列 `[]` 視為未給,其他陣列一律檢核,含空環(例如 `[[]]`)或非有效數字者回傳 `{ err }`。
- 點同時位於多個區域(重疊或共用邊界)時,`buildFindPointInKpBoxPolygons` 回傳先以 `add` 加入者;以物件給予區域之 `findPointInKpBoxPolygons`、`findPointInKpPolygons`、`findPointInKpFeature`、`buildFindPointInKpPolygons`,以及 `buildFindPointInGeojson`,依物件鍵之次序:整數字串之鍵(例如 `'2'`、`'10'`)由小到大在前,其餘依加入次序。須自訂優先次序者用 `buildFindPointInKpBoxPolygons`。
- `writeTiff` 之 `fpOut` 為相對路徑時,以呼叫當時之工作目錄解析。
- `clipPolygon`、`intersectPolygon`、`unionPolygon`、`flattenMultiPolygon` 之 `opt.epsilon` 為與座標同單位之絕對值。未給者依多邊形之範圍決定(範圍之 1e-12 倍,座標值遠大於範圍時依浮點數捨入誤差放大),結果不因座標之單位或尺度而異;該容許值算不出結果時自動改用其他容許值重算,有給 `opt.epsilon` 者只以該值計算一次,算不出即拋錯。
- `getBoxFromGeojson` 依 GeoJSON 之結構取座標,`properties`、`bbox` 之內容不計;各位置只取前兩個數值,高程不計。
- `splitAndProcGeoJSON` 對含高程之 Polygon 只修正各環之方向,不做多層套疊環之合併重整。
- `ptsXtoArr`、`ptsXYtoArr`、`ptsXYZtoArr`、`ptsXYZVtoArr` 於 `returnObjArray: false` 時,各點陣列之末元素為該點於輸入之原始索引,例如 `ptsXYtoArr` 為 `[x, y, ind]`;無效點略過,故索引未必連續。
- `normalizeArray(arr, keys)`:`arr` 之元素為物件時,以第 2 個參數 `keys` 給予所取之鍵名,每個鍵各回傳一個物件。

```alias
import wg from 'w-gis'

//各點陣列之末元素為原始索引, 第2點之y無效故略過
console.log(wg.ptsXYtoArr([{ x: 243, y: 206 }, { x: 233, y: 'abc' }, { x: 21, y: 325 }], { returnObjArray: false }))
// => [ [ 243, 206, 0 ], [ 21, 325, 2 ] ]
console.log(wg.ptsXtoArr([[243], [21]], { returnObjArray: false }))
// => [ [ 243, 0 ], [ 21, 1 ] ]
console.log(wg.ptsXYZtoArr([[243, 206, 95]], { returnObjArray: false }))
// => [ [ 243, 206, 95, 0 ] ]
console.log(wg.ptsXYZVtoArr([[243, 206, 95, 2.2]], { returnObjArray: false }))
// => [ [ 243, 206, 95, 2.2, 0 ] ]

//物件陣列以keys指定所取之鍵
console.log(wg.normalizeArray([{ a: 1, b: 10 }, { a: 3, b: 30 }], ['b']))
// => [ { arr: [ 0, 1 ], min: 10, max: 30, range: 20, mid: 20, avg: 20 } ]
```

## Breaking changes

### Releases after 1.1.88
- `calcContours`: an array with an empty slot given as `opt.thresholds` (such as `[2, , 6]`) is treated as not given, the same as an array with any other invalid element, and the thresholds are calculated from the data. To use the other values, remove the empty slots first, for example `thresholds.filter(() => true)`.
- `interp2Grid` / `interp2Raster`: the third parameter given to your own `opt.funKriging` also has the keys of `opt` that can not be read (a getter that throws). Reading or spreading such a key inside `funKriging` throws `invalid opt.<key>: must be a readable value`, and the call rejects. Previously the key was left out. Remove such keys from `opt`. The built-in `interp2Kriging` and `interp2NaturalNeighbor` use the default of the key, and give a warning with `opt.debug: true`.

### Releases after 1.1.87
- `calcContours`: any array with at least one element given as `opt.containInner`, `opt.clipInner` or `opt.clipOuter` is checked. `[[]]` (a single empty ring) and other single invalid elements such as `[null]` return `{ err }` with the same message as `[ring, []]`. To clip nothing, give `[]` or `null`, or leave the option out.
- `writeTiff`: a relative `fpOut` is resolved against the working directory at the moment of the call. Changing the working directory before the returned promise settles does not affect where the file is written.

### Releases after 1.1.86
- `getBoxFromGeojson` follows the structure of GeoJSON:
    - `Point` geometries are counted. Previously they were ignored: a GeoJSON with only points returned four `null`, and points beside other geometries did not enlarge the box. A single point now returns its own coordinates as the four values. To keep points out, remove them from the input.
    - Only `features`, `geometry`, `geometries` and `coordinates` are read. Previously any key named `coordinates` at any depth was counted, including the ones inside `properties`. A plain dictionary of features (such as the result of `getKpFeatureFromGeojson`) now returns four `null`; pass `{ type: 'FeatureCollection', features: Object.values(kp) }` instead.
    - Positions with elevation are accepted and the elevation is ignored. Previously `LineString` and `Polygon` with elevation threw.
- `splitAndProcGeoJSON`:
    - A JSON string that begins with a BOM, or is written in JSON5, is parsed. Previously it returned the empty result without a message. A string that can not be parsed still returns the empty result; with `{ debug: true }` as the new second parameter it also gives a warning.
    - The rings of a `Polygon` / `MultiPolygon` with elevation are now oriented (the first ring counterclockwise, the others clockwise), and the elevation is kept. Previously they were returned as given. Their nested rings are not merged into separate polygons; remove the elevation first if you need that.
- `getBoxFromGeojson`, `getKpFeatureFromGeojson` and `buildFindPointInGeojson`: a string that can not be parsed throws `invalid geojson: must be a valid JSON text` (previously the message of the JSON5 parser). Code that compares the old message must be changed.
- `getKpFeatureFromGeojson` and `buildFindPointInKpBoxPolygons` accept names that are the same as built-in members of an object, such as `constructor` or `toString`. Previously `getKpFeatureFromGeojson` renamed them (`constructor_0`) and `add` threw `name has existed`. Remove any workaround for the renamed keys.
- `buildFindPointInKpBoxPolygons`: a point that is in more than one region (overlapping regions, or a shared border) returns the name that was added first, whatever the names are, also when they are integers in text such as `'2'` and `'10'`. To give a region priority, add it earlier. The functions that take an object (`findPointInKpBoxPolygons`, `findPointInKpPolygons`, `findPointInKpFeature`, `buildFindPointInKpPolygons`), and `buildFindPointInGeojson`, follow the key order of the object: integers in text first, in ascending order, then the others in the order they were added.
- `findPointInKpFeature`, `findPointInKpPolygons`, `findPointInKpBoxPolygons`: an empty object `{}` as the dictionary returns `opt.def`. Previously it threw. `getKpFeatureFromGeojson` returns `{}` for an empty `features`, and `buildFindPointInGeojson`, `buildFindPointInKpPolygons` and `buildFindPointInKpBoxPolygons` with no region return `opt.def`. If you relied on the error to detect missing data, check for the empty object yourself. Other invalid dictionaries still throw.
- `calcDelaunay` and `calcVoronoi`: an empty array, or an array without any effective point, returns `{ err: 'points has no effective data' }`. Previously `[]` threw `no points`. Check `err` instead of catching the error. A value that is not an array still throws `no points`.
- `interp2Kriging` with `method: 'invall'` and only 1 effective point returns `{ err: "invalid psSrc: must contain at least 2 valid points when opt.method is 'invall'" }`, and `interp2Grid` / `interp2Raster` reject with this message. Previously a native `TypeError` was thrown.
- `interp2Kriging` with `method: 'friedrich'` (the default) returns `{ err: 'invalid opt.noise: must be larger because points of psSrc are duplicated or too close' }` when `opt.noise` is `0` or too small for points that are duplicated or very close. Previously a native error was thrown. `interp2`, `interp2Grid` and `interp2Raster` reject with this message. The default `noise` of `0.01` is not affected.
- `interp2Kriging` and `interp2Normalize` (also through `interp2`, `interp2Grid` and `interp2Raster`): `opt.scale` and `opt.ls` must be greater than 0 and `opt.noise` must not be negative. Other values use the default. Previously they threw, or a negative `ls` was used in the calculation.
- `clipPolygon`, `intersectPolygon`, `unionPolygon`: a result without any area is `[]`, the same as `clipMultiPolygon`, `intersectMultiPolygon` and `unionMultiPolygon`. Previously `no pgs` was thrown, such as when the polygons do not overlap. Check the length of the result instead of catching the error.
- `flattenMultiPolygon`: a polygon without any area is left out, and the result is `[]` when none has an area. Previously one such polygon made the whole call throw.
- `interp2` ignores `opt.returnWithVariogram`. Previously, with `method: 'kriging'`, it changed the result into `{ result, variogram }`. Call `interp2Kriging` for that shape.
- `interp2NaturalNeighbor` (and `interp2`): when both `funInterpFragment` and `funInterpFragments` are given and `funInterpFragment` returns a non-finite number, the point is `null`. Previously the result of `funInterpFragments` could replace it with a finite value. Return a finite number from `funInterpFragment` to get a value.
- The functions no longer add the closing point to the rings of your input. Previously a ring that was not closed got one more point in your own array. If you relied on this, use the return value of `fixCloseMultiPolygon`.
- `clipPolygon`, `intersectPolygon`, `unionPolygon`, `flattenMultiPolygon`: without `opt.epsilon` the tolerance follows the extent of the polygons instead of the absolute value `1e-12`. Very small polygons (such as an extent of 1e-6) and polygons that share edges at large coordinates no longer throw. A given `opt.epsilon` is still an absolute value; remove it if it was only a workaround for these errors.
- `clipPolygon`, `intersectPolygon`, `unionPolygon`, `flattenMultiPolygon`: when the calculation fails with the tolerance above, other tolerances are tried. Previously about 3% of the calls with adjacent polygons whose coordinates are rounded (such as 7 decimals of longitude and latitude) threw `PolyBool: Zero-length segment detected`. With a given `opt.epsilon` only that value is used, and a result with missing rings now throws `can not close all rings of the result` instead of being returned without a message.
- `clipPolygon`, `intersectPolygon`, `unionPolygon`: rings of the result that touch at one point are returned as separate rings. Previously they could be joined into one ring that passes the point twice, and the area of that ring was the difference of the two parts.
- `convertCoordinate`: an unsupported name throws an `Error` with the message `invalid cdFrom: must be a supported coordinate system` (or `cdTo`). Previously a string that contained the given name was thrown by proj4. Code that compares the old message must be changed.

### Releases after 1.1.83
- `calcContours` returns `{ err }` instead of throwing when it can not calculate: a polygon of `containInner`, `clipInner` or `clipOuter` with an empty ring or a non-effective number (the message names the option), thresholds that are all above the data, or points that form no triangle. Code that catches the error must check `err`. Errors thrown by your own `funGetFillColor` and `funGetLineColor` are still thrown.
- `calcContours`: `thresholds` may be given in any order and may repeat. Previously unsorted thresholds lost bands without a message (`[30, 0, 90, 10, 60]` gave the single band `0 - 90`) or threw. An array with a non-effective number is treated as not given.
- `calcContours`: a `kpGradientColor` that can not be interpolated uses the default colors (previously an error was thrown).

### Releases after 1.1.81
- `interp1`: a point whose computation overflows (the result is not a finite number) is now `null`. Previously `Infinity` / `-Infinity` was returned as `Number.MAX_VALUE` / `-Number.MAX_VALUE`, which looks like a valid value. It happens with `method: 'linear'` when an x difference multiplied by y, or the sum of two such products, exceeds about 1.8e308, even if the true value is finite or the target equals the x of a data point. It is not a failure: nothing is thrown or rejected, and the other points are not affected. Finite results are unchanged. Example:

  ```js
  await interp1([[0, 1e308], [10, 1e308], [20, 1]], [5, 20])
  // before: [{ x: 5, y: 1.7976931348623157e+308 }, { x: 20, y: 1 }]
  // now:    [{ x: 5, y: null }, { x: 20, y: 1 }]
  ```

### 1.1.28 to 1.1.81
- Numeric inputs are judged as *effective numbers* (a finite number or a decimal numeric string, as wsemi `isenum`). `Infinity`, `'Infinity'`, `'0x10'`, `'0b11'`, overflowing or underflowing strings and wrapper objects are now invalid (previously `Infinity` was clamped to `Number.MAX_VALUE` and `'0x10'` was read as 16); numeric strings are converted before use. This applies to `ptsXtoArr` / `ptsXYtoArr` / `ptsXYZtoArr` / `ptsXYZVtoArr` (such points are skipped, including the source and query points of `interp2Kriging`, `interp2NaturalNeighbor`, `interp2`, `calcContours`, `calcDelaunay` and `calcVoronoi`), `ptXYtoObj` and the point queries (`findPointInKp*`, `isPointInPolygons`, `buildFindPointInTiff` `getPoint`), `normalizeArray`, `interp2Normalize`, and the numeric parameters and options of `interp2Grid`, `interp2Raster`, `aggregatePoints`, `calcVoronoi`, `writeTiff`, `bufferMultiPolygon`, `fixGeometryMultiPolygon`, `simplifyMultiPolygon`, `splineMultiPolygon`, `interp2Kriging` and `interp2NaturalNeighbor`.
- `ptsXtoArr` / `ptsXYtoArr` / `ptsXYZtoArr` / `ptsXYZVtoArr` return `[]` for a non-array input (previously a string was read character by character and an object by its values), including typed arrays.
- `interp2NaturalNeighbor`: query points containing `Infinity` are skipped like other invalid points (previously `z: null` reported as `nonFiniteCoordinate`), and source points containing `Infinity` are skipped (previously every query point returned `null`).
- `interp2Kriging` returns `z: null` instead of `NaN`; `getBox` / `getBoxFromGeojson` return `null` for non-finite bounds; `buildFindPointInTiff` returns `def` for non-finite pixel values; `getAreaRingString` ignores entries that are not 2-element arrays (a string such as `'00'` is no longer a point).
- `interp2Grid` (and `interp2Raster`): cells masked by `opt.funValid` are `null` in `grds` (previously a `TypeError` was thrown). `zmin` / `zmax` ignore non-numeric cells (`null` used to count as 0) and are `null` when there is none. `dx` / `dy` must be positive and large enough to advance the coordinates (previously `0` or a negative step looped forever).
- `interp2Raster`: the default `opt.dxAgr` is now `opt.dx * 2` as documented (previously `opt.dy * 2`), so with the default `dx` / `dy` the aggregated points and the grid values change. A non-positive or invalid `dx` / `dy` / `dxAgr` / `dyAgr` uses the default. Coordinates given as numeric strings count in the grid extent; input without any valid x and y rejects with `invalid ops: must contain valid x and y coordinates`.
- `aggregatePoints`: points whose x, y or z is not an effective number are skipped (previously `null` was read as 0 and a `'-'` coordinate was still returned); `z` strings are compared as numbers; `dx` / `dy` must be positive.
- `calcDelaunay` lists all triangles (previously no more triangles than input points; 10 points of the JSDoc example give 13, not 10) and an empty list for fewer than 3 distinct points. `funFindIn(p, { returnPoint: true })` of `calcDelaunay` / `calcVoronoi` returns the nearest valid original point when some input points are invalid.
- `calcVoronoi`: coincident points and cells entirely outside the box no longer end the output. `polygons` now has one entry per valid point, in input order, so `polygons[i]` belongs to the i-th valid point (the index returned by `funFindIn`); a point without a cell (all but one of coincident points, or a cell entirely outside the box) has an empty array `[]`. An `opt.scaleBox` that is not positive uses the default (a negative value used to throw `invalid bounds`).
- `interp2Grid` / `interp2Raster`: when `funKriging` returns `{ err }` (for example no source point is valid), they reject with `funKriging returned an error` (followed by `: <err>` for the fixed messages of the built-in `interp2Kriging`) and keep the original `err` on the error's `errKriging` property (previously a native `TypeError` such as `Cannot create property 'z' on string '…'`, which put the `err` text in the message).
- `convertCoordinate` accepts only an array of exactly 2 effective numbers; `{ x, y }` objects, typed arrays and 3- or 4-element arrays are rejected.
- `calcContours`: `fillOpacity: 0`, `lineOpacity: 0` and `lineWidth: 0` are honoured and out-of-range values use the defaults; input without any valid point returns `{ err: 'points has no effective data' }` (previously a `TypeError`); errors of the clipping step are re-thrown unchanged.
- `buildFindPointInTiff` `init` reads only the range viewed by a `Uint8Array` (previously its whole underlying buffer).
- `clipPolygon`, `intersectPolygon`, `unionPolygon`, `flattenMultiPolygon`: an invalid or non-positive `opt.epsilon` uses `1e-12` (previously it was passed to polybooljs, where a non-number silently kept the value of the previous call).
- The options of every public function are read through wsemi `getOptReader`: `opt` must be a plain object (its prototype is `Object.prototype` or `null`), only its own properties are read, each key is read once, and `undefined` / `null` count as not given. A given but invalid value takes the default of that key (numeric keys accept numbers and decimal numeric strings, which are converted before use; this is unchanged). Behaviour that differs from the previous versions (every other valid input gives the same result, checked value by value):
    - An `opt` that is not a plain object (an array, a function, a string, a class instance, a `Map`, an object made by `Object.create(proto)`, a revoked Proxy) is treated as not given, so all keys take their defaults. Previously the own keys of an array, a function or a class instance, and inherited keys, were read.
    - A key whose reading throws (a throwing accessor, a Proxy whose traps throw) takes its default and the call goes on; the thrown value is never put into a message or a warning. Previously the exception left the call (`interp1` / `interp2` rejected with its `toString()`).
    - `writeTiff` reads `opt.typeModel` and `opt.typeGeoKey` strictly: a given but invalid value is still rejected with the unchanged message, `null` is now treated as not given (previously `typeModel: null` was rejected), and a non-plain-object `opt` is rejected with `invalid opt: must be a readable object` (previously an array, a class instance or a revoked Proxy was read, or threw a native error).
    - `interp2Kriging` no longer passes `opt.keyInd` and `opt.returnObjArray` on to the point conversion (previously the whole `opt` was passed, so `returnObjArray: false` made the point conversion return arrays and the call threw `invalid nx: must be a valid number`); `interp2Grid` / `interp2Raster` still pass all own keys of `opt` to a given `funKriging`, as a copy taken from the keys read once.
    - `interp2NaturalNeighbor`: an exception thrown by `funInterpFragment` / `funInterpFragments` no longer prints the error object with `console.log`. The point still returns `z: null`. Without `opt.funInterpError`, the aggregated `console.warn` (one per call) counts it as `callbackThrew` and carries a first-error summary (`first callback error (Error)`: class name and code only, no message text); with `opt.funInterpError` given, it receives reason `callbackThrew` for that point. An exception thrown by `funInterpError` itself is counted as `funInterpErrorThrew` in the aggregated warning.
    - Cases listed here are fixed by a data-driven test over 10 hostile `opt` forms and every key (`test/unit-optHostile.test.mjs`).
- Error messages no longer contain input values, and console output no longer prints input data. Changed messages:
    - `interp2Grid`, `aggregatePoints`, `writeTiff`: `xmin[…] is not an effective number` / `invalid xmin[…]` → `invalid xmin: must be a valid number` (likewise `xmax`, `ymin`, `ymax`); `dx[…]` → `invalid dx: must be a positive number` (likewise `dy`); `xmin[…]>xmax[…]` → `invalid xmin: must be less than or equal to xmax` (likewise `ymin`).
    - `writeTiff`: `invalid xnum: must be a positive integer` (likewise `ynum`), `invalid opt.typeModel: must be one of 'geographic', 'projected'`, `invalid opt.typeGeoKey: must be an integer from 1 to 65535 when opt.typeModel is 'projected'`.
    - `calcDelaunay` / `calcVoronoi` `funFindIn`: `invalid p: must be a non-empty object`, `invalid x: must be a valid number`, `invalid y: must be a valid number`; `calcVoronoi` `opt.box`: `invalid opt.box.xb0: must be a valid number` (likewise `yb0`, `xb1`, `yb1`).
    - `bufferMultiPolygon`: `invalid w: must be a valid number`. `buildFindPointInTiff`: `invalid opt.type: must be one of 'ab', 'u8a', 'blob'`, `invalid inp: must be a Uint8Array`.
    - `getPointDepth` (also seen through the polygon functions that use it): `invalid p: must be coordinates with a point depth from 0 to 3`. `convertCoordinate`: `invalid ps: must be an array of 2 valid numbers`.
- `interp2NaturalNeighbor` and `interp2` (`method: 'naturalNeighbor'`) now compute exact Sibson weights inside the hull. Previous versions rebuilt the triangulation for every query point, clipped the Voronoi cells to the normalized square, and computed cell overlaps with polygon intersection whose failures were silently replaced by rescaling the other overlaps; near the hull boundary, around clusters of very close source points, and wherever an intersection failed, weights were wrong (by up to almost 1). All values inside the hull change: most only in the last digits, the wrong ones to the correct value. Linear data are now reproduced exactly (up to rounding).
- `opt.limitInsideHull: false`: points outside the hull are projected onto the nearest hull edge (linear between its two endpoints) instead of the previous square-dependent extrapolation; points outside the normalized square now get a value instead of `null`. Points on a hull edge or within the tolerance outside it use the two edge endpoints linearly regardless of the option.
- With fewer than 3 distinct source points or collinear source points and `opt.limitInsideHull: false`, values are interpolated linearly along the line instead of the previous by-products of the degenerate case.
- A query point equal to a source point now calls `funInterpFragment` / `funInterpFragments` (previously the cached value was returned without calling them), and duplicate query points each call the callbacks. The callback messages gain `method`; `ps` lists only source points with a weight greater than 0.
- New option `opt.funInterpError`; points that cannot be computed return `z: null` (previously some failures produced numbers). `opt.scale` no longer affects the weights or which points can be interpolated (it only scales the normalized `z` and areas passed to the callbacks); a non-positive or non-finite `opt.scale` is treated as not given (previously `0` or negative values threw).
- If `funInterpFragment` / `funInterpFragments` return a non-finite value (`NaN`, `Infinity`, `null`, a string), that point returns `z: null` (previously `NaN` / `Infinity` were returned, or `null` was summed as 0).
- Query points extremely far outside the hull (coordinates beyond about 1e100 times the data extent) are no longer reported as errors; they return `null` (default) or the projection onto the hull.
- New dependencies: `delaunator` and `robust-predicates`.
- `interp1` and `interp2` signal every failure by throwing (`opt.useSync: true`) or rejecting (default), the same in both modes; they no longer return `{ err }` in either mode (before, `interp1` returned `{ err }` for invalid parameters even in the default async mode, and both returned `{ err }` with `useSync: true`). The reject value is the same string as before (an execution exception is its `toString()`, for example `'TypeError: …'`); the sync `Error` has that string as its `message`. The default mode always returns a Promise and never throws synchronously. A non-boolean `opt.useSync` (for example `'true'` or `1`), or one whose reading throws, takes the default `false`. Values of valid input are unchanged. Migration:

  ```js
  // sync mode, before
  let r = interp1(ps, x, { useSync: true })
  if (r.err) { /* failed */ }
  // sync mode, now
  try { let r = interp1(ps, x, { useSync: true }) }
  catch (err) { /* failed: err.message */ }

  // async mode, before
  let r = await interp1(ps, x)
  if (r.err) { /* failed (interp1 invalid parameters) */ }
  // async mode, now (same for interp2)
  try { let r = await interp1(ps, x) }
  catch (err) { /* failed: err is the message string */ }
  ```

  The worker bundle `dist/interp2.wk.umd.js` does not support the sync mode; calling it with `useSync: true` now rejects with an `Error` (before: it resolved `{ err }`).
- `geojsonToMultiPolygon`: `opt` is judged only by wsemi `getOptReader` (wsemi 1.9.91). It must be a plain object (its prototype is `Object.prototype` or `null`; `Symbol.toStringTag` is not read), so a plain object with a custom `Symbol.toStringTag` and an `arguments` object are now read, while a class instance or a `Map` is treated as not given; only own keys are read. With `opt.debug: true`, an `opt.nonAreal` whose reading throws is now warned too (the same fixed message; `reason: 'unreadable'` for `opt.funLog`); it is still treated as not given and its error is not passed on.

### 1.1.27
- `interp2NaturalNeighbor` and `interp2` (`method: 'naturalNeighbor'`): the new `opt.limitInsideHull` defaults to `true`. Query points outside the convex hull of the source points but inside the normalized square used to return an extrapolated number; they now return `z: null`, and `funInterpFragment` / `funInterpFragments` are no longer called for them. Pass `{ limitInsideHull: false }` to get the previous values. Values of query points inside the hull (boundary included) and outside the square are unchanged.
- With fewer than 3 distinct source points, or all source points collinear (such input has no 2-D triangulation), query points (other than those coinciding with a source point) used to return numbers that were by-products of the numerical handling of the degenerate case (for a single distinct point only when the query coordinates fell inside `[0, scale]`); they now return `z: null` by default (`{ limitInsideHull: false }` restores the previous values).
- Callbacks (`funInterpFragment` / `funInterpFragments`) are no longer called for query points outside the hull, so a stateful callback sees fewer calls.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-gis/w-gis.html).
