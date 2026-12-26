import { readMesh, readPlane, readSectionOpt } from './_meshSectionInput.mjs'
import { makeMeshState } from './_meshSectionSegs.mjs'
import meshSectionCore from './_meshSectionCore.mjs'


let TAG = 'w-gis calcMeshSection'


/**
 * 計算三維三角網格被平面切割之切面，回傳切面之多邊形與不封閉處之折線，為同步函數
 *
 * 切面座標為平面座標[u,v]，其三維位置為origin + u × axes.u + v × axes.v；座標與各容許值之單位即輸入網格之長度單位
 *
 * mesh須為一般物件，其他套件之網格物件須先取出陣列，例如three.js之geometry為{ positions: geometry.attributes.position.array, indices: geometry.index ? geometry.index.array : null }
 *
 * 切面之判定：
 * 1. 封閉之實體填滿；同一網格內互相穿插之實體取聯集，此時各自為一塊而塊與塊可能重疊，計算總面積前須先取聯集(例如用unionMultiPolygon)
 * 2. 位於實體(含相鄰實體合併後之區域)內而與其外框不接觸之封閉面視為孔洞，不論其面之方向；孔洞內之封閉面又為實體，依此類推
 * 3. 相鄰實體共用之面、重複多份之面，以及面之方向不一致之網格皆可處理，結果與三角形之次序無關
 * 4. 網格不封閉時不自動補面：能圍成區域之部分照填，其餘為openLines
 *
 * 使用限制：
 * 1. 實體內之封閉面與外框只接觸於一點者，面之方向與外框相反時為孔洞，相同時無從與兩實體重疊分辨而視為實體
 * 2. 兩實體互相穿插且有共面，而其中一個之面方向全部相反者，依面之方向判定，重疊之一部分不填
 * 3. 可辨識之最小厚度約為網格範圍盒最大邊長之2e-5倍，更薄之層可能不填；給了tolMerge者約為其2倍
 * 4. 平面恰與網格之面共面時，該面視為在平面之正側：法向朝外者(實體之末端)得該面，法向朝內者(實體之起端)得空切面
 * 5. 計算為雙精度浮點數：厚度、點距或容許值小於座標最大絕對值之2^-50倍(約9e-16倍)者，夾角小至在此間距下無從分辨者，座標為次正規數者，以及座標之差或乘積超出雙精度範圍(例如座標約1e308)者，結果不保證
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/calcMeshSection.test.mjs Github}
 * @memberOf w-gis
 * @param {Object} mesh 輸入三角網格物件，須為一般物件(類別之實例無效)，不會被改寫
 * @param {Array|Float32Array|Float64Array} mesh.positions 輸入頂點座標陣列[x0,y0,z0,x1,y1,z1,...]，長度須為3之倍數，無效時拋錯；用到非有限座標之三角形略過，不拋錯
 * @param {Array|Uint16Array|Uint32Array} [mesh.indices=null] 輸入各三角形之頂點編號陣列，長度須為3之倍數，值須為小於頂點數之非負整數，無效時拋錯，Uint8Array須先轉型(例如Uint16Array.from(arr))；未給時每三個頂點為一個三角形
 * @param {Object} plane 輸入平面物件，各鍵之陣列亦可為型別陣列，元素亦可為有效數字之字串
 * @param {Array} plane.origin 輸入平面原點陣列[x,y,z]，須為三個有限數，為切面座標之原點，無效時拋錯
 * @param {Array} plane.normal 輸入平面法向陣列[x,y,z]，須為三個有限數且長度大於0，不必為單位向量，無效時拋錯
 * @param {Array} [plane.u=null] 輸入切面之水平軸陣列[x,y,z]，去掉沿法向之分量後使用，長度為0或與法向平行時拋錯，與法向夾角之正弦小於1e-12者視為平行；未給時取水平且使v朝上(以+z為上)之方向，法向為鉛直時取+x，同一法向恆得同一軸
 * @param {Object} [opt={}] 輸入設定物件，預設{}；各鍵無效時取預設值
 * @param {Number} [opt.tolPlane=網格範圍盒之最大邊長×1e-6] 輸入平面判定容許值數字，頂點至平面之距離小於此值時視為在平面上並歸於正側
 * @param {Number|Array} [opt.tolMerge=各軸取網格範圍盒之最大邊長×1e-5與該軸座標單精度間距×1.01之較大者] 輸入合點容許值，為一個正數或三軸各一之陣列[tx,ty,tz](亦可為型別陣列)，各軸差皆在容許值內之點視為同一點；於切面上以三軸容許值投影至u、v兩軸後之和判定，兩軸未皆與座標軸平行時，亦可能合併某軸之差超過其容許值之點，三軸容許值相同者至多約2.4倍，三軸懸殊者可達較大者之量級；座標之單精度間距取自該軸座標之最大絕對值，positions非Float32Array時亦同(其值多半來自單精度之檔案)
 * @param {Number} [opt.tolSimplify=0] 輸入減點容許值數字，切面去掉之點至所留線段之距離不超過此值，0代表不減點；減點後自交、面積為0，或與其他環之相交、包含關係有增減之環，用未減點者，只相接於頂點或沿邊相接而未穿過者不算相交
 * @returns {Object} 回傳切面物件{polygons,openLines,repeated,axes}。polygons為MultiPolygon，即supposeType為'ringStrings'之陣列[[外環,內環,...],...]，各環首尾同點，外環逆時針，內環順時針；openLines為不封閉處之折線陣列，端點相連者為一條，有分岔時部分線段會重複經過；repeated為布林值，true代表網格有重複或缺少之面，且因此無法確定填滿之範圍，切面可能缺塊或多填，不影響填滿之重複面(例如同一面正反各多一份、整個網格重複兩份)不列入，輪廓之相交極複雜而於次數上限內未處理完者亦為true(此時結果可能與無上限者不同)；axes為{u,v,n}，皆為單位向量且n=u×v。平面未切到網格、網格無三角形或大小為0時，polygons與openLines為空陣列
 * @example
 *
 * let mesh = {
 *     positions: [
 *         0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 3, 0,
 *         0, 0, 2, 4, 0, 2, 4, 3, 2, 0, 3, 2,
 *     ],
 *     indices: [
 *         0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
 *         0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5,
 *         2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
 *     ],
 * }
 *
 * let r = calcMeshSection(mesh, { origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
 * console.log(JSON.stringify(r))
 * // => {"polygons":[[[[0,0],[4,0],[4,3],[0,3],[0,0]]]],"openLines":[],"repeated":false,"axes":{"u":[1,0,0],"v":[0,1,0],"n":[0,0,1]}}
 *
 */
function calcMeshSection(mesh, plane, opt = {}) {
    let pl = readPlane(TAG, plane)
    let o = readSectionOpt(TAG, opt)

    //mesh之型別陣列不複製, 故最後檢測並隨即使用: 讀取plane與opt時可能執行使用端程式, 若先檢測mesh, 其內容可於檢測後被改變
    return meshSectionCore(makeMeshState(readMesh(TAG, mesh, false)), pl, o)
}


export default calcMeshSection
