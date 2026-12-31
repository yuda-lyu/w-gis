# 累積經驗:內插

本檔為 `experience.md` 之分冊(2026-12-30 起,只搬移),總說明與索引見該檔.內文之「本檔」「上節」「下表」等為拆分前之說法,所引之條號與節依索引找到所在之檔.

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

## 2026-12-21 gi1431(`interp1`、`interp2` 之失敗改為拋錯／reject,兩模式共用一份;規則帳本 R-I3)

- **做法**:核心函式(`interp1Core`、`interp2Core`)只寫一份,回傳結果、回傳 `{ err: 字串 }` 或拋錯;`src/_runByMode.mjs` 之 `runByMode` 依 `opt.useSync` 轉為同步拋 `Error` 或非同步 reject 字串.`_` 開頭之檔不列入套件索引(`toolg/gPackageIndex.mjs`),故不增公開匯出.
- **reject 字串之相容**:既有 reject 內容不變——`{ err }` 者為其字串,例外者為 `String(拋出值)`(含 `TypeError: ` 等前綴);同步 `Error` 之 `message` 取同一字串,不另加前綴.
- **不展開整個 `opt` 交給下游**:`interp1` 原以 `...opt` 交給 wsemi,wsemi 會再讀一次 `opt` 之各鍵;`opt.useSync` 為讀取拋錯之存取器時,展開使同步與非同步之行為分歧(`runByMode` 視為未給而取預設,下游卻因展開而拋錯).改為只交付 wsemi 與 `_interp1DupX` 讀取之 `mode`、`keyX`、`keyY`、`xMin`、`xMax`;wsemi 日後增讀新鍵時須補列.
- **前後對拍(修前碼取自 `git archive HEAD` 之複本)**:用 `util.inspect` 比兩模式之值,失敗案比「同步拋 `Error` 之 message ＝ 修前 `err` 字串」「非同步恆為 Promise 且 reject 同字串」;對拍工具之負向對照(把「新」指向修前碼)須使全部失敗案轉紅,否則工具無鑑別力.非同步呼叫須自己包 `try` 以區分「同步拋錯」與「reject」,否則同步拋錯會被誤記成 reject.
- **兩模式測試工具之坑**:不可 `{ ...opt, useSync: true }`(展開即觸發存取器),改 `Object.defineProperty` 附加;`structuredClone` 亦讀存取器,存取器案以工廠函式每次現造 `opt`;`useSync` 為非布林之案須含 `'true'`、`1`、`0`、`null`、`undefined`、`{}`、`[]`、`new Boolean(true)`、`NaN`、函式、`Symbol`、`false` 等.
- **worker 產物須以複本試建**:`toolg/gDistRollup.mjs` 之 `rollupFiles` 會清空目標資料夾,不得於套件根執行;複本(複製 `package.json`、`src`、`toolg`,以複本為 cwd)建出之 `dist/interp2.wk.umd.js` 於 Node 以 `require` 載入即可呼叫.修前後之 worker 產物對有效輸入與非同步失敗之字串相同;`useSync: true` 呼叫 worker(不支援)修前 resolve `{ err }`、現以 `Error` 物件 reject.
- **範例之期望值要實跑**:`examples/ex-getCentroidMultiPolygon.html` 第 2 例之期望值註解為舊值(`[33.666…, 0.333…]`),實跑為 `[25.25, 0.5]`(與第 1 例相同,封閉由 `fixCloseMultiPolygon` 處理).
- **JSDoc 欄位所在函式要核對**:`buildFindPointInKpBoxPolygons` 之 JSDoc 在不收參數之 `Build()` 上,內部 `add(name, pgs, opt)` 無 `@param` 區,補 `opt.supposeType` 時併入 `@returns` 之 add 一句,不在 `Build()` 上加不存在之參數.

## 2026-12-23 gi1441(`interp1` 計算溢位之點改為 `null`;規則帳本 R-I1、L5、L13)

- **`cdbl` 會夾值**:`isnum` 收 `±Infinity`,`cdbl` 把它轉成 `±Number.MAX_VALUE`,讀「計算輸出」時用這一組會把溢位變成看似有效之有限數.讀輸出一律用 `isenum`＋`Number()`;輸入端已先經 `isenum` 者用 `cdbl` 才不會夾值(`_interp1DupX` 之 `xMin`、`xMax`).
- **溢位不一定得到非有限數**:linear 之分母(x 差)溢位而分子有限時得 0,stairs 之中點溢位時取到前一階,都是有限而錯誤之值,「非有限即 null」之輸出判定攔不到(L13).審「溢位」時須逐一看公式之每個中間值,不只看最後結果.
- **已知限制寫「上游改了須重評」者要有會轉紅之測試**:L5 寫明 wsemi 改收緊須重評,而測試只比對「真實與嚴格版 wsemi 結果一致」、未釘數值;wsemi 於 2026-11-16 改以 `isenum` 判定 `xMin`、`xMax` 後,兩邊一起變而測試全綠,帳本錯了五週才被發現.此類限制須以具體數值釘住.
- **夾具須先斷言走到該類**:`Infinity`、`-Infinity`、`NaN` 三類之輸出修後同為 `null`,只看輸出無從分辨夾具是否真的溢位;測試先對內部模組(`src/_interp1DupX.mjs`)取原始值斷言其類別,再驗公開函數之輸出.
- **對拍之夾具要含兩端**:隨機輸入須混入 `±Number.MAX_VALUE`、`-0`、次正規數與三成大數量級資料,否則「把真正之 `MAX_VALUE` 也變 null」「`-0` 變 `0`」之缺陷辨不出;本輪以 11 個種入缺陷之複本驗工具,全數辨出後才採信.
- **`rd.enum` 取代手寫列舉**:警告全文(含預設值描述)與手寫者逐字相同(`test/unit-optWarnText.test.mjs` 之 `interp1 method` 案未改而綠),可直接換.
- **機器滿載時 `unit-entryDist` 之建置鉤子會逾 180 秒**:平時建置約 10～20 秒,全機 CPU 近 100% 且同時另跑一組 mocha 時逾時,其後 `after` 之刪除因建置子行程仍開著檔案而 `EPERM`,留下 `test/_tmp/unit-entryDist`(下次執行之 `before` 會先清).同一次取鎖內不要把全套與另一組測試並行.
