//CELL_MIN, 格子邊長之下限(相對於座標最大絕對值): 容許值極小時格號仍有限, 不致全部落在同一格
let CELL_MIN = 1e-12

//SLACK, 查找範圍之外擴(相對於座標最大絕對值): 補償座標加減容許值之捨入
let SLACK = 1e-15

//NUM_CELL, 每軸至多查之格數: 查找範圍之寬為格子邊長加極小之外擴, 至多跨3格; 固定次數使座標加減容許值為無限大時迴圈仍會結束
let NUM_CELL = 3


/**
 * 建立合點器(套件內部使用, 不公開): 各軸差皆在容許值內者視為同一點
 *
 * 以格子雜湊查找, 並查容許範圍所及之鄰格(只比格號時, 分在相鄰兩格之同一點會被當成兩點); 格號只用於雜湊, 是否同點一律以座標差判定, 故格號再大或雜湊碰撞皆不影響結果
 * 每次取最近之既有點, 等距取先加入者; 結果與加入順序有關, 需與順序無關者由呼叫端先排序再加入
 *
 * @param {Array} ts 輸入三軸容許值陣列[tx,ty,tz], 須為正數; tz給0代表平面點(z恆為0)
 * @param {Number} ext 輸入座標之最大絕對值
 * @param {Integer} n 輸入預估點數, 供決定雜湊表大小
 * @returns {Object} 回傳物件{ xs, ys, zs, find, add }, xs、ys、zs為各點座標, find(x,y,z)回傳同點之編號(無則-1), add(x,y,z)回傳同點之編號(無則加入為新點)
 */
function makePointMerger(ts, ext, n) {
    let [tx, ty, tz] = ts

    //cell, 格子邊長取容許值之2倍
    let cx = Math.max(tx * 2, ext * CELL_MIN)
    let cy = Math.max(ty * 2, ext * CELL_MIN)
    let cz = Math.max(tz * 2, ext * CELL_MIN)

    //r, 查找範圍
    let rx = tx + ext * SLACK
    let ry = ty + ext * SLACK
    let rz = tz === 0 ? 0 : tz + ext * SLACK

    //head, nxt, 雜湊表(鏈結), 表大小為2之次方
    let size = 16
    while (size < n * 2) {
        size *= 2
    }
    let mask = size - 1
    let head = new Int32Array(size).fill(-1)
    let nxt = []
    let xs = []
    let ys = []
    let zs = []

    function hash(ix, iy, iz) {
        let h = Math.imul(ix | 0, 0x9E3779B1) ^ Math.imul(iy | 0, 0x85EBCA77) ^ Math.imul(iz | 0, 0xC2B2AE3D)
        return (h ^ (h >>> 15)) & mask
    }

    function find(x, y, z) {
        let best = -1
        let bd = Infinity
        let ix0 = Math.floor((x - rx) / cx)
        let iy0 = Math.floor((y - ry) / cy)
        let iz0 = tz === 0 ? 0 : Math.floor((z - rz) / cz)
        let ix1 = Math.floor((x + rx) / cx)
        let iy1 = Math.floor((y + ry) / cy)
        let iz1 = tz === 0 ? 0 : Math.floor((z + rz) / cz)
        for (let i = 0; i < NUM_CELL && ix0 + i <= ix1; i++) {
            for (let k = 0; k < NUM_CELL && iy0 + k <= iy1; k++) {
                for (let m = 0; m < NUM_CELL && iz0 + m <= iz1; m++) {
                    for (let j = head[hash(ix0 + i, iy0 + k, iz0 + m)]; j >= 0; j = nxt[j]) {
                        let d = Math.max(Math.abs(xs[j] - x) / tx, Math.abs(ys[j] - y) / ty)
                        if (tz !== 0) {
                            d = Math.max(d, Math.abs(zs[j] - z) / tz)
                        }
                        if (d <= 1 && (d < bd || (d === bd && j < best))) {
                            bd = d
                            best = j
                        }
                    }
                }
            }
        }
        return best
    }

    function add(x, y, z) {
        let j = find(x, y, z)
        if (j >= 0) {
            return j
        }
        j = xs.length
        xs.push(x)
        ys.push(y)
        zs.push(z)
        let h = hash(Math.floor(x / cx), Math.floor(y / cy), tz === 0 ? 0 : Math.floor(z / cz))
        nxt.push(head[h])
        head[h] = j
        return j
    }

    return { xs, ys, zs, find, add }
}


export default makePointMerger
