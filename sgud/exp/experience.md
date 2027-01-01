# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.

較早之章節於 2026-12-30 抽出至下列各檔(只搬移,標題與內容不變),需要時以項次或代號 Grep:

| 檔 | 內容 |
|---|---|
| `experience_20261102.md` | 2026-10-14 審計 run01(主入口可載入性)、實作 run02(移除 interp3、`getBuiltinModule`)、run03 與 run04(`writeTiff` 之 float32、GeoKey、以 GDAL 實測)、2026-11-02 gis267(toolg 標準寫法與其測試) |
| `experience_interp.md` | r3gis(`interp1` 交給 wsemi 之值先清理)、gis-hull(`interp2NaturalNeighbor` 可內插範圍)、gis145(Sibson 精確權重)、gi1431(`interp1`、`interp2` 之失敗改為拋錯／reject)、gi1441(`interp1` 計算溢位改 `null`) |
| `experience_geom.md` | t665(`geojsonToMultiPolygon`)、gs951(`calcDelaunay` 等缺陷修正與入口檢測收斂)、gs951b(`calcVoronoi` 佔位、kriging 錯誤原因)、gm1632、gm1632b、gis3(`calcMeshSection` 之新增、外部審查與減點後之關係判定) |

分冊依主題:新增之節寫入所屬分冊,不屬任一分冊者寫入本檔.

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

## 2027-01-01 gt2142(門檻值之稀疏陣列、轉傳改用 `rd.rest`;規則帳本 R-CT1、R-OPT)

- **`every`、`some`、`forEach`、`map` 會跳過稀疏陣列之空位,索引讀取與 `sortBy` 不會**:以 `v.every(check)` 檢測陣列後再依索引使用,空位即成 `undefined`(轉數字為 `NaN`).檢測陣列元素用 wsemi `rd.arr`(逐索引讀一次並取副本),同時解決「檢測與使用各讀一次」之不一致.
- **`rd.rest` 之回傳物件不可展開**:讀取拋錯之鍵於其中是會拋錯之存取器,`{ ...rest }` 即拋錯.要覆寫鍵用 `Object.assign(rest, {…})`(寫入 `rest` 本身,不讀其值);要搬移某鍵用屬性描述.
- **預設值與無效值走同一分支時,測試兩者相等看不出分支是否正確**:`calcContours` 之自動計算另會把首末區之界收到資料範圍,而測試資料之最小最大值恰在整數刻度上,「無效值之結果等於未給者」於變異下兩邊同時改變而照綠.測試資料之範圍須不落在刻度上,並對固定之期望值斷言.
- **以 `cwd` 取檔之測試於改前紅之複本會多出紅案**:`unit-optHostile` 讀根目錄之 `g_buildFindPointInTiff.mjs`,複本沒有該檔時 2 案轉紅而與改動無關;複本須一併帶入.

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
