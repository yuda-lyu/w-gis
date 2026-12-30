import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import min from 'lodash-es/min.js'
import max from 'lodash-es/max.js'
import size from 'lodash-es/size.js'
import values from 'lodash-es/values.js'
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
 * 計算Voronoi多邊形網格
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/calcVoronoi.test.mjs Github}
 * @memberOf w-gis
 * @param {Array} points 輸入二維座標加觀測數據點陣列，為[{x:x1,y:y1,z:z1},{x:x2,y:y2,z:z2},...]點物件之陣列；x、y非有效數字之點略過
 * @param {Object} [opt={}] 輸入設定物件，只讀一般物件之自有屬性，無效之值改用預設，預設{}
 * @param {String} [opt.keyX='x'] 輸入點物件之x欄位字串，為座標，預設'x'
 * @param {String} [opt.keyY='y'] 輸入點物件之y欄位字串，為座標，預設'y'
 * @param {Number} [opt.scaleBox=1.1] 輸入自動計算外框邊界的x,y上下限放大比例，須大於0，無效改用預設1.1
 * @param {Object} [opt.box=null] 輸入外框邊界物件{xb0,yb0,xb1,yb1}(左下與右上之座標)，若有輸入非空物件則強制取消scaleBox，四值皆須為有效數字否則拋錯，預設null
 * @param {Boolean} [opt.withFinder=false] 輸入是否多回傳查詢x,y座標所在網格函數布林值，預設false。回傳之funFindIn(p, opt)查詢最近點：p.x、p.y須為有效數字(否則拋固定訊息之錯誤)；預設回傳該點於有效點(略過無效點後，順序同輸入)中之指標，opt.returnPoint為true時回傳對應之原始點
 * @param {Boolean} [opt.withInst=false] 輸入是否多回傳D3的Voronoi建構物件布林值，預設false
 * @returns {Object} 回傳多邊形網格資訊物件，nodes為多邊形網格之節點，polygons依有效點(略過無效點後，順序同輸入)之順序列出各點區塊之節點指標，polygons[i]恆對應第i個有效點(與funFindIn回傳之指標一致)；重合點只有其中一個(即funFindIn回傳者)有區塊，區塊整個落在外框外之點亦無區塊，無區塊之點以空陣列[]佔位；若無任何有效點(含points為空陣列)則回傳錯誤訊息物件{err}，points不是陣列者拋錯
 * @example
 *
 * let ps
 * let o
 * let r
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 283 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371, ext: 'abc' }, { x: 814, y: 252 }]
 * r = calcVoronoi(ps)
 * console.log(r)
 * // => {
 * //   nodes: [
 * //     { x: 492.2829390058606, y: 101.37540698936401 },
 * //     { x: 386.3692756036636, y: 293.58909242298085 },
 * //     { x: 98.28090392098173, y: 141.96363364262197 },
 * //     { x: 491.16970240018804, y: 8.420150415699624 },
 * //     { x: 341.3003289473684, y: 389.4 },
 * //     { x: 180.96226415094338, y: 389.4 },
 * //     { x: 68.03825239785515, y: 150.0010950834529 },
 * //     { x: -35.5, y: 389.4 },
 * //     { x: -35.5, y: 100.80434782608694 },
 * //     { x: 856.3136690647482, y: 389.4 },
 * //     { x: 941.5591142744167, y: 7.170423092131273 },
 * //     { x: 950.5224880382775, y: -15.400000000000006 },
 * //     { x: 1037.7035971223022, y: -15.400000000000006 },
 * //     { x: 1017.3179856115107, y: 389.4 },
 * //     { x: 1207.5, y: 267.85802469135797 },
 * //     { x: 1040.6372881355933, y: 389.4 },
 * //     { x: 1207.5, y: -15.400000000000006 },
 * //     { x: 690.3167288225892, y: 345.381326584976 },
 * //     { x: 499.40228070175453, y: -15.400000000000006 },
 * //     { x: -35.5, y: -15.400000000000006 },
 * //     { x: 708.7505415162454, y: 389.4 },
 * //     { x: 1207.5, y: 389.4 }
 * //   ],
 * //   polygons: [
 * //     [ 0, 1, 2, 3, 0 ],
 * //     [ 1, 4, 5, 6, 2, 1 ],
 * //     [ 7, 8, 6, 5, 7 ],
 * //     [ 9, 10, 11, 12, 13, 9 ],
 * //     [ 14, 15, 13, 12, 16, 14 ],
 * //     [
 * //       17,  0,  3, 18,
 * //       11, 10, 17
 * //     ],
 * //     [
 * //       19, 18,  3, 2,
 * //        6,  8, 19
 * //     ],
 * //     [ 4, 1, 0, 17, 20, 4 ],
 * //     [ 15, 14, 21, 15 ],
 * //     [ 20, 17, 10, 9, 20 ]
 * //   ]
 * // }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 283 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371, ext: 'abc' }, { x: 814, y: 252 }]
 * r = calcVoronoi(ps, {
 *     box: {
 *         xb0: -100,
 *         yb0: -50,
 *         xb1: 1300,
 *         yb1: 400,
 *     }
 * })
 * console.log(r)
 * // => {
 * //   nodes: [
 * //     { x: 492.2829390058606, y: 101.37540698936401 },
 * //     { x: 386.3692756036636, y: 293.58909242298085 },
 * //     { x: 98.28090392098173, y: 141.96363364262197 },
 * //     { x: 491.16970240018804, y: 8.420150415699624 },
 * //     { x: 336.3141447368421, y: 400 },
 * //     { x: 185.96226415094338, y: 400 },
 * //     { x: 68.03825239785515, y: 150.0010950834529 },
 * //     { x: -100, y: 400 },
 * //     { x: -100, y: 70.15683229813664 },
 * //     { x: 853.9496402877697, y: 400 },
 * //     { x: 941.5591142744167, y: 7.170423092131273 },
 * //     { x: 964.2631578947369, y: -50 },
 * //     { x: 1039.4460431654677, y: -50 },
 * //     { x: 1016.7841726618705, y: 400 },
 * //     { x: 1300, y: 200.48148148148147 },
 * //     { x: 1026.084745762712, y: 400 },
 * //     { x: 1300, y: -50 },
 * //     { x: 690.3167288225892, y: 345.381326584976 },
 * //     { x: 511.3605263157897, y: -50 },
 * //     { x: -100, y: -50 },
 * //     { x: 713.1895306859205, y: 400 },
 * //     { x: 1300, y: 400 }
 * //   ],
 * //   polygons: [
 * //     [ 0, 1, 2, 3, 0 ],
 * //     [ 1, 4, 5, 6, 2, 1 ],
 * //     [ 7, 8, 6, 5, 7 ],
 * //     [ 9, 10, 11, 12, 13, 9 ],
 * //     [ 14, 15, 13, 12, 16, 14 ],
 * //     [
 * //       17,  0,  3, 18,
 * //       11, 10, 17
 * //     ],
 * //     [
 * //       19, 18,  3, 2,
 * //        6,  8, 19
 * //     ],
 * //     [ 4, 1, 0, 17, 20, 4 ],
 * //     [ 15, 14, 21, 15 ],
 * //     [ 20, 17, 10, 9, 20 ]
 * //   ]
 * // }
 *
 * ps = [{ x: 243, y: 206 }, { x: 233, y: 225 }, { x: 21, y: 325 }, { x: 953, y: 283 }, { x: 1092, y: 290 }, { x: 744, y: 200 }, { x: 174, y: 3 }, { x: 537, y: 368 }, { x: 1151, y: 371, ext: 'abc' }, { x: 814, y: 252 }]
 * o = calcVoronoi(ps, { withFinder: true })
 *
 * r = o.funFindIn({ x: 1151, y: 371, ext: 'abc' })
 * console.log(r)
 * // => 8
 *
 * r = o.funFindIn({ x: 1071, y: 371 }, { returnPoint: true })
 * console.log(r)
 * // => { x: 1151, y: 371, ext:'abc' }
 *
 * r = o.funFindIn({ x: 1061, y: 371 })
 * console.log(r)
 * // => 4
 *
 */
function calcVoronoi(points, opt = {}) {

    //check points, 空陣列不是錯誤, 由下方回傳錯誤訊息物件(帳本R-EMPTY)
    if (!isarr(points)) {
        throw new Error(`no points`)
    }

    //rd, 只讀opt之自有屬性, 每鍵只取一次(帳本R-OPT)
    let rd = getOptReader('w-gis calcVoronoi', opt)

    //keyX
    let keyX = rd('keyX', 'x', isestr, 'a non-empty string', `'x'`)

    //keyY
    let keyY = rd('keyY', 'y', isestr, 'a non-empty string', `'y'`)

    //scaleBox
    let scaleBox = rd.num('scaleBox', 1.1, { gt: 0 }, 'a positive number')

    //box, 給非空物件即須四值皆為有效數字, 取轉換值使用(帳本R-NUM)
    let box = rd.read('box')
    let useBox = iseobj(box)
    let xb0 = null
    let yb0 = null
    let xb1 = null
    let yb1 = null
    if (useBox) {
        let getBoxValue = (key) => {
            let v = get(box, key)
            if (!isenum(v)) {
                throw new Error(`invalid opt.box.${key}: must be a valid number`)
            }
            return Number(v)
        }
        xb0 = getBoxValue('xb0')
        yb0 = getBoxValue('yb0')
        xb1 = getBoxValue('xb1')
        yb1 = getBoxValue('yb1')
    }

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

    //gtlim
    let gtlim = (key) => {
        let vs = map(points, key)
        let _min = min(vs)
        let _max = max(vs)
        return {
            min: _min,
            max: _max,
        }
    }

    //xmin
    let _x = gtlim('x')
    let xmin = _x.min
    let xmax = _x.max
    let xcenter = (xmin + xmax) / 2
    let xrange = xmax - xmin

    //ymin
    let _y = gtlim('y')
    let ymin = _y.min
    let ymax = _y.max
    let ycenter = (ymin + ymax) / 2
    let yrange = ymax - ymin

    //xb0,yb0,xb1,yb1 by scaleBox
    if (!useBox) {
        xb0 = xcenter - xrange / 2 * scaleBox
        xb1 = xcenter + xrange / 2 * scaleBox
        yb0 = ycenter - yrange / 2 * scaleBox
        yb1 = ycenter + yrange / 2 * scaleBox
    }

    //intDny
    let intDny = Delaunay.from(points, d => d.x, d => d.y)
    // console.log('intDny', intDny)

    //vbox
    let vbox = [xb0, yb0, xb1, yb1]
    // console.log('vbox', vbox)

    //iniVor
    let iniVor = intDny.voronoi(vbox)
    // console.log('iniVor', iniVor)

    //pps, 逐一取各有效點之區塊; 重合點(僅其一有區塊)與區塊落在外框之外者無區塊(cellPolygon回null), 以[]佔位而不中斷, 使pps[i]恆對應points[i](帳本R-IDX)
    let pps = []
    if (true) {
        for (let i = 0; i < size(points); i++) {
            let ps = iniVor.cellPolygon(i)
            if (!isenum(get(ps, `0.0`))) {
                pps.push([])
                continue
            }
            pps.push(ps)
        }
    }

    //vpoints
    let vpoints = []
    if (true) {
        let kp = {}
        each(pps, (ps) => {
            each(ps, (p) => {
                let x = p[0]
                let y = p[1]
                let key = `${x}:${y}`
                kp[key] = { x, y }
            })
        })
        vpoints = values(kp)
    }
    // console.log('vpoints', vpoints)

    //kpVpoints
    let kpVpoints = {}
    each(vpoints, (v, ind) => {
        let key = `${v.x}:${v.y}`
        kpVpoints[key] = ind
    })
    // console.log('kpVpoints', kpVpoints)

    //vpolygons
    let vpolygons = []
    let _vpolygons = []
    if (true) {
        each(pps, (ps) => {
            let inds = []
            let _ps = []
            each(ps, (p) => {
                let x = p[0]
                let y = p[1]
                let key = `${x}:${y}`
                let ind = kpVpoints[key]
                inds.push(ind)
                _ps.push({ x, y })
            })
            vpolygons.push(inds)
            _vpolygons.push(_ps)
        })
    }
    // console.log('vpolygons', vpolygons)

    // each(points, (p, i) => {
    //     // let _p = get(_vpolygons, i)
    //     let b = iniVor.contains(i, p.x, p.y)
    //     console.log(i, p, b, _p)
    // })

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
        let rdf = getOptReader('w-gis calcVoronoi funFindIn', opt)
        let returnPoint = rdf('returnPoint', false, isbol, 'a boolean', 'false')
        let r = intDny.find(Number(x), Number(y)) //基於Delaunay查找最近點, r為有效點(points)之指標
        if (returnPoint) {
            r = get(pointsOri, get(points, [r, keyInd])) //以有效點之原指標取原始點(帳本R-IDX)
        }
        return r
    }

    //r
    let r = {
        nodes: vpoints,
        polygons: vpolygons,
    }

    if (withFinder) {
        r.funFindIn = funFindIn
    }
    if (withInst) {
        r.inst = iniVor
    }

    return r
}


export default calcVoronoi
