//由測試以子行程執行: 以V8之精確覆蓋率計算切面計算之執行次數, 與機器負載無關; 獨立行程係因開始計次之前已編譯之函數不計各區塊之次數
//用法: node meshSectionCountChild.mjs grow <openWalls|holeChain|crossHoles|combHoles> <數量>
//        輸出數量加倍時之成長{ total, items, worst, name }: total為全部程式碼執行量之比, items為逐項走訪或展開陣列之元素數之比(展開不列在區塊次數內), worst為占比1%以上之函數中成長最多者之比, name為該函數
//      node meshSectionCountChild.mjs query
//        輸出同一網格(三角形次序打散, 分塊須自行依位置排序)連續四次查詢各自之{ build, test, nt }: build為建立分塊之次數, test為逐一檢查之三角形數, nt為三角形數
import inspector from 'inspector'
import calcMeshSection from '../../src/calcMeshSection.mjs'
import buildCalcMeshSection from '../../src/buildCalcMeshSection.mjs'
import * as kit from './meshSectionKit.mjs'


let ss = new inspector.Session()
ss.connect()
let post = (method, params) => {
    let r = null
    ss.post(method, params, (err, v) => {
        if (err) {
            throw err
        }
        r = v
    })
    return r
}

//take, 自上次取值後各函數之次數; 只取切面計算之檔
let take = () => post('Profiler.takePreciseCoverage').result
    .filter((f) => /\/src\/(_meshSection|_make|_planarKit|_simplifyPath|calcMeshSection)/.test(f.url))
    .flatMap((f) => f.functions.map((v) => ({ ...v, file: f.url.split('/').pop() })))

//getCode, 函數之程式碼執行量(各區塊之執行次數×長度); 內層區塊之次數取代外層者, 故以與外層之差累加
let getCode = ({ ranges }) => {
    let r = 0
    let stack = []
    for (let g of ranges) {
        while (stack.length > 0 && stack[stack.length - 1].endOffset <= g.startOffset) {
            stack.pop()
        }
        let c = stack.length > 0 ? stack[stack.length - 1].count : 0
        r += (g.count - c) * (g.endOffset - g.startOffset)
        stack.push(g)
    }
    return r
}

//getCodes, 各函數(檔名、起始位置與名稱)之程式碼執行量
let getCodes = () => {
    let kp = new Map()
    for (let f of take()) {
        kp.set(`${f.file}:${f.ranges[0].startOffset} ${f.functionName}`, getCode(f))
    }
    return kp
}

//getItems, 執行f期間由陣列之迭代器取出之元素數
let getItems = (f) => {
    let proto = Array.prototype
    let org = proto[Symbol.iterator]
    let num = 0
    proto[Symbol.iterator] = function() {
        let it = org.call(this)
        return {
            next: () => {
                num++
                return it.next()
            },
        }
    }
    try {
        f()
    }
    finally {
        proto[Symbol.iterator] = org
    }
    return num
}

post('Profiler.enable')
post('Profiler.startPreciseCoverage', { callCount: true, detailed: true })

let [mode, name, n] = process.argv.slice(2)
if (mode === 'grow') {
    //縮小為2048分之1, 使各輪廓之範圍小於1: 執行次數不得取決於座標之單位
    let scale = 1 / 2048
    let plane = { origin: [0.3 * scale, 0, 0], normal: [1, 0, 0], u: [0, 1, 0] }
    let [a, b] = [1, 2].map((k) => {
        let mesh = { positions: Float64Array.from(kit[name](Number(n) * k), (v) => v * scale) }
        take()
        calcMeshSection(mesh, plane)
        let codes = getCodes()
        return { codes, sum: [...codes.values()].reduce((s, x) => s + x, 0), items: getItems(() => calcMeshSection(mesh, plane)) }
    })
    let worst = { r: 0, key: '' }
    for (let [key, x] of b.codes) {
        let r = x / (a.codes.get(key) || 0)
        if (x > b.sum * 0.01 && r > worst.r) {
            worst = { r, key }
        }
    }
    console.log(JSON.stringify({ total: b.sum / a.sum, items: b.items / a.items, worst: worst.r, name: worst.key }))
}
else {
    let positions = kit.shuffle(kit.torus(5, 2, 100, 40), kit.makeRnd(1))
    let Build = buildCalcMeshSection
    let bd = new Build()
    bd.init({ positions })
    let r = [[1, 0.01, 0], [1, 0, 0.01], [0.01, 1, 0], [0, 0.01, 1]].map((normal) => {
        take()
        bd.getSection({ origin: [0.1, 0.1, 0.1], normal })
        let fs = take().filter((f) => f.file === '_meshSectionSegs.mjs')
        let get = (key) => fs.filter((f) => f.functionName === key).reduce((s, f) => s + f.ranges[0].count, 0)
        return { build: get('buildBlocks'), test: get('test'), nt: positions.length / 9 }
    })
    console.log(JSON.stringify(r))
}
