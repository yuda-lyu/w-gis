import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import ptsXYtoArr from './ptsXYtoArr.mjs'
import { Delaunay } from 'd3-delaunay'


/**
 * 計算Delaunay三角網格
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/calcDelaunay.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} points 輸入二維座標加觀測數據點陣列，為[{x:x1,y:y1,z:z1},{x:x2,y:y2,z:z2},...]點物件之陣列；x、y非有效數字之點略過
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件之x欄位字串，為座標，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件之y欄位字串，為座標，預設'y'
 * @param {Boolean} [opt.withFinder=false] 輸入是否多回傳查詢x,y座標所在網格函數布林值，預設false。回傳之funFindIn(p, opt)查詢最近點：p.x、p.y須為有效數字(否則拋固定訊息之錯誤)；預設回傳該點於有效點(略過無效點後，順序同輸入)中之指標，opt.returnPoint為true時回傳對應之原始點
 * @param {Boolean} [opt.withInst=false] 輸入是否多回傳D3的Delaunay建構物件布林值，預設false
 * @returns {Object} 回傳三角網格資訊物件，triangles列出全部三角形，各三角形之n0、n1、n2為有效點(略過無效點後，順序同輸入；全部點有效時即輸入指標)之指標，相異點不足3個時為空陣列；若無任何有效點(含points為空陣列)則回傳錯誤訊息物件{err}，points不是陣列者拋錯
 * @example
 *
 * let ps
 * let o
 * let r
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 283 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371, ext: 'abc' }, { x: 814, y: 252 }]
 * r = calcDelaunay(ps)
 * console.log(r)
 * // => {
 * //   triangles: [
 * //     { n0: 5, n1: 7, n2: 9 },
 * //     { n0: 7, n1: 3, n2: 9 },
 * //     { n0: 9, n1: 3, n2: 5 },
 * //     { n0: 8, n1: 4, n2: 3 },
 * //     { n0: 3, n1: 4, n2: 5 },
 * //     { n0: 7, n1: 8, n2: 3 },
 * //     { n0: 5, n1: 0, n2: 7 },
 * //     { n0: 0, n1: 1, n2: 7 },
 * //     { n0: 5, n1: 6, n2: 0 },
 * //     { n0: 0, n1: 6, n2: 1 },
 * //     { n0: 4, n1: 6, n2: 5 },
 * //     { n0: 6, n1: 2, n2: 1 },
 * //     { n0: 1, n1: 2, n2: 7 }
 * //   ]
 * // }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 283 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371, ext: 'abc' }, { x: 814, y: 252 }]
 * o = calcDelaunay(ps, { withFinder: true })
 *
 * r = o.funFindIn({ x: 1151, y: 371 })
 * console.log(r)
 * // => 8
 *
 * r = o.funFindIn({ x: 1071, y: 371 }, { returnPoint: true })
 * console.log(r)
 * // => { x: 1151, y: 371, ext: 'abc' }
 *
 * r = o.funFindIn({ x: 1061, y: 371 })
 * console.log(r)
 * // => 4
 *
 */
function calcDelaunay(points, opt = {}) {

    //check points, 空陣列不是錯誤, 由下方回傳錯誤訊息物件(帳本R-EMPTY)
    if (!isarr(points)) {
        throw new Error(`no points`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis calcDelaunay', opt)

    //keyX
    let keyX = rd('keyX', 'x', isestr, 'a non-empty string', `'x'`)

    //keyY
    let keyY = rd('keyY', 'y', isestr, 'a non-empty string', `'y'`)

    //withFinder
    let withFinder = rd('withFinder', false, isbol, 'a boolean', 'false')

    //withInst
    let withInst = rd('withInst', false, isbol, 'a boolean', 'false')

    //pointsOri
    let pointsOri = cloneDeep(points)

    //keyInd
    let keyInd = 'ind'

    //ptsXYtoArr
    points = ptsXYtoArr(points, { keyX, keyY, keyInd })

    //check points
    if (size(points) === 0) {
        return {
            err: 'points has no effective data'
        }
    }
    // console.log('ptsXYtoArr points', points)

    //intDny
    let intDny = Delaunay.from(points, d => d.x, d => d.y)
    // console.log('intDny', intDny)

    //vtriangles, 各三角網格之節點指標, 以triangles之長度(三角形數*3)為界(帳本R-IDX); 相異點不足3個時d3以-1或重複指標佔位, 不列
    let vtriangles = []
    let ts = intDny.triangles
    for (let i = 0; i + 2 < ts.length; i += 3) {
        let n0 = ts[i]
        let n1 = ts[i + 1]
        let n2 = ts[i + 2]
        // console.log('n0', n0, 'n1', n1, 'n2', n2)
        if (n0 < 0 || n1 < 0 || n2 < 0 || n0 === n1 || n1 === n2 || n0 === n2) {
            continue
        }
        vtriangles.push({ n0, n1, n2, })
    }

    //funFindIn
    let funFindIn = (p, opt = {}) => {
        if (!iseobj(p)) {
            throw new Error(`invalid p: must be a non-empty object`)
        }
        let x = get(p, 'x')
        if (!isenum(x)) {
            throw new Error(`invalid x: must be a valid number`)
        }
        let y = get(p, 'y')
        if (!isenum(y)) {
            throw new Error(`invalid y: must be a valid number`)
        }
        let rdf = getOptReader('w-gis calcDelaunay funFindIn', opt)
        let returnPoint = rdf('returnPoint', false, isbol, 'a boolean', 'false')
        let r = intDny.find(Number(x), Number(y)) //基於Delaunay查找最近點, r為有效點(points)之指標
        if (returnPoint) {
            r = get(pointsOri, get(points, [r, keyInd])) //以有效點之原指標取原始點(帳本R-IDX)
        }
        return r
    }

    //r
    let r = {
        triangles: vtriangles,
    }

    if (withFinder) {
        r.funFindIn = funFindIn
    }
    if (withInst) {
        r.inst = intDny
    }

    return r
}


export default calcDelaunay
