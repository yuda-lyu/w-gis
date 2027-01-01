import ptsXtoArr from '../../src/ptsXtoArr.mjs'
import ptsXYtoArr from '../../src/ptsXYtoArr.mjs'
import ptsXYZtoArr from '../../src/ptsXYZtoArr.mjs'
import ptsXYZVtoArr from '../../src/ptsXYZVtoArr.mjs'
import isPointInPolygons from '../../src/isPointInPolygons.mjs'
import toMultiPolygon from '../../src/toMultiPolygon.mjs'
import simplifyMultiPolygon from '../../src/simplifyMultiPolygon.mjs'
import getAreaRingString from '../../src/getAreaRingString.mjs'
import getKpFeatureFromGeojson from '../../src/getKpFeatureFromGeojson.mjs'
import interp1 from '../../src/interp1.mjs'
import interp2 from '../../src/interp2.mjs'
import interp2Grid from '../../src/interp2Grid.mjs'
import interp2Kriging from '../../src/interp2Kriging.mjs'
import interp2NaturalNeighbor from '../../src/interp2NaturalNeighbor.mjs'
import writeTiff from '../../src/writeTiff.mjs'
import calcContours from '../../src/calcContours.mjs'
import calcMeshSection from '../../src/calcMeshSection.mjs'
import buildCalcMeshSection from '../../src/buildCalcMeshSection.mjs'
import { box } from './meshSectionKit.mjs'


/**
 * opt警告文字之案例表(規則帳本R-OPT、R-MSG; 主控跨套件規格〈輸入參數之檢測機制〉K3、K9)
 *
 * 每案: 一個函數之一個opt鍵, 給了無效值(bad)時, opt.debug為true才輸出一則警告, 格式固定為
 *   [tag] invalid opt.<key>: must be <desc>, using default <defDesc>
 * 給了有效值(good)時不得警告; tag、desc、defDesc皆為程式常數, 不含傳入之值
 * 警告同一tag同一鍵每個行程只輸出一次, 故本表由獨立之子行程執行(optWarnProbeChild.mjs), 不受其他測試檔先觸發之影響
 */

//輸入資料
let A = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
let B = [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]]
let C = [[200, 100], [800, 100], [800, 300], [200, 300], [200, 100]]
let ps = [{ x: 243, y: 206, z: 95 }, { x: 233, y: 225, z: 146 }, { x: 21, y: 325, z: 22 }, { x: 953, y: 28, z: 223 }, { x: 1092, y: 290, z: 39 }, { x: 744, y: 200, z: 191 }, { x: 174, y: 3, z: 22 }, { x: 537, y: 368, z: 249 }, { x: 1151, y: 371, z: 86 }, { x: 814, y: 252, z: 125 }]
let geoFc = {
    type: 'FeatureCollection',
    features: [
        { type: 'Feature', properties: { name: 'pgs1' }, geometry: { type: 'MultiPolygon', coordinates: [[A]] } },
    ],
}
let cl = (v) => structuredClone(v)

//funKriging替身(不做實際之克利金計算)
let funKriging = (pts, vpts) => vpts.map((p) => ({ ...p, z: p.x + p.y * 10 }))

let S_STR = 'a non-empty string'
let S_BOL = 'a boolean'
let S_FUN = 'a function'
let S_ARR = 'an effective array'
let S_NNEG = 'a non-negative number'
let S_TOLM = 'a positive number or an array of 3 positive numbers'
let S_BYMESH = 'the value derived from the size of the mesh'

//三維網格切面, buildCalcMeshSection為class, 以大寫別名new(符合eslint new-cap)
let mesh = { positions: box(0, 4, 0, 3, 0, 2) }
let plane = { origin: [0, 0, 1], normal: [0, 0, 1] }
let BuildSection = buildCalcMeshSection
let bdSection = new BuildSection()
bdSection.init(mesh)


/**
 * 建立案例表
 *
 * @param {String} dir 輸入writeTiff寫出檔案之資料夾
 * @returns {Array} 回傳[{ name, tag, key, bad, good, desc, defDesc, run }]陣列, run(opt)以opt呼叫該函數(可為Promise, 可拋錯)
 */
function buildCases(dir) {
    let c = (name, tag, key, bad, good, desc, defDesc, run) => ({ name, tag, key, bad, good, desc, defDesc, run })
    return [

        //點座標類之鍵(共用讀取rdKey)與returnObjArray(共用於四個ptsX*toArr)
        c('ptsXtoArr keyX', 'w-gis ptsXtoArr', 'keyX', 123, 'a', S_STR, `'x'`, (o) => ptsXtoArr([{ a: 1 }], o)),
        c('ptsXtoArr keyInd', 'w-gis ptsXtoArr', 'keyInd', 123, 'idx', S_STR, `'ind'`, (o) => ptsXtoArr([{ x: 1 }], o)),
        c('ptsXtoArr returnObjArray', 'w-gis ptsXtoArr', 'returnObjArray', 'x', false, S_BOL, 'true', (o) => ptsXtoArr([{ x: 1 }], o)),
        c('ptsXYtoArr keyY', 'w-gis ptsXYtoArr', 'keyY', 123, 'b', S_STR, `'y'`, (o) => ptsXYtoArr([{ x: 1, b: 2 }], o)),
        c('ptsXYZtoArr keyZ', 'w-gis ptsXYZtoArr', 'keyZ', 123, 'c', S_STR, `'z'`, (o) => ptsXYZtoArr([{ x: 1, y: 2, c: 3 }], o)),
        c('ptsXYZVtoArr keyV', 'w-gis ptsXYZVtoArr', 'keyV', 123, 'd', S_STR, `'v'`, (o) => ptsXYZVtoArr([{ x: 1, y: 2, z: 3, d: 4 }], o)),

        //共用之supposeType、toTurfMultiPolygon
        c('toMultiPolygon supposeType', 'w-gis toMultiPolygon', 'supposeType', 'abc', 'ringStrings', `one of 'polygons', 'ringStrings'`, `'polygons'`, (o) => toMultiPolygon(cl([A, B]), o)),
        c('isPointInPolygons toTurfMultiPolygon', 'w-gis isPointInPolygons', 'toTurfMultiPolygon', 'x', false, S_BOL, 'true', (o) => isPointInPolygons([5, 5], cl([A]), o)),

        //其他以布林、字串之固定描述讀取之鍵
        c('simplifyMultiPolygon highQuality', 'w-gis simplifyMultiPolygon', 'highQuality', 'x', false, S_BOL, 'true', (o) => simplifyMultiPolygon(cl([A, B]), o)),
        c('getAreaRingString useAbs', 'w-gis getAreaRingString', 'useAbs', 'x', false, S_BOL, 'true', (o) => getAreaRingString(cl(A), o)),
        c('getKpFeatureFromGeojson keysPick', 'w-gis getKpFeatureFromGeojson', 'keysPick', 123, 'properties.name', 'a non-empty string or a non-empty array', '[]', (o) => getKpFeatureFromGeojson(cl(geoFc), o)),

        //內插類
        c('interp1 useSync', 'w-gis interp1', 'useSync', 'x', true, S_BOL, 'false', (o) => interp1(cl(ps), [300], o)),
        c('interp1 method', 'w-gis interp1', 'method', 'abc', 'linear', `one of 'linear', 'stairs', 'blocks'`, `'linear'`, (o) => interp1(cl(ps), [300], o)),
        c('interp2 method', 'w-gis interp2', 'method', 'abc', 'naturalNeighbor', `one of 'naturalNeighbor', 'kriging'`, `'naturalNeighbor'`, (o) => interp2(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2Grid keyZ', 'w-gis interp2Grid', 'keyZ', 123, 'z', S_STR, `'z'`, (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, { funKriging, ...o })),
        c('interp2Kriging model', 'w-gis interp2Kriging', 'model', 'abc', 'exponential', `one of 'exponential', 'gaussian', 'spherical'`, `'exponential'`, (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2Kriging returnWithVariogram', 'w-gis interp2Kriging', 'returnWithVariogram', 'x', false, S_BOL, 'false', (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2NaturalNeighbor limitInsideHull', 'w-gis interp2NaturalNeighbor', 'limitInsideHull', 'x', false, S_BOL, 'true', (o) => interp2NaturalNeighbor(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2NaturalNeighbor funInterpFragment', 'w-gis interp2NaturalNeighbor', 'funInterpFragment', 'x', (m) => m.v, S_FUN, 'none', (o) => interp2NaturalNeighbor(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2NaturalNeighbor funInterpFragments', 'w-gis interp2NaturalNeighbor', 'funInterpFragments', 'x', (m) => m.v, S_FUN, 'none', (o) => interp2NaturalNeighbor(cl(ps), { x: 243, y: 207 }, o)),
        c('interp2NaturalNeighbor funInterpError', 'w-gis interp2NaturalNeighbor', 'funInterpError', 'x', () => {}, S_FUN, 'none', (o) => interp2NaturalNeighbor(cl(ps), { x: 243, y: 207 }, o)),

        //等值區之裁切三鍵(只看是否為非空陣列)
        c('calcContours thresholds', 'w-gis calcContours', 'thresholds', [2, undefined, 6], [2, 6], 'an array of effective numbers', 'null', (o) => calcContours(cl(ps), o)),
        c('calcContours containInner', 'w-gis calcContours', 'containInner', 'x', C, S_ARR, 'null', (o) => calcContours(cl(ps), o)),
        c('calcContours clipInner', 'w-gis calcContours', 'clipInner', 'x', C, S_ARR, 'null', (o) => calcContours(cl(ps), o)),
        c('calcContours clipOuter', 'w-gis calcContours', 'clipOuter', [], C, S_ARR, 'null', (o) => calcContours(cl(ps), o)),

        //三維網格切面(兩函數共用同一份讀取, 只有tag不同)
        c('calcMeshSection tolPlane', 'w-gis calcMeshSection', 'tolPlane', -1, 0, S_NNEG, S_BYMESH, (o) => calcMeshSection(mesh, plane, o)),
        c('calcMeshSection tolMerge', 'w-gis calcMeshSection', 'tolMerge', [1, 1], [0.1, 0.1, 0.1], S_TOLM, S_BYMESH, (o) => calcMeshSection(mesh, plane, o)),
        c('calcMeshSection tolSimplify', 'w-gis calcMeshSection', 'tolSimplify', -1, 0, S_NNEG, '0', (o) => calcMeshSection(mesh, plane, o)),
        c('buildCalcMeshSection.getSection tolPlane', 'w-gis buildCalcMeshSection', 'tolPlane', '0x10', 0, S_NNEG, S_BYMESH, (o) => bdSection.getSection(plane, o)),
        c('buildCalcMeshSection.getSection tolMerge', 'w-gis buildCalcMeshSection', 'tolMerge', [0.1, 0.1, ''], 0.1, S_TOLM, S_BYMESH, (o) => bdSection.getSection(plane, o)),
        c('buildCalcMeshSection.getSection tolSimplify', 'w-gis buildCalcMeshSection', 'tolSimplify', 'abc', 0.1, S_NNEG, '0', (o) => bdSection.getSection(plane, o)),

        //輸出類
        c('writeTiff typeGeoKey', 'w-gis writeTiff', 'typeGeoKey', 'abc', 4326, 'an integer from 1 to 65535', '4326', (o) => writeTiff(10, 12, 3, 1, 20, 21, 2, 1, [[1, 2, 3], [4, 5, 255]], `${dir}/probe.tif`, o)),

    ]
}


export { buildCases }
