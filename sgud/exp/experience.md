# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.

## 2026-10-14 審計 run01(任務 20261014042247:主入口可載入性)

### 環境與工具
- 本機有可借用之工具(唯讀使用,不改該 repo):playwright 1.63.0 於自有套件 w-package-tools-e2e 之 `node_modules/playwright`(瀏覽器 chromium 1243 已裝於使用者之 ms-playwright 快取);webpack 5.109.0 於自有套件 w-leaflet-vue 之 `node_modules/webpack`。以 `createRequire('<該repo>/package.json')` 取用,路徑一律寫 `C:/...` 形式,勿寫 git-bash 之 `/c/...`(node 會解析成錯的磁碟路徑)。
- 本機 Python 3.14 無 scipy,無法重現 interp3 之歷史數值。
- `npm view w-gis time --json` 之輸出為陣列包一個物件,取 `t[0]`。
- `./tmp/` 內已有 2026-06-15 之他人探測檔(bench-kriging 等),非本次產物,勿刪;本次產物集中於 `./tmp/entry-load*`。
- src、test 之檔案為 CRLF;以字串替換改碼或比對時用 `/\r?\n/`,勿寫死 `\n`(曾因此替換失敗)。`toolg/*.mjs` 為 LF。

### 建置(w-package-tools 1.1.18)之已知行為
- `rollupFiles` 會先清空 `fdTar`;在 `./tmp` 試建時務必確認 fdTar 落在 tmp 內(探測腳本以 `startsWith` 擋)。
- 以與發布相同之選項建置(`toolg/gDistRollup.mjs`):主建置 9～19 s(含 terser),worker 約 3 s。
- `rollupFile` 不接受 `onwarn`;rollup 之警告經預設 onwarn 以 `console.warn(message)` 印出,要收集就包住 `console.warn`。要取得警告之 `code` 欄位,直接以 rollup + `@rollup/plugin-node-resolve({ browser:true, preferBuiltins:false })` 建置並給 `onwarn`(rollupFile 之 runin='browser' 即此設定)。
- 在上述 browser 設定下,任何 Node 內建(如 `fs`)若未列入 `external`,警告碼即為 `UNRESOLVED_IMPORT`(與不存在之模組同碼)。w-package-tools 1.1.19 擬把未列 external 之 UNRESOLVED_IMPORT 改為建置失敗。
- `rollupWorker` 會在 cwd 暫寫 `./temp-<id>-{nw,ww,mg}.js` 並於 finally 刪除;其 both 模式之產物必外部引用 `worker_threads`(每次 2 筆 MISSING_NODE_BUILTINS),因此 `interp2.wk.umd.js` 無法由 webpack(web)打包,只能 `<script>` 或 Node 使用。
- worker 產物在 Node 內以 `new Worker(code,{eval:true})` 執行 CJS 字串:勿用 `node --input-type=module -e` 測 worker(會得 `require is not defined in ES module scope`,w-package-tools 帳本 `sgud/rule/rulebook.md`〈四之二、設計限制〉「宿主不得以 `--input-type=module` 啟動」已列為不支援);改寫成一般 `.mjs` 檔再跑。

### 本套件之事實(審計時點)
- `toolg/gPackageIndex.mjs` 依 `src/` 頂層 `.mjs`(扣 `WGis.mjs` 與 `_` 開頭)產生 `src/WGis.mjs`(`\r\n` 接合);它與 `toolg/gDistRollup.mjs` 都是 import 即執行,測試不可直接 import 它們。
- 發布流程不跑測試:`script.txt` 之 `#npm test` 為註解,w-pksupdate 只解除 `#node toolg/addVersion.mjs` 與 `#npm publish` 之註解;但 node 指令以非 0 結束會使 w-pksupdate 中止(其 `src/runScript.mjs:280`),可在建置腳本內加檢查作閘門。(2026-11-02 依 dspec〈自有套件之發布與建置腳本〉撤,改回標準寫法)
- 下游只有 w-leaflet-vue、w-maplibregl-vue:深層引用 calcContours、getCentroidMultiPolygon、fixCloseMultiPolygon、flattenMultiPolygon、invCoordMultiPolygonOrMultiPolyline、splitAndProcGeoJSON 六檔,並以 CDN `<script>` 載入 `dist/interp2.wk.umd.js`(使用 `window['interp2']`)。改動須保住這些。
- dist 之 UMD 在瀏覽器全域分支取外部模組時只會拿到 undefined 而不丟錯,所以「瀏覽器能載入」不能證明 Node／bundler 能載入;三種環境要分開驗。
- webpack 5(web)不自動 polyfill Node 內建:UMD 之 CJS 分支只要含 `require("fs")` 就打包失敗,即使 rollup 端已把 fs 列為 external 也一樣。
- `package.json` 之 `"browser":{"fs":false}` 會連 w-gis 自身之建置也一起套用(node-resolve browser:true):只加它而不把 fs 列 external,dist 之 fs 會變空模組,Node 端 writeTiff 即壞;兩者要併用。

### 盤點「引用皆可解析」時之教訓(外部複審找出我漏的 8 列軸、10 格不實)
- 引用不只靜態 import:本套件之 turf 是執行期依環境取得(`src/importTurf.mjs:25` 依 isWindow 分流;瀏覽器下 `src/_importTurfBrowser.mjs` 於載入期以 innerHTML 注入 base64 turf;非 window 下取 UMD 外部全域 `'@turf/turf'`,而此全域無人定義)。盤點時要把這類執行期引用列為軸成員。
- 瀏覽器函式庫之環境軸要含頁面執行條件:一般頁面、CSP 禁 inline、Trusted Types、CSP 缺 `blob:`、Web Worker、RequireJS、已有 AMD 載入器、jsdom;另含 Node 版本(require(esm) 之界線 20.19/22.12;`process.getBuiltinModule` 之界線 20.16/22.3)、具名／default 匯入、CDN 自動轉 ESM(jsdelivr `+esm`)。
- 「推論」與「不適用」不能代替實測:AMD、worker 兩格當初以推論帶過,複審一測就壞。
- wsemi 之 `haskey`/`isobj` 只認 `[object Object]`,對 Window、類別實例恆回 false;判斷全域物件之鍵要用 `key in g` 或 `g[key] !== undefined`。

### 執行環境:列印模式(claude -p)之等待
- 本 session 以 `claude.exe -p --output-format json` 執行(主控之 dispatch.mjs 啟動)。依官方文件(code.claude.com/docs/en/headless#background-tasks-at-exit):本輪結束後,-p 會等背景工作再給模型一輪,json 取最後一輪之結果;背景子代理受閒置上限(預設 10 分鐘,`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`)約束,主對話之背景 Bash 不受此上限(但 -p 文字模式之背景 Bash 預設時限 10 分鐘,須明給 timeout)。
- 作法:要等子代理時,掛一個明給 timeout 之背景 sleep 撐住執行,且每一輪之回覆都寫成主控要求之完整最終格式;子代理回來後在同一輪內處理完,再結束。
- 寫檔一律用 Write/Edit 工具;本次曾一度以 shell heredoc 追加檔案,違反全域規範 §12.2。

## 2026-10-14 實作 run02(移除 interp3、writeTiff 改 getBuiltinModule、D9 三項、發布閘門)

### 事故與防再犯
- **曾誤覆寫受追蹤之 `dist/`**:為驗發布閘門建了副本,卻以 repo 根為 cwd 執行副本之 `toolg/gDistRollup.mjs`;該腳本以 cwd 相對之 `./src`、`./dist` 運作,於是讀 repo 之 src、寫 repo 之 dist.已以 `git show HEAD:<path>` 寫回(md5 與 npm 1.1.6 相同).**凡執行 `toolg/*.mjs` 或 w-package-tools 之建置 API,一律以 `spawn(…, { cwd })` 明確指定 cwd,且先判斷 cwd 不是 repo 根**;Bash 禁 `cd` 不等於可以忽略 cwd.(2026-11-02 依 dspec〈自有套件之發布與建置腳本〉撤「為驗發布閘門」之背景,改回標準寫法;「以 spawn 指定 cwd 執行 toolg 腳本」之教訓仍成立,即 dspec 規則 4 之作法)
- 驗證發布閘門之正確作法:在 `./tmp/<案>/` 建副本(toolg、package.json、src;HEAD 之 src 以 `git show HEAD:<path>` 取出),以副本為 cwd 執行實際之 gDistRollup;副本在 repo 內,裸引用會向上解析到 repo 之 node_modules,不必 junction.(2026-11-02 依 dspec〈自有套件之發布與建置腳本〉撤,改回標準寫法:「驗證發布閘門」之說不再成立,gDistRollup 無閘門;「副本在 repo 內、裸引用向上解析、以副本為 cwd 執行」之作法仍沿用於測試,見下方 2026-11-02 節)

### 測試寫法
- T2 之建置走子行程(`test/tools/buildDist.mjs`),cwd 為 `test/_tmp/unit-entryDist/`,其內放 package.json 副本(rollupFile 之 getPks 讀 cwd 之 package.json 作 banner);rollupWorker 之 `temp-*.js` 亦落於此.mocha 單檔建置約 15 s.(2026-11-02 依 dspec〈自有套件之發布與建置腳本〉撤,改回標準寫法:`test/tools/buildDist.mjs` 與 `toolg/distConfig.mjs` 已刪,改為副本並指定 cwd 執行 `toolg/gDistRollup.mjs`)
- vm 模擬瀏覽器時,沙箱物件之 toString 為 `[object Object]`,與真 Window 不同(例如 wsemi haskey 在 vm 為 true、在瀏覽器為 false),vm 測試之外仍須真 Chromium 驗收.
- vm 內產生之陣列與本 realm 原型不同,`assert.deepStrictEqual` 會判不等;先 `JSON.parse(JSON.stringify(v))` 正規化.
- eslint(standard)會抓 `Object.defineProperty` 只給 setter(accessor-pairs)與 export 清單尾逗號(comma-dangle exports never).
- 已知產品缺陷之測試以 `this.skip()` 標 pending(例如 D11),不寫成放行之斷言.

### 產品事實
- writeTiff 之 D11:geotiff 之 writeArrayBuffer 依值之 TypedArray 型別寫入(`geotiffwriter.js:316-317`),與 metadata 之 BitsPerSample 無關;writeTiff 宣告 8 位元卻給 Float32Array,讀回值錯.以「寫出後用 geotiff 讀回」之探測才看得出來,只驗檔案存在與檔頭會漏掉.(run03 已改宣告 32/3 修正,見下節.)
- 複審者之探測腳本可沿用:以 node 讀原檔、做字串替換後寫成自己之副本(`tmp/run02/make-acc-scripts.mjs`).替換時要先換完整路徑,再換通用片段,否則會把寫死之路徑換壞;本次 AMD 案即因此一度誤報。

## 2026-10-14 實作 run03(D11:writeTiff 改 float32)

- geotiff 3.0.5 之 `writeArrayBuffer(values, metadata)`:BitsPerSample/SampleFormat 未給時依值之型別推得(Float32Array → 32/3),給了就照給的寫入檔頭,但資料仍依值之型別寫(`geotiffwriter.js:316-317、420-474`);兩者不一致時檔案可寫出、讀回值卻錯.其預設:Compression 1、PlanarConfiguration 1、ExtraSamples 0、SamplesPerPixel=[波段數]、PhotometricInterpretation 單波段為 1(`:366-370、428-448`).
- 讀回驗證用 `img.getFileDirectory().getValue('<標籤>')`、`getBitsPerSample(i)`、`getSampleFormat(i)`、`getSamplesPerPixel()`、`readRasters()`;比對浮點值以 `Math.fround` 取 float32 值(0.1 → 0.10000000149011612).
- `Float32Array` 轉型:`null`→0、`undefined`/`NaN`→NaN、數字字串→數值.
- GeoTIFF 1.1(OGC 19-008r4)Req 8.1:檔案 SHALL 含 GTModelTypeGeoKey;geotiff 寫入端在呼叫端已給 GeographicTypeGeoKey 時不會補,本套件輸出因而缺此鍵(D12,待裁示).GTRasterTypeGeoKey 為 highly recommended.geotiff.js 用 1.0 鍵名(投影為 `ProjectedCSTypeGeoKey`).
- 探測結果只印在 console 就無法被複核:報告要引用之數據一律另存檔(本次 dist 讀回與 null/NaN 探測於定稿前重跑,存為 `tmp/run03/dist-readback.json`、`probe-nodata.log`).定稿前逐項核對報告之數字與紀錄檔(本次因而更正 `package.json` 之增刪歸屬:+2/−2 與 lockfile +10/−10 為主控先前之相依更新).

## 2026-10-14 實作 run04(D12:writeTiff 之 GeoKey、RasterType 與原點)

### 以 GDAL 實測 GeoTIFF(本機無 GDAL/QGIS/rasterio 時)
- 用 gdal3.js(GDAL 之 WASM 版,2.8.1,約 42 MB):`npm i gdal3.js@2.8.1 --prefix <repo>/tmp/<案>/gdaljs --no-audit --no-fund`,只裝在 tmp,不進專案依賴.
- Node 用法:`require('<...>/gdal3.js/node.js')` 得 `initGdalJs`;**`initGdalJs({ path })` 之 path 會被接在 cwd 之後**,須給相對 cwd 之路徑(給絕對路徑會變成 `<cwd>\C:\...` 而找不到 `gdal3WebAssembly.data`;不給則找 `<cwd>/node_modules/gdal3.js`).`(await Gdal.open([fp])).datasets[0]` → `await Gdal.gdalinfo(ds, ['-json'])` → `Gdal.close(ds)`.
- gdalinfo 之 JSON 若含 `nan`(例如原點為 NaN),gdal3.js 解析失敗而拋錯,探測要包 try/catch.
- GDAL 之 `geoTransform` 恆為像素角;PixelIsPoint 檔讀入時 GDAL 自行平移半格(RFC 33),故像素中心一律以 `gt0 + (i+0.5)·gt1`、`gt3 + (j+0.5)·gt5` 計.

### 事實
- **缺 GTModelTypeGeoKey 時 GDAL 讀不出座標系統**:run03 版輸出被讀為無名稱之 ENGCRS,並報 `PROJ: proj_get_ellipsoid: CRS has no geodetic CRS`;補上後讀為 GEOGCRS WGS 84(4326)、TWD97(3824)或 PROJCRS「TWD97 / TM2 zone 121」(3826).
- geotiff.js 之 `getOrigin`/`getBoundingBox`(`geotiffimage.js:860-878、963-975`)、OpenLayers 10.11.0 `ol/source/GeoTIFF.js`(第 153-155 行)、georaster 1.6.0 `src/parseData.js`(第 87-91 行)皆以 ModelTiepoint 為左上角,不依 GTRasterTypeGeoKey 平移;只有 GDAL 處理 PixelIsPoint.故點值網格以「PixelIsArea＋原點外推半格」編碼,各讀取端皆正確.
- geotiff 寫入端以 SHORT 寫 GeoKey(`globals.js:305-315`),大於 65535 之代碼被靜默截斷(102100 → 36564、65536 → 0).
- interp2Grid 之格點自 xmin、ymin 起算(`x = xmin + ix·dx`),ymax 一般不在格點上(interp2Raster 之資料範圍即如此);以 `(xmin, ymax)` 當左上角會偏半格以上.

### 流程教訓
- run02/run03 我照抄既有之 `ModelTiepoint: [0,0,0,xmin,ymax,0]`,把「ymax 為影像上側邊界」寫進 JSDoc,範例與測試也用了與 interp2Grid 不一致之參數(xmin 10、xmax 13、xnum 3).這是把既有碼當規格(全域規範 §2.1 第 5 條).函數參數若與另一函數之回傳對應(writeTiff 之參數即 interp2Grid 之回傳欄位),**要先讀產生端之語意再寫文件與測試**.
- 測試要能分辨地理參照:以值記錄格點索引(`v = ix·1000 + iy`),讀回後以讀取端之語意求每一像素中心並與格點比對;只比對原點常數抓不到「範圍不整除」之偏移.

## 2026-11-02 gis267(toolg 改回 dspec 標準寫法;測試改為副本並指定 cwd 執行 toolg 腳本)

- **測試驗建置之作法**:把 `src`、`toolg`、`package.json` 複製到 `test/_tmp/<案名>/`,以 `spawn(process.execPath, ['./toolg/gXXX.mjs'], { cwd })` 執行(helper `test/tools/runNode.mjs`);副本在 repo 內,裸引用向上解析到 repo 之 `node_modules`,不必 junction;建置訊息取子行程之 stdout＋stderr,再以正則找 `could not be resolved`、`No name was provided for external module`.
- **變異要能打到被測腳本本身**:驗 `gPackageIndex` 時,副本若先刪掉 `src/WGis.mjs`,`_.pull(ltfs, fnIndex)` 即成空操作,改壞它測試仍綠(8 組變異中唯一首輪未紅者);副本須放佔位之 `WGis.mjs` 供腳本覆寫.
- **已安裝 w-package-tools 1.1.21**:`rollupFiles` 內建 `cleanFolderStrict`,且「未列 `external` 且無法解析之裸引用」建置即失敗(其 JSDoc 第 29 行),故 UNRESOLVED_IMPORT 類問題多半在建置階段即以非 0 結束;無 `genDocsExams.mjs`,主控未提交之 `toolg/gDocsExams.mjs` 在此機執行得 `ERR_MODULE_NOT_FOUND`.
- **在套件根實跑建置會動到受追蹤之 `dist/`、`docs/`**(`cleanFolder.mjs` 清空兩者):實跑前先備份於 `./tmp/<案>/before/`,實跑後比對(`w-gis.umd.js` 與 `.map` 位元組相同;`interp2.wk.umd.js` 僅 rollupWorker 隨機暫存識別字不同;docs 每檔僅 JSDoc 時間戳一行不同),再自備份還原,避免工作樹多出無實質差異之產物.`quiet-run` 以 cmd 執行,`./node_modules/.bin/jsdoc` 之寫法不通,改 `node node_modules/jsdoc/jsdoc.js -c .jsdoc`.
- 測試鎖排隊曾達 8 分鐘,測試前先備妥全部改動,避免重複排鎖.

## 2026-11-02 r3gis(interp1 交給 wsemi 之值先清理;wsemi 第 3 輪下游先行)

- **wsemi 第 3 輪尚未發布時的前瞻驗證作法**:在測試工具寫「嚴格版」替身,以 `node:module` 的 `register` 載入 ESM 解析鉤,只把 `src/interp1.mjs` 對 `wsemi/src/interp1.mjs` 的引用導向替身(鉤以 `parentURL` 結尾 `/src/interp1.mjs` 且不含 `/node_modules/` 判斷,替身自己仍引用真實 wsemi,不會迴圈);測試在子行程(`--import` 該鉤)跑案例集並輸出 JSON,同一案例集另跑真實 wsemi,兩者結果字串相等.行程內無法 mock ESM 的靜態引用,子行程＋解析鉤是不改 src 的唯一接縫.
- **替身要有兩種變體**:契約只說「無效元素原位 `{err}`」,未說物件／陣列元素如 `{ x }` 是否仍收;`faithful`(同 wsemi 現行取值)下修前碼結果與修前相同(0 差異),只有 `numberOnly`(物件、陣列元素亦無效)下修前碼才變(109 案中 76 案);所以單看「結果相同」會漏,須同時記錄交給 wsemi 之值(替身內的偵測,斷言皆為有限 number)才抓得到修前碼把 `[{ x, ind }]` 物件陣列交給 px 的做法.
- **舊判定的實害(修前實測)**:`isnum`＋`toNumber` 讓 `'0x10'` 變 16、`'0b11'` 變 3、`'1e-400'` 變 0 參與內插;`Infinity`／`'1e400'` 當內插點會輸出 `{ x: Infinity, y: null }`,單值時經 `cdbl` 變 `{ x: 1.7976931348623157e+308, y: null }`;數據點 `y` 為 `'0x10'` 時被讀為 16,`'Infinity'` 時輸出變 `Number.MAX_VALUE`;`new Number(283)` 被當 283.
- **`interp1` 的 `{ err }` 恆以物件回傳**(早於 `_sync` 之檢查直接 return),不論 `useSync`;`_async` 的 reject 只在 `_sync` 結果含 `err` 字串時才發生,實際不會.
- **stairs 的 `opt.xMax = Infinity` 是可用功能**(最後一階延伸至無限,x 超界仍得最後一階的 y),與 dspec 第 19 項(`Infinity` 改用預設)相衝;本輪 wsemi 契約未涉及 `xMin`／`xMax`,故不動並列為已知限制 L5.
- **變異驗證腳本要處理 CRLF**:工作樹之 `src/*.mjs` 為 CRLF,多行字串替換須先把 `\r\n` 正規化為 `\n` 再套用、寫出時還原;8 個變異中 4 個因此首輪「字串未命中」而被誤當未變異.未命中必須顯式報告,不可當作通過.
- **`npm i wsemi@^<版>` 的副作用**:會把 `package.json` 結尾換行補上(原無結尾換行)、把 `package-lock.json` 頂部 `version` 同步為 `package.json` 之版號;前者以 Edit 還原,後者屬同步結果.wsemi 1.9.44 之 `interp1.mjs` 與 1.9.42 相同(行號一致,仍用 `isnum`),修前碼在兩版下 109 案輸出位元組相同.
- eslint 的 `no-new-wrappers` 會擋測試中刻意用的 `new Number(…)`(包裝物件為無效輸入的測試對象);在測試檔頂以 `/* eslint-disable no-new-wrappers */` 並註明理由.
- 工作樹內檔案多為 CRLF(autocrlf):`Edit` 之 `old_string` 避免跨行;整檔重寫用 `Write`(LF,git 正規化後無差異).

## 2026-11-13 gis-hull(interp2NaturalNeighbor 可內插範圍與 opt.limitInsideHull;使用端 Gitea #139)

- **「凸包外為 null」只是註解之原意,實作從來是正方形**:`interp2Normalize` 之 `st` 把 x、y 以同一邊長(較大範圍)正規化,`interp2NaturalNeighbor` 之 `vbox=[0,0,scale,scale]` 只為讓 d3 的 Voronoi 有界,`getNz` 只擋 vbox 外.修前之外推值(正方形內、凸包外)隨遠點增減而變(10 點範例 `(600,500)`:220.48 → 另加 1 個遠點 147.55).見規則帳本 R-NN1.
- **凸包內靠邊界點之值也受正方形影響**(提案說「凸包內抽樣點不變」,抽樣不足):量法=複製 `src` 到 `./tmp/`,把兩處 `.voronoi(vbox)` 改成放大之外框(`[-K·scale, -K·scale, (K+1)·scale, (K+1)·scale]`,判定範圍之 `vbox` 檢查不動),比對凸包內點.凸包內點之區塊於「距凸包邊 d、邊長 L」時外接圓半徑約 `L²/(8d)`,稀疏資料(10 點、範圍 1130)下大於正方形邊長者甚多;K=0、1、3、10 之值逐步收斂(`(1050,201)`:106.1、116.6、137.7、141.6).`K=100` 之隨機點比對中曾見 polybooljs 印 `Zero-length segment detected`(推測外框過大使其容許誤差失準,未逐點查證),K≤10 之結果才拿來當收斂依據.此為既有行為,任務限制凸包內之值不得改,故只文件化(L6).
- **d3-delaunay 對共線點之處理**:`Delaunay.from` 遇全部共線會對座標加約 `1e-8·長度` 之 sin／cos 擾動,`hullPolygon()` 回傳 3 個帶擾動之頂點(窄凸包,首尾相同),不是原始點;2 點、1 點回傳 `[[a],[b],[a]]`、`[[a],[a]]`.故凸包判定不可直接用它.≥3 點共線時修前碼仍給數字(3 點水平共線 `(0.5,0)` → 1.496,精確線性應為 1.5),其值受擾動影響,不可信;2 點時 d3 之座標不被擾動(外審 terra 實測 `Delaunay.from` 前後 `points` 相同),修前之數字(`(0.5,0.4)` → 1.466)是退化輸入之副產物,不可一概歸因於擾動.
- **自建凸包之寬度判準**:`width = 2·(面積之 2 倍)/周長`(狹長三角形約為真寬度);用「首點與末點之直線」量寬度會在近垂直線上選錯軸,所以不用.容許距離以「點至邊所在直線之外側距離 ≤ 1e-9·scale」計(與邊長無關),比外積門檻 `1e-12·scale²` 穩定.
- **浮點使邊上之點略偏外側**:十進位小數之邊上點(如 `(330.579, 8.025)` 在 `(174,3)-(953,28)` 上)正規化後外積為負之機率不低(取 t=i/2000 掃描,約 40% 在 0 容許距離下被判在外),所以必須有容許距離;測試以此類點鎖定(變異「容許距離=0」於第一版測試仍存活,補此案後才被殺).變異驗證時,**存活之變異要回頭找「能區分它之輸入」,不是改容許**.
- **測試對照修前碼之作法**:`unit-interp2NaturalNeighborHull.test.mjs` 與 `unit-makeHullTester.test.mjs` 以環境變數 `W_GIS_SRC_DIR` 指定 `src` 資料夾(`git archive HEAD src | tar -x -C ./tmp/<案>/orig` 取修前碼;變異碼同法複製後以 Edit 改);經 `quiet-run` 時直接在 Bash 加環境變數前綴(`W_GIS_SRC_DIR=... node quiet-run.mjs ...`),會繼承至 cmd 子行程.修前碼(外審修正後之最終測試)30 案紅(預設值、凸包外、極端 scale 之凸包外等),其餘 22 案綠(= 期望值確為修前實測值).
- **外審(terra,max)找到之數值穩定性問題**:凸包判定以原座標計算時,`scale: 1e-165` 之面積乘積下溢為 0(凸包內之點被當成退化而回 null)、`scale: 1e155` 之外積溢位為 NaN(`NaN < x` 為 false,凸包外之點被當成在內)、座標平移 1e9 時 shoelace 面積因抵銷而失真.作法:凸包運算前先平移並縮放為內部座標(最大範圍為 1)、面積以第 1 個頂點為基準、比較用取反寫法使 NaN 判為在外;此類「外積／面積」之判定凡用原座標者都應先檢查尺度與平移不變性.另 `Infinity` 之原始點使 `interp2Normalize` 之範圍為無限,修前碼對內外點皆回 2.5(無意義值),不可當作「凸包內之既有值」而保留.
- **以獨立判準交叉**:測試用 `@turf/turf` 之 `convex`＋`booleanPointInPolygon` 判凸包內外(隨機點不落邊界),不用被測之凸包函數自證.
- **舊缺陷(L7,已於 2026-11-13 gis-l7 修正)**:`funInterpFragments` 之 `msg.funInv` 內部呼叫 `inv(vv, 2)`,`dir` 只收 `'x'`、`'y'`、`'z'`,實際呼叫會拋 TypeError 而該點回 null(被 `addPoint` 之 try/catch 吞並 `console.log`).`g_interp2NaturalNeighbor.mjs` 之註解曾示範 `msg.funInv(msg.v)`,實際跑不通.
- **L7 根因與軸之確認(勿臆測)**:`git log -S"inv(vv, 2)"` 追到 b967f01(2025-01-07 加 `funInv`):當時 `interp2Normalize` 之 `st` 為陣列 `[x, y, z]`、`inv(iv, i)` 以索引取值,`2` 即 z 軸;後 65d806d 把 `st` 改為以 `'x'`、`'y'`、`'z'` 為鍵,此呼叫端漏改.`msg.v` 為「各鄰點 `rA*z` 之總和」,z 已正規化,故還原軸為 `'z'`.**測試以 x、y、z 三軸之 min 互異(21、-378、22)區分所還原之軸**(錯軸變異 `'x'`、`'y'` 皆被殺).`funInv` 僅供讀取:回呼回傳 `msg.funInv(msg.v)` 會被 `itv` 內之 `inv(nz, 'z')` 再還原一次(實測 97.29 → 22107.85),JSDoc 範例註解與 `g_` 檔已註明.
- **流程教訓**:`Write` 之 `file_path` 含中文資料夾時逐字複製(`開源`≠`开源`):曾因簡體字在套件庫根下多建了孤兒資料夾(含一個檔),發現後只刪自己剛建之檔與空夾並回驗;寫檔後以 `ls` 確認落點(全域 §7).另 Bash 工具之守門 hook 會擋 `cd`(連 `cd .` 也擋),一律用相對路徑或絕對路徑.

## 2026-11-14 gis145(interp2NaturalNeighbor 改為 Liang & Hale 之 Sibson 精確權重;使用端 Gitea #145)

- **分離成因之作法**:同一點算三種值——1.1.27、「精確但同樣裁切於正方形」(參考解給固定框)、「精確不裁切」;前兩者之差為數值原因(①②),後兩者之差為裁切(③).再以「只改 tmp 內 d3-delaunay 副本之門檻」之變體分開②與①:極小群中把②之門檻改為恰為 0 後只消失 3/119 點,①(polybooljs 絕對容許值 1e-12 拋錯被吞)才是主因.不要把總偏差歸給提出方標示之單一機制.
- **草案之參考解與實作共用座標轉換**:草案測試之「精確解」是在其 `(x-min)/range` 捨入後之座標上算的,與原始座標之精確解於群半徑 1e-11 之極小群差 6.5e-5,故其測試看不出這個誤差.判準須以原始輸入之 double 為準(`test/tools/sibsonExactRef.mjs`),並用不經被測函數任何前處理之資料路徑.
- **不捨入之內部座標**:2 之冪次縮放＋只在 Sterbenz 成立時平移(全部同號且最大絕對值 ≤ 2 倍最小絕對值),判定式與權重即等同原始座標;極小群之誤差由 6e-3 降至 1.4e-14.凸包容許值仍以「正方形邊長之倍數」換算到內部座標(`TOL_HULL * side`).
- **備援之必要性要用壓力測試決定,不要用「從未觸發」之印象**:曾因對抗案例 0 次觸發而移除 BigInt 備援,壓力測試(含極小群與凸包邊附近,約 3.9 萬點)立刻出現 1 點負面積檢查不過(內插點在相距約 1e-8 之兩點之間、新區塊極狹長,浮點外心誤差相對於遠方鄰點之被奪面積過大),恢復後該點以精確解得 0 差.觸發夾具已收入測試(16 點).
- **BigInt 字面值**:`0n` 等使不支援 BigInt 之環境載入整包時語法錯誤;改為首次走備援時才建立常數,並以 try/catch 包住精確路徑(無 BigInt 時該點 null＋告知).測試以暫時把 `globalThis.BigInt` 設為 undefined 驗證.
- **cmd 下帶環境變數跑 mocha**:quiet-run 以 cmd 執行,寫 `cmd //c "set W_GIS_SRC_DIR=<夾>&& npx mocha …"`(Git Bash 下 `/c` 會被轉成 `C:/`,須寫 `//c`;`set X=…&&` 之間不可有空格).以 node 之 `execSync` 帶 `env` 跑 mocha 時,用 `process.execPath` 加 `node_modules/mocha/bin/mocha.js`,`npx` 會失敗而無輸出.複製 `src` 作變異副本須遞迴(`fs.cpSync`),`src/kriging-*` 為子資料夾.
- **相依之去重**:直接相依 `delaunator@5.1.0` 後,d3-delaunay 之 `delaunator@5` 亦去重為 5.1.0(原 5.0.0);5.0.1、5.1.0 只減小包體與加型別,calcDelaunay、calcVoronoi 之測試不變.`robust-predicates@3.0.3` 置頂層,turf 之 concaveman、line-intersect 仍巢狀 2.0.4.
- **偵測之正規化要用局部尺度**:外審 terra 以實跑縮小出 4 點反例(內插點夾於相距 1e-13 之兩點之間),權重差 1.5e-3 而全部檢查通過——局部座標偏離除以最遠鄰點距離,把沿極短方向之錯誤稀釋掉.改除以 Σw|p−x| 並容許 1e-12 後即攔下.判斷「是條件數問題還是外心本身」時先印出鞋帶項絕對值和:此例只約 2 倍面積(未相消),誤差在外心座標,鞋帶條件估計抓不到;Kahan 外積對精度無可量之差.兩者皆量過後不採.
- **兩種浮點失準要兩種檢查**:①內插點夾於極近兩點之間(新區塊窄)→局部尺度之局部座標檢查;②原始點呈極狹長帶(衝突三角形狹長、外心遠達範圍之 1e3~1e5 倍)→「8ε×外接圓半徑平方和÷面積」之條件估計.只用其一時綜合模糊測試之最大差為 5.1e-11,兩者並用為 1.1e-13.判斷要哪一種檢查時,先印 Σ|鞋帶項|÷面積(看是否相消)與最遠多邊形頂點距離(看外心是否極遠).
- **極遠查詢點**:robust-predicates 之 `orient2d` 於座標約 1e146 以上溢位為 NaN,`Math.sign(NaN)` 使 `s<0`、`s===0` 皆為 false 而被當成「在內」;內部座標絕對值 >1e100 者直接投影,並在走訪中把 NaN 視為定位失敗.
- **外審額度用盡時之殘留**:codex 額度用盡前寫於 `out/` 之探測腳本與 session 紀錄(`~/.codex/sessions/…/rollout-*.jsonl` 之 `agent_message`)仍可讀,逐支改引用路徑後對本 src 重跑即可核實其發現;本輪 9 條皆由此重建.

## 2026-11-26 t665(geojsonToMultiPolygon;使用端 Gitea #217)

- **洞被當實心之機制(實測)**:`getPointDepth` 只看座標層數,Polygon 座標(環之陣列)為深度 2,預設 `supposeType: 'polygons'` 把各環各包一層成獨立 polygon(`src/toMultiPolygon.mjs:137`);同幾何為 MultiPolygon 座標(深度 3)則原樣返回.`buildFindPointInGeojson` 吃整份 GeoJSON 經 `getKpFeatureFromGeojson`→turf,依 type,不受影響.
- **深度 3 時 `toMultiPolygon` 回傳輸入本身**(同一參考),`fixCloseMultiPolygon` 以 `rs.push(rs0)` 就地補封閉:`isPointInPolygons(p, mp)` 會改動呼叫端傳入之環.新函數回傳複本,故讀入之 GeoJSON 不被後續判斷弄髒(測試以未封閉環 + `isPointInPolygons` 後之輸入快照鎖定,不斷言 `fixCloseMultiPolygon` 之內部長度).
- **既有函數對含高程位置之處置**:`getPointDepth` 要求位置恰為 2 個數字(`ip3 === 2`),`[x,y,z]` 位置使 `toMultiPolygon`、`isPointInPolygons` 拋 `invalid p[<整個座標>]`(訊息帶座標值,不屬本輪).空環(`[[]]`、`[ring, []]`)交 `isPointInPolygons` 拋原生 `TypeError: Cannot read properties of undefined`,故新函數於入口拒絕空環.
- **opt 判斷與 wsemi 函數**:`isobj`／`isarr` 以型別標籤判定且對已撤銷之 Proxy 不拋錯(回 false),比 `Array.isArray`、`Object.getPrototypeOf` 安全;`isobj` 收類別實例,`isearr` 把 `['']`、`[null]` 當空,不可作資料陣列判定.`pickOpt` 之 try/catch 使 `isobj(opt)` 守門對「已撤銷 Proxy」變成冗餘,守門由「帶有效鍵之陣列、函式、`Date` 當 opt」之案鎖定(變異 M21 曾因此一度等價,補案後被殺).
- **測試夾具之陷阱**:三角形之洞若有頂點落在外環斜邊上,洞內／外判定落在邊界而與預期相反(曾以 `(43,4)` 判洞內為 true,該點恰在洞之斜邊上);洞與洞內測點須嚴格位於外環內部,測點避開邊上.
- **變異作法(鏡像根)**:每個變異於 `./tmp/<案>/mut/<id>/` 複製整個 `src` 與新測試檔、只改新模組之一處,以該夾為 cwd 跑 `node <repo>/node_modules/mocha/bin/mocha.js`(相依向上解析至 repo 之 `node_modules`,無目錄連結);錨點出現次數不為 1 即中止(曾因改寫程式後舊錨點消失而被攔下);全程在同一個 `quiet-run --lock` 內跑完,38 個約 1 分鐘.修前紅為鏡像根內只有舊 `src`:新測試載入即 `ERR_MODULE_NOT_FOUND`(無摘要行,離開碼 1).
- **獨立複審(sonnet,唯讀)找到而自審漏掉者**:`opt` 鍵為存取器且拋錯時原錯誤外洩(`get(opt,…)` 在 try 之外);位置於驗證後再讀一次(存取器可令驗證與取值內容不同);空環不一致;巢狀過深之堆疊溢位以「可讀」訊息回報(文件載明);容器寬鬆處理無文件亦無測試.測試鑑別力之缺口:位置為 `{x,y}` 物件、MultiPolygon 內 polygon 為 `{length:0}`、第 4 個數字無效、空環皆無案,補後各變異被殺.
- **2026-11-27 t677 收斂改用 `getOptReader`**:①wsemi 之警告去重表為行程內共用(同 tag 同鍵一次),故既有「同一測試內多次呼叫各期待一則警告」之案須先 `getOptReader.resetWarned()`(`catchWarn` 預設重設,驗「每行程一次」之案以 `keep` 參數不重設);②`getOptReader` 對陣列、函式、`Date` 之鍵照讀,與 R-GJ1-f「非一般物件整份視為未給」不同,`isobj(opt)` 守門須保留(拿掉之變異被「帶有效鍵之函式 opt」案殺);③`rd(key, def, check, desc, defDesc)` 之警告字樣為 `[tag] invalid opt.key: must be desc, using default defDesc`,取 desc=`one of 'throw', 'skip'`、defDesc=`'throw'` 即與自寫版逐字相同;④測試掃描器掃全部 `src/*.mjs`(64 檔)而非單檔,並以正例自測。
- **流程**:Git Bash 呼叫 `decision-log.mjs` 時任務資料夾須寫 `C:/…` 正斜線(反斜線被 shell 吞掉而得「任務資料夾不存在」);`sed -i` 被守門 hook 擋下,改 Edit;eslint 之 `no-new-wrappers` 擋 `new String(...)`,測試以 `Object('skip')` 取得字串包裝物件.
- **2026-12-01 gis800 跟 wsemi 1.9.91 之 `getOptReader`**:①上條 ② 已失效:1.9.91 起 `getOptReader` 依 dspec V4 以原型判定一般物件(陣列、函式、`Date`、`Map`、類別實例皆整份視為未給),`isobj(opt)` 守門成冗餘且以型別標籤判定而與 V4 不一致(帶自訂 `Symbol.toStringTag` 之一般物件、`arguments` 物件被誤當非物件,並會讀 `Symbol.toStringTag`),故移除;判斷依據是「拿掉守門之變異對舊測試等價(舊測試全綠)」,再補只有 V4 判定抓得到之案.**使用端為補依賴之缺口而加之守門,於帳本與經驗寫明「依賴補上即移除」之觸發條件**,否則依賴補上後守門靜默變成第二套不一致之判定.②1.9.91 起 `opt.debug` 為 `true` 時讀取拋錯之鍵亦警告(同一固定字樣,`funLog` 之 `reason` 為 `'unreadable'`),舊案「讀取拋錯不警告」轉紅;依賴之 README〈Next release〉逐條對照本庫測試中「不警告」「讀取拋錯」之斷言即可預先找到.

## 2026-12-06 gs951(缺陷修正與入口檢測收斂)

- **全套約 35 秒**(`npm test`,595→651 案),本套件不必拆分測試範圍.
- **既有測試也可能是缺陷輸出之指紋**:`calcDelaunay` 之測試與 JSDoc 範例只列 10 個三角形(實際 13 個,迴圈以點數為上限).修三角形類缺陷時以尤拉公式 `2n−2−h` 作獨立參考,即可判定舊期望值是否截斷.
- **d3-delaunay 之佔位**:相異點不足 3 個時 `triangles` 為 `[h0,-1,-1]` 或 `[h0,h1,h1]`(`dist/d3-delaunay.mjs:1449-1458`),列三角形時須濾掉;`cellPolygon(i)` 對重合點回 null(`_cell` 之 `inedges[i] === -1`),對超出點數之 i 回垃圾而非 null,故迴圈要以點數為界,不能靠回傳值判終.
- **會不終止之舊碼取修前紅**:鏡像根內以字串替換為每個網格迴圈加次數上限(`loop-cap`),不實跑舊碼;新測試中可能不終止之案以子行程加 30 秒逾時呼叫(`test/tools/runCall.mjs`),變異批次亦套迴圈上限.
- **終止判定**:`dx > max(|起|, |訖|) × Number.EPSILON` 可擋「間距相對座標過小而累加不改變座標」之不終止(僅 `gt: 0` 擋不住,如 xmin=1e20、dx=1).
- **改 `ptsX*toArr` 之有效值判定會同時改變查詢點行為**:`interp2NaturalNeighbor` 既有測試以 `Infinity` 查詢點走「告知」路徑,收斂後 `Infinity` 被略過,要保住該路徑須改用有限而內部座標溢位之查詢點(原始點縮至約 1e-30、查詢 1e300).
- **R-OPT 收斂時之鍵名一致性**:本套件自 `opt` 解析 `keyX` 等後又把整份 `...opt` 轉傳下層者,須以解析值覆蓋(`{ ...opt, keyX, keyY, keyZ }`),否則非一般物件 opt 之原值只在下層生效而兩層不一致.
- **外審(opencode deepseek 免費版)**:模型仍會呼叫 `bash`(`wc`、`echo`)而被拒結束;提示詞明寫禁用 shell 並給 `continueLoopOnDeny: true` 後可完成,收回時須檢查回覆確有審查內容.

## 2026-12-06 gs951b(`calcVoronoi` 佔位對位、kriging 錯誤原因)

- **d3-delaunay 之代表指標**:重合座標只有一個指標在三角網內(有區塊),`Delaunay.find` 回的就是它(實測:全重合至 200 點〔delaunator 超過 20 元素改用快速排序仍為指標 0〕、隨機大量重複 13,062 次查詢 0 例外),故以 `[]` 佔位即能保證 `polygons[funFindIn(p)]` 含 p,不需另做代表指標對映.
- **「略過」與「佔位」**:輸出陣列若與輸入(有效點)指標有對應承諾或有回傳指標之查詢函數,無結果之項須佔位;略過會讓其後全部錯位.
- **`{ err }` 回傳之下游**:`pmSeries` 走訪 `{ err: '…' }` 物件時對字串寫屬性,拋 `Cannot create property 'z' on string '<err 原文>'`——原因成雜訊且 err 原文進訊息;接受注入函數回傳值之處須先判 `{ err }`.

## 2026-12-21 gi1431(`interp1`、`interp2` 之失敗改為拋錯／reject,兩模式共用一份;規則帳本 R-I3)

- **做法**:核心函式(`interp1Core`、`interp2Core`)只寫一份,回傳結果、回傳 `{ err: 字串 }` 或拋錯;`src/_runByMode.mjs` 之 `runByMode` 依 `opt.useSync` 轉為同步拋 `Error` 或非同步 reject 字串.`_` 開頭之檔不列入套件索引(`toolg/gPackageIndex.mjs`),故不增公開匯出.
- **reject 字串之相容**:既有 reject 內容不變——`{ err }` 者為其字串,例外者為 `String(拋出值)`(含 `TypeError: ` 等前綴);同步 `Error` 之 `message` 取同一字串,不另加前綴.
- **不展開整個 `opt` 交給下游**:`interp1` 原以 `...opt` 交給 wsemi,wsemi 會再讀一次 `opt` 之各鍵;`opt.useSync` 為讀取拋錯之存取器時,展開使同步與非同步之行為分歧(`runByMode` 視為未給而取預設,下游卻因展開而拋錯).改為只交付 wsemi 與 `_interp1DupX` 讀取之 `mode`、`keyX`、`keyY`、`xMin`、`xMax`;wsemi 日後增讀新鍵時須補列.
- **前後對拍(修前碼取自 `git archive HEAD` 之複本)**:用 `util.inspect` 比兩模式之值,失敗案比「同步拋 `Error` 之 message ＝ 修前 `err` 字串」「非同步恆為 Promise 且 reject 同字串」;對拍工具之負向對照(把「新」指向修前碼)須使全部失敗案轉紅,否則工具無鑑別力.非同步呼叫須自己包 `try` 以區分「同步拋錯」與「reject」,否則同步拋錯會被誤記成 reject.
- **兩模式測試工具之坑**:不可 `{ ...opt, useSync: true }`(展開即觸發存取器),改 `Object.defineProperty` 附加;`structuredClone` 亦讀存取器,存取器案以工廠函式每次現造 `opt`;`useSync` 為非布林之案須含 `'true'`、`1`、`0`、`null`、`undefined`、`{}`、`[]`、`new Boolean(true)`、`NaN`、函式、`Symbol`、`false` 等.
- **worker 產物須以複本試建**:`toolg/gDistRollup.mjs` 之 `rollupFiles` 會清空目標資料夾,不得於套件根執行;複本(複製 `package.json`、`src`、`toolg`,以複本為 cwd)建出之 `dist/interp2.wk.umd.js` 於 Node 以 `require` 載入即可呼叫.修前後之 worker 產物對有效輸入與非同步失敗之字串相同;`useSync: true` 呼叫 worker(不支援)修前 resolve `{ err }`、現以 `Error` 物件 reject.
- **範例之期望值要實跑**:`examples/ex-getCentroidMultiPolygon.html` 第 2 例之期望值註解為舊值(`[33.666…, 0.333…]`),實跑為 `[25.25, 0.5]`(與第 1 例相同,封閉由 `fixCloseMultiPolygon` 處理).
- **JSDoc 欄位所在函式要核對**:`buildFindPointInKpBoxPolygons` 之 JSDoc 在不收參數之 `Build()` 上,內部 `add(name, pgs, opt)` 無 `@param` 區,補 `opt.supposeType` 時併入 `@returns` 之 add 一句,不在 `Build()` 上加不存在之參數.

## 2026-12-21 gi1216(公開函數與內部模組之 opt 讀取全面改 `getOptReader`;規則帳本 R-OPT)

- **結構**:逐點、逐多邊形之內層路徑不建讀取器;各函數拆為「公開殼(建一個讀取器、讀齊、交值)」與 `_*Core`(只收已檢之值,不再讀 `opt`).一次呼叫只讀一次 `opt`,讀完只把已檢之值交給套件內其他函數(交給第三方函式之 `...opt` 為唯一例外,見下).同類重複讀取抽為 `src/_readOpt.mjs` 之 `readSupposeType`、`rdKey`、`readEpsilon`、`readToTurfMultiPolygon`、`readReturnObjArray`,`ptsX*Arr` 四者共用 `_ptsToArr.mjs`.
- **成本實測(Node v24.22.1)**:`getOptReader` 建立約 176～195 ns、已建讀取器單鍵讀取約 8 ns、原 `get(opt, k)` 約 20 ns.建立成本在 wsemi 內,本套件無法降;熱路徑以 `getReaderHot`(opt 未給或為空一般物件時共用唯一空讀取器,判定為 `Object.getPrototypeOf(opt) === Object.prototype` 且 `getOwnPropertyNames` 為空,包 try/catch)使預設路徑回到修前 0.74～1.2 倍;有給 opt 且資料極小之呼叫仍超出 1.4 倍(已列提案).效能比較須用同一支量測腳本、修前修後交錯各 5 輪取最小值,且須含「有給 opt」之項,只量預設路徑會看不到成本.
- **`...opt` 交給第三方函式(`funKriging`)**:`getOptReader` 把非一般物件整份視為無效,故以 `forwardAll(rd, opt)` 由 `rd.status`、`rd.read` 之快照取自有可列舉鍵,略過讀取拋錯者,`__proto__` 鍵以 `defineProperty` 設,非一般物件回空物件;不直接展開 `opt`.
- **只靠對拍才找得到之舊行為**:`interp2Kriging` 修前把 `keyInd`、`returnObjArray` 一併轉傳給下游,`returnObjArray: false` 時下游拋 `invalid nx: must be a valid number`;改為只交付已檢之值後該輸入得正常結果.298,869 案對拍僅此 2 組差異,讀碼時未見.
- **對拍工具先驗鑑別力**:首版「0 差異」不可信——有夾具缺引數、有一變體層數過深而整函數全數拋錯(成功 0 筆),種入之預設值變異未被辨出.改為逐函式統計成功筆數、拋錯筆數、相異輸出數,並以 7 個種入單點缺陷之複本驗工具(全數辨出)後才採信;含鍵名改寫之函數,夾具之鍵組合須與資料欄名一致(另以固定種子抽約 5% 不一致者).
- **掃描型測試會撞新取之名**:新輔助函式取名 `readKey` 觸發 `test/geojsonToMultiPolygon.test.mjs` 之 R-GJ1-f 掃描(樣式 `function readKey|pickOpt|readOpt|optReader`),改名 `rdKey`.新增輔助函式前先 Grep 測試目錄內之名稱樣式掃描.
- **敵意 opt 矩陣之寫法**:全部公開函數共用一份資料驅動測試(`test/unit-optHostile.test.mjs` 與 `test/tools/hostileOpts.mjs`),每案含(未給、空物件、有效值之)對照組,要求有效值使輸出改變,否則敵意值之斷言空轉;敵意值含 `null`、陣列、函數、字串、類別實例、`Map`、已撤銷之 `Proxy`、繼承鍵、讀取拋錯之存取器,並斷言輸出與警告皆不含被拋出之值.對照組空轉之案(如 `interp2Grid` 之 `keyX`:替身不看鍵)須改夾具,不得放寬斷言.
- **嚴格鍵只限規格列舉者**:`writeTiff` 之 `typeModel`、`typeGeoKey` 以 `rd.strictEnum`、`rd.strictInt` 讀(`null` 視為未給;非一般物件拒絕 `invalid opt: must be a readable object`),其餘鍵讀取失敗皆取預設;想升為嚴格之鍵只提主控裁示,不自行實作.
- **eslint 之坑**:案例物件之屬性名 `call` 於 `c.call(x)` 觸發 `no-useless-call`(改 `run`);建構子以小寫名 `new` 觸發 `new-cap`(以大寫別名,別名宣告須放在全部 `import` 之後,否則 `import/first`).
- **背景指令不以 `&` 結尾**:`run_in_background` 之指令內再加 `&`,工具立即回報「已完成」而實際仍在跑(本輪一次);判斷是否完成看 `tmp/quiet-run/` 之摘要檔而非完成通知.
- **mutcheck 之基準**:工作樹含他輪未提交改動時,以 `--base-dir`(改前副本之根)而非預設 `--base HEAD`,否則把他輪之改動行一併變異.候選 983 個(改動行含整檔新增之 `_*.mjs`,故大量為搬移自舊檔之既有邏輯),逐案約 16～18 秒(全套 13 秒加寫入與回驗),取樣採預設上限 200 個(各運算子平均、固定種子 954);先以 320 個起跑估得全程逾 95 分鐘,為留餘裕中止後以 `--restore` 還原並回驗(`restore OK`、src 差異統計與中止前一致)再重跑,**估時須在起跑前以 `--dry --est-test` 與實測逐案耗時換算,不以基準耗時直接乘**.
- **`getDiagBriefErr`**:使用端回呼拋錯時,不印原錯誤;併入既有之彙總警告(同一個 `errCount`、自訂固定詞彙原因碼 `callbackThrew`、`funInterpErrorThrew`),另以 `getDiagBriefErr(err, { format: 'text' })` 附第一個錯誤之摘要(型別名),有 `funInterpError` 時以同一原因碼通知.
- **變異驗證之結果與處置**:抽樣 200／983,首輪 129 殺、71 存活;存活分三類——①警告文字(描述、預設值描述、tag)改動:`getOptReader` 之警告同(tag, key)每行程只出一次,主行程之測試無法重複驗,故以子行程逐案實跑(`test/unit-optWarnText.test.mjs`＋`test/tools/optWarnCases.mjs`、`optWarnProbeChild.mjs`;每案先給有效值斷言不警告、再給無效值斷言警告全文恰一則),新增 opt 鍵須同步補一案;②共用內部模組之分支(`_findPointInKpBoxPolygonsCore` 之 box 邊界、`_ptsToArr` 之迴圈上界與 `keyInd` 覆蓋、`forwardAll` 之 `__proto__`、`getReaderHot` 之共用空讀取器等)缺直接測試——補 `test/unit-optCoreBranches.test.mjs`;迴圈上界多一格之變異(`i < n`→`i <= n`)要靠「索引 n 為計數用存取器、斷言讀取次數為 0」才辨得出;③等價者 12 個,不憑口頭宣告:以可重跑之差異對拍腳本(`equiv-evidence.mjs`,置於任務交付夾而非套件內)對單點變異之模組複本與原模組對拍(含非等價對照,對照必須轉紅工具才可信).補案後只重跑存活之 id(`--rerun … --ids … --out <新夾>`),結果自動寫回首輪 `survivors.md` 之處置欄.
- **mutcheck 執行中不讀、不探 `src/`**:它就地改寫 `src/` 再還原,期間讀檔或以 `node -e` 探測會看到被變異之檔(本輪一次讀到 `_readOpt.mjs` 之 `===` 被改成 `!==` 而差點誤判現況);要看原文讀 `<out>/orig/` 之副本,跑完後以 `git diff --no-index --stat <改前副本> src` 回驗 `src` 還原(統計與跑前相同)且結果 `integrity.restoreBad` 為空.
- **修前紅之取法**:`tmp/…/prered` 放「修前 src 之複本＋修後測試與 `test/tools`」,以複本根為 `--cwd` 跑(`node_modules` 沿祖先目錄解析,不建連結);測內部新模組之檔(`unit-optCoreBranches`)於修前碼載入即 `ERR_MODULE_NOT_FOUND`,會使整次 mocha 中止,須自檔案清單剔除並於報告註明「修前無該模組」.mocha 之離開碼即失敗案數(本輪修前 135).

## 2026-12-23 gi1441(`interp1` 計算溢位之點改為 `null`;規則帳本 R-I1、L5、L13)

- **`cdbl` 會夾值**:`isnum` 收 `±Infinity`,`cdbl` 把它轉成 `±Number.MAX_VALUE`,讀「計算輸出」時用這一組會把溢位變成看似有效之有限數.讀輸出一律用 `isenum`＋`Number()`;輸入端已先經 `isenum` 者用 `cdbl` 才不會夾值(`_interp1DupX` 之 `xMin`、`xMax`).
- **溢位不一定得到非有限數**:linear 之分母(x 差)溢位而分子有限時得 0,stairs 之中點溢位時取到前一階,都是有限而錯誤之值,「非有限即 null」之輸出判定攔不到(L13).審「溢位」時須逐一看公式之每個中間值,不只看最後結果.
- **已知限制寫「上游改了須重評」者要有會轉紅之測試**:L5 寫明 wsemi 改收緊須重評,而測試只比對「真實與嚴格版 wsemi 結果一致」、未釘數值;wsemi 於 2026-11-16 改以 `isenum` 判定 `xMin`、`xMax` 後,兩邊一起變而測試全綠,帳本錯了五週才被發現.此類限制須以具體數值釘住.
- **夾具須先斷言走到該類**:`Infinity`、`-Infinity`、`NaN` 三類之輸出修後同為 `null`,只看輸出無從分辨夾具是否真的溢位;測試先對內部模組(`src/_interp1DupX.mjs`)取原始值斷言其類別,再驗公開函數之輸出.
- **對拍之夾具要含兩端**:隨機輸入須混入 `±Number.MAX_VALUE`、`-0`、次正規數與三成大數量級資料,否則「把真正之 `MAX_VALUE` 也變 null」「`-0` 變 `0`」之缺陷辨不出;本輪以 11 個種入缺陷之複本驗工具,全數辨出後才採信.
- **`rd.enum` 取代手寫列舉**:警告全文(含預設值描述)與手寫者逐字相同(`test/unit-optWarnText.test.mjs` 之 `interp1 method` 案未改而綠),可直接換.
- **機器滿載時 `unit-entryDist` 之建置鉤子會逾 180 秒**:平時建置約 10～20 秒,全機 CPU 近 100% 且同時另跑一組 mocha 時逾時,其後 `after` 之刪除因建置子行程仍開著檔案而 `EPERM`,留下 `test/_tmp/unit-entryDist`(下次執行之 `before` 會先清).同一次取鎖內不要把全套與另一組測試並行.

## 2026-12-26 gm1632(新增 `calcMeshSection`、`buildCalcMeshSection`;規則帳本 R-MS1)

- **找鄰近不用均勻格子**:一條橫跨全域之長邊加上大量小輪廓時,格子大小怎麼取都會退化成平方(長邊落在所有格,或一格塞滿小邊).改用依中位數二分之範圍盒樹後,與軸平行或分段細密之形狀都接近線性.
- **範圍盒樹對細長斜線仍是平方**:斜向之平行柵片(如散熱片)、共用一點之放射狀細片,各線段之範圍盒彼此重疊,32,000 段要數十秒;量測形狀只取與軸平行者就看不到.改以線段兩端點之 4 個座標二分、節點範圍取起點盒與終點盒之凸包後才接近線性.複雜度之測試形狀須含「細長、斜向、多條共用一點」.
- **機器滿載時用執行次數驗複雜度**:耗時(含 CPU 時間)同一輸入可差 2 倍以上,看不出是雜訊還是平方;改以 `inspector` 之 `Profiler.startPreciseCoverage({ callCount: true, detailed: true })` 比較兩種大小下各程式區塊之執行次數,與負載無關,且直接指出哪一行是平方成長.小規模之耗時數字「看似線性」不算數,本輪即因此漏判一次.
- **查找結構要單獨對逐一比對全部線段之結果**:以「起點加上兩端之差」還原終點會差末位,使恰接觸於端點之線段漏列;切面之案例表、隨機對照與新舊逐位對拍全數通過而看不到,單獨以隨機、格點、共用端點之線段逐一比對才現形.範圍判定一律用原座標.
- **換演算法後要量常數**:複雜度改對了,一般形狀卻慢 3 倍;熱路徑之閉包、陣列解構、`subarray` 改為直接取值後才回到原速度.
- **巢狀深者不可記下全部外圍輪廓**:同心多層時「每個輪廓列出所有包住它的」本身就是平方;只記最近之外圍,其餘由它推得,只有相交時才逐一重算.
- **「與三角形次序無關」不只要先排序**:邊長、面積之加總也隨次序差末位,拿來排序或比大小就會換結果.排序鍵先量化(單位取無理數倍,常見比例才不落在分界),並以 20 種隨機次序逐位比對全部案例,單靠幾個案例抓不到.
- **歸組規則用「有無共用頂點應得同一結果」查**:同一組實體,把接觸處之頂點共用或各自獨立,面積應相同;以此一對一比對,找出照字面逐一判定孔洞時桿件穿過空腔、兩空腔交叉兩種算錯之情形.
- **隨機實體之參考解先扣掉設計事實**:「整個落在別的實體內者為孔洞」是規則,不是聯集;隨機產生之方塊會有約一成落入此類,不先歸類就會被當成大量不符而看不見真正之缺陷.
- **`Float32Array` 案之期望值要用同型別另算**:座標不是 2 之次方分數時單精度有捨入,拿雙精度之結果逐位比對必紅.
- **滿載時量耗時比用主執行緒之 CPU 時間**(`process.threadCpuUsage`,Node 23.9 起):牆鐘時間會把被其他行程搶走之時間算進去,同一形狀每次加倍之比由 2 跳到 8;CPU 時間之計時單位約 16 毫秒,小輸入須重複多次取平均.

## 2026-12-26 gm1632b(切面計算之外部審查與修正;規則帳本 R-MS1)

- **取中位數之分割值不可固定取中間者**:點依(x,y)排序後,同一 y 範圍重複兩次(例如左右兩條邊界之切點)即成「兩段遞增者前後相接」,中間者恰為最大,每次只去掉幾個,60,000 條開放線要 31 秒.隨機形狀與 15 種既有形狀都碰不到.改為走訪量逾 8 倍即排序,一般輸入之結果逐位不變.
- **總量會把平方項稀釋掉**:以執行次數驗複雜度時,全部程式碼之總量每次加倍 2.3～2.5 倍仍像近線性,逐函數比才看到 3.4～4.0 倍.判準用「占比 1% 以上之各函數」之最大者,小規模即可辨出.展開運算(`[...a, x]`)不列在區塊次數內,另以計數之陣列迭代器量元素數.
- **形狀清單沒列到之組合要自己想**:17 種形狀皆近線性後,由讀碼找「迴圈內再走訪另一集合」之處,才看到「一個輪廓同時被 n 個輪廓穿過、內部又有 n 個孔洞」為平方(25,000 → 51,000 條線段為 3.56 倍,改後 2.39 倍).耗時案在小規模看不出來,執行次數案(各 400 個)為 3.99 對 2.28.
- **存活之變異可能指出真缺陷**:「拿掉整個節點直接加總之捷徑」存活,為它造案(梳狀輪廓,各齒內一個孔洞)時發現原碼於此形狀本來就用不到捷徑:樹只依絕對寬度二分,輪廓寬而扁時幾乎只依 x 二分,齒頂與齒邊混在同一節點.32,000 → 64,000 條線段為 3.48 倍.全部之樹都改相對寬度會使其他查找變慢(互相穿插之孔洞 2.15 → 2.55 倍),故只改判內外之樹,改後 1.90 倍.
- **執行次數案之形狀要有範圍小於 1 者**:把「寬度大於 0」改成「大於 1」之變異,在範圍 10 以上之形狀看不出來;形狀縮小為 2048 分之 1(2 之次方,不增加捨入)後,單一函數為 3.94 倍.
- **以對拍證明等價前,先確認輸入走得到該分支**:只在「某座標之全體寬度為 0」才不同之變異,第一次造之稜柱走不到(側面之對角線在切面上多出中間點),執行次數與原碼一字不差才看出來;改用錐面,並在副本內計數走到之次數後才採信.
- **耗時案之小者要量夠久**:CPU 時間之計時單位約 16 毫秒,小者合計只有 31 毫秒時誤差可達 5 成,同一份程式即時綠時紅;先增加重複次數使小者達 100 毫秒以上再比.
- **精確覆蓋率要在函數第一次執行前啟動**:啟動前已編譯之函數沒有各區塊之次數,第一次量到之數字偏低;測試因此以獨立子行程執行.
- **`push(...陣列)` 約 12 萬個元素即拋 `RangeError`**:小規模測試一律通過.內部函數可直接餵合成之圖形驗大量資料,不必由網格算起(150,000 條約 2 秒).
- **比較「關係是否改變」要看增也要看減**:只列新增之相交,原本相交而減點後分離者就漏掉;隨機 3,000 組中有 4 組.
- **改內插之起算端會使末位捨入改變**,逐位對拍因此全紅而看不出其他改動之影響:另做一份「改前碼只加這一項」之副本作中間版,其餘改動對中間版逐位比對,這一項單獨以最大座標差驗(3.6e-15).
- **減點對末位捨入敏感**:截面為點對稱者(橢圓、矩形)最遠點有兩個同距之候選,末位不同即選到不同之點;環數、相交數與偏離上限不變,但留下之點可差一個.對拍有減點者不能要求逐點相同.
- **無效值之測試形狀須使「被轉為 0」也看得出來**:原本之形狀在容許值為 0 時與預設結果相同,把檢測改成 `Number(v) >= 0` 仍全綠.

## 2026-12-26 gis3(切面減點後之關係判定;規則帳本 R-MS1-c)

- **共用之函數換了輸入來源,要重查其前提**:求輪廓相交與包含之函數原只用於未減點之輪廓(不同輪廓至多共用一點、不於該處穿過、面積小者不會包住大者),減點後拿同一函數再算一次時三項都不成立:頂點恰落在他邊上、兩輪廓共邊、面積次序對調,而函數不報錯.改前先列出函數所依賴之前提,逐條看新輸入是否仍成立.
- **退化情形要用整數格產生**:隨機實數座標之輪廓幾乎不會頂點落在邊上或共邊,修正前之程式對拍 50,000 組仍全數相符;改以整數格上之多邊形,不符之 304 對中 303 對為「有接觸」者.參考解用 BigInt 有理數,不受容許值影響.
- **「還原過多」也是錯**:只比最後之關係是否與未減點者相同,會漏看關係本來沒變卻被還原者(減不下來而不報錯);對拍須同時計各類之還原個數,並逐一說明還原原因(自交、關係改變、因他環還原而改變).
- **放寬查找範圍會失去「首查即中」**:找最近之外圍輪廓原只查編號較小者(面積較大),第一個多半即成立;改為全部都查後,巢狀輪廓須先逐一否決其內之全部輪廓,單一函數每次加倍為 3.94 倍.改為維持原次序,面積次序有變才依新次序另查一次,為 2.24 倍.既有之耗時案看不出來,執行次數才看出.
- **存活之變異又指出設計缺陷**:「只記第一次之結果」之變異存活,原想列為等價;為它造案時發現同一群互相穿插之實體,兩成員各依自己之外框判定會得到不同結果(一為實體,一列入合併).改為整群判定一次.

## 2026-12-30 gi1880(外部審查發現之修正;規則帳本 R-PURE、R-GJ2、R-OWNKEY、R-EMPTY、R-EPS、R-DOC、R-OPT)

- **本庫函數互相依賴「就地改寫」時看不出來**:環之首點是就地補上的,呼叫端之陣列因此多一點,而回傳值正確、測試全綠.驗「不改寫輸入」須以深層凍結之輸入呼叫全部公開函數,只比對回傳值查不到.
- **轉傳 `opt` 時,同名之鍵不一定同義**:`interp2` 之 `method` 是內插法,轉到 `interp2Kriging` 成為擬合方式而一律無效;`returnWithVariogram` 會改變下層回傳之形狀,使上層取值時拋原生錯誤.新增轉傳或新增下層選項時,照帳本 R-OPT 之表逐鍵比對.
- **固定之絕對容許值與座標單位綁在一起**:polybooljs 用同一個值比長度與面積,範圍縮小 1e6 倍時面積縮小 1e12 倍,全部邊界都被視為重合.把座標以 2 之冪次縮放到範圍約為 1 再算,既有輸入之結果逐位元不變;若以 10 之冪次縮放則末位會變而無從逐位對拍.
- **偏離原點之小地塊要另計捨入誤差**:二度分帶座標(約 2.6e6)之 10 公尺地塊,座標本身之捨入相對於範圍約 5e-11,大於 1e-12;只用範圍之比例時共邊仍會拋錯,故容許值另取捨入誤差之 16 倍.
- **JSON5 解析器會自行 `console.warn`**:字串內含 U+2028、U+2029 時即印;先以原生 `JSON.parse` 解析,失敗才交 JSON5,標準 JSON 就不會多出訊息,大檔也較快.
- **文件與程式之出入以語法樹查,不以人工讀**:本輪文件類之發現(多載、漏載之選項、參數名不同、匯入路徑不存在)全可由「簽名對 `@param`」「讀取之鍵對 `@param [opt.X]`」機械查出;已固定為 `test/unit-docsMatch.test.mjs`.改 JSDoc 或選項後先單跑它.
- **比對文件範例之工具不可用空字串串接程式區塊**:前一塊以 `//` 註解結尾時會吃掉下一塊而誤報差異,以換行串接.
- **`mesh.*` 之類巢狀參數與 README 之 API 表**:API 表由 `modifyReadme` 依 JSDoc 產生,手改標記區內之文字會被下次發布覆寫;要寫給使用端之說明放在標記區以外.
- **既有之 README 範例要含新行為之反例**:破壞性變更逐項寫「改前、改後、使用端要做什麼」,並以程式逐句實跑核對.本輪草稿曾把 `interp2Normalize` 才有之還原函數寫進 `normalizeArray` 之說明,查程式後才改正.
- **聯集等運算「不拋錯」不等於算對**:只驗不拋錯與面積近似時,看不出 polybooljs 之三種靜默錯誤——兩塊相接於一點時串成 8 字形之一個環(面積相減)、無法閉合之鏈整條略去、容許值過大時把鄰近頂點併至邊上.以「聯集＋交集＝兩塊之和、差集＋交集＝第 1 塊」之恆等式與點抽樣核對才查得到;輸入要含座標取整至有限小數位之相鄰地塊,只用未取整之隨機形狀時全部通過.
- **空結果改為回 `[]` 之前,先分清「真的沒有」與「算不出」**:原本之 `no pgs` 同時代表兩者;直接改為 `[]` 會把 polybooljs 缺環之情形變成靜默之空結果,故須先有缺環之判定.
- **容許值重試之次序**:先試最小值再放大.放大可解決共邊偏離,但會把鄰近頂點誤併;離原點遠者之首選容許值已較大,再放大時實際出錯過.
