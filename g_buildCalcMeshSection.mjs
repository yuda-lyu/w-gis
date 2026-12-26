import buildCalcMeshSection from './src/buildCalcMeshSection.mjs'


//長方體(4×3×2)之頂點與三角形, 面之方向朝外
let mesh = {
    positions: [
        0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 3, 0,
        0, 0, 2, 4, 0, 2, 4, 3, 2, 0, 3, 2,
    ],
    indices: [
        0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
        0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5,
        2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
    ],
}
let r

let BD = buildCalcMeshSection
let bd = new BD()
console.log(bd.isInit())
// => false

bd.init(mesh)
console.log(bd.isInit())
// => true

//各函數皆為同步, 同一網格可逐一換平面計算
r = bd.getSection({ origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
console.log(JSON.stringify(r.polygons))
// => [[[[0,0],[4,0],[4,3],[0,3],[0,0]]]]

r = bd.getSection({ origin: [1, 0, 0], normal: [1, 0, 0] }, { tolSimplify: 0.001 })
console.log(JSON.stringify(r.polygons))
// => [[[[0,0],[3,0],[3,2],[0,2],[0,0]]]]

//平面未切到網格時為空陣列
r = bd.getSection({ origin: [0, 0, 5], normal: [0, 0, 1] })
console.log(JSON.stringify(r.polygons))
// => []


//node g_buildCalcMeshSection.mjs
