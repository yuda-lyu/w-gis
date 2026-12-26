import calcMeshSection from './src/calcMeshSection.mjs'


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

//水平切面, 側面之對角線於切面上多出之點由減點去除
r = calcMeshSection(mesh, { origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
console.log(JSON.stringify(r))
// => {"polygons":[[[[0,0],[4,0],[4,3],[0,3],[0,0]]]],"openLines":[],"repeated":false,"axes":{"u":[1,0,0],"v":[0,1,0],"n":[0,0,1]}}

//鉛直切面, 未給plane.u時水平軸取水平且使v朝上之方向
r = calcMeshSection(mesh, { origin: [1, 0, 0], normal: [1, 0, 0] }, { tolSimplify: 0.001 })
console.log(JSON.stringify(r))
// => {"polygons":[[[[0,0],[3,0],[3,2],[0,2],[0,0]]]],"openLines":[],"repeated":false,"axes":{"u":[0,1,0],"v":[0,0,1],"n":[1,0,0]}}

//切面座標轉回三維座標: origin + u × axes.u + v × axes.v
let origin = [1, 0, 0]
let pts = r.polygons[0][0].map(([u, v]) => origin.map((o, k) => o + u * r.axes.u[k] + v * r.axes.v[k]))
console.log(JSON.stringify(pts))
// => [[1,0,0],[1,3,0],[1,3,2],[1,0,2],[1,0,0]]

//網格不封閉(缺最後一個面之2個三角形)時不補面, 不封閉處為openLines
r = calcMeshSection({ ...mesh, indices: mesh.indices.slice(0, -6) }, { origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
console.log(JSON.stringify([r.polygons, r.openLines]))
// => [[],[[[0,0],[4,0],[4,3],[0,3]]]]


//node g_calcMeshSection.mjs
