import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import size from 'lodash-es/size.js'
import isenum from 'wsemi/src/isenum.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { rdKey, readReturnObjArray } from './_readOpt.mjs'


//本檔為套件內部使用(不公開): ptsXtoArr、ptsXYtoArr、ptsXYZtoArr、ptsXYZVtoArr共用之實作(四者僅欄位數與欄位名不同, 帳本R-OPT之單一實作)
//SPEC記錄各函數之輸入鍵名(依讀取順序)、輸出欄位名與是否接受單一數值元素
let SPECS = {
    X: { name: 'ptsXtoArr', keys: ['keyX'], outs: ['x'], bare: true },
    XY: { name: 'ptsXYtoArr', keys: ['keyX', 'keyY'], outs: ['x', 'y'], bare: false },
    XYZ: { name: 'ptsXYZtoArr', keys: ['keyX', 'keyY', 'keyZ'], outs: ['x', 'y', 'z'], bare: false },
    XYZV: { name: 'ptsXYZVtoArr', keys: ['keyX', 'keyY', 'keyZ', 'keyV'], outs: ['x', 'y', 'z', 'v'], bare: false },
}


//ptsToArr, kind為'X'、'XY'、'XYZ'或'XYZV'; ps非有效陣列回傳[]; 只於ps為有效陣列時才建立reader並依序讀keyX、keyY、keyZ、keyV(依kind)、keyInd、returnObjArray
function ptsToArr(kind, ps, opt) {

    //若無數據回傳空陣列
    if (!isearr(ps)) {
        return []
    }

    //spec
    let spec = SPECS[kind]
    let keys = spec.keys
    let outs = spec.outs
    let n = keys.length

    //rd
    let rd = getOptReader(`w-gis ${spec.name}`, opt)

    //ks, 各輸入鍵
    let ks = []
    for (let i = 0; i < n; i++) {
        ks.push(rdKey(rd, keys[i]))
    }

    //keyInd
    let keyInd = rdKey(rd, 'keyInd')

    //returnObjArray
    let returnObjArray = readReturnObjArray(rd)

    //rs
    let rs = []
    each(ps, (v, k) => {

        //vs, 先試點陣列(元素數足夠), 再試點物件之鍵; ptsXtoArr另接受單一數值元素
        let vs = new Array(n)
        let isBare = spec.bare && isenum(v)
        if (isBare) {
            vs[0] = v
        }
        else if (isarr(v) && size(v) >= n) {
            for (let i = 0; i < n; i++) {
                vs[i] = get(v, i)
            }
        }
        else {
            for (let i = 0; i < n; i++) {
                vs[i] = get(v, ks[i], null)
            }
        }

        //check
        for (let i = 0; i < n; i++) {
            if (!isenum(vs[i])) {
                return true //略過此點
            }
        }

        //o, 檢測之值即使用之值(帳本R-NUM); keyInd與輸出欄位同名時以序號覆蓋
        let o = {}
        for (let i = 0; i < n; i++) {
            o[outs[i]] = Number(vs[i])
        }
        if (keyInd === '__proto__') {
            Object.defineProperty(o, keyInd, { value: k, writable: true, enumerable: true, configurable: true }) //與物件字面值之計算鍵同義, 不觸發原型設定器
        }
        else {
            o[keyInd] = k
        }
        rs.push(o)

    })

    //returnObjArray
    if (!returnObjArray) {
        rs = rs.map((o) => {
            let a = []
            for (let i = 0; i < n; i++) {
                a.push(o[outs[i]])
            }
            a.push(o[keyInd])
            return a
        })
    }

    return rs
}


export default ptsToArr
