# 規則帳本:入口、建置產物與輸入檢測

本檔為 `rulebook.md` 之分冊(2026-12-26 起,只搬移),總說明與〈分冊索引〉見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依〈分冊索引〉找到所在之檔.

### R-ENTRY-1 對外入口可載入(src 索引與逐檔)

- **規則**:`src/WGis.mjs` 可 import,其匯出名單等於「`src/` 頂層 `.mjs`,扣除 `WGis.mjs` 與 `_` 開頭者」;名單內每個 `src/<名>.mjs` 可單獨 import,其 default 與索引之同名匯出為同一參考;型別皆為函數,唯 `importTurf` 為物件(Node 下為 `@turf/turf` 之命名空間).
- **產生與核對**:索引 `src/WGis.mjs` 由 `toolg/gPackageIndex.mjs` 產生(發布列 `script.txt:4`,寫法依 dspec〈自有套件之發布與建置腳本〉);測試以 `test/tools/getIndexNames.mjs`(測試用之獨立判準)核對索引與產物之名單,並以副本並指定 cwd 執行 `toolg/gPackageIndex.mjs`,核對產生結果等於已提交之索引.
- **盤點指令**:`node -e "import('./test/tools/getIndexNames.mjs').then((m)=>console.log(m.default('./src').join(',')))"`;`npx mocha test/unit-entrySrc.test.mjs --timeout 180000`.
- **站點全集**:66 個公開模組(2026-12-26 新增 `calcMeshSection`、`buildCalcMeshSection`;2026-11-26 新增 `geojsonToMultiPolygon`,為 64;2026-10-14 移除 interp3 後為 63,移除前 64).索引由 gPackageIndex 以 `\r\n` 接合並補結尾換行(eslint `eol-last`).
- **測試**:`test/unit-entrySrc.test.mjs` 案 1(索引可載入且名單相符、型別)、案 2(逐檔可載入且與索引同參考)、案 4(副本執行 gPackageIndex,產生之索引等於已提交者且名單等於獨立判準).

### R-ENTRY-2 建置無未解析引用,產物之外部清單等於宣告

- **規則**:以 `toolg/gDistRollup.mjs`(選項寫於本檔)由目前 src 建置時,rollup 訊息不得含 `could not be resolved`(UNRESOLVED_IMPORT)與 `No name was provided for external module`(MISSING_GLOBAL_NAME);主產物 UMD 檔頭 CJS 分支之 `require(...)` 清單等於 `gDistRollup.mjs` 宣告之 `external`(現為 `['@turf/turf']`);worker 產物之清單等於 `['worker_threads']`(rollupWorker 自身注入).只斷言上述特定訊息,不斷言警告總數(Browserslist 過期、d3-interpolate 循環依賴等噪音會隨環境變動).
- **建置寫法**:依 dspec〈自有套件之發布與建置腳本〉(`'./src'`、`'./dist'`,`rollupFiles` 後接獨立給外部使用之 `rollupWorker` 產出 `dist/interp2.wk.umd.js`,選項寫於 `toolg/gDistRollup.mjs`,發布列 `script.txt:12`).產物之檢查在測試,不在 toolg.
- **站點全集**:`dist/w-gis.umd.js`、`dist/interp2.wk.umd.js`.
- **測試**:`test/unit-entryDist.test.mjs` 案 1(訊息)、案 2(主產物外部清單)、案 5(worker 外部清單與呼叫)、案 11(dist 檔名恰為三檔,`interp2.wk.umd.js` 為下游頁面直接引用).
- **發布流程無額外檢查層**:依 dspec〈自有套件之發布與建置腳本〉規則 1、4,`gDistRollup.mjs` 不另包檢查;產物之核對(建置訊息、主產物與 worker 產物之匯出名與 external)只在上列測試.

### R-ENTRY-3 產物可載入且行為與 src 相同

- **規則**:重建之主產物以 CJS 載入,匯出名單同 R-ENTRY-1;抽測函數(`convertCoordinate`、`getCentroidMultiPolygon`、`interp2` 同步模式)之結果與直接呼叫 src 者深等;UMD 全域分支(無 module/exports/define 之 vm context)可載入且鍵名同名單;重建之 worker 產物呼叫結果與 src `interp2` 深等.
- **測試**:`test/unit-entryDist.test.mjs` 案 3、案 4、案 5.建置以副本並指定 cwd:把 `src`、`toolg`、`package.json` 複製到 `test/_tmp/unit-entryDist/`,以 `spawn`(`test/tools/runNode.mjs`)指定該 cwd 執行 `toolg/gDistRollup.mjs`(`package.json` 副本供 banner 讀版號;rollupWorker 之 `temp-*.js` 亦落於此),`after` 刪除該資料夾.不得以 repo 根為 cwd 建置(行程被中止時暫存檔會留在 repo 根,而發布流程 `git add .  -A` 會帶入).

### R-ENTRY-4 公開模組不靜態引用 Node 內建

- **規則**:`src/` 頂層公開模組之靜態引用不得有 `module.isBuiltin(spec)` 為真者,以保證 bundler(webpack 5 web 不再自動 polyfill)可打包主入口與索引.Node 專用能力於執行期以 `process.getBuiltinModule` 取得.
- **盤點指令**:`git grep -n -E "from '(node:)?(fs|path|os|child_process|crypto|stream|url|util|worker_threads|events|http|https)'" -- src`(只應命中 `src/kriging-friedrich/verify_golden.mjs`).
- **站點全集**:已套 `src/writeTiff.mjs`(2026-10-14 改用 `process.getBuiltinModule('fs')`,2026-12-31 起 `path` 亦同);刻意不套 `src/kriging-friedrich/verify_golden.mjs`(開發腳本,非公開模組,import 即執行).
- **測試**:`test/unit-entrySrc.test.mjs` 案 3.

### R-WT writeTiff 為 Node 專用,執行期取得 fs

- **規則**:不靜態引用 `fs`;呼叫時以 `process.getBuiltinModule('fs')` 取得;取不到(非 Node,或 Node 早於 v20.16 之 20.x、21.x、22.0~22.2)即拋錯,訊息為 `writeTiff requires Node.js with process.getBuiltinModule (v20.16+ for 20.x, or v22.3+)`;Node 下寫出之檔案為合法 TIFF.
- **輸出格式(2026-10-14 run03,D11 之修正)**:單波段、不壓縮之 IEEE float32;宣告 `BitsPerSample:[32]`、`SampleFormat:[3]`,與資料 `Float32Array` 一致(geotiff 依值之型別寫入,宣告不得與資料不符);`PhotometricInterpretation:1`;`SamplesPerPixel` 由 geotiff 依波段數給 `[1]`;不壓縮故不需 `Predictor`;無 NoData 參數故不寫 `GDAL_NODATA`(`null` 寫為 0,`undefined`、`NaN` 寫為 NaN).讀回之像素值等於輸入之 float32 值(`Math.fround`).
- **地理參照(2026-10-14 run04,D12 之修正)**:
  - 網格語意同 interp2Grid:格點 `x = xmin + ix·dx`、`y = ymin + iy·dy`(`src/interp2Grid.mjs:203-247`),值為格點上之點估計;grds 第 0 列為最上格點列 `y = ymin + (ynum − 1)·dy`(interp2Grid 須 `inverseKeyY: true`,interp2Raster 固定如此).xmax、ymax 只是範圍上限,不影響輸出.
  - 寫 `GTRasterTypeGeoKey: 1`(PixelIsArea);`ModelTiepoint` 為左上像素之左上角 `(xmin − dx/2, ymin + (ynum − 0.5)·dy)`;`ModelPixelScale: [dx, dy, 0]`;**像素中心即格點**.
  - 不採 PixelIsPoint:GDAL 對兩種編碼解得相同之 geotransform,但 geotiff.js 之 `getOrigin`/`getBoundingBox`、OpenLayers `ol/source/GeoTIFF.js`、georaster 皆以 tiepoint 為左上角而不依 RasterType 平移,PixelIsPoint 在其上差半格(`./tmp/run04/rastertype-variants.log` 實測).
  - `opt.typeModel`:`'geographic'`(預設)寫 `GTModelTypeGeoKey: 2` 與 `GeographicTypeGeoKey`;`'projected'` 寫 `GTModelTypeGeoKey: 1` 與 `ProjectedCSTypeGeoKey`;值皆為 `opt.typeGeoKey`;其他值 reject,訊息 `invalid opt.typeModel: must be one of 'geographic', 'projected'`.
  - `opt.typeGeoKey`:有效值為 1 至 65535 之整數(`iseint`;geotiff 以 SHORT 寫入 GeoKey,`node_modules/geotiff/dist-module/globals.js:305-315`;改前實測 102100 被截為 36564、65536 被截為 0).地理型別未給或無效則用 4326(既有規則);投影型別未給或無效則 reject,訊息 `invalid opt.typeGeoKey: must be an integer from 1 to 65535 when opt.typeModel is 'projected'`.
  - 原點運算所用之參數:xmin、ymin 須為有效數字;dx、dy 須為大於 0 之有效數字(`isenum`);xnum、ynum 須為正整數(`iseint`);取 `Number()` 轉換值(R-NUM);不符即 reject,訊息為固定詞彙 `invalid <名稱>: must be <種類>`,不含值(R-MSG;2026-12-06 依 dspec K9 改,原訊息格式同當時之 interp2Grid 而回顯輸入值).
  - 所有 reject 皆發生於寫檔之前,不留檔.
  - **盤點指令**:`rg -n "GTModelTypeGeoKey|GTRasterTypeGeoKey|ModelTiepoint|ProjectedCSTypeGeoKey|GeographicTypeGeoKey|writeArrayBuffer" src`.**站點全集**:已套 `src/writeTiff.mjs`(本套件唯一寫出 GeoTIFF 之處).
- **測試**:`test/unit-writeTiff.test.mjs`(12 案:尺寸解析度與原點、地理型別 GeoKey、投影型別 GeoKey、無效 typeModel、投影缺有效代碼、像素中心＝interp2Grid 格點(範圍不整除)、原點參數之數字字串轉型、原點參數無效、無 getBuiltinModule、float32 單波段標籤、像素值、小數負數與大於 255 之值).輸入空間表 30 格以 src 與 dist、geotiff.js 與 GDAL 讀回之驗收,紀錄暫存於 `./tmp/run04/`(主控複審後可清);以 GDAL 讀回之作法(gdal3.js 裝於 tmp,非專案依賴)見 `sgud/exp/experience_20261102.md` run04 節.

### R-PATH 相對路徑於呼叫當時定案(2026-12-31;dspec〈輸入參數之檢測機制〉V25)

- **規則**:收檔案或資料夾路徑之對外函數,於檢測之後、任何等待(含交給第三方套件或串流延後開檔)之前以 `path.resolve` 轉為絕對路徑,其後只用該值;呼叫端其後切換工作目錄不影響結果.不是有效路徑者(wsemi `chkPath` 不為 `''`:非字串、空字串、含 NUL)不轉,原值交給檔案函數而得原有之錯誤;空字串轉為絕對路徑者即為工作目錄本身.`path` 與 `fs` 相同,以 `process.getBuiltinModule` 取得(R-ENTRY-4).
- **why**:`writeTiff` 於寫檔前等候一次編碼,等候期間工作目錄改變者,檔案寫到他處並覆寫該處之同名檔.
- **盤點指令**:`git grep -n -E "getBuiltinModule\('|createReadStream|createWriteStream|(read|write)File" -- src`(2026-12-31 實跑 14 命中:`writeTiff` 4 處,其中 `fs`、`path` 之取得各 1、寫檔 1、註解 1;`calcContours` 之範例註解 7 處;`buildFindPointInTiff` 之註解 1 處;`kriging-friedrich/verify_golden.mjs` 2 處,為開發腳本).
- **站點全集**:已套 `src/writeTiff.mjs` 之 `fpOut`(本套件唯一收路徑之對外入口).不適用:`buildFindPointInTiff` 之 `init` 收 `ArrayBuffer`、`Uint8Array`、`Blob`,不收路徑;其餘公開函數不讀寫檔案.
- **測試**:`test/unit-writeTiff.test.mjs` 之 R-PATH 各案(工具 `test/tools/writeTiffChdirChild.mjs`:於子行程之甲夾呼叫後隨即切換至放有同名檔之乙夾,斷言寫於甲夾而乙夾不變;不在測試行程內切換工作目錄).

### R-D9 瀏覽器端取得 turf 之方式

- **R-D9-a**:瀏覽器主執行緒注入內嵌之 turf 後,若宿主頁原已有 `window.turf`,須還原為原物件;本套件自留注入之 turf 參考,不沿用宿主之 turf(宿主可能為 v6,API 與 v7 不同).宿主原無 `window.turf` 時維持既有行為(注入之 turf 留在全域).
- **R-D9-b**:UMD 外部模組 `@turf/turf` 之全域名為 `turf`(turf 官方 UMD 設定之全域;寫於 `toolg/gDistRollup.mjs` 之 `globals`),使非 window 環境(Web Worker 先 `importScripts` turf.min.js)可取得 turf.已採:2026-10-14 真 Chromium 實測 Web Worker 先 `importScripts` turf.min.js 再載入主產物,`importTurf` 有 184 鍵、`getCentroidMultiPolygon` 得 `[1,1]`;改前同情境失敗.
- **R-D9-c**:注入失敗(Trusted Types 拋錯)、注入未執行(CSP 禁 inline、AMD 頁)時不得使整包載入失敗;`importTurf` 為 null,並以 `console.warn` 說明原因.
- **單一擁有者**:注入邏輯只寫在 `src/_importTurfBrowser.mjs` 之 `injectTurf(g, code)`(依賴注入之純函式,模組載入時以 `getGlobal()` 與內嵌碼呼叫一次).
- **測試**:`test/unit-importTurf.test.mjs`(injectTurf 之 a、c 與 Node 下 importTurf);`test/unit-entryDist.test.mjs` 於產物上以 vm 模擬:案 6(D9-b,worker 全域預載 turf)、案 7(一般頁注入後 turf 留在全域)、案 8(D9-a,宿主 turf 還原)、案 9(D9-c,innerHTML 拋錯仍可載入)、案 10(D9-c,注入未執行仍可載入).vm 之沙箱物件為 `[object Object]`,與瀏覽器之 Window 不同,故真實環境以 `./tmp/run02/acc-env.mjs` 之 Chromium 驗收補足.
- **已知限制(未修)**:AMD 頁注入之 turf 走 AMD 分支,turf 不可用(只得 warn);CSP 禁 inline 時 turf 不可用(只得 warn);worker 須先 `importScripts` turf;注入改為延遲並優先使用已打包之 turf(Q7(d))另案.

### R-NUM 數值入口以「有效數字」判定, 檢測之值即使用之值(2026-12-06, gs951;dspec〈輸入參數之檢測機制〉§3.1、K4)

- **規則**:必給參數、opt 之數值鍵、資料點與查詢點之座標值,以 wsemi `isenum`(整數用 `iseint`;opt 亦可用 `rd.num`／`rd.int`)判定,其後只用 `Number()` 之轉換值.`Infinity`、`'Infinity'`、`'0x10'`、`'0b11'`、`'1e400'`、`'1e-400'`、包裝物件一律無效.不用 `isnum`＋`cdbl`、lodash `toNumber`／`isNumber` 判數值入口.必給參數無效即拋(R-MSG);opt 無效改預設;資料點無效者略過.`ptsX*toArr` 非陣列或空陣列回 `[]`.
- **特例**:①`convertCoordinate` 之 `ps` 只收長度 2 之陣列且兩元素皆有效(先於 proj4);②`calcContours` 之 `fillOpacity`、`lineOpacity` 為 0~1、`lineWidth` 為 0 以上,0 有效;③`opt.epsilon`(clip／intersect／union／flatten)須大於 0,否則依多邊形範圍決定(2026-12-30 起,見 `rulebook_input.md` R-EPS;原為固定之 1e-12);④`buildFindPointInTiff` 讀 `Uint8Array` 只讀所視範圍(`u8arr2ab`),格值非有限數回 `def`;⑤`getBox`／`getBoxFromGeojson` 之界值非有限 number 者回 null(`Number.isFinite` 判結果值;**不把字串界值轉數字**——字串座標之比較為字典序,轉值得錯誤界值,gs951 外審 oc-deepseek 指出);`calcVoronoi` `scaleBox` 須大於 0,否則預設 1.1;⑥`getAreaRingString` 只收長度 2 之陣列(字串不當點);⑦`interp2Kriging`、`interp2Normalize` 之 `opt.scale`、`opt.ls` 須大於 0,`opt.noise` 須 0 以上,否則取預設(2026-12-30 起;原為拋 `scale need >= 0` 或以負值計算);⑧`convertCoordinate` 之座標系統名稱無法辨認時拋 `invalid cdFrom|cdTo: must be a supported coordinate system`(原為 proj4 拋出之字串,含輸入值).
- **盤點指令**:`git grep -n -E "isnum\(|ispnum\(|cdbl\(|isNumber\(|ispint\(|cint\(" -- src ':!src/kriging-*' ':!src/_turfCoreBrowser.mjs'`(2026-12-23 實跑 9 命中:`_interp1DupX` 2〔`cdbl` 之輸入已先經 `isenum`〕、`getKpFeatureFromGeojson` 1、`getPointDepth` 4、`interp2NaturalNeighbor` 2;皆見下列刻意不套).
- **站點全集**:已套 `ptsX{,Y,YZ,YZV}toArr`、`ptXYtoObj`(及 `findPointInKpBoxPolygons`、`findPointInKpFeature`、`findPointInKpPolygons`、`isPointInPolygons`、`buildFindPointInTiff` 查詢點)、`aggregatePoints`、`interp2Grid`、`interp2Raster`、`interp2Kriging`、`interp2Normalize`、`interp2NaturalNeighbor`(scale)、`normalizeArray`、`calcDelaunay`、`calcVoronoi`、`calcContours`、`convertCoordinate`、`writeTiff`、`bufferMultiPolygon`、`fixGeometryMultiPolygon`、`simplifyMultiPolygon`、`splineMultiPolygon`、`getAreaRingString`、`getBox`、`getBoxFromGeojson`、`clipPolygon`、`intersectPolygon`、`unionPolygon`、`flattenMultiPolygon`、`buildFindPointInTiff`、`interp1`(輸入與輸出皆經 `toEnum`,R-I1;2026-12-23 gi1441 起,原輸出以 `isnum`＋`cdbl` 讀而列於刻意不套;單值檢測可改用 wsemi `chkValue`,未做,因單值無效之訊息會變).刻意不套:`_interp1DupX`(`xMin`、`xMax` 先經 `isenum` 才以 `cdbl` 轉值,不會夾值;與 `w-geo` 之複本須同改,R-I2)、`getKpFeatureFromGeojson`(`isnum` 只用於取鍵字串)、`getPointDepth`(`isNumber` 判座標層數之結構偵測)、`interp2NaturalNeighbor` 之 `itv`(`isNumber` 只檢清理後之值)、`geojsonToMultiPolygon`(原始 number,R-GJ1-h)、`src/kriging-*`(移植演算法).
- **測試**:`test/unit-entryGuards.test.mjs`(〈數值入口以有效數字判定〉〈等值線樣式之零值〉〈GeoTIFF讀寫〉〈convertCoordinate座標守門〉〈aggregatePoints逐點檢測〉等).

### R-IDX 過濾、遮罩後之索引須對位(2026-12-06, gs951)

- **規則**:任何「過濾或遮罩一份清單後,以其指標取另一份清單」之處,須經對位表或原指標欄取值,不得假設兩者指標相同.①`interp2Grid`:格點指標對 `vpts`／`ipts`(`kpInx` 存 `vpts` 之指標),遮罩格 grds 為 null;②`calcDelaunay`:三角形以 `triangles.length / 3` 為界,d3 於相異點不足 3 個時之佔位(-1 或重複指標)不列;`triangles` 與 `funFindIn` 之指標指有效點;`returnPoint` 以有效點之 `ind` 取原始點;③`calcVoronoi`:逐有效點取區塊,不中斷;**`polygons[i]` 恆對應第 i 個有效點**(與 `funFindIn` 回傳之指標一致),無區塊者(重合點中非代表者、整個落在外框外)以 `[]` 佔位(2026-12-06 gs951b 依主控裁定乙;gs951 曾略過不列,使其後指標錯位);`returnPoint` 同 ②.重合座標之代表指標即 `funFindIn` 回傳者(實測:全重合至 200 點、隨機大量重複 13,062 次查詢,每個相異座標恰一指標有區塊且 `find` 回之).
- **盤點指令**:`git grep -n -E "pointsOri|kpInx|cellPolygon|triangles\[" -- src`.**站點全集**:已套上列三函數;`interp2NaturalNeighbor` 以 `indSrc`／`indTar`(有效點指標,JSDoc〈可內插範圍〉(10))自成一致,不適用.
- **測試**:`test/unit-entryGuards.test.mjs`〈interp2Grid遮罩格〉〈calcDelaunay與calcVoronoi之索引〉(三角形數以尤拉公式 2n−2−h 與 delaunator 直接輸出之三角形集合為獨立參考);`test/calcDelaunay.test.mjs`.

### R-GRID 網格間距須大於 0 且可使座標前進, 不得有不終止之迴圈(2026-12-06, gs951)

- **規則**:以間距累加座標之迴圈,間距須 `isenum(v, { gt: 0 })`,且 `v > max(|起|, |訖|) × Number.EPSILON`(否則累加不改變座標而不終止);必給參數無效即拋,opt 無效改預設.`interp2Raster` 之 `dxAgr` 預設 `dx × 2`、`dyAgr` 預設 `dy × 2`(JSDoc).
- **盤點指令**:`git grep -n -E "for \(let [xy] = " -- src`.**站點全集**:`src/interp2Grid.mjs`(兩組迴圈,已套);間距之必給站點 `interp2Grid`、`aggregatePoints`;opt 站點 `interp2Raster`.
- **已知限制(未修)**:格點數極大(範圍遠大於間距)時耗盡記憶體而非拋錯.
- **測試**:`test/unit-entryGuards.test.mjs`〈網格間距須大於0〉(含子行程呼叫 `test/tools/runCall.mjs` 加 30 秒逾時;修前紅以迴圈次數上限之替身取得,不實跑不終止之舊碼).

### R-MSG 錯誤訊息與 console 不含輸入值(2026-12-06, gs951;dspec〈輸入參數之檢測機制〉K9、V19、V20)

- **規則**:輸入無效之訊息為固定詞彙 `invalid <名稱>: must be <種類>`(鍵名、索引可帶;值不帶);console 提示不印輸入資料值(索引、鍵名與固定詞彙可).結構深度類訊息(`invalid point depth[<層數>]`,flatten／invCoord)之層數非輸入值,保留.**注入函數回傳之錯誤**(`interp2Grid`／`interp2Raster` 之 `funKriging` 回 `{ err }`,2026-12-06 gs951b):reject `funKriging returned an error`;只有內建 `interp2Kriging` 之固定詞彙(`KRIGING_ERRORS`,五句,皆不含輸入值)附於訊息,其他 err(自給函數,可能含資料值)不寫入訊息;原值置於文件載明之結構欄位 `errKriging`(V20⑥ 結構欄位屬契約資料;不放 `cause`).`interp2Kriging` 新增 `err` 詞彙時須同步 `KRIGING_ERRORS`(未同步只是訊息不附原因,欄位仍在).
- **盤點指令**:`git grep -n -E "(Error\(|err: |reject\().*\\\$\{" -- src ':!src/kriging-*'`(2026-12-21 實跑 12 命中:`invalid opt.box.${key}` 之鍵名、層數訊息〔`invalid point depth[${d}]`〕、`interp2Grid` 之 `funKriging returned an error: ${ipts.err}`〔限 `KRIGING_ERRORS`〕、`_interp1DupX` 之 `invalid ${name}`〔固定為 `px`〕與 `invalid px[${k}]`〔索引〕,其餘為已註解之舊拋錯列);`git grep -n -E "^\s*console\.[a-z]+\(" -- src ':!src/kriging-*'`(2026-12-21 實跑 6 命中:`_importTurfBrowser` 之固定訊息、`calcContours` 2 處固定詞彙、`getKpFeatureFromGeojson` 2 處只含索引、`interp2NaturalNeighbor` 之彙總警告);`git grep -n " err: " -- src/interp2Kriging.mjs`(2026-12-30 實跑 5 命中,須全在 `KRIGING_ERRORS`;樣式不寫引號,第 5 句為反引號字串).
- **站點全集**:已改 `aggregatePoints`、`interp2Grid`、`writeTiff`、`calcDelaunay`、`calcVoronoi`、`bufferMultiPolygon`、`buildFindPointInTiff`、`getPointDepth`、`convertCoordinate`、`interp2Kriging`、`interp2NaturalNeighbor`(console 之外之內部訊息)、`calcContours`(console 之資料傾印)、`getKpFeatureFromGeojson`(console).**呼叫端回呼拋錯之診斷(V20⑥,2026-12-21 gi1216)**:`interp2NaturalNeighbor` 不再以 `console.log(err)` 印使用端回呼(`funInterpFragment`／`funInterpFragments`)所拋之錯誤物件;該點仍回 `null`,改記為固定詞彙原因 `callbackThrew`(有給 `funInterpError` 時通知之,未給時併入每次呼叫一次之彙總 `console.warn`),`funInterpError` 自身拋錯記為 `funInterpErrorThrew`;彙總警告附首個回呼錯誤之安全摘要(wsemi `getDiagBriefErr`,只含錯誤類別名與代碼,不含訊息文字,診斷輸出規格 D1、D2).`interp1`、`interp2` 之 `console.log(err)` 已於 gi1431 隨失敗改為拋錯／reject 而移除.
- **測試**:`test/unit-entryGuards.test.mjs`〈錯誤訊息與console不回顯輸入值〉及各節之訊息斷言;`test/unit-writeTiff.test.mjs`、`test/getPointDepth.test.mjs`.

### R-OPT opt 只讀一般物件之自有屬性(2026-12-06, gs951 部分;2026-12-21 gi1216 全部已套;dspec V4、V11、V19、V20)

- **規則**:opt 之讀取一律經 wsemi `getOptReader`:只讀自有屬性、每鍵一次、`undefined`／`null` 視為未給、非一般物件(陣列、函數、字串、類別實例、`Map`、`Object.create(proto)`、已撤銷之 Proxy)整份視為未給、讀取拋錯之鍵視為該鍵未給(不回顯拋出值).各鍵之種類與預設不變(數值鍵為有效數字,數字字串轉值;無效取預設).同一次呼叫內讀完後只傳已檢測之值給其他函數,不把原 opt 再傳給會重讀同鍵之函數;例外:交給第三方函數 `funKriging` 之轉傳,以 `rd.rest(不轉傳之鍵)` 取已讀快照之複本(各鍵只對原 opt 讀一次;不自寫).讀取拋錯之鍵於該複本為會拋固定訊息之存取器,故複本不展開、不直接讀值:覆寫鍵以 `Object.assign(複本, {…})`,搬移鍵以屬性描述(`Object.getOwnPropertyDescriptor`).
- **共用讀取(套件內部,檔名以 `_` 起首)**:`src/_readOpt.mjs`:`supposeType`、`epsilon`、`toTurfMultiPolygon`、`returnObjArray`、`def`、`units`、`keyX／keyY／keyZ／keyV／keyInd`(`rdKey`)之預設值、檢查與警告描述各只留一份(判準函式 `isSupposeType`);`getReaderHot`(熱路徑:`opt` 為未給或空物件時回共用之空 reader,結果與新建者相同).核心函式 `_toMultiPolygonCore`、`_fixCloseMultiPolygonCore`、`_ptXYtoObjCore`、`_ptsToArr`(四個 `pts*toArr` 共用)、`_findPointInKpBoxPolygonsCore`:逐點／逐多邊形路徑不建 reader,只收已檢測值;新增 opt 鍵先查是否已有共用讀取.
- **嚴格鍵(dspec §11 K3 例外)**:只有 `writeTiff` 之 `typeModel`、`typeGeoKey`(`rd.strictEnum`／`rd.strictInt`):給了而無效即拒絕(訊息原文不變),非一般物件之 opt 以 `invalid opt: must be a readable object` 拒絕,`null` 視為未給;其餘鍵一律取預設.新增嚴格鍵須經主控裁示.
- **列舉鍵**:以 `rd.enum(鍵, 預設, 清單)` 讀,說明與預設值描述由 wsemi 自動組成(警告全文與手寫者相同).已套:`src/interp1.mjs` 之 `method`(2026-12-23 gi1441).未套(部分,排程第 1440 項之其餘 8 站,盤點 `git grep -n "one of '" -- src` 之讀取列):`aggregatePoints` 與 `interp2Raster` 之 `modePick`、`geojsonToMultiPolygon` 之 `nonAreal`、`interp2` 與 `interp2Kriging` 之 `method`、`interp2Kriging` 之 `model`、`_interp1DupX` 之 `mode`、`_readOpt` 之 `supposeType`.
- **效能界線(2026-12-21 gi1216 實測,同一量測腳本、修前修後交錯各 5 輪取最小值)**:`opt` 未給或為空一般物件之呼叫,修後為修前之 0.74～0.93 倍(`ptXYtoObj`、`isPointInPolygons`、`findPointInKpPolygons`、`findPointInKpBoxPolygons`、`findPointInKpFeature`、`buildFindPoint*` 之 `getPoint` 共 10 項);`opt` 有給鍵且資料極小時,`getOptReader` 之建立成本(約 176～195 ns,在 wsemi 內)使單次耗時為修前之 0.99～3.08 倍,22 項中有 7 項超出任務書上限(逐點函數 1.4 倍、`ptXYtoObj` 3 倍;內容與原因見 `sgud/feedback/feedback.md`).逐點路徑不得在迴圈內建讀取器;新增熱路徑須比照量測並含「有給 opt」之項.
- **盤點指令**(2026-12-21 gi1216 實跑):①`git grep -n "get(opt" -- src`:1 命中,為 `src/getAreaPolygon.mjs:108` 之註解(該函數不讀 opt,`fixClosePolygon` 亦同);②`git grep -n "supposeType !== 'polygons'" -- src`:0 命中(列舉檢查只留 `src/_readOpt.mjs` 之正向判準 `isSupposeType`);③Grep `^[^*]*\bopt\.[A-Za-z_]` 於 `src/*.mjs`:9 命中,皆為訊息字串或註解,0 處為程式讀取;④Grep `getOptReader\(|getReaderHot\(` 於 `src/*.mjs`(`git grep` 於新檔入版控後同):45 檔 55 行(`_readOpt.mjs` 4 行,其中 3 行為定義、1 行為 `warnUnknown` 之提示;2026-12-26 增 `_meshSectionInput.mjs` 3 行,2026-12-30 增 `splitAndProcGeoJSON.mjs` 1 行);⑤Grep `\.\.\.opt\b|\bopt\[|\bopt\?\.` 於 `src/*.mjs`:0 命中;轉傳 opt 全文只經 `rd.rest`:`git grep -n "rd\.rest(" -- src`(2027-01-01 實跑 3 命中)為 `interp2`、`interp2Grid`、`interp2Raster` 之 `optFwd` 各 1;`git grep -n "\.\.\.optFwd" -- src` 為 0.
- **站點全集**:全部已套.`getOptReader` 之函式:`aggregatePoints`、`bufferMultiPolygon`、`buildFindPointInKpBoxPolygons`(add、getPoint)、`buildFindPointInTiff`(init、getPoint)、`calcContours`、`calcDelaunay`、`calcVoronoi`、`clipMultiPolygon`、`clipPolygon`、`findPointInKpBoxPolygons`、`findPointInKpFeature`、`findPointInKpPolygons`、`fixCloseMultiPolygon`、`fixGeometryMultiPolygon`、`flattenMultiPolygon`、`geojsonToMultiPolygon`、`getAreaMultiPolygon`、`getAreaMultiPolygonSm`、`getAreaRingString`、`getBoxFromGeojson`、`getCenterOfMassMultiPolygon`、`getCentroidMultiPolygon`、`getKpFeatureFromGeojson`、`interp1`、`interp2`、`interp2Grid`、`interp2Kriging`、`interp2NaturalNeighbor`、`interp2Normalize`、`interp2Raster`、`intersectMultiPolygon`、`intersectPolygon`、`isPointInPolygons`、`ptXYtoObj`、`pts*toArr`(經 `_ptsToArr`)、`simplifyMultiPolygon`、`splineMultiPolygon`、`toMultiPolygon`、`unionMultiPolygon`、`unionPolygon`、`writeTiff`、`_interp1DupX`、`calcMeshSection` 與 `buildCalcMeshSection`(經 `_meshSectionInput` 之 `readSectionOpt`;同檔之 `readMesh`、`readPlane` 亦以讀取器之嚴格讀取讀必給之 `mesh`、`plane`).`buildFindPointInGeojson`、`buildFindPointInKpPolygons` 只把 opt 交給單一下游(`getKpFeatureFromGeojson`、`findPointInKp*`)讀取,不自讀.`_runByMode` 之 `readUseSync(rd)` 收 `interp1`／`interp2` 已建之 reader.
- **刻意不套**:`kriging-*`(第三方移入,不動);`normalizeArray` 無 opt(其篩選以 wsemi `arrFilterByENum`).`splitAndProcGeoJSON` 於 2026-12-30 gi1880 新增第 2 參數 `opt`,只讀 `debug`、`funLog`,並以 `ropt.known: []` 提示其他鍵.
- **轉傳與同名異義之選項(2026-12-30 gi1880)**:把 `opt` 轉傳給下層函數者,本函數自己之選項若與下層同名而意義不同,不得轉傳;會改變下層回傳形狀之選項亦同.盤點:`git grep -n -E "rd\.rest\(|warnUnknown\(" -- src`(2027-01-01 實跑 7 命中:`warnUnknown` 之定義 1,使用 `interp2` 2、`interp2Grid` 3、`interp2Raster` 1).全部轉傳者逐一比對如下,其餘同名之鍵(`keyX`、`keyY`、`keyZ`、`funValid`、`funAdjust`、`funKriging`)意義相同.

| 函數 | 鍵 | 本函數之意義 | 下層之意義 | 處置 |
|---|---|---|---|---|
| `interp2` | `method` | 內插法(`naturalNeighbor`、`kriging`) | `interp2Kriging`:擬合方式(`friedrich`、`invall`) | 不轉傳;經 `interp2` 者固定用 `friedrich` |
| `interp2` | `returnWithVariogram` | 無此選項 | `interp2Kriging`:回傳改為 `{ result, variogram }` | 不轉傳,`opt.debug` 提示 |
| `interp2Grid`、`interp2Raster` | `returnWithVariogram` | 無此選項 | 同上(改前使格點取值時拋原生錯誤) | 使用內建 `interp2Kriging` 時不轉傳並提示;使用端自給之 `funKriging` 原樣收到 |
| `interp2Grid` | `modePick` | 無此選項(座標相同之點以最後一筆為準) | 無 | `opt.debug` 提示 |
| `interp2Raster` | `modePick` | 聚合時取最小或最大 | `interp2Grid` 無此選項 | 不交給 `interp2Grid`;使用端自給之 `funKriging` 原樣收到 |

- **給了而不生效之選項**:以 `src/_readOpt.mjs` 之 `warnUnknown`(轉傳者)或 `rd.warn` 於 `opt.debug: true` 時提示,不改變結果.另有 `calcContours` 之 `inverseCoordinate`:只作用於 `returnGeojson: true` 之輸出,未給 `returnGeojson: true` 者提示.
- **測試**:`test/unit-optHostile.test.mjs`(工具 `test/tools/hostileOpts.mjs`):10 種敵意 opt(`null`、陣列、函數、字串、類別實例、`Map`、已撤銷之 Proxy、陷阱拋錯之 Proxy、繼承鍵、讀取拋錯之存取器)乘上全部公開鍵之資料驅動案,每案先以對照組確認該鍵確實改變輸出(無法鑑別者逐案附理由,限 3 案),並斷言結果與警告不含拋出值;`writeTiff` 嚴格鍵一組,轉傳(讀取拋錯之鍵、途中不讀值、自有之 `__proto__` 鍵)一組.另 `test/unit-entryGuards.test.mjs` 之「只讀自有屬性」各案;`test/geojsonToMultiPolygon.test.mjs`(含自寫讀取器之名稱掃描,故共用鍵讀取函式名為 `rdKey`,不用 `readKey`);`test/unit-interpModeUnify.test.mjs`;`test/unit-writeTiff.test.mjs`.**共用內部模組之分支與警告文字(變異驗證補入)**:`test/unit-optCoreBranches.test.mjs` 釘住 `_findPointInKpBoxPolygonsCore`(kpPgs 無效拋錯、box／pgs 無效略過而續比下一項、box 四邊含等號)、`_fixCloseMultiPolygonCore`(`no pgs`)、`_toMultiPolygonCore`(深度 0 回 `[]`、無效 `supposeType` 取預設)、`_interp1DupX`(範圍外訊息含索引)、`_ptsToArr`(單值元素只限 `ptsXtoArr`、`returnObjArray: false` 之陣列形式、`keyInd` 與輸出欄位同名及 `'__proto__'`)、`getReaderHot`;`test/unit-optWarnText.test.mjs` 以子行程執行 32 案(`test/tools/optWarnCases.mjs`),斷言 `opt.debug` 為 `true` 時無效值警告恰一則且文字為 `[tag] invalid opt.<key>: must be <desc>, using default <defDesc>`、有效值不警告(警告同 tag 同鍵每行程只一次,故不在主行程跑).新增 opt 鍵須同步補入 `optWarnCases.mjs`.
