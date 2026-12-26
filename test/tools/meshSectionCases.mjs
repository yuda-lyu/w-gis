import { makeRnd, toTris, fromTris, concat, flip, mess, grid, box, prism } from './meshSectionKit.mjs'


//calcMeshSection之退化與對抗案例: 各案以x=0.3之平面切割, 切面為10×10(另註者除外)
//area為應得覆蓋面積(解析值), open為開放線條數, repeated為是否有重複或缺少之面而使填滿結果無法確定, isRect為切面之邊是否皆平行於座標軸(可以分格求覆蓋面積)


let rnd = makeRnd(11)

let B = (y0, y1, z0, z1, n = 2) => box(0, 1, y0, y1, z0, z1, n, n, n)
let rep = (n, ...ss) => concat(...Array.from({ length: n }, () => concat(...ss)))
let pick = (s, f) => fromTris(toTris(s).filter((t) => f([t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)])))

//isCut, 三角形是否跨過x=0.3
let isCut = (vs) => Math.min(...vs.map((p) => p[0])) < 0.3 && Math.max(...vs.map((p) => p[0])) > 0.3

//miss, 去掉第一個符合條件且跨過切面之三角形
let miss = (s, f = () => true) => {
    let ts = toTris(s)
    let i = ts.findIndex((t) => {
        let vs = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)]
        return isCut(vs) && f(vs)
    })
    ts.splice(i, 1)
    return fromTris(ts)
}

//wallY, wallZ, 位於y或z處之單面隔面, 橫貫長方體
let wallY = (y, n, z0 = 0, z1 = 10) => grid(n, n, (i, j) => [i / n, y, z0 + (z1 - z0) * j / n])
let wallZ = (z, n) => grid(n, n, (i, j) => [i / n, 10 * j / n, z])

//sheet, 不與長方體接觸之曲面
let sheet = grid(4, 4, (i, j) => [i / 4, 20, 10 * j / 4])

let A = B(0, 10, 0, 10)
let L = B(0, 5, 0, 10)
let R = B(5, 10, 0, 10)
let R3 = box(0, 1, 5, 10, 0, 10, 3, 2, 3)
let far = B(20, 25, 0, 10)
let isTopBottom = (vs) => vs.every((p) => p[2] === vs[0][2])
let H = flip(box(0.1, 0.9, 1, 3, 1, 3))
let ring = [B(0, 10, 0, 3), B(0, 10, 7, 10), B(0, 3, 3, 7), B(7, 10, 3, 7)]
let nine = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => B(i * 10 / 3, (i + 1) * 10 / 3, j * 10 / 3, (j + 1) * 10 / 3)))
let tri = [[0, 5], [3, 3], [3, 7]]
let star = [0, 2, 4, 1, 3].map((i) => [10 * Math.cos(Math.PI * 2 * i / 5), 10 * Math.sin(Math.PI * 2 * i / 5)])

//五角星面積(含中央): 10個三角形, 其兩邊為外接圓半徑與內凹點半徑, 夾角36度
let starArea = 10 * 0.5 * 10 * (10 * Math.cos(Math.PI * 2 / 5) / Math.cos(Math.PI / 5)) * Math.sin(Math.PI / 5)

let add = (name, soup, area, open = 0, repeated = false, isRect = true) => ({ name, soup, area, open, repeated, isRect })


export default [
    add('1 長方體', A, 100),
    add('2 內含空腔, 方向相反', concat(A, flip(box(0.1, 0.9, 3, 6, 3, 6))), 91),
    add('2 內含空腔, 方向相同', concat(A, box(0.1, 0.9, 3, 6, 3, 6)), 91),
    add('3 三層巢狀', concat(A, box(0.1, 0.9, 2, 8, 2, 8), box(0.2, 0.8, 4, 6, 4, 6)), 68),
    add('4 相鄰兩塊, 分割相同', concat(L, R), 100),
    add('4 相鄰兩塊, 分割不同', concat(L, R3), 100),
    add('5 相鄰兩塊, 一塊反向', concat(L, flip(R)), 100),
    add('5 相鄰兩塊, 方向隨機', concat(mess(L, rnd), mess(R, rnd)), 100),
    add('6 單塊, 方向隨機', mess(A, rnd), 100),
    ...[0.1, 0.3, 0.6, 0.9].map((w) => {
        //T接點: 側面與上下面分割不同, 縮放x使切面落在原座標w處
        let s = concat(pick(box(0, 1, 0, 10, 0, 10, 4, 1, 1), (vs) => !isTopBottom(vs)), pick(box(0, 1, 0, 10, 0, 10, 3, 1, 1), isTopBottom))
        return add(`7 T接點, 切於${w}`, s.map((x, i) => i % 3 === 0 ? x + 0.3 - w : x), 100)
    }),
    add('8 不相鄰兩塊, 整體兩份', rep(2, A, far), 150),
    add('8 不相鄰兩塊, 只第一塊兩份', concat(rep(2, A), far), 150),
    add('8 不相鄰兩塊, 第一塊三份', concat(rep(3, A), far), 150),
    add('9 只有一個面重複', concat(A, pick(A, (vs) => vs.every((p) => p[1] === 0))), 100, 0, true),
    add('10 加一片單面曲面', concat(A, sheet), 100, 1),
    add('10 加一片雙面曲面', concat(A, sheet, flip(sheet)), 100),
    add('11 樑柱十字', concat(B(0, 10, 4, 6), B(4, 6, 0, 10)), 36),
    add('11 重疊兩塊', concat(A, B(4, 11, 3, 7)), 104),
    add('12 缺一個三角形', miss(A), 0, 1),
    add('13 完整者加缺一個三角形者', concat(A, miss(far)), 100, 1),
    add('14 相鄰兩塊, 一塊兩份', concat(L, L, R), 100),
    add('15 八字形', prism([[0, 0], [10, 10], [10, 0], [0, 10]]), 50, 0, false, false),
    add('15 五角星', prism(star), starArea, 0, false, false),
    add('20 相鄰兩塊, 整體兩份', rep(2, L, R), 100),
    add('20 相鄰兩塊分割不同, 整體兩份', rep(2, L, R3), 100),
    add('20 相鄰兩塊, 整體三份', rep(3, L, R), 100),
    add('20 相鄰三塊, 整體兩份', rep(2, B(0, 3, 0, 10), B(3, 7, 0, 10), B(7, 10, 0, 10)), 100),
    add('21 隔面於y=3, 在後', concat(A, wallY(3, 2)), 100, 1),
    add('21 隔面於y=3, 在前', concat(wallY(3, 2), A), 100, 1),
    add('21 隔面於y=5', concat(A, wallY(5, 2)), 100, 1),
    add('21 隔面分割為3×3', concat(A, wallY(3, 3)), 100, 1),
    add('21 兩片平行隔面', concat(A, wallY(3, 2), wallY(7, 2)), 100, 2),
    add('21 兩片交叉隔面', concat(A, wallY(3, 2), wallZ(4, 2)), 100, 1),
    add('22 兩塊以角點相接, 一塊兩份', concat(rep(2, L), B(5, 10, 10, 20)), 100),
    add('23 含空腔者與較大者穿插', concat(A, H, box(0, 1, 5.3, 17.3, 2.2, 11.2)), 100 + 108 - 4.7 * 7.8 - 4),
    add('23 含空腔者與較小者穿插', concat(A, H, box(0, 1, 5.3, 11.3, 2.2, 8.2)), 100 + 36 - 4.7 * 6 - 4),
    add('23 較大者含空腔', concat(box(0, 1, 0, 6, 0, 6), box(0, 1, 4.3, 14.3, 2.2, 12.2), flip(box(0.1, 0.9, 10, 12, 8, 10))), 36 + 100 - 1.7 * 3.8 - 4),
    add('24 重疊兩塊, 上下面共面', concat(A, B(5, 15, 0, 10)), 150),
    add('24 柱穿樑, 底面共面', concat(B(0, 10, 0, 2), B(4, 6, 0, 10)), 36),
    add('24 柱穿樑, 底面共面, 柱反向', concat(B(0, 10, 0, 2), flip(B(4, 6, 0, 10))), 32),
    add('25 四塊圍成環', concat(...ring), 84),
    add('25 四塊圍成環, 一塊反向', concat(...ring.slice(0, 3), flip(ring[3])), 84),
    add('25 四塊圍成環, 整體兩份', rep(2, ...ring), 84),
    add('26 九宮格', concat(...nine), 100),
    add('26 九宮格, 兩塊反向', concat(...nine.map((g, i) => i === 4 || i === 7 ? flip(g) : g)), 100),
    add('26 九宮格, 整體兩份', rep(2, ...nine), 100),
    add('27 每面正反各一個三角形', concat(A, flip(A)), 100),
    add('28 相鄰兩塊, 共用面缺一個', concat(miss(L, (vs) => vs.every((p) => p[1] === 5)), R), 100, 1),
    add('28 相鄰兩塊, 外側面缺一個', concat(miss(L, (vs) => vs.every((p) => p[1] === 0)), R), 50, 2, true),
    add('29 階梯狀相鄰兩塊', concat(B(0, 5, 0, 10), B(5, 10, 0, 6)), 80),
    add('30 環加兩片隔面', concat(...ring, wallY(5, 1, 0, 3), wallY(5, 1, 7, 10)), 84, 2),
    add('31 內含面接觸外框一點, 方向相反', concat(A, flip(prism(tri))), 94, 0, false, false),
    add('31 內含面接觸外框一點, 方向相同', concat(A, prism(tri)), 100, 0, false, false),
    add('另 桿件穿過空腔', concat(A, flip(B(3, 7, 3, 7)), B(1, 9, 4.5, 5.5)), 100 - 16 + 4),
    add('另 桿件穿過空腔, 桿件較大', concat(A, flip(B(4, 6, 4, 6)), B(1, 9, 4.5, 5.5)), 100 - 4 + 2),
    add('另 兩塊各含空腔且互相穿插, 空腔相交', concat(A, flip(B(5, 8, 3, 6)), B(4, 14, 1, 11), flip(B(6, 9, 4, 7))), 100 + 100 - 6 * 9 - 4),
    add('另 兩個互相交叉之空腔', concat(A, flip(B(2, 6, 2, 6)), flip(B(4, 8, 4, 8))), 100 - 16 - 16 + 4),
    add('另 兩塊互相穿插且皆在第三塊內, 有共用頂點', concat(A, B(2, 6, 2, 6), B(4, 8, 4, 8)), 100 - 28),
    add('另 兩塊互相穿插且皆在第三塊內, 無共用頂點', concat(A, B(2, 6, 2, 6), B(4.5, 8, 4.5, 8)), 100 - 16 - 12.25 + 2.25),
    add('另 兩塊互相穿插且皆在第三塊內, 其一穿過空腔', concat(A, B(2, 6, 2, 6), B(4.5, 8, 4.5, 8), flip(B(6.5, 9, 6.5, 9))), 100 - 6.25 + 2.25),
    add('另 兩塊互相穿插且在第三塊內, 其一穿出第三塊', concat(A, B(2, 6, 2, 6), B(4.5, 12.5, 4.5, 8.2)), 100 + 2.5 * 3.7),
    add('另 內含塊被反向且穿出外框之桿件穿過', concat(A, B(2, 6, 2, 6), flip(B(5, 12, 2.5, 3.5))), 100 - 16 + 1 + 2),
    add('另 兩塊互相穿插且皆在第三塊內, 其一被反向且穿出外框之桿件穿過', concat(A, B(2, 6, 2, 6), B(4.5, 8, 4.5, 8), flip(B(7.1, 12.3, 5.2, 6.1))), 100 - 16 - 12.25 + 2.25 + 0.81 + 2.07),
    add('另 桿件穿過空腔, 又被反向且穿出外框之桿件穿過', concat(A, flip(B(3, 7, 3, 7)), B(1, 9, 4.5, 5.5), flip(B(8.3, 12.4, 4.7, 5.2))), 100 - 16 + 4 + 1.2),
]


//減點後兩輪廓之關係: 各案之輪廓皆於x=0.3切得, 座標為[y,z]
//loops為輪廓之頂點, 名稱以n起者為反向(孔洞); tol為減點容許值; from與to為第一與第二個輪廓未減點與各自單獨減點後之關係(getRelation); isProper為各自單獨減點後是否有邊於內部相交
//keep為須用未減點者之輪廓, 其餘可減點者皆須減點
let bump = [[0, -2], [9, -2], [9, 0], [6, 0], [6, 2], [7, 3], [7, 7], [6, 8], [6, 10], [9, 10], [9, 12], [0, 12]] //右側凹處(深3)之底邊凸出1; 凸出處不是最外側, 不論方位皆不為起點
let dent = [[0, 0], [6, 0], [6, 2], [5, 3], [5, 7], [6, 8], [6, 10], [0, 10]] //右緣凹入1
let bow = [[0, -2], [9, -2], [9, 0], [6, 0], [7, 3], [7, 7], [6, 10], [9, 10], [9, 12], [0, 12]] //同bump而自兩角起即凸出
let shapeC = [[0, 0], [4, 0], [4, 1], [0.5, 1], [0.5, 19], [4, 19], [4, 20], [0, 20]] //面積17, 減點後為80
let rect = (y0, y1, z0, z1) => [[y0, z0], [y1, z0], [y1, z1], [y0, z1]]
export let simplifyCases = [
    { name: 'a hole gets out of the outer ring through its vertices', loops: { a: bump, nb: [[5.5, 4.5], [6, 4.75], [6.5, 5], [6, 5.25], [5.5, 5.5]] }, tol: 1.05, from: 'in', to: 'cross', isProper: false, keep: ['a'] },
    { name: 'a hole gets out of the outer ring after running along its edge', loops: { a: bump, nb: [[5.5, 4.5], [6, 4.5], [6, 4.75], [6.5, 5], [6, 5.25], [6, 5.5], [5.5, 5.5]] }, tol: 1.05, from: 'in', to: 'cross', isProper: false, keep: ['a'] },
    { name: 'a hole gets out of the outer ring through a vertex of both', loops: { a: bow, nb: [[6, 0], [6.25, 1], [6, 1.5], [5.75, 1]] }, tol: 1.05, from: 'in', to: 'cross', isProper: false, keep: ['a'] },
    { name: 'a hole gets out of the outer ring through edges', loops: { a: bump, nb: [[5.5, 4.5], [6.5, 5], [5.5, 5.5]] }, tol: 1.05, from: 'in', to: 'cross', isProper: true, keep: ['a'] },
    { name: 'a hole gets out of the outer ring as a whole, with one edge on it', loops: { a: bump, nb: [[6, 4.5], [6.5, 5], [6, 5.5]] }, tol: 1.05, from: 'in', to: 'out', isProper: false, keep: ['a'] },
    { name: 'a hole gets out of the outer ring as a whole', loops: { a: bump, nb: [[6.25, 4.5], [6.75, 5], [6.25, 5.5]] }, tol: 1.05, from: 'in', to: 'out', isProper: false, keep: ['a'] },
    { name: 'a solid gets into another through its vertices', loops: { a: dent, b: [[6.5, 4.5], [6.5, 5.5], [6, 5.25], [5.5, 5], [6, 4.75]] }, tol: 1.05, from: 'out', to: 'cross', isProper: false, keep: ['a'] },
    { name: 'a solid gets into another after running along its edge', loops: { a: dent, b: [[6.5, 4.5], [6.5, 5.5], [6, 5.5], [6, 5.25], [5.5, 5], [6, 4.75], [6, 4.5]] }, tol: 1.05, from: 'out', to: 'cross', isProper: false, keep: ['a'] },
    { name: 'a solid gets into another of the smaller area', loops: { a: shapeC, b: rect(1, 3, 2, 18) }, tol: 3.6, from: 'out', to: 'in', isProper: false, keep: ['a'] },
    { name: 'a solid gets into another of the smaller area, with one edge on it', loops: { a: shapeC, b: rect(1, 4, 2, 18) }, tol: 3.6, from: 'out', to: 'in', isProper: false, keep: ['a'] },
    { name: 'two solids crossing each other only share an edge', loops: { a: bump, b: rect(6, 8, 4, 6) }, tol: 1.05, from: 'cross', to: 'out', isProper: false, keep: ['a', 'b'] },
    { name: 'a solid crossing another gets into it, with one edge on it', loops: { a: dent, b: rect(4, 6, 4, 6) }, tol: 1.05, from: 'cross', to: 'in', isProper: false, keep: ['a', 'b'] },
    {
        name: 'restoring one ring makes it cross another one',
        loops: {
            a: [[0, -2], [9, -2], [9, 0], [6, 0], [6, 3], [7, 4], [7, 7], [6, 8], [6, 14], [9, 14], [9, 16], [6, 16], [6, 20.5], [7, 21.5], [7, 23.5], [6, 24.5], [6, 30], [9, 30], [9, 32], [0, 32]],
            nb: [[5.5, 5], [6, 5.25], [6.5, 5.5], [6, 5.75], [5.5, 6]],
            c: [[6.5, 19], [9, 19], [9, 27], [6.5, 27], [6.5, 25.5], [7.5, 24.5], [7.5, 20.5], [6.5, 19.5]],
            d: rect(20, 30, 0, 30),
        },
        tol: 1.05,
        from: 'in',
        to: 'cross',
        isProper: false,
        keep: ['a', 'c'],
    },

    //關係不變者不得還原
    { name: 'a hole touches the outer ring at a vertex', loops: { a: bump, nb: [[5, 4], [6, 5], [5, 6]] }, tol: 1.05, from: 'in', to: 'in', isProper: false, keep: [] },
    { name: 'a hole touches the outer ring along an edge', loops: { a: bump, nb: rect(5.5, 6, 4, 6) }, tol: 1.05, from: 'in', to: 'in', isProper: false, keep: [] },
    { name: 'a solid touches another at a vertex', loops: { a: dent, b: [[7, 4], [7, 6], [6, 5]] }, tol: 1.05, from: 'out', to: 'out', isProper: false, keep: [] },
    { name: 'a solid touches another along an edge', loops: { a: dent, b: rect(6, 6.5, 4, 6) }, tol: 1.05, from: 'out', to: 'out', isProper: false, keep: [] },
    { name: 'two solids share a corner', loops: { a: dent, b: rect(6, 9, 10, 13) }, tol: 1.05, from: 'out', to: 'out', isProper: false, keep: [] },
    { name: 'two solids still cross each other, but only through vertices', loops: { a: dent, b: [[4.5, 4.5], [6, 4.5], [6.5, 5], [6, 5.5], [4.5, 5.5]] }, tol: 1.05, from: 'cross', to: 'cross', isProper: false, keep: [] },
    { name: 'the order of areas changes only', loops: { a: shapeC, b: rect(10, 12, 2, 18) }, tol: 3.6, from: 'out', to: 'out', isProper: false, keep: [] },
    { name: 'the order of areas of two solids around a hole changes only', loops: { a: [[0, 0], [10, 0], [10, 1], [9, 1], [9, 9], [10, 9], [10, 10], [0, 10]], b: rect(2, 12, 2, 11.5), nc: rect(4, 6, 4, 6) }, tol: 1.05, from: 'cross', to: 'cross', isProper: true, keep: [] },
]
