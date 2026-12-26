import isarr from 'wsemi/src/isarr.mjs'
import isArrOrTypedArr from 'wsemi/src/isArrOrTypedArr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'


//本檔為套件內部使用(不公開): calcMeshSection與buildCalcMeshSection共用之輸入檢測
//mesh與plane為必要輸入, 無效即拋錯; 皆經讀取器之嚴格讀取: 只讀一般物件之自有屬性, 每鍵只取一次, 讀取拋錯同無效, 訊息只含固定文字(帳本R-MSG)
//陣列之元素於檢測當下複製, 檢測之值即使用之值; 不複製之型別陣列自檢測起不再執行使用端程式, 故mesh須最後讀取且隨即使用, 其兩鍵皆取出且一般陣列皆轉換後才檢測


//PARALLEL, plane.u去掉沿法向之分量後, 長度不及原長度之此倍數者視為與法向平行(捨入所餘, 不足以決定方向)
let PARALLEL = 1e-12


//typedName, typedLen, 型別陣列之名稱(非型別陣列為undefined)與長度: 以內建之取值函數讀取, 不經輸入物件自身之屬性
let proto = Object.getPrototypeOf(Float64Array.prototype)
let getName = Object.getOwnPropertyDescriptor(proto, Symbol.toStringTag).get
let getLen = Object.getOwnPropertyDescriptor(proto, 'length').get
let typedName = (v) => getName.call(v)
let typedLen = (v) => getLen.call(v)


//toPositions, 頂點座標: Float32Array與Float64Array原樣回傳, 一般陣列轉為Float64Array(非有效數字為NaN, 用到該頂點之三角形於切割時略過); 其餘回null
function toPositions(v) {
    let name = typedName(v)
    if (name === 'Float32Array' || name === 'Float64Array') {
        return v
    }
    if (!isarr(v)) {
        return null
    }
    let r = new Float64Array(v.length)
    for (let i = 0; i < r.length; i++) {
        let x = v[i]
        r[i] = typeof x === 'number' ? x : (isenum(x) ? Number(x) : NaN)
    }
    return r
}


//toIndices, 三角形之頂點編號: Uint16Array與Uint32Array原樣回傳, 一般陣列轉為Uint32Array; 其餘或有非32位元之非負整數者回null
function toIndices(v) {
    let name = typedName(v)
    if (name === 'Uint16Array' || name === 'Uint32Array') {
        return v
    }
    if (!isarr(v)) {
        return null
    }
    let r = new Uint32Array(v.length)
    for (let i = 0; i < r.length; i++) {
        let x = v[i]
        if (!(typeof x === 'number' ? Number.isInteger(x) : iseint(x))) {
            return null
        }
        x = Number(x)
        if (x < 0 || x > 0xffffffff) {
            return null
        }
        r[i] = x
    }
    return r
}


//toCopy, 以同型別之建構式複製型別陣列; 長度為0者亦可能是緩衝區已轉移者, 不可直接複製
function toCopy(v) {
    let Types = { Float32Array, Float64Array, Uint16Array, Uint32Array }
    return new Types[typedName(v)](typedLen(v) === 0 ? 0 : v)
}


//toVec3, 三個有限數之陣列, 無效回null
function toVec3(v) {
    if (!isArrOrTypedArr(v) || v.length !== 3) {
        return null
    }
    let r = [v[0], v[1], v[2]]
    return r.every((x) => isenum(x)) ? r.map(Number) : null
}


//toUnit, 單位向量, 長度為0回null; 先除以最大分量, 分量極大或極小時平方不溢位
function toUnit(v) {
    let m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]))
    if (m === 0) {
        return null
    }
    let r = v.map((x) => x / m)
    let len = Math.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2])
    return r.map((x) => x / len + 0) //加0使-0成為0
}


let dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
let cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


//toInPlane, 單位向量a去掉沿單位法向n之分量後之單位向量, 與n平行者回null
function toInPlane(a, n) {
    let rm = (v) => {
        let d = dot(v, n)
        return v.map((x, k) => x - d * n[k])
    }
    let r = rm(a)
    if (Math.sqrt(dot(r, r)) < PARALLEL) {
        return null
    }
    return toUnit(rm(toUnit(r))) //再去一次, 近平行時仍與n垂直
}


//getAutoU, 未給水平軸時之取法, 只由法向決定: 取水平且使v朝上(+z)者; 法向為鉛直時取+x
function getAutoU(n) {
    return toInPlane(toUnit([-n[1], n[0], 0]) || [1, 0, 0], n)
}


/**
 * 檢測網格(套件內部使用, 不公開)
 *
 * @param {String} tag 輸入函數名稱字串
 * @param {Object} mesh 輸入網格物件{ positions, indices }
 * @param {Boolean} copy 輸入是否複製型別陣列布林值
 * @returns {Object} 回傳物件{ pos, ind, nt }, ind為null代表每三個頂點為一個三角形, nt為三角形個數
 */
function readMesh(tag, mesh, copy) {
    //兩鍵之存取器與一般陣列之元素皆於此執行, 其後只剩型別陣列; 無效或讀取拋錯者為null, 於下方依序拋錯
    let rd = getOptReader(tag, mesh, { name: 'mesh', keys: ['positions', 'indices'] })
    let read = (key, f) => {
        try {
            return f(rd.read(key))
        }
        catch (err) {
            return null
        }
    }
    let pos = read('positions', toPositions)
    let ind = read('indices', toIndices)

    //positions, 未給者由預設值null而於下方拋錯
    let descP = 'an array, Float32Array or Float64Array whose length is a multiple of 3'
    rd.strict('positions', null, (v) => {
        pos = copy && pos === v ? toCopy(v) : pos
        return pos !== null && typedLen(pos) % 3 === 0
    }, descP)
    if (pos === null) {
        throw new Error(`invalid mesh.positions: must be ${descP}`)
    }

    //indices, 須皆小於頂點數
    let nv = typedLen(pos) / 3
    rd.strict('indices', null, (v) => {
        ind = copy && ind === v ? toCopy(v) : ind
        let n = ind === null ? -1 : typedLen(ind)
        let i = 0
        while (i < n && ind[i] < nv) {
            i++
        }
        return i === n && n % 3 === 0
    }, 'an array, Uint16Array or Uint32Array of vertex indices whose length is a multiple of 3')

    let nt = Math.floor((ind === null ? nv : typedLen(ind)) / 3)
    return { pos, ind, nt }
}


/**
 * 檢測平面(套件內部使用, 不公開)
 *
 * @param {String} tag 輸入函數名稱字串
 * @param {Object} plane 輸入平面物件{ origin, normal, u }
 * @returns {Object} 回傳物件{ o, u, v, n }, o為原點, u、v、n為互相垂直之單位向量且n為u與v之外積
 */
function readPlane(tag, plane) {
    let rd = getOptReader(tag, plane, { name: 'plane' })
    let o = null
    let n = null
    let u = null

    //origin
    let descO = 'an array of 3 finite numbers'
    rd.strict('origin', null, (v) => {
        o = toVec3(v)
        return o !== null
    }, descO)
    if (o === null) {
        throw new Error(`invalid plane.origin: must be ${descO}`)
    }

    //normal
    let descN = 'an array of 3 finite numbers with a length greater than 0'
    rd.strict('normal', null, (v) => {
        let r = toVec3(v)
        n = r === null ? null : toUnit(r)
        return n !== null
    }, descN)
    if (n === null) {
        throw new Error(`invalid plane.normal: must be ${descN}`)
    }

    //u
    rd.strict('u', null, (v) => {
        let r = toVec3(v)
        r = r === null ? null : toUnit(r)
        u = r === null ? null : toInPlane(r, n)
        return u !== null
    }, 'an array of 3 finite numbers not parallel to plane.normal')
    if (u === null) {
        u = getAutoU(n)
    }

    return { o, u, v: toUnit(cross(n, u)), n }
}


/**
 * 讀取設定(套件內部使用, 不公開)
 *
 * @param {String} tag 輸入函數名稱字串
 * @param {Object} opt 輸入設定物件
 * @returns {Object} 回傳物件{ tolPlane, tolMerge, tolSimplify }, tolPlane與tolMerge未給或無效為null(由網格決定), tolMerge為三軸之陣列
 */
function readSectionOpt(tag, opt) {
    let rd = getOptReader(tag, opt)

    //tolPlane與tolMerge之預設值由網格決定, 警告以文字說明而不寫null
    let defByMesh = 'the value derived from the size of the mesh'

    //tolPlane
    let tolPlane = rd('tolPlane', null, (v) => isenum(v, { min: 0 }), 'a non-negative number', defByMesh)
    if (tolPlane !== null) {
        tolPlane = Number(tolPlane)
    }

    //tolMerge, 於檢測當下取副本
    let tolMerge = null
    rd('tolMerge', null, (v) => {
        let r = isArrOrTypedArr(v) ? [v[0], v[1], v[2], v.length] : [v, v, v, 3]
        if (r[3] !== 3 || !r.every((x) => isenum(x, { gt: 0 }))) {
            return false
        }
        tolMerge = r.slice(0, 3).map(Number)
        return true
    }, 'a positive number or an array of 3 positive numbers', defByMesh)

    //tolSimplify
    let tolSimplify = rd.num('tolSimplify', 0, { min: 0 }, 'a non-negative number')

    return { tolPlane, tolMerge, tolSimplify }
}


export { readMesh, readPlane, readSectionOpt }
