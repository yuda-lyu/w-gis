# 規則帳本

本檔為套件設計與開發階段之規則帳本,為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.

> 建立:2026-10-14(任務 20261014042247 run02,依主控複審 run01 之裁示).來源審計:任務 20261014042247 之 run01 審計回應(存於主控任務資料夾).
> 本帳本之規則先於程式寫定,測試由規則衍生;規則之「站點全集」須以盤點指令重跑得出,不得憑記憶增刪.
> 2026-11-02:`toolg/` 之發布與建置腳本依 dspec〈自有套件之發布與建置腳本〉(主控之跨套件規格);R-ENTRY-1/2/3 中據 `distConfig`／`checkDist`／`getIndexNames` 所立之條款已撤,改為「建置寫法依 dspec;產物之檢查在測試」.本帳本不另立 toolg 寫法之規則.

## 分冊索引

2026-12-26 起依類型分冊(只搬移,條號、節號、標題與內容不變).他處所引之「rulebook.md 之某條」依下表找到所在之檔.新增規則時編號續用、寫入所屬分冊,並更新本表.

| 檔 | 內容 | 條號或節 |
|---|---|---|
| `rulebook.md`(本檔) | 總說明、已知限制(L 編號)、破壞性變更紀錄、測試與指令對照 | 〈二、已知限制〉、〈三、破壞性變更紀錄〉、〈四、測試與指令對照〉 |
| `rulebook_entry.md` | 入口可載入、產物、Node 專用與瀏覽器端取得、有效數字、索引對位、網格間距、訊息、opt、路徑 | R-ENTRY-1～R-ENTRY-4、R-WT、R-PATH、R-D9、R-NUM、R-IDX、R-GRID、R-MSG、R-OPT |
| `rulebook_interp.md` | interp1、interp2 之清理與失敗、自然鄰點之範圍與權重 | R-I1～R-I3、R-NN1、R-NN2 |
| `rulebook_geom.md` | geojsonToMultiPolygon、calcMeshSection、calcContours | R-GJ1、R-MS1、R-CT1 |
| `rulebook_input.md` | 不改寫輸入、GeoJSON 字串之解析、名稱只認自有鍵、空資料與資料不足、多邊形運算之容許值、文件與程式相符 | R-PURE、R-GJ2、R-OWNKEY、R-EMPTY、R-EPS、R-DOC |

## 一、規則

本節各條已分冊,所在之檔見〈分冊索引〉.

## 二、已知限制(文件化)

| ID | 內容 | 落點 |
|---|---|---|
| L1 | `dist/interp2.wk.umd.js` 無法由 bundler(web)打包(rollupWorker `runin:'both'` 必然外部引用 `worker_threads`),供 `<script>` 與 Node 使用 | `src/interp2.mjs` JSDoc |
| L2 | UMD 之 AMD 分支依賴 `@turf/turf`,AMD 使用者須自行提供 | 本帳本 |
| L3 | worker 產物以 blob URL 建立 Web Worker,頁面 CSP 須允許 `blob:`,否則呼叫 reject(值為 Event) | `src/interp2.mjs` JSDoc |
| L4 | 頁面已有 AMD 載入器時,以 `<script>` 載入主產物得不到 `window['w-gis']`(UMD 慣例) | 本帳本 |
| L5(已不成立,2026-12-23 gi1441 確認) | 原列 `interp1` 之 `opt.xMin`／`opt.xMax` 為 `Infinity` 時 stairs 該側無界、`NaN` 時結果全 null;wsemi 改以 `isenum` 判定後,兩者皆視為未給.現行規則見 R-I1 | R-I1;`test/interp1.test.mjs`〈opt.xMin and opt.xMax of stairs〉 |
| L6(已修,2026-11-14 gis145) | 原 `interp2NaturalNeighbor` 以正規化正方形裁切 Voronoi 區塊:凸包內靠近凸包邊界、原始點稀疏處之內插點,其區塊延伸超出正方形時被裁切,值與未裁切之理論值有差異(實測可差數十).已改為 Liang & Hale 算法(不取 Voronoi 多邊形、不裁切),凸包內為 Sibson 精確值,屬破壞性變更 | R-NN2;`test/unit-interp2NaturalNeighborSibson.test.mjs`〈1.1.27之三個原因〉 |
| L8 | `interp2NaturalNeighbor` 之 `limitInsideHull: false`:查詢點距原始點約 1e16 倍範圍以上時,其至各凸包邊之距離於浮點無法分辨(`1e16−1` 捨入為 `1e16`),可能投影至非最近之邊(外審 terra 之探測:正方形 [0,1]² 而查詢點 `(1e155, 0.5)` 投影至左邊).此距離之外推無實用意義,未修;若要修,改以精確 orient2d 判定查詢點落於哪一邊之條帶或哪一頂點之楔形 | R-NN2;本帳本 |
| L9 | `interp2NaturalNeighbor`:原始點間距相對於範圍小於約 1e-75 且位於原點附近(無平移)時,robust-predicates 之 `incircle` 四次項下溢,三角網或衝突判定失效;該點回 null 並 `funInterpError`(如 `cavity:noConflictTriangle`),不靜默輸出(外審 terra 之探測:1e-100 之群) | R-NN2-c |
| L10 | `interp2NaturalNeighbor`:縮放向下(範圍 >1)時,次正規數量級之座標差可能下溢為 0 而被視為同座標(去重取最後一個);1.1.27 之正規化亦同 | R-NN2-b |
| L11 | `interp2NaturalNeighbor` 回呼之 `area`、`areaTotal` 為正規化座標(0 至 scale)之面積:極端之 `scale`(如 1e-165、1e155)或極靠近凸包邊之點可下溢為 0 或溢位為 Infinity;`areaRatio`(權重)與 z 不受影響 | JSDoc〈可內插範圍〉(1) |
| L12 | `interp2NaturalNeighbor` 之共線模型(`limitInsideHull: false`)以浮點投影參數分組,相距數個 ulp 之原始點可被視為同一位置而均分(外審 terra 之探測:相鄰 1 ulp 之兩點 z 為 10、20,查詢於前者之位置得 15) | R-NN1-d |
| L13 | `interp1`:數據點之 x 差或相鄰兩 x 之和本身超過約 1.8e308 時,wsemi 之公式可得有限而錯誤之值,本套件無從由輸出分辨,未修:linear 之分母為 `Infinity` 而分子有限者得 0(實測 `[[-1e308,1e-10],[1e308,1e-10]]` 於 x=0 得 0,真值 1e-10);stairs 之中點溢位者取到前一階(實測 `[[1e308,1],[1.5e308,2]]` 於 x=1.4e308 得 1,應為 2).分子亦溢位者為 `null`(R-I1).blocks 不受影響 | `src/interp1.mjs` JSDoc 無效值處置第 5 點 |
| L7(已修,2026-11-13 gis-l7) | 原 `interp2NaturalNeighbor` 之 `funInterpFragments` 回呼收到之 `msg.funInv` 呼叫 `inv(vv, 2)`,而 `inv` 之 `dir` 只收 `'x'`、`'y'`、`'z'`,呼叫 `msg.funInv(...)` 即拋 TypeError,被 `addPoint` 之 try/catch 接住而該點回 null 並印出錯誤.根因(`git log -S`):初版(b967f01)之 `interp2Normalize` 以陣列 `st[0|1|2]` 為 x、y、z 而呼叫 `inv(vv, 2)`(2＝z 軸);後來(65d806d)把 `st` 改為以 `'x'`、`'y'`、`'z'` 為鍵,漏改此呼叫端(漏做:重構不完整).已改為 `inv(vv, 'z')`;`msg.funInv` 僅供讀取(如判斷或記錄):回呼回傳值仍須為正規化值,回傳 `msg.funInv(msg.v)` 會被再次還原(JSDoc 範例註解已載,測試鎖定).同類盤點:`git grep -n -E "\binv\(|\bnv\(" -- src` 全數站點之 `dir` 皆為字母鍵,無其他數字索引 | `src/interp2NaturalNeighbor.mjs:538-540`;`test/unit-interp2NaturalNeighborFunInv.test.mjs`(8 案;修前碼〔`inv(vv, 2)`〕與錯軸變異〔`'x'`、`'y'`〕皆 7 案紅、1 案綠〔`funInv(非數字)`回 null 之案修前即成立〕) |
| D10 | 無 ESM 入口:Node ESM 須以 default 匯入主入口(`import gis from 'w-gis'`),具名匯入不可用 | `README.md` |
| D11(已修,2026-10-14 run03) | 原 `writeTiff` 以 `Float32Array` 寫入卻宣告 `BitsPerSample:[8]`、`SampleFormat:[1]`,geotiff 依值之型別寫入(`node_modules/geotiff/dist-module/geotiffwriter.js:316-317`),讀回值錯(輸入 1、2 讀回 63、128).主控裁示採 float32,已改宣告 32/3,見 R-WT | `src/writeTiff.mjs`;`test/unit-writeTiff.test.mjs` |
| D12(已修,2026-10-14 run04,主控裁示採 (a)) | 原 `writeTiff` 只寫 `GeographicTypeGeoKey`(值為 `opt.typeGeoKey`),未寫 `GTModelTypeGeoKey` 與 `GTRasterTypeGeoKey`;geotiff 寫入端只在未給任何 CRS 鍵時才補(`geotiffwriter.js:476-483`).OGC GeoTIFF 1.1(19-008r4)Req 8.1 規定 SHALL 含 GTModelTypeGeoKey;Req 8.7/8.8 規定投影(1)須有 ProjectedCRSGeoKey、地理(2)須有 GeodeticCRSGeoKey.後果(實測):GDAL(QGIS)將輸出讀為無名稱之 ENGCRS,座標系統遺失;投影代碼(如 3826)被寫進 GeographicTypeGeoKey;另原點以 `(xmin, ymax)` 為格子角,像素中心偏離格點半格.已依 R-WT 之地理參照規則修正 | `src/writeTiff.mjs`;`test/unit-writeTiff.test.mjs` |

## 三、破壞性變更紀錄

| 版本(預期) | 變更 | 理由 |
|---|---|---|
| 晚於 1.1.88(2027-01-01) | `calcContours` 之 `thresholds` 含空位者視為未給而自動計算(R-CT1);`interp2Grid`、`interp2Raster` 交給自給 `funKriging` 之第 3 參數含讀取即拋錯之鍵,於該函數讀取或展開時拋固定訊息,原為不帶該鍵(R-OPT) | 空位與其他無效元素之處置一致;轉傳改用 wsemi `rd.rest`,與直接傳入 opt 同義 |
| 晚於 1.1.87(2026-12-31) | `calcContours` 之 `containInner`、`clipInner`、`clipOuter` 給只有一個無效元素之陣列(如 `[[]]`)者回 `{ err }`,原視為未給(R-CT1);`writeTiff` 之相對路徑於呼叫當時定案(R-PATH) | 外部審查之發現;跨套件規格〈輸入參數之檢測機制〉V25 |
| 晚於 1.1.86(gi1880,2026-12-30) | `getBoxFromGeojson` 計入 `Point` 並只讀 GeoJSON 結構之鍵(R-GJ2);`splitAndProcGeoJSON` 收 JSON5 與帶 BOM 之字串、修正含高程 `Polygon` 之環方向、新增 `opt`(R-GJ2、R-OPT);無法解析之 GeoJSON 字串改拋固定訊息(R-GJ2);與物件內建成員同名之名稱照一般名稱處理,`buildFindPointInKpBoxPolygons` 於區域重疊時回先加入者(R-OWNKEY〈次序〉);空字典回 `opt.def`,`calcDelaunay([])`、`calcVoronoi([])` 回 `{ err }`,`interp2Kriging` 之 `invall` 只有 1 個有效點時回固定訊息(R-EMPTY);`interp2` 不再轉傳 `method`、`returnWithVariogram` 給 `interp2Kriging`(R-OPT);`interp2NaturalNeighbor` 任一回呼回傳非有限數者該點為 `null`(R-NN2-g);不再改寫輸入之環(R-PURE);多邊形布林運算未給 `opt.epsilon` 時容許值依範圍決定,算不出者改用其他容許值,缺環即拋錯,相接於一點之環分開(R-EPS);布林運算之結果沒有面積時回 `[]`、`noise` 太小時回固定訊息(R-EMPTY);`scale`、`ls`、`noise` 之無效值取預設,`convertCoordinate` 對無法辨認之名稱拋固定訊息(R-NUM、R-MSG).逐項之改前、改後與使用端作法見 README〈Breaking changes〉 | 外部審查之發現(排程第 1880 項)與排程第 463 項;原則 14 不留舊行為相容 |
| 晚於 1.1.83(2026-12-27) | `calcContours`:無法計算者一律回 `{ err }`(改前裁切多邊形含空環或非有效數字、門檻值全高於資料、點構不成三角形者拋錯);`thresholds` 自動排序去重,含非有效數字者視為未給;梯度無法內插者用預設色(R-CT1) | 失敗之表達統一;未排序之門檻值原會少掉數層而無訊息 |
| 下一版(gs951,2026-12-06) | 數值入口改以有效數字判定(R-NUM);`interp2Grid` 遮罩格為 null、zmin／zmax 只取有效值、間距須大於 0(R-IDX、R-GRID);`interp2Raster` `dxAgr` 預設改 `dx×2`;`calcDelaunay` 列全部三角形、`calcVoronoi` 不因無區塊中斷;`aggregatePoints` 略過無效點;`convertCoordinate` 只收長度 2 之有效數字陣列;錯誤訊息改固定詞彙不含值(R-MSG);部分函數之 opt 只讀自有屬性(R-OPT);(gs951b)`calcVoronoi` 之 `polygons` 無區塊點以 `[]` 佔位而恆對應有效點(R-IDX);`funKriging` 回 `{ err }` 時改以固定訊息 reject(R-MSG).逐項見 README〈Breaking changes〉 | 排程第 951 項(wr1206 盤查);原則 14 不留舊行為相容 |
| 下一版(gi1216,2026-12-21) | 全部公開函數之 opt 讀取改經 `getOptReader`(R-OPT):非一般物件之 opt(陣列、函數、類別實例、`Map`、`Object.create(proto)`、已撤銷之 Proxy)視為未給而各鍵取預設,繼承鍵不再被讀;讀取拋錯之鍵取預設而不中止呼叫(`interp1`／`interp2` 原以 `String(拋出值)` reject);`writeTiff` 之 `typeModel`／`typeGeoKey` 為嚴格鍵(`typeModel: null` 視為未給,非一般物件之 opt 以 `invalid opt: must be a readable object` 拒絕);`interp2Kriging` 不再把 `keyInd`／`returnObjArray` 轉傳給點轉換(原 `returnObjArray: false` 使呼叫拋 `invalid nx`);`interp2NaturalNeighbor` 回呼拋錯不再 `console.log(err)`,改記為 `callbackThrew` 彙總警告(R-MSG).有效輸入之值不變(新舊對拍見 state).逐項見 README〈Breaking changes〉 | gi1216 派工(跨套件規格〈輸入參數之檢測機制〉V4、V11、V20);原則 14 不留舊行為相容 |
| 1.1.7 | 移除 `interp3`(主入口匯出 64 → 63;刪除 `src/interp3.mjs` 與根目錄 `g_interp3.mjs`) | 其依賴之 `wsemi/src/execPyodide.mjs` 已於 wsemi 1.8.46 刪除;自 1.0.84 起主入口無法載入,interp3 已無法使用 |
| 1.1.7 | `writeTiff` 需 Node.js v20.16 以上之 20.x 或 v22.3 以上 | 改以 `process.getBuiltinModule('fs')` 取得 fs,使主入口不再靜態引用 Node 內建 |
| 1.1.7 | `writeTiff` 輸出改為 float32 單波段(`BitsPerSample:[32]`、`SampleFormat:[3]`) | 原輸出之像素資料與檔頭不符而不可用(D11) |
| 1.1.7 | `writeTiff` 新增 `opt.typeModel`(`'geographic'` 預設、`'projected'`),寫入 `GTModelTypeGeoKey`、`GTRasterTypeGeoKey: 1` 與對應之 CRS 鍵;原點改為左上格點各外推半格(像素中心即格點);無效 typeModel、投影缺代碼、原點參數無效皆 reject | 原輸出缺必備之 GTModelTypeGeoKey,GDAL 讀不出座標系統;投影代碼寫錯鍵;像素中心偏離格點半格(D12) |
| 晚於 1.1.81(gi1441,2026-12-23) | `interp1` 之某點計算溢位(結果非有限數)時,該點由 `±Number.MAX_VALUE` 改為 `null`(R-I1);不是失敗,其餘各點與一切有限結果不變.見 README〈Breaking changes〉 | 夾成極大值後為看似有效之有限數,使用端無從分辨為溢位;JSDoc 已載無法內插者為 null,`interp2` 對非有限結果亦取 null(排程第 1441 項⑥,主控裁定) |
| 1.1.27(已發布) | `interp1` 之數據點與內插點改以有效數字判定:`Infinity`、`-Infinity`、`'Infinity'`、`'0x10'`、`'0b11'`、`'0o7'`、`'1e400'`、`'1e-400'`、包裝物件 `new Number(1)` 不再被當數字.內插點為此類值時,陣列／物件形式中該點改為略過(修前輸出如 `{ x: Infinity, y: null }`、`{ x: 16, y: null }`),單值形式改回 `{ err }`;數據點為此類值時改為略過(修前 `y` 為 `'0x10'` 時被讀為 16、`y` 為 `'Infinity'` 時內插值為 Infinity、輸出經 `cdbl` 變為 `Number.MAX_VALUE`).有效輸入之結果不變 | 對齊 wsemi 之「有效數字」定義(dspec〈輸入參數之檢測機制〉§3.1),避免以 `isnum`＋`toNumber` 把非預期值當數字交給 wsemi |
| 下一版(gis145) | `interp2NaturalNeighbor`(含 `interp2` 之 `method: 'naturalNeighbor'`):①凸包內改為 Sibson 精確權重(不裁切、不作多邊形交集),凸包內之值全部改變(多數只差末位,算錯者改為正確值);②`limitInsideHull: false` 之凸包外改為投影至最近凸包邊之兩端點線性,正方形外由 null 改為有值;③凸包邊上與容許值內一律兩端點線性;④共線或不足 3 點且 `false` 時改為沿直線線性;⑤與原始點同座標之查詢點、重複查詢點皆呼叫回呼;回呼新增 `method`,`ps` 只列權重 >0 者;⑥新增 `opt.funInterpError`,無法計算之點回 null(含原會產生數字之失敗);⑦`opt.scale` 不再影響權重與可否內插,非正數或非有限數視為未給(原拋錯);⑧新增相依 `delaunator`、`robust-predicates`;⑨凸包外容許值改為歐氏距離(銳角頂點外由有值改為 null／投影);⑩回呼回傳非有限數者該點 null(原輸出 NaN、Infinity 或把 null 當 0);⑪極遠查詢點不再告知錯誤 | 原權重有三機制之錯誤(R-NN2 事實段;最大權重差近 1),不重現一次函數;每點重建三角網而慢.原則 14(不留舊行為相容) |
| 1.1.27(已發布) | `interp2NaturalNeighbor`(含 `interp2` 之 `method: 'naturalNeighbor'`)新增 `opt.limitInsideHull`,**預設 `true`**:凸包外(而正方形內)之內插點由外推值改為 `z: null`,且不呼叫 `funInterpFragment(s)`;原始點不足 3 個相異點或全部共線時,除座標與原始點相同者外皆 null(修前為退化輸入之副產物數字,非有意之內插).`{ limitInsideHull: false }` 可取回修前之值.凸包內與正方形外之值不變 | 外推值取決於正規化正方形之大小而不穩定,與函數引用之 Tinfour 文件(不支援外推)及範例註解之原意不符;原則 14(使用端 Gitea #139) |

## 四、測試與指令對照

| 規則 | 測試檔 | 單獨執行 |
|---|---|---|
| R-ENTRY-1(含副本執行 gPackageIndex)、R-ENTRY-4 | `test/unit-entrySrc.test.mjs` | `npx mocha test/unit-entrySrc.test.mjs --timeout 180000` |
| R-ENTRY-2、R-ENTRY-3、R-D9-a/b/c(產物;副本執行 gDistRollup) | `test/unit-entryDist.test.mjs` | `npx mocha test/unit-entryDist.test.mjs --timeout 180000` |
| R-WT、R-PATH | `test/unit-writeTiff.test.mjs`(工具 `test/tools/writeTiffChdirChild.mjs`) | `npx mocha test/unit-writeTiff.test.mjs --timeout 180000` |
| R-D9-a/c(邏輯)、importTurf | `test/unit-importTurf.test.mjs` | `npx mocha test/unit-importTurf.test.mjs --timeout 180000` |
| R-I1 | `test/interp1.test.mjs`、`test/unit-interp1WsemiStrict.test.mjs`(工具:`test/tools/interp1Cases.mjs`、`wsemiInterp1Strict.mjs`、`hookWsemiStrict.mjs`、`registerWsemiStrict.mjs`、`runInterp1Child.mjs`) | `npx mocha --no-parallel test/interp1.test.mjs test/unit-interp1WsemiStrict.test.mjs --timeout 180000`;環境變數 `W_GIS_INTERP1_SRC=<interp1.mjs 路徑>` 可對照他版(修前碼) |
| R-I2(重複 x) | 同 R-I1 之二測試檔(`test/interp1.test.mjs` 之 `duplicate x` 案、替身測試之 3 案) | 同 R-I1 之指令 |
| R-I3(失敗拋錯／reject、兩模式共用) | `test/unit-interpModeUnify.test.mjs`(工具:`test/tools/bothModes.mjs`)、`test/interp1.test.mjs`、`test/interp2.test.mjs`、`test/unit-interp1WsemiStrict.test.mjs`、`test/unit-interp2NaturalNeighborHull.test.mjs`、`test/unit-entryDist.test.mjs`(worker 產物之有效輸入) | `npx mocha --no-parallel test/unit-interpModeUnify.test.mjs test/interp1.test.mjs test/interp2.test.mjs test/unit-interp1WsemiStrict.test.mjs test/unit-interp2NaturalNeighborHull.test.mjs --timeout 180000` |
| R-NN1(a~l 為 `interp2NaturalNeighbor`;m 為凸包判定函數) | `test/unit-interp2NaturalNeighborHull.test.mjs`、`test/unit-makeHullTester.test.mjs` | `npx mocha --no-parallel test/unit-interp2NaturalNeighborHull.test.mjs test/unit-makeHullTester.test.mjs --timeout 180000`;`W_GIS_SRC_DIR=<src 資料夾>` 可對照修前碼或變異碼 |
| R-NN2(Sibson 權重;判準 `test/tools/sibsonExactRef.mjs`) | `test/unit-interp2NaturalNeighborSibson.test.mjs`、`test/interp2NaturalNeighbor.test.mjs` | `npx mocha --no-parallel test/unit-interp2NaturalNeighborSibson.test.mjs test/interp2NaturalNeighbor.test.mjs --timeout 180000`;Sibson 測試支援 `W_GIS_SRC_DIR` |
| R-GJ1(`geojsonToMultiPolygon`;a~k) | `test/geojsonToMultiPolygon.test.mjs`、`test/unit-entrySrc.test.mjs`(索引) | `npx mocha --no-parallel test/geojsonToMultiPolygon.test.mjs test/unit-entrySrc.test.mjs --timeout 180000` |
| R-MS1(`calcMeshSection`、`buildCalcMeshSection`;a~i) | `test/calcMeshSection.test.mjs`、`test/buildCalcMeshSection.test.mjs`、`test/unit-makeSegTree.test.mjs`、`test/unit-meshSection.test.mjs`(工具:`test/tools/meshSectionCases.mjs`、`test/tools/meshSectionKit.mjs`、`test/tools/meshSectionCountChild.mjs`)、`test/unit-optHostile.test.mjs` 與 `test/unit-optWarnText.test.mjs`(`opt` 三鍵) | `npx mocha --parallel test/calcMeshSection.test.mjs test/buildCalcMeshSection.test.mjs test/unit-makeSegTree.test.mjs test/unit-meshSection.test.mjs --timeout 180000` |
| R-CT1(`calcContours`;a~f) | `test/unit-calcContoursOpt.test.mjs`、`test/calcContours.test.mjs`;裁切三鍵之警告文字在 `test/unit-optWarnText.test.mjs` | `npx mocha --no-parallel test/unit-calcContoursOpt.test.mjs test/calcContours.test.mjs test/unit-optWarnText.test.mjs --timeout 180000` |
| L7(`msg.funInv`,已修) | `test/unit-interp2NaturalNeighborFunInv.test.mjs` | `npx mocha --no-parallel test/unit-interp2NaturalNeighborFunInv.test.mjs --timeout 180000`;`W_GIS_SRC_DIR=<src 資料夾>` 可對照修前碼或變異碼 |
| R-NUM、R-IDX、R-GRID、R-MSG、R-OPT(gs951) | `test/unit-entryGuards.test.mjs`(工具:`test/tools/runCall.mjs`)、`test/calcDelaunay.test.mjs`、`test/getPointDepth.test.mjs`、`test/unit-writeTiff.test.mjs` | `npx mocha --no-parallel test/unit-entryGuards.test.mjs --timeout 180000` |
| R-OPT(gi1216,全部公開函數之 opt 讀取;敵意 opt 矩陣;共用內部模組之分支與警告固定文字) | `test/unit-optHostile.test.mjs`(工具:`test/tools/hostileOpts.mjs`)、`test/unit-optCoreBranches.test.mjs`(box 核心、`no pgs`、重複 x 訊息、`ptsX*toArr` 各形式輸入、`getReaderHot`)、`test/unit-optWarnText.test.mjs`(工具:`test/tools/optWarnCases.mjs`、`test/tools/optWarnProbeChild.mjs`,警告固定文字,子行程執行)、`test/unit-interpModeUnify.test.mjs`、`test/unit-writeTiff.test.mjs`、`test/unit-interp2NaturalNeighborSibson.test.mjs`、`test/geojsonToMultiPolygon.test.mjs` | `npx mocha --no-parallel test/unit-optHostile.test.mjs test/unit-optCoreBranches.test.mjs test/unit-optWarnText.test.mjs --timeout 180000` |
| R-PURE(gi1880) | `test/unit-inputFrozen.test.mjs`(工具 `test/tools/frozenCases.mjs`) | `npx mocha --no-parallel test/unit-inputFrozen.test.mjs --timeout 180000` |
| R-GJ2(gi1880) | `test/unit-geojsonInput.test.mjs` | `npx mocha --no-parallel test/unit-geojsonInput.test.mjs --timeout 180000` |
| R-OWNKEY、R-EMPTY(gi1880) | `test/unit-dictOwnKey.test.mjs`、`test/unit-interpOptForward.test.mjs` | `npx mocha --no-parallel test/unit-dictOwnKey.test.mjs test/unit-interpOptForward.test.mjs --timeout 180000` |
| R-OPT 之轉傳與不生效選項之提示(gi1880) | `test/unit-interpOptForward.test.mjs` | `npx mocha --no-parallel test/unit-interpOptForward.test.mjs --timeout 180000` |
| R-EPS(gi1880) | `test/unit-polyBoolEpsilon.test.mjs` | `npx mocha --no-parallel test/unit-polyBoolEpsilon.test.mjs --timeout 180000` |
| R-DOC(gi1880) | `test/unit-docsMatch.test.mjs`(工具 `test/tools/docParams.mjs`) | `npx mocha --no-parallel test/unit-docsMatch.test.mjs --timeout 180000` |
| 全部 | — | `npm test` |
