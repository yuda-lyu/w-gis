# 規則帳本:輸入資料與文件

本檔為 `rulebook.md` 之分冊(2026-12-30 gi1880 新增),收各函數共通之資料面規則:不改寫輸入、JSON 字串之解析、名稱只認自有鍵、空資料與資料不足、多邊形運算之容許值、文件與程式相符.選項之讀取與轉傳見 `rulebook_entry.md` R-OPT.

以下盤點指令皆於 Git Bash 執行;`src/kriging-*`(移植演算法)、`src/_turfCoreBrowser.mjs`(內嵌之第三方碼)不在範圍內.

### R-PURE 公開函數不改寫呼叫端之輸入(2026-12-30, gi1880)

- **規則**:任何公開函數不改寫傳入之陣列與物件,深層凍結之輸入須可用且結果同未凍結者;同一輸入重複呼叫之結果相同.須補點、反轉、排序者先複製**該層**再改(環須補首點時只複製該環,不須補者沿用原環而不多做複製).例外:`buildFindPointIn*` 之 `init`、`add` 保存自己之資料,不改寫傳入者.
- **盤點指令**:`git grep -n -E "rs = rs\.slice\(\)|\.reverse\(\)|\.sort\(|\.splice\(|\.unshift\(" -- src ':!src/kriging-*' ':!src/_turfCoreBrowser.mjs' ':!src/_meshSection*'`(2026-12-30 實跑 8 命中).
- **站點全集**:已套 `src/_fixCloseMultiPolygonCore.mjs`、`src/fixClosePolygon.mjs`(改前就地 `push` 首點;經此二者之公開函數一併改正,以 `git grep -n -e "/_fixCloseMultiPolygonCore.mjs'" -e "/fixClosePolygon.mjs'" -- src` 列出)、`src/splitAndProcGeoJSON.mjs`(反轉前複製).不適用:`_makeHullTester`、`_makeSegTree`、`interp2NaturalNeighbor` 3 處,排序之對象為函數自建之陣列.
- **測試**:`test/unit-inputFrozen.test.mjs`(工具 `test/tools/frozenCases.mjs`:每個公開函數至少一案,新增公開函數而未補案者轉紅).

### R-GJ2 收 GeoJSON 字串之函數共用同一解析(2026-12-30, gi1880)

- **規則**:JSON 字串一律經 `src/_parseGeojson.mjs`:收 JSON 與 JSON5 寫法,開頭可帶 BOM;無法解析時拋固定訊息 `invalid geojson: must be a valid JSON text`,不含輸入內容.合於 JSON 者以原生解析(大檔較快,且 JSON5 解析器遇字串內之 U+2028 會自行印出警告).各函數不自行呼叫 `JSON.parse`、`JSON5.parse`.
- **例外**:`splitAndProcGeoJSON` 依其說明不拋錯,無法解析者回空的分類結果,`opt.debug: true` 時提示一次.
- **盤點指令**:`git grep -n "parseGeojson(" -- src`(2026-12-30 實跑 5 命中:定義 1、使用 4).
- **站點全集**(同一組輸入實跑;「可」為得到與物件輸入相同之結果):

| 函數 | JSON | 帶 BOM | JSON5 | JSON5 帶 BOM | 無法解析 |
|---|---|---|---|---|---|
| `getBoxFromGeojson` | 可 | 可 | 可 | 可 | 拋固定訊息(改前為 JSON5 解析器之訊息) |
| `getKpFeatureFromGeojson` | 可 | 可 | 可 | 可 | 同上 |
| `buildFindPointInGeojson`(經 `getKpFeatureFromGeojson`) | 可 | 可 | 可 | 可 | 同上 |
| `geojsonToMultiPolygon` | 可 | 可 | 可 | 可 | 拋固定訊息(改前即是) |
| `splitAndProcGeoJSON` | 可 | 可(改前為空結果) | 可(改前為空結果) | 可(改前為空結果) | 空的分類結果 |

- **getBoxFromGeojson 之走訪**:依 GeoJSON 之結構只讀 `features`、`geometry`、`geometries`、`coordinates`,全部幾何型別(含 `Point`)皆計入,其他欄位內之同名鍵不計;高程忽略.
- **測試**:`test/unit-geojsonInput.test.mjs`(含原始碼掃描:解析只出現於共用檔).

### R-OWNKEY 名稱來自使用端或資料者只認自有鍵(2026-12-30, gi1880)

- **規則**:以使用端給予之名稱或資料內之值為鍵者,內部以 `Map` 存放,回傳之字典以 wsemi `setOwnKey` 寫入一般物件;不以 `物件[名稱]` 或 `haskey` 判斷是否已存在.與物件內建成員同名之名稱,其行為與一般名稱相同.
- **次序(2026-12-31 補明)**:點同時位於多個區域(重疊或共用邊界)時取次序在先者.`buildFindPointInKpBoxPolygons` 以 `Map` 存放,回先加入者,與名稱內容無關;以物件給予區域者(`findPointInKp*`、`buildFindPointInKpPolygons`)與經 `getKpFeatureFromGeojson` 之 `buildFindPointInGeojson` 依物件鍵之次序:整數字串由小到大在前,其餘依加入次序.兩者不強求一致:物件本身即不保留整數字串鍵之加入次序.
- **盤點指令**:`git grep -n -E "new Map\(|setOwnKey\(|haskey\(" -- src ':!src/_meshSection*' ':!src/_turfCoreBrowser.mjs' ':!src/kriging-*'`(2027-01-01 實跑 14 命中).
- **站點全集**:已套 `buildFindPointInKpBoxPolygons`(`add` 之名稱)、`getKpFeatureFromGeojson`(取自屬性之鍵名)、`_ptsToArr`(`opt.keyInd` 為輸出物件之鍵)、`convertCoordinate`(座標系統名稱)、`getBoxFromGeojson`(幾何成員表).刻意不套:`aggregatePoints` 之 `haskey`(鍵為格點索引)、`interp2Kriging` 之 `haskey`(鍵為座標字串),兩者不可能與內建成員同名.其餘 `new Map` 為 `interp2NaturalNeighbor` 4 處(座標、指標、原因代碼)、`_runPolyBool` 1 處(頂點之字串)與 `_importTurfBrowser` 之註解 1 處.
- **測試**:`test/unit-dictOwnKey.test.mjs`.

### R-EMPTY 空資料與資料不足不是程式錯誤(2026-12-30, gi1880)

- **規則**:①查詢類:區域字典為 `{}`(沒有任何區域)時回 `opt.def`,不拋錯;不是物件者(含陣列、字串、`null`、`Map`)照舊拋錯,有鍵之類別實例照常查詢,沒有自有鍵之類別實例拋錯.判定集中於 `src/_isKp.mjs`.`getKpFeatureFromGeojson` 對空之 `features` 回 `{}`;取不到特徵陣列,或陣列內無有效特徵者照舊拋錯.②計算類:點陣列為空或無任何有效點時回 `{ err: '… has no effective data' }`,不是陣列者照舊拋錯(`interp1`、`interp2` 之失敗表達另依 R-I3).③資料不足以計算者回固定訊息,不得拋原生錯誤;`interp2Kriging` 之 `friedrich` 於 `opt.noise` 太小(原始點重複或太近)時回 `{ err: 'invalid opt.noise: …' }`,`interp2Grid` 以 `KRIGING_ERRORS` 轉為 reject.④多邊形布林運算之結果沒有任何面積時回 `[]`,不拋錯:`clipPolygon`、`intersectPolygon`、`unionPolygon` 與同類之 `*MultiPolygon` 一致,`flattenMultiPolygon` 不列入沒有面積之多邊形(全部皆無則回 `[]`);`splitAndProcGeoJSON` 對此類 Polygon 保留原座標而只修正環方向.
- **盤點指令**:`git grep -n -E "no effective data'|isKp\(" -- src`(2026-12-30 實跑;`err:` 列為 10 處:`calcContours`、`calcDelaunay`、`calcVoronoi`、`normalizeArray` 各 1,`interp1`、`interp2Kriging`、`interp2NaturalNeighbor` 各 2,後三者之第 2 處為查詢點 `psTar`;`isKp(` 為定義 1、使用 3).
- **站點全集**:①`findPointInKpFeature`、`findPointInKpPolygons`、`findPointInKpBoxPolygons` 與其 `buildFindPointIn*`;②`calcDelaunay`、`calcVoronoi`(改前 `[]` 拋 `no points`),`calcContours`、`interp2Kriging`、`interp2NaturalNeighbor`、`normalizeArray` 本已如此.
- **未改(現況)**:`aggregatePoints([])` 拋 `no ops`、`interp2Raster([])` 拋 `invalid ops: …`、`interp2Grid([])` 拋 `no pts`,為此三函數對必給參數之既有寫法(原本即以拋錯／reject 表達失敗).
- **interp2Kriging 之有效點數**(同一組資料三種 `model` 皆同,`scale` 1):

| 有效點 | `friedrich`(預設) | `invall` |
|---|---|---|
| 1 點 | 各查詢點皆為該點之值 | 回 `{ err: "invalid psSrc: must contain at least 2 valid points when opt.method is 'invall'" }`(改前拋原生 `TypeError`) |
| 2 點 | 有值 | 已知點為其值,其餘為 `null` |
| 全部同位置(2 點、3 點) | 有值(`noise: 0` 時回 `invalid opt.noise: …`) | 同上 |
| 3 點以上而不同位置 | 有值 | 有值(共線亦同) |

- **測試**:`test/unit-dictOwnKey.test.mjs`〈empty dictionary〉、`test/unit-interpOptForward.test.mjs`〈interp2Kriging(method invall with few points)〉〈calcDelaunay and calcVoronoi(no effective point)〉〈interp2Kriging(method friedrich with opt.noise too small)〉、`test/unit-polyBoolEpsilon.test.mjs`〈result without any area〉.

### R-EPS 多邊形布林運算之容許值依多邊形範圍決定(2026-12-30, gi1880;排程第 463 項)

- **事實(實測)**:polybooljs 之容許值為全域之絕對值,同時用於長度與面積.固定用 `1e-12` 時,範圍 1e-6 以下之多邊形 898 組全部拋錯,範圍 1e-3 者 897 組中 3 組拋錯.
- **規則**:clip／intersect／union／flatten 一律經 `src/_runPolyBool.mjs` 呼叫 polybooljs:未給 `opt.epsilon` 時,以 2 之冪次把座標縮放至範圍約為 1(不改變有效位數,結果還原後逐位元相同),容許值取範圍之 `1e-12` 倍;座標絕對值遠大於範圍者改取座標捨入誤差之 16 倍,上限 `1e-3`.有給有效之 `opt.epsilon` 者為座標單位之絕對值,不縮放.容許值於每次計算前設定,不受前次呼叫影響.
- **重試**(未給 `opt.epsilon` 者):沒有一個容許值適用全部形狀.計算拋錯時依序改用 `1e-12`(原值較大者才有此步)與逐次 100 倍之值(至 `1e-5` 為止),第一個算得出者即為結果,皆拋錯則拋第一次之錯誤.先試最小值:放大會把鄰近之頂點誤併至邊上而得錯誤之結果(實例為經緯度、範圍 2e-5 度之兩塊,容許值放大至約 2e-6 時少一角而不拋錯).有給 `opt.epsilon` 者只算一次.
- **缺環**:polybooljs 串接線段時,無法閉合之鏈略去而不拋錯.`calcPolyBool` 以「結果環之總長不得比選中線段之總長短少 0.1%」判定,不符即拋錯而重試.四函數一律經 `calcPolyBool`,不直接呼叫 polybooljs 之 `union` 等函數.
- **環**:同一環經過同一頂點兩次者拆成數個環(8 字形之環兩半方向相反,面積相減而算錯);不足 3 點之環不列入.
- **盤點指令**:`git grep -n -E "PolyBool\(|polybooljs[.[]" -- src`(2026-12-30 實跑:`polybooljs` 除 `flattenMultiPolygon.mjs` 之 `polygonToGeoJSON` 外,只出現於 `_runPolyBool.mjs`;四函數各呼叫 `runPolyBool`、`calcPolyBool` 1 次).
- **採用依據(實測)**:座標量級 1～1e7 之隨機多邊形,四函數各兩種配置(近原點、偏離原點),每種 10,000 組,新舊面積之相對差最大為 0,新舊皆無拋錯;範圍 1e-3、1e-6、1e-9 各約 900 組,改後 0 拋錯且面積正確.
- **重試、缺環、拆環之依據(實測,2026-12-30)**:相鄰或重疊之兩塊、座標取整至 1～9 位小數(經緯度、TWD97、原點附近),以面積恆等式(聯集＋交集＝兩塊之和,差集＋交集＝第 1 塊)核對.改前(1.1.86)13,200 組中拋錯 432、靜默錯誤 221;改後 33,000 組皆為 0.耗時與改前相當(各 4,000 點之聯集 1.4 秒,改前 1.7 秒).
- **測試**:`test/unit-polyBoolEpsilon.test.mjs`.

### R-DOC 文件與程式相符(2026-12-30, gi1880)

- **規則**:①每個公開函數之 `@param` 與簽名之參數同名、同序、不缺不多;②`@param [opt.X]` 與程式實際讀取之鍵雙向相同(讀而未載、載而未讀皆不可;轉傳給下層之鍵於工具內逐函數列明);③README 之 API 表同 JSDoc;④範例之匯入路徑須存在,用到 `fs` 者須匯入;⑤沒有選項之函數(`fixClosePolygon`、`getAreaPolygon`)於 JSDoc 與 README 寫明.
- **刪除或更名選項時**:先改 JSDoc,再以本條之測試核對;選項不再生效而使用端可能仍在給者,於 `opt.debug` 提示(R-OPT).
- **盤點指令**:`npx mocha --no-parallel test/unit-docsMatch.test.mjs --timeout 180000`(以語法樹逐函數比對,站點全集即主入口之全部函數).
- **測試**:`test/unit-docsMatch.test.mjs`(工具 `test/tools/docParams.mjs`).
