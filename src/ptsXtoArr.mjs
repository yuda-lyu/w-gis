import ptsToArr from './_ptsToArr.mjs'


/**
 * 提取點陣列內之點[0]或{x}或指定鍵值成為點{x}物件陣列
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/ptsXtoArr.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} ps 輸入點陣列，為[{x:x1},{x:x2},...]點物件之陣列，或[[x1],[x2],...]點座標陣列之陣列；x須為有效數字(含數字字串，回傳轉換後之數值)，任一無效(含Infinity、'0x10'、非數字字串)之點略過；非陣列或空陣列回傳[]
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyInd='ind'] 輸入點物件指標鍵字串，預設'ind'
 * @param {Boolean} [opt.returnObjArray=true] 輸入是否回傳物件陣列，若true代表回傳點為物件(含指標鍵opt.keyInd)之陣列，若false回傳點陣列[x,ind]之陣列，各點陣列之末元素ind為該點於輸入ps之原始索引(由0起算，因無效點略過，故各點之索引未必連續)，預設true
 * @returns {Array} 回傳點陣列
 * @example
 *
 * let ps
 * let r
 *
 * ps = [[243], [233], [21]]
 * r = ptsXtoArr(ps)
 * console.log(r)
 * // => [
 * //   { x: 243, ind: 0 },
 * //   { x: 233, ind: 1 },
 * //   { x: 21, ind: 2 }
 * // ]
 *
 * ps = [{ 'x': 243 }, { 'x': 233 }, { 'x': 21 }]
 * r = ptsXtoArr(ps)
 * console.log(r)
 * // => [
 * //   { x: 243, ind: 0 },
 * //   { x: 233, ind: 1 },
 * //   { x: 21, ind: 2 }
 * // ]
 *
 * ps = [{ 'a': 243 }, { 'a': 233 }, { 'a': 21 }]
 * r = ptsXtoArr(ps, { keyX: 'a' })
 * console.log(r)
 * // => [
 * //   { x: 243, ind: 0 },
 * //   { x: 233, ind: 1 },
 * //   { x: 21, ind: 2 }
 * // ]
 *
 * ps = [{ x: 243 }, { x: 'abc' }, { x: 21 }]
 * r = ptsXtoArr(ps, { returnObjArray: false })
 * console.log(r)
 * // => [ [ 243, 0 ], [ 21, 2 ] ] //各點之末元素為原始索引, 第2點無效故略過
 *
 */
function ptsXtoArr(ps, opt = {}) {
    return ptsToArr('X', ps, opt) //四個pts*toArr共用之實作
}


export default ptsXtoArr
