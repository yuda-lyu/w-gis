import simplify from 'simplify-js'


//CHUNK, 每次減點之點數: simplify-js以遞迴實作, 分段使其遞迴深度不隨點數增加; 各段兩端必保留, 不影響偏離之上限
let CHUNK = 1000


/**
 * 折線減點(套件內部使用, 不公開): 去掉之點至所留線段之距離不超過容許值
 *
 * @param {Array} xs 輸入各點第一軸座標陣列
 * @param {Array} ys 輸入各點第二軸座標陣列
 * @param {Number} tol 輸入容許值, 0代表不減
 * @returns {Object} 回傳物件{ xs, ys }, 兩端之點必保留
 */
function simplifyPath(xs, ys, tol) {
    if (!(tol > 0)) {
        return { xs, ys }
    }
    let ps = xs.map((x, i) => ({ x, y: ys[i] }))
    let r = [ps[0]]
    for (let i = 0; i < ps.length - 1; i += CHUNK) {
        //第三個引數須為true: 未給時會先以點距抽點, 偏離不再受容許值限制
        let qs = simplify(ps.slice(i, i + CHUNK + 1), tol, true)
        for (let k = 1; k < qs.length; k++) {
            r.push(qs[k])
        }
    }
    return { xs: r.map((p) => p.x), ys: r.map((p) => p.y) }
}


export default simplifyPath
