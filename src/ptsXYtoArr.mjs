import ptsToArr from './_ptsToArr.mjs'


/**
 * 提取點陣列內之點[0,1]或{x,y}或指定鍵值成為點{x,y}物件陣列
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/ptsXYtoArr.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} ps 輸入點陣列，為[{x:x1,y:y1},{x:x2,y:y2},...]點物件之陣列，或[[x1,y1],[x2,y2],...]點座標陣列之陣列；x、y須為有效數字(含數字字串，回傳轉換後之數值)，任一無效(含Infinity、'0x10'、非數字字串)之點略過；非陣列或空陣列回傳[]
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件x座標鍵字串，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件y座標鍵字串，預設'y'
 * @param {String} [opt.keyInd='ind'] 輸入點物件指標鍵字串，預設'ind'
 * @param {Boolean} [opt.returnObjArray=true] 輸入是否回傳物件陣列，若true代表回傳點為物件(含指標鍵opt.keyInd)之陣列，若false回傳點陣列[x,y,ind]之陣列，各點陣列之末元素ind為該點於輸入ps之原始索引(由0起算，因無效點略過，故各點之索引未必連續)，預設true
 * @returns {Array} 回傳點陣列
 * @example
 *
 * let ps
 * let r
 *
 * ps = [[243, 206], [233, 225], [21, 325]]
 * r = ptsXYtoArr(ps)
 * console.log(r)
 * // => [
 * //   { x: 243, y: 206, ind: 0 },
 * //   { x: 233, y: 225, ind: 1 },
 * //   { x: 21, y: 325, ind: 2 }
 * // ]
 *
 * ps = [{ 'x': 243, 'y': 206 }, { 'x': 233, 'y': 225 }, { 'x': 21, 'y': 325 }]
 * r = ptsXYtoArr(ps)
 * console.log(r)
 * // => [
 * //   { x: 243, y: 206, ind: 0 },
 * //   { x: 233, y: 225, ind: 1 },
 * //   { x: 21, y: 325, ind: 2 }
 * // ]
 *
 * ps = [{ 'a': 243, 'b': 206 }, { 'a': 233, 'b': 225 }, { 'a': 21, 'b': 325 }]
 * r = ptsXYtoArr(ps, { keyX: 'a', keyY: 'b' })
 * console.log(r)
 * // => [
 * //   { x: 243, y: 206, ind: 0 },
 * //   { x: 233, y: 225, ind: 1 },
 * //   { x: 21, y: 325, ind: 2 }
 * // ]
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 'abc' }, { x: 21, y: 325 }]
 * r = ptsXYtoArr(ps, { returnObjArray: false })
 * console.log(r)
 * // => [ [ 243, 206, 0 ], [ 21, 325, 2 ] ] //各點之末元素為原始索引, 第2點無效故略過
 *
 */
function ptsXYtoArr(ps, opt = {}) {
    return ptsToArr('XY', ps, opt) //四個pts*toArr共用之實作
}


export default ptsXYtoArr
