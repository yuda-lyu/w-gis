# 現況(state)

本檔只記當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證之版本),不寫過程(過程見 `sgud/exp/experience.md`).規則之內容見 `sgud/rule/rulebook.md`.

## 一、功能與對應

| 功能 | 狀態 | 規則帳本 | 測試檔 |
|---|---|---|---|
| 主入口 `src/WGis.mjs`(64 個公開模組)可載入;索引由 `toolg/gPackageIndex.mjs` 產生 | 完成 | R-ENTRY-1 | `test/unit-entrySrc.test.mjs`(含副本執行 gPackageIndex) |
| 公開模組不靜態引用 Node 內建 | 完成 | R-ENTRY-4 | `test/unit-entrySrc.test.mjs` 案 3 |
| 建置產物 `dist/w-gis.umd.js`、`dist/interp2.wk.umd.js` 之外部清單、匯出與行為 | 完成 | R-ENTRY-2、R-ENTRY-3 | `test/unit-entryDist.test.mjs`(副本並指定 cwd 執行 `toolg/gDistRollup.mjs`) |
| 瀏覽器端取得 turf(注入、宿主還原、失敗降級、worker 全域) | 完成;已知限制見帳本 | R-D9-a/b/c | `test/unit-importTurf.test.mjs`、`test/unit-entryDist.test.mjs` 案 6～10 |
| `writeTiff`(Node 專用,float32 單波段,地理參照) | 完成 | R-WT | `test/unit-writeTiff.test.mjs` |
| `interp1` 交給 wsemi 之數據點與內插點先清理為有效數字(`isenum`＋`Number()`),內插點以純數字陣列交付;無效值由本套件略過或回 `{ err }`,處置寫於 JSDoc;有效輸入結果與修前逐字相同;已以「第 3 輪嚴格版」wsemi 替身前瞻驗證 | 完成(2026-11-02 r3gis);wsemi 依賴 `^1.9.44` | R-I1 | `test/interp1.test.mjs`、`test/unit-interp1WsemiStrict.test.mjs` |
| `interp1` 之數據點含相同 x 時輸出沿用 wsemi 1.9.108 之取值(`src/_interp1DupX.mjs` 處理後才呼叫 wsemi),在「重複 x 即回 `{ err }`」之 wsemi 後續版下結果相同;wsemi 回整組 `{ err }` 時以 `{ err }`／reject 回報 | 完成(2026-12-08 gg1009,未提交未發布) | R-I2 | `test/interp1.test.mjs`、`test/unit-interp1WsemiStrict.test.mjs` |
| `interp2NaturalNeighbor` 可內插範圍與 `opt.limitInsideHull`(布林,預設 `true`:凸包外回 null 且不呼叫回呼;`false` 時凸包外投影至最近凸包邊之兩端點線性;凸包邊上與容許值內一律兩端點線性;正方形不再限制);凸包判定為自建 `src/_makeHullTester.mjs` 與三角網之精確走訪 | 完成(1.1.27 發布 limitInsideHull;2026-11-14 gis145 改投影,未發布) | R-NN1 | `test/unit-interp2NaturalNeighborHull.test.mjs`、`test/unit-makeHullTester.test.mjs` |
| `interp2NaturalNeighbor` 凸包內之 Sibson 精確權重(Liang & Hale;delaunator＋robust-predicates;內部座標不捨入;偵測＋BigInt 備援;`opt.funInterpError`;回呼 `method`、`ps` 只列權重 >0) | 完成(2026-11-14 gis145,未提交未發布);破壞性變更見帳本第三節 | R-NN2(L6 已修) | `test/unit-interp2NaturalNeighborSibson.test.mjs`(判準 `test/tools/sibsonExactRef.mjs`)、`test/interp2NaturalNeighbor.test.mjs` |
| `interp2NaturalNeighbor` 之 `funInterpFragments` 回呼收到之 `msg.funInv`(將正規化 z 還原為原始 z 之尺度,僅供讀取;回傳值仍須為正規化值):原內部呼叫 `inv(vv, 2)` 拋 TypeError(`st` 改以字母為鍵時漏改),已改 `inv(vv, 'z')` | 完成(2026-11-13 gis-l7,未發布);L7 已修 | L7 | `test/unit-interp2NaturalNeighborFunInv.test.mjs` |
| `geojsonToMultiPolygon`(新增,非破壞):依 GeoJSON 之 type 把 FeatureCollection、Feature、Polygon、MultiPolygon、GeometryCollection(物件或 JSON/JSON5 字串)轉成 MultiPolygon 座標,Polygon 之內環保留為同一塊之洞;null／未給 geometry 與空座標略過;點線類預設拋錯、`opt.nonAreal: 'skip'` 略過;回傳複本;輸入無效拋固定訊息且不含輸入值.`toMultiPolygon`、`isPointInPolygons` 之 `opt.supposeType` 補 JSDoc(行為不變);另 15 檔同句 JSDoc 於 t665b 補同一註記(17 列皆含,純註解) | 完成(2026-11-26 t665、t665b,未提交未發布);暫行項見帳本 R-GJ1「暫行與待辦」 | R-GJ1(a~k) | `test/geojsonToMultiPolygon.test.mjs` |
| 數值入口以有效數字判定、過濾／遮罩後索引對位、網格間距、錯誤訊息不回顯值、缺陷同檔之 opt 讀取;`calcDelaunay` 列全部三角形、`interp2Raster` `dxAgr` 預設 `dx×2`、`convertCoordinate` 只收長度 2 座標 | 完成(2026-12-06 gs951,未提交未發布);破壞性變更見 README〈Breaking changes〉與帳本第三節 | R-NUM、R-IDX、R-GRID、R-MSG、R-OPT | `test/unit-entryGuards.test.mjs` |
| 其餘等值線、內插、多邊形運算等函數 | 既有 | — | `test/<函數名>.test.mjs` |

## 二、發布與建置(`toolg/`)

- 依 dspec〈自有套件之發布與建置腳本〉(主控之跨套件規格)之標準寫法,A 型一般套件.現有檔案:`addVersion`、`modifyReadme`、`gPackageIndex`、`cleanFolder`、`gDocsExams`、`convertTurfCode`、`gDistRollup`(`'./src'`、`'./dist'`,`rollupFiles` 後接獨立給外部使用之 `rollupWorker` 產出 `dist/interp2.wk.umd.js`).發布列序見 `script.txt`(使用者維護).
- 2026-11-02 已移除 `distConfig.mjs`、`checkDist.mjs`、`getIndexNames.mjs`(原為修正輪自創之共用設定與檢查層);產物之檢查改在測試.本套件不另立 toolg 寫法之規則.

## 三、已知缺口與待辦

- `toolg/gDocsExams.mjs`(主控未提交之批次改動)改呼叫 `w-package-tools/src/genDocsExams.mjs`;本機已安裝之 w-package-tools 1.1.21 無此檔,執行得 `ERR_MODULE_NOT_FOUND`.待上游新版安裝後方可執行(非本套件問題).
- 已知限制 L1～L4、L5、D10 見帳本第二節,未修;L6(正方形裁切)、L7 已修(見上表與帳本).L5:`interp1` 之 `opt.xMin`／`opt.xMax` 原樣交給 wsemi(`Infinity` 使 stairs 該側無界);wsemi 後續輪次若改收緊須重評.
- `interp2NaturalNeighbor` 之「空腔結構不符」與「精確備援亦不過」兩條路徑無法以公開介面構造(壓力 116,186 點 0 次),只由程式審查與變異覆蓋其上游;下游 w-maplibregl-vue、w-leaflet-vue 之 `AppCTRContourSetInterp2.vue` 示範頁(經 `dist/interp2.wk.umd.js`,`method: 'naturalNeighbor'`)之等值線會隨凸包內之值改變(無 e2e 案例涵蓋).
- `geojsonToMultiPolygon`(R-GJ1)之 opt 讀取經 wsemi `getOptReader`(2026-11-27 起;警告每行程每鍵一次、支援 `opt.funLog`);2026-12-01 起依 wsemi 1.9.91:`opt` 本身之一般物件判定亦交 `getOptReader`(dspec V4,本函數之 `isobj(opt)` 守門已移除),`opt.debug` 時 `nonAreal` 讀取拋錯亦警告(`reason: 'unreadable'`),見帳本 R-GJ1-f;暫行項:含高程之位置交既有深度推定函數會拋錯;`findPointInKpFeature` 之 JSDoc 列有 `opt.supposeType` 而程式碼不讀(已於該列註記「並未使用此選項」,移除該列待另案),`buildFindPointInKpBoxPolygons`、`findPointInKpBoxPolygons` 之程式碼讀 `opt.supposeType` 而 JSDoc 無該列(未補).
- `arrGroupByMaxmin`、`arrLookupByMaxmin`、`strTruncate`:本套件 `src/` 內 0 站點(2026-11-02 盤點,指令見 R-I1),本輪無須處理.
- 入口檢測收斂之餘項(排程第 951 項後續輪):`get(opt, …)` 改 `getOptReader`(37 檔、95 處,帳本 R-OPT)、18 檔重複之 `opt.supposeType` 列舉檢查抽為套件內函數;`interp1` 之單值檢測待 wsemi `chkValue`(排程第 920 項).
- 已知但未修(gs951 觀察):格點數極大時耗盡記憶體(帳本 R-GRID);`flattenMultiPolygon`、`invCoord*` 之層數訊息仍帶層數(非輸入值).

## 四、最近一次驗證

- 2026-11-02(任務 20261102075126 gis267):`npm test` 全套綠(案數見該任務報告);以套件根依 `script.txt` 序實跑 cleanFolder→jsdoc→gDocsExams→convertTurfCode→gDistRollup:`dist/w-gis.umd.js` 與 `.map` 與改前位元組相同,63 個匯出同名同型,`dist/interp2.wk.umd.js` 僅隨機暫存識別字不同;gDocsExams 因上列缺口未能執行.
- 2026-11-02(任務 20261102171617 r3gis):`npm test` 全套 439 passing、0 failing(含新增 20 案);`interp1` 修前修後 109 案差分:有效輸入 77 案 0 差異,含無效值 32 案中 24 案依 R-I1 改變、8 案(非數字之無效內插點)不變;嚴格版替身下修後碼 0 差異、交給 wsemi 之值 0 違規.
- 2026-11-13(任務 20261113225446 gis-hull,未提交未發布):`npm test` 全套 504 passing、0 failing(新增 `unit-interp2NaturalNeighborHull` 52 案、`unit-makeHullTester` 13 案;`unit-entryDist` 案 3、案 5 增對重建產物之 `limitInsideHull` 斷言);新測試對修前碼 30 案紅(其餘 22 案為凸包內與 `false` 之修前值,確為修前實測值);11 個變異皆被殺;外審 terra(max)一位提 12 條,皆屬實或部分屬實、0 誤報,已改程式、文件與測試(R-NN1-d2、d3).
- 2026-11-13(任務 20261113225446 gis-l7,未提交未發布):`npm test` 全套 512 passing、0 failing(較 gis-hull 輪之 504 增 `unit-interp2NaturalNeighborFunInv` 8 案);修 L7(`msg.funInv`);新測試對修前碼與錯軸變異各 7 案紅.
- 2026-11-14(任務 20261114170613 gis145,未提交未發布):新增相依 `delaunator@^5.1.0`、`robust-predicates@^3.0.3`(冷卻期與供應鏈檢查見該任務報告);先以 `toolg/gDistRollup.mjs` 建 dist,`npm test` 全套 568 passing、0 failing、0 pending(較 gis-l7 之 512 增草案 24 案與 `unit-interp2NaturalNeighborSibson` 32 案);變異 18 個 17 個被殺(存活者為與局部座標檢查等價之負面積檢查);外審 terra、Argon、agy-opus 皆額度用盡(以其探測腳本重建並核實 13 條),agy-hydrogen 完成 11 條,處置見任務報告.
- 2026-11-26(任務 20261126141013 t665,未提交未發布):新增 `geojsonToMultiPolygon`(R-GJ1);`npm test` 全套 591 passing、0 failing、0 pending(較 gis145 之 568 增新測試 23 案),`npm pack` 發布包解開之目錄再跑一次全套 591 passing(該目錄無相依,測試讀 cwd 之 `node_modules/@turf/turf/turf.min.js`,故先複製一份 `@turf/turf` 進去,其餘相依向上解析);新測試對修前 src 載入即 `ERR_MODULE_NOT_FOUND`(紅);變異 38 個全被殺;eslint 0 錯誤;獨立複審(sonnet,唯讀)提 8 條與測試鑑別力缺口,採納 6 條並補測試,巢狀過深僅補 JSDoc,警告去重與 `funLog` 列暫行(見帳本 R-GJ1);`dist/` 未重建(發布時依 `script.txt`).
- 2026-11-26(任務 20261126141013 t665b,未提交未發布):另 15 檔 `opt.supposeType` 之 JSDoc 補同句註記(每檔 `git diff -U0` 只有 1 行註解,行尾 CRLF 不變);盤點 `git grep -n "@param .*opt.supposeType" -- src | grep -v geojsonToMultiPolygon` 為 0 行(17 列皆含);eslint 對 19 個改動檔 0 錯誤;`npm test` 全套 591 passing、0 failing、0 pending(與 t665 相同,純註解不增減案數).
- 2026-11-27(任務 20261127030143 t677,未提交未發布):`geojsonToMultiPolygon` 之 opt 讀取改用 wsemi 1.9.82 `getOptReader`(刪自寫 `pickOpt`,`isCoord` 簡化為 `Number.isFinite(v)`);`npm test` 全套 594 passing、0 failing(新增 3 案);新測試對修前 src(鏡像根)為 3 紅、23 綠;變異 10 項全被殺;eslint 0 錯誤;`dist/`、`docs/` 未動.
- 2026-12-01(任務 20261201135047 gis800,未提交未發布;wsemi 1.9.91):R-GJ1-f 之「讀取拋錯」案改依 wsemi 新行為(`opt.debug` 為 `true` 時警告 1 次、`reason: 'unreadable'`;非 `true` 不警告),新增 dspec V4 一般物件判定案並移除 `isobj(opt)` 守門;`test/geojsonToMultiPolygon.test.mjs` 27 案全綠,修前:舊斷言對修前與修後 src 皆紅 1 案、新 V4 案對修前 src 紅;變異 4 個全被殺;全套結果見該任務報告.
- 2026-12-06(任務 20261206082210 gs951,未提交未發布;wsemi 1.9.104):`npm test` 全套 653 passing、0 failing(較修前 595 增 `unit-entryGuards` 58 案);新測試對修前 src(網格迴圈加次數上限)首版 55 紅、1 綠(`returnGrid: false` 之行為保持案),外審後補之 `getBox` 混合字串、`scaleBox` 負值案對修前碼先紅;變異 23 項全被殺;有效輸入之前後對拍 41 組除 `interp2Raster` 全預設值(`dxAgr` 改 `dx×2`)外 0 差異;eslint 改動檔 0 錯誤;外審 oc-deepseek 完成;`dist/`、`docs/` 未重建(發布時依 `script.txt`).
- 2026-12-06(任務 20261206082210 gs951b,未提交未發布):`calcVoronoi` 無區塊點以 `[]` 佔位(`polygons[i]` 恆對應第 i 個有效點);`funKriging` 回 `{ err }` 時 `interp2Grid`／`interp2Raster` 以固定訊息 reject 並附 `errKriging`;`npm test` 全套 658 passing、0 failing(較 gs951 之 653 增 5 案);新案對 gs951 版 7 案紅;變異 29 項(含 gs951 之 23 項)全被殺.
- 2026-12-08(任務 20261208170658 gg1009,未提交未發布;wsemi 1.9.108):R-I2;`npm test` 全套 677 passing、0 failing、0 pending,把 `interp1` 導向 wsemi 未發布版再跑一次同為 677;修前修後對拍 3109 案 0 差異(兩版 wsemi);重複 x 之測試於去重被移除時轉紅;eslint 改動檔 0 錯誤;`dist/`、`docs/` 未重建.
- `package.json` 版本:1.1.68(本輪未改版號).
