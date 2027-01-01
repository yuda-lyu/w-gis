import fs from 'fs'
import assert from 'assert'
import toMultiPolygon from '../src/toMultiPolygon.mjs'
import fixCloseMultiPolygon from '../src/fixCloseMultiPolygon.mjs'
import clipMultiPolygon from '../src/clipMultiPolygon.mjs'
import unionMultiPolygon from '../src/unionMultiPolygon.mjs'
import intersectMultiPolygon from '../src/intersectMultiPolygon.mjs'
import getAreaMultiPolygon from '../src/getAreaMultiPolygon.mjs'
import getAreaMultiPolygonSm from '../src/getAreaMultiPolygonSm.mjs'
import getCenterOfMassMultiPolygon from '../src/getCenterOfMassMultiPolygon.mjs'
import getCentroidMultiPolygon from '../src/getCentroidMultiPolygon.mjs'
import flattenMultiPolygon from '../src/flattenMultiPolygon.mjs'
import simplifyMultiPolygon from '../src/simplifyMultiPolygon.mjs'
import splineMultiPolygon from '../src/splineMultiPolygon.mjs'
import bufferMultiPolygon from '../src/bufferMultiPolygon.mjs'
import fixGeometryMultiPolygon from '../src/fixGeometryMultiPolygon.mjs'
import clipPolygon from '../src/clipPolygon.mjs'
import intersectPolygon from '../src/intersectPolygon.mjs'
import unionPolygon from '../src/unionPolygon.mjs'
import getAreaRingString from '../src/getAreaRingString.mjs'
import getBoxFromGeojson from '../src/getBoxFromGeojson.mjs'
import getKpFeatureFromGeojson from '../src/getKpFeatureFromGeojson.mjs'
import ptXYtoObj from '../src/ptXYtoObj.mjs'
import ptsXtoArr from '../src/ptsXtoArr.mjs'
import ptsXYtoArr from '../src/ptsXYtoArr.mjs'
import ptsXYZtoArr from '../src/ptsXYZtoArr.mjs'
import ptsXYZVtoArr from '../src/ptsXYZVtoArr.mjs'
import isPointInPolygons from '../src/isPointInPolygons.mjs'
import findPointInKpPolygons from '../src/findPointInKpPolygons.mjs'
import findPointInKpBoxPolygons from '../src/findPointInKpBoxPolygons.mjs'
import findPointInKpFeature from '../src/findPointInKpFeature.mjs'
import buildFindPointInKpBoxPolygons from '../src/buildFindPointInKpBoxPolygons.mjs'
import buildFindPointInKpPolygons from '../src/buildFindPointInKpPolygons.mjs'
import buildFindPointInGeojson from '../src/buildFindPointInGeojson.mjs'
import buildFindPointInTiff from '../src/buildFindPointInTiff.mjs'
import interp1 from '../src/interp1.mjs'
import interp2 from '../src/interp2.mjs'
import interp2Normalize from '../src/interp2Normalize.mjs'
import interp2Kriging from '../src/interp2Kriging.mjs'
import interp2NaturalNeighbor from '../src/interp2NaturalNeighbor.mjs'
import interp2Grid from '../src/interp2Grid.mjs'
import interp2Raster from '../src/interp2Raster.mjs'
import writeTiff from '../src/writeTiff.mjs'
import calcMeshSection from '../src/calcMeshSection.mjs'
import buildCalcMeshSection from '../src/buildCalcMeshSection.mjs'
import b642u8arr from 'wsemi/src/b642u8arr.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { makeHostileOpts, catchConsole, assertHostileCase, SECRET } from './tools/hostileOpts.mjs'
import { box } from './tools/meshSectionKit.mjs'

//此五者為class, new時以大寫別名呼叫(符合eslint new-cap)
let BuildSection = buildCalcMeshSection
let BuildKpBox = buildFindPointInKpBoxPolygons
let BuildKp = buildFindPointInKpPolygons
let BuildGeojson = buildFindPointInGeojson
let BuildTiff = buildFindPointInTiff

//敵意opt矩陣(規則帳本R-OPT; 主控跨套件規格〈輸入參數之檢測機制〉V4、V11、V20): 全部經getOptReader讀opt之公開函數共用一份資料驅動測試, 不逐檔複製
//規格V4: opt須為一般物件且只讀自有屬性; null、undefined視為未給; 非一般物件(陣列、函數、字串、類別實例、Map、已撤銷之Proxy)與繼承鍵、讀取拋錯者, 一般鍵取預設不拋錯, K3例外之嚴格鍵拒絕
describe(`unit-optHostile`, function() {

    //共用之輸入
    let A = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
    let B = [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]]
    let C = [[3, 3], [6, 3], [6, 6], [3, 6], [3, 3]]
    let E = [[5, 5], [20, 5], [20, 8], [5, 8], [5, 5]]
    let Ao = [[0, 0], [10, 0], [10, 10], [0, 10]]
    let Bo = [[2, 2], [4, 2], [4, 4], [2, 4]]
    let circle = Array.from({ length: 81 }, (v, k) => [5 * Math.cos(k * Math.PI / 40) + 5, 5 * Math.sin(k * Math.PI / 40) + 5])
    let cl = (v) => structuredClone(v)

    //確定性偽亂數之隨機游走環, 供simplify之highQuality有可觀察之差異(tolerance 0.2時兩種模式留下之點數不同)
    let seed = 7
    let rnd = () => {
        seed = (seed * 16807) % 2147483647
        return seed / 2147483647
    }
    let walk = []
    for (let k = 0; k < 400; k++) {
        walk.push([k * 0.05 + rnd() * 0.02, rnd() * 0.3])
    }
    walk.push([20, 10], [0, 10], walk[0])

    //polygon(深度3)之兩個近乎相接之方塊, 縫隙1e-7: epsilon夠大時視為相接
    let P1 = [[[0, 0], [4, 0], [4, 4], [0, 4]]]
    let P2 = [[[4.0000001, 0], [8, 0], [8, 4], [4.0000001, 4]]]
    let P2near = [[[4 - 1e-7, 0], [8, 0], [8, 4], [4 - 1e-7, 4]]]

    //點資料, 各鍵改名之版本使「只給該鍵」才有效
    let ps = [{ x: 243, y: 206, z: 95 }, { x: 233, y: 225, z: 146 }, { x: 21, y: 325, z: 22 }, { x: 953, y: 28, z: 223 }, { x: 1092, y: 290, z: 39 }, { x: 744, y: 200, z: 191 }, { x: 174, y: 3, z: 22 }, { x: 537, y: 368, z: 249 }, { x: 1151, y: 371, z: 86 }, { x: 814, y: 252, z: 125 }]
    let pv = ps.map((v) => ({ ...v, v: 1 }))
    let rn = (m) => (arr) => arr.map((v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [m[k] ?? k, x])))
    let psXonly = rn({ x: 'a' })(pv)
    let psYonly = rn({ y: 'b' })(pv)
    let psZonly = rn({ z: 'c' })(pv)
    let psVonly = rn({ v: 'd' })(pv)

    //kpPgs
    let kpPgsRings = { pgs1: [A, B] }
    let kpBox = { pgs1: { box: { xmin: 0, ymin: 0, xmax: 10, ymax: 10 }, pgs: [A, B] } }
    let kpFt = {
        ft1: {
            type: 'Feature',
            properties: { name: 'pgs1' },
            geometry: { type: 'MultiPolygon', coordinates: [[A]] },
        },
    }
    let geoFc = {
        type: 'FeatureCollection',
        features: [
            { type: 'Feature', properties: { name: 'pgs1' }, geometry: { type: 'MultiPolygon', coordinates: [[A]] } },
            { type: 'Feature', properties: { name: 'pgs2' }, geometry: { type: 'MultiPolygon', coordinates: [[C]] } },
        ],
    }

    //funKriging替身: 值記錄格點之x+y*10
    let funKriging = (pts, vpts) => vpts.map((p) => ({ ...p, z: p.x + p.y * 10 }))

    //noFun, interp2Normalize回傳含函數(nv、inv), 去除後才能比對
    let noFun = (r) => {
        delete r.nv
        delete r.inv
        return r
    }

    //tiff
    let getTiffU8a = () => {
        let s = fs.readFileSync('./g_buildFindPointInTiff.mjs', 'utf8')
        let m = s.match(/let b64Tif = `([\s\S]*?)`/)
        return b642u8arr(m[1])
    }

    //寫出之tiff存放處
    let fd = './test/_tmp/unit-optHostile'

    before(function() {
        fs.rmSync(fd, { recursive: true, force: true })
        fs.mkdirSync(fd, { recursive: true })
    })

    after(function() {
        fs.rmSync(fd, { recursive: true, force: true })
    })

    //三維網格(4×3×2之長方體)之切面: 平面在頂面上方0.1者, 只有tolPlane夠大時頂面視為在平面上而得切面; 在底面上方0.1者, 對角線之點距角點0.2而可被tolMerge合併
    let mesh = { positions: box(0, 4, 0, 3, 0, 2) }
    let planeAt = (z) => ({ origin: [0, 0, z], normal: [0, 0, 1] })
    let getSection = (z, o) => {
        let bd = new BuildSection()
        bd.init(mesh)
        return bd.getSection(planeAt(z), o)
    }

    //模式觀察, 回傳是否為Promise與其值(useSync之差異在於同步直接回傳值)
    let withMode = async(fun) => {
        let r = fun()
        return { isPromise: r instanceof Promise, v: await r }
    }

    //noControl: 該鍵對有效輸入之輸出無差異(只改變內部分組或轉換), 無法以值鑑別, 只驗敵意opt不拋錯且等於預設
    let NC_SUPPOSE = 'supposeType只改變環之分組, 頂點集合與凸包不變, 形心與質心之輸出無差異'
    let NC_TURF = 'toTurfMultiPolygon只決定是否先包成turf之MultiPolygon, 外接矩形之輸出無差異'

    //案例: { name, key, val, base, run(opt) }, key/val為給了就會改變輸出之鍵與非預設值, base為使該鍵可被觀察之其他鍵
    let cases = [

        //supposeType族(多邊形深度2之輸入, polygons視為各自獨立, ringStrings視為交錯環)
        { name: 'toMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => toMultiPolygon(cl([A, B]), o) },
        { name: 'fixCloseMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => fixCloseMultiPolygon(cl([Ao, Bo]), o) },
        { name: 'clipMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => clipMultiPolygon(cl([A, B]), cl([C]), o) },
        { name: 'unionMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => unionMultiPolygon(cl([A, B]), cl([C]), o) },
        { name: 'intersectMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => intersectMultiPolygon(cl([A, B]), cl([C]), o) },
        { name: 'getAreaMultiPolygon', key: 'supposeType', val: 'ringStrings', run: (o) => getAreaMultiPolygon(cl([A, B]), o) },
        { name: 'getAreaMultiPolygonSm', key: 'supposeType', val: 'ringStrings', run: (o) => getAreaMultiPolygonSm(cl([A, B]), o) },
        { name: 'getCenterOfMassMultiPolygon', key: 'supposeType', val: 'ringStrings', noControl: NC_SUPPOSE, run: (o) => getCenterOfMassMultiPolygon(cl([A, E]), o) },
        { name: 'getCentroidMultiPolygon', key: 'supposeType', val: 'ringStrings', noControl: NC_SUPPOSE, run: (o) => getCentroidMultiPolygon(cl([A, E]), o) },
        { name: 'flattenMultiPolygon supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => flattenMultiPolygon(cl([A, B]), o) },
        { name: 'simplifyMultiPolygon supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => simplifyMultiPolygon(cl([A, B]), o) },
        { name: 'splineMultiPolygon supposeType', key: 'supposeType', val: 'ringStrings', base: { resolution: 40 }, run: (o) => splineMultiPolygon(cl([A, B]), o) },
        { name: 'bufferMultiPolygon supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => bufferMultiPolygon(cl([A, B]), 0.5, o) },
        { name: 'fixGeometryMultiPolygon supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => fixGeometryMultiPolygon(cl([A, B]), o) },
        { name: 'isPointInPolygons supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => isPointInPolygons([3, 3], cl([A, B]), o) },
        { name: 'findPointInKpPolygons supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => findPointInKpPolygons([3, 3], cl(kpPgsRings), o) },
        { name: 'findPointInKpBoxPolygons supposeType', key: 'supposeType', val: 'ringStrings', run: (o) => findPointInKpBoxPolygons([3, 3], cl(kpBox), o) },
        {
            name: 'buildFindPointInKpBoxPolygons.add supposeType',
            key: 'supposeType',
            val: 'ringStrings',
            run: async(o) => {
                let bd = new BuildKpBox()
                await bd.add('pgs1', cl([A, B]), o)
                return bd.getPoint([3, 3])
            },
        },

        //epsilon(polybooljs容許誤差)
        { name: 'clipPolygon epsilon', key: 'epsilon', val: 1e-3, run: (o) => clipPolygon(cl(P1), cl(P2near), o) },
        { name: 'intersectPolygon epsilon', key: 'epsilon', val: 1e-3, run: (o) => intersectPolygon(cl(P1), cl(P2near), o) },
        { name: 'unionPolygon epsilon', key: 'epsilon', val: 1e-3, run: (o) => unionPolygon(cl(P1), cl(P2), o) },
        { name: 'flattenMultiPolygon epsilon', key: 'epsilon', val: 1e-3, run: (o) => flattenMultiPolygon(cl([[[[0, 0], [4, 0], [4, 4], [0, 4]], [[4.0000001, 0], [8, 0], [8, 4], [4.0000001, 4]]]]), o) },

        //其餘鍵
        { name: 'simplifyMultiPolygon tolerance', key: 'tolerance', val: 0.5, run: (o) => simplifyMultiPolygon(cl([circle]), o) },
        { name: 'simplifyMultiPolygon highQuality', key: 'highQuality', val: false, base: { tolerance: 0.2 }, run: (o) => simplifyMultiPolygon(cl([walk]), o) },
        { name: 'splineMultiPolygon resolution', key: 'resolution', val: 30, run: (o) => splineMultiPolygon(cl([A]), o) },
        { name: 'splineMultiPolygon sharpness', key: 'sharpness', val: 0.5, base: { resolution: 100 }, run: (o) => splineMultiPolygon(cl([circle]), o) },
        { name: 'bufferMultiPolygon units', key: 'units', val: 'kilometers', run: (o) => bufferMultiPolygon(cl([A]), 0.5, o) },
        { name: 'fixGeometryMultiPolygon w', key: 'w', val: 2, run: (o) => fixGeometryMultiPolygon(cl([[A]]), o) },
        { name: 'fixGeometryMultiPolygon units', key: 'units', val: 'kilometers', run: (o) => fixGeometryMultiPolygon(cl([[A]]), o) },
        { name: 'getAreaRingString useAbs', key: 'useAbs', val: false, run: (o) => getAreaRingString(cl(A), o) },
        { name: 'getBoxFromGeojson toTurfMultiPolygon', key: 'toTurfMultiPolygon', val: false, noControl: NC_TURF, run: (o) => getBoxFromGeojson(cl(geoFc), o) },
        { name: 'getKpFeatureFromGeojson keysPick', key: 'keysPick', val: 'properties.name', run: (o) => getKpFeatureFromGeojson(cl(geoFc), o) },
        { name: 'getKpFeatureFromGeojson keyFeatures', key: 'keyFeatures', val: 'geometry.coordinates.a.features', run: (o) => getKpFeatureFromGeojson({ a: cl(geoFc) }, o) },
        { name: 'getKpFeatureFromGeojson sepKeysPick', key: 'sepKeysPick', val: '#', base: { keysPick: ['properties.name', 'geometry.type'] }, run: (o) => getKpFeatureFromGeojson(cl(geoFc), o) },

        //點座標轉換族
        { name: 'ptXYtoObj keyX', key: 'keyX', val: 'a', run: (o) => ptXYtoObj({ a: 1, y: 2 }, o) },
        { name: 'ptXYtoObj keyY', key: 'keyY', val: 'b', run: (o) => ptXYtoObj({ x: 1, b: 2 }, o) },
        { name: 'ptsXtoArr keyX', key: 'keyX', val: 'a', run: (o) => ptsXtoArr(cl(psXonly), o) },
        { name: 'ptsXtoArr keyInd', key: 'keyInd', val: 'idx', run: (o) => ptsXtoArr(cl(ps), o) },
        { name: 'ptsXtoArr returnObjArray', key: 'returnObjArray', val: false, run: (o) => ptsXtoArr(cl(ps), o) },
        { name: 'ptsXYtoArr keyX', key: 'keyX', val: 'a', run: (o) => ptsXYtoArr(cl(psXonly), o) },
        { name: 'ptsXYtoArr keyY', key: 'keyY', val: 'b', run: (o) => ptsXYtoArr(cl(psYonly), o) },
        { name: 'ptsXYtoArr keyInd', key: 'keyInd', val: 'idx', run: (o) => ptsXYtoArr(cl(ps), o) },
        { name: 'ptsXYtoArr returnObjArray', key: 'returnObjArray', val: false, run: (o) => ptsXYtoArr(cl(ps), o) },
        { name: 'ptsXYZtoArr keyX', key: 'keyX', val: 'a', run: (o) => ptsXYZtoArr(cl(psXonly), o) },
        { name: 'ptsXYZtoArr keyZ', key: 'keyZ', val: 'c', run: (o) => ptsXYZtoArr(cl(psZonly), o) },
        { name: 'ptsXYZtoArr keyInd', key: 'keyInd', val: 'idx', run: (o) => ptsXYZtoArr(cl(ps), o) },
        { name: 'ptsXYZtoArr returnObjArray', key: 'returnObjArray', val: false, run: (o) => ptsXYZtoArr(cl(ps), o) },
        { name: 'ptsXYZVtoArr keyX', key: 'keyX', val: 'a', run: (o) => ptsXYZVtoArr(cl(psXonly), o) },
        { name: 'ptsXYZVtoArr keyV', key: 'keyV', val: 'd', run: (o) => ptsXYZVtoArr(cl(psVonly), o) },
        { name: 'ptsXYZVtoArr keyInd', key: 'keyInd', val: 'idx', run: (o) => ptsXYZVtoArr(cl(pv), o) },
        { name: 'ptsXYZVtoArr returnObjArray', key: 'returnObjArray', val: false, run: (o) => ptsXYZVtoArr(cl(pv), o) },

        //查詢點族
        { name: 'isPointInPolygons keyX', key: 'keyX', val: 'a', run: (o) => isPointInPolygons({ a: 5, y: 5 }, cl([A]), o) },
        { name: 'isPointInPolygons keyY', key: 'keyY', val: 'b', run: (o) => isPointInPolygons({ x: 5, b: 5 }, cl([A]), o) },
        { name: 'isPointInPolygons toTurfMultiPolygon', key: 'toTurfMultiPolygon', val: false, run: (o) => isPointInPolygons([5, 5], cl([A]), o) },
        { name: 'findPointInKpPolygons def', key: 'def', val: 'none', run: (o) => findPointInKpPolygons([50, 50], cl(kpPgsRings), o) },
        { name: 'findPointInKpPolygons keyX', key: 'keyX', val: 'a', run: (o) => findPointInKpPolygons({ a: 5, y: 5 }, cl({ pgs1: [A] }), o) },
        { name: 'findPointInKpPolygons toTurfMultiPolygon', key: 'toTurfMultiPolygon', val: false, run: (o) => findPointInKpPolygons([5, 5], cl({ pgs1: [A] }), o) },
        { name: 'findPointInKpBoxPolygons def', key: 'def', val: 'none', run: (o) => findPointInKpBoxPolygons([50, 50], cl(kpBox), o) },
        { name: 'findPointInKpBoxPolygons keyX', key: 'keyX', val: 'a', run: (o) => findPointInKpBoxPolygons({ a: 5, y: 5 }, cl({ pgs1: { box: kpBox.pgs1.box, pgs: [A] } }), o) },
        { name: 'findPointInKpBoxPolygons toTurfMultiPolygon', key: 'toTurfMultiPolygon', val: false, run: (o) => findPointInKpBoxPolygons([5, 5], cl({ pgs1: { box: kpBox.pgs1.box, pgs: [A] } }), o) },
        { name: 'findPointInKpFeature def', key: 'def', val: 'none', run: (o) => findPointInKpFeature([50, 50], cl(kpFt), o) },
        { name: 'findPointInKpFeature keyX', key: 'keyX', val: 'a', run: (o) => findPointInKpFeature({ a: 5, y: 5 }, cl(kpFt), o) },
        {
            name: 'buildFindPointInKpBoxPolygons.getPoint def',
            key: 'def',
            val: 'none',
            run: async(o) => {
                let bd = new BuildKpBox()
                await bd.add('pgs1', cl([A]))
                return bd.getPoint([50, 50], o)
            },
        },
        {
            name: 'buildFindPointInKpBoxPolygons.getPoint keyX',
            key: 'keyX',
            val: 'a',
            run: async(o) => {
                let bd = new BuildKpBox()
                await bd.add('pgs1', cl([A]))
                return bd.getPoint({ a: 5, y: 5 }, o)
            },
        },
        {
            name: 'buildFindPointInKpPolygons.getPoint def',
            key: 'def',
            val: 'none',
            run: async(o) => {
                let bd = new BuildKp()
                await bd.init(cl({ pgs1: [A] }))
                return bd.getPoint([50, 50], o)
            },
        },
        {
            name: 'buildFindPointInGeojson.getPoint def',
            key: 'def',
            val: 'none',
            run: async(o) => {
                let bd = new BuildGeojson()
                await bd.init(cl(geoFc), { keysPick: 'properties.name' })
                return bd.getPoint([50, 50], o)
            },
        },
        {
            name: 'buildFindPointInTiff.getPoint def',
            key: 'def',
            val: 'none',
            run: async(o) => {
                let bd = new BuildTiff()
                await bd.init(getTiffU8a())
                return bd.getPoint([121.51353, 25.05016], o) //tiff範圍外
            },
        },
        {
            name: 'buildFindPointInTiff.getPoint keyX',
            key: 'keyX',
            val: 'a',
            run: async(o) => {
                let bd = new BuildTiff()
                await bd.init(getTiffU8a())
                return bd.getPoint({ a: 121.51353, y: 25.04987 }, o)
            },
        },

        //內插族(interp1、interp2系列: 回傳值或Promise)
        { name: 'interp1 method', key: 'method', val: 'stairs', run: (o) => interp1(cl(ps), [300, 500], o) },
        { name: 'interp1 keyX', key: 'keyX', val: 'a', run: (o) => interp1(cl(psXonly), [{ a: 300 }, { a: 500 }], o) },
        { name: 'interp1 keyY', key: 'keyY', val: 'b', run: (o) => interp1(cl(psYonly), [300], o) },
        { name: 'interp1 xMin', key: 'xMin', val: 0, base: { method: 'stairs' }, run: (o) => interp1(cl(ps), [0], o) },
        { name: 'interp1 xMax', key: 'xMax', val: 1200, base: { method: 'stairs' }, run: (o) => interp1(cl(ps), [1200], o) },
        { name: 'interp1 useSync', key: 'useSync', val: true, run: (o) => withMode(() => interp1(cl(ps), [300], o)) },
        { name: 'interp2 method', key: 'method', val: 'kriging', run: (o) => interp2(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2 useSync', key: 'useSync', val: true, run: (o) => withMode(() => interp2(cl(ps), { x: 243, y: 207 }, o)) },
        { name: 'interp2NaturalNeighbor keyX', key: 'keyX', val: 'a', run: (o) => interp2NaturalNeighbor(cl(psXonly), { x: 243, y: 207 }, o) },
        { name: 'interp2NaturalNeighbor keyY', key: 'keyY', val: 'b', run: (o) => interp2NaturalNeighbor(cl(psYonly), { x: 243, y: 207 }, o) },
        { name: 'interp2NaturalNeighbor keyZ', key: 'keyZ', val: 'c', run: (o) => interp2NaturalNeighbor(cl(psZonly), { x: 243, y: 207 }, o) },
        { name: 'interp2NaturalNeighbor limitInsideHull', key: 'limitInsideHull', val: false, run: (o) => interp2NaturalNeighbor(cl(ps), { x: 1200, y: 400 }, o) },
        { name: 'interp2NaturalNeighbor scale', key: 'scale', val: 1e-9, base: { funInterpFragment: (m) => m.v + m.areaTotal }, run: (o) => interp2NaturalNeighbor(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging keyX', key: 'keyX', val: 'a', run: (o) => interp2Kriging(cl(psXonly), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging keyY', key: 'keyY', val: 'b', run: (o) => interp2Kriging(cl(psYonly), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging keyZ', key: 'keyZ', val: 'c', run: (o) => interp2Kriging(cl(psZonly), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging method', key: 'method', val: 'invall', run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging model', key: 'model', val: 'gaussian', run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging sigma2', key: 'sigma2', val: 5, base: { method: 'invall' }, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging alpha', key: 'alpha', val: 1, base: { method: 'invall' }, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging ls', key: 'ls', val: 5, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging noise', key: 'noise', val: 1, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging scale', key: 'scale', val: 7, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Kriging returnWithVariogram', key: 'returnWithVariogram', val: true, run: (o) => interp2Kriging(cl(ps), { x: 243, y: 207 }, o) },
        { name: 'interp2Normalize keyX', key: 'keyX', val: 'a', run: (o) => noFun(interp2Normalize(cl(psXonly), o)) },
        { name: 'interp2Normalize keyY', key: 'keyY', val: 'b', run: (o) => noFun(interp2Normalize(cl(psYonly), o)) },
        { name: 'interp2Normalize keyZ', key: 'keyZ', val: 'c', run: (o) => noFun(interp2Normalize(cl(psZonly), o)) },
        { name: 'interp2Normalize keyInd', key: 'keyInd', val: 'idx', run: (o) => noFun(interp2Normalize(cl(ps), o)) },
        { name: 'interp2Normalize scale', key: 'scale', val: 100, run: (o) => noFun(interp2Normalize(cl(ps), o)) },
        { name: 'interp2Grid inverseKeyY', key: 'inverseKeyY', val: true, base: { funKriging }, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },
        { name: 'interp2Grid returnGrid', key: 'returnGrid', val: false, base: { funKriging }, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },
        { name: 'interp2Grid keyX', key: 'keyX', val: 'a', base: { funKriging: (pts, vpts) => vpts.map((p) => ({ ...p, z: p.x === undefined ? -1 : 1 })) }, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },
        { name: 'interp2Grid funAdjust', key: 'funAdjust', val: (x, y, z) => z + 1000, base: { funKriging }, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },
        { name: 'interp2Grid funValid', key: 'funValid', val: () => false, base: { funKriging: (pts, vpts) => vpts.map((p) => ({ ...p, z: pts.length })) }, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },

        //三維網格切面族
        { name: 'calcMeshSection tolPlane', key: 'tolPlane', val: 0.5, run: (o) => calcMeshSection(mesh, planeAt(2.1), o) },
        { name: 'calcMeshSection tolMerge', key: 'tolMerge', val: 0.3, run: (o) => calcMeshSection(mesh, planeAt(0.1), o) },
        { name: 'calcMeshSection tolSimplify', key: 'tolSimplify', val: 0.001, run: (o) => calcMeshSection(mesh, planeAt(1), o) },
        { name: 'buildCalcMeshSection.getSection tolPlane', key: 'tolPlane', val: 0.5, run: (o) => getSection(2.1, o) },
        { name: 'buildCalcMeshSection.getSection tolMerge', key: 'tolMerge', val: [0.3, 0.3, 0.3], run: (o) => getSection(0.1, o) },
        { name: 'buildCalcMeshSection.getSection tolSimplify', key: 'tolSimplify', val: 0.001, run: (o) => getSection(1, o) },
    ]

    for (let c of cases) {
        it(`should take the default when opt is hostile: ${c.name} (opt.${c.key})${c.noControl ? ' [no observable difference: ' + c.noControl + ']' : ''}`, async function() {
            await assertHostileCase(c)
        })
    }

    //數量守門: 案例過少代表案例表壞了; noControl只限已列理由者
    it(`should cover at least 90 data-driven cases and keep the no-control exceptions to the listed reasons`, function() {
        assert.strict.ok(cases.length >= 90, `cases: ${cases.length}`)
        assert.strict.deepStrictEqual(cases.filter((c) => c.noControl).map((c) => c.name), ['getCenterOfMassMultiPolygon', 'getCentroidMultiPolygon', 'getBoxFromGeojson toTurfMultiPolygon'])
    })

    //嚴格鍵(規格§11之K3例外): writeTiff之typeModel與typeGeoKey, 給了而無效即拒絕, 訊息原文不變, 非一般物件之opt以「invalid opt: must be a readable object」拒絕
    describe(`strict keys (writeTiff typeModel, typeGeoKey)`, function() {

        let g = [10, 12, 3, 1, 20, 21, 2, 1]
        let grds = [[1, 2, 3], [4, 5, 255]]
        let M_OPT = 'invalid opt: must be a readable object'
        let M_MODEL = `invalid opt.typeModel: must be one of 'geographic', 'projected'`
        let M_KEY = `invalid opt.typeGeoKey: must be an integer from 1 to 65535 when opt.typeModel is 'projected'`

        let run = async(name, o) => {
            let fp = `${fd}/${name.replace(/\W+/g, '-')}.tif`
            fs.rmSync(fp, { force: true })
            let r = await catchConsole(() => writeTiff(...g, cl(grds), fp, o))
            return { ...r, written: fs.existsSync(fp) }
        }

        it(`should write the default model when opt is null or undefined (V4)`, async function() {
            for (let o of [undefined, null]) {
                let r = await run(`absent-${String(o)}`, o)
                assert.strict.deepStrictEqual(r.r, { ok: undefined })
                assert.strict.equal(r.written, true)
            }
        })

        it(`should reject every non-plain-object opt with the fixed message and write nothing (V4, K3 exception)`, async function() {
            let hs = makeHostileOpts('typeModel', 'projected').filter((h) => h.name !== 'null' && h.name !== 'throwing accessor' && h.name !== 'Proxy whose traps throw')
            assert.strict.ok(hs.length >= 7, `hostile kinds: ${hs.length}`)
            for (let h of hs) {
                let r = await run(`nonplain-${h.name}`, h.opt)
                assert.strict.deepStrictEqual(r.r, { thr: M_OPT }, h.name)
                assert.strict.equal(r.written, false, h.name)
                assert.strict.ok(!JSON.stringify(r).includes(SECRET), h.name)
            }
        })

        it(`should reject an opt whose traps throw as an invalid key and not echo the thrown value (V11, V20)`, async function() {
            let h = makeHostileOpts('typeModel', 'projected').find((x) => x.name === 'Proxy whose traps throw')
            let r = await run('trap-proxy', h.opt)
            assert.strict.equal(r.r.thr.startsWith('invalid opt'), true, JSON.stringify(r.r))
            assert.strict.equal(r.written, false)
            assert.strict.ok(!JSON.stringify(r).includes(SECRET))
        })

        it(`should reject a throwing accessor of a strict key with the key message and not echo the thrown value (V11, V20)`, async function() {
            let h = makeHostileOpts('typeModel', 'projected').find((x) => x.name === 'throwing accessor')
            let r = await run('throwing-typeModel', h.opt)
            assert.strict.deepStrictEqual(r.r, { thr: M_MODEL })
            assert.strict.equal(r.written, false)
            assert.strict.ok(!JSON.stringify(r).includes(SECRET))
            let h2 = makeHostileOpts('typeGeoKey', 3826).find((x) => x.name === 'throwing accessor')
            let o3 = { typeModel: 'projected' }
            Object.defineProperty(o3, 'typeGeoKey', Object.getOwnPropertyDescriptor(h2.opt, 'typeGeoKey'))
            let r3 = await run('throwing-typeGeoKey-accessor', o3)
            assert.strict.deepStrictEqual(r3.r, { thr: M_KEY })
            assert.strict.equal(r3.written, false)
            assert.strict.ok(!JSON.stringify(r3).includes(SECRET))
        })

        it(`should keep rejecting invalid strict values with the unchanged messages (V19)`, async function() {
            for (let [name, o, msg] of [
                ['model-proj', { typeModel: 'proj' }, M_MODEL],
                ['model-number', { typeModel: 1 }, M_MODEL],
                ['key-absent', { typeModel: 'projected' }, M_KEY],
                ['key-zero', { typeModel: 'projected', typeGeoKey: 0 }, M_KEY],
                ['key-text', { typeModel: 'projected', typeGeoKey: 'abc' }, M_KEY],
                ['key-over', { typeModel: 'projected', typeGeoKey: 65536 }, M_KEY],
            ]) {
                let r = await run(name, o)
                assert.strict.deepStrictEqual(r.r, { thr: msg }, name)
                assert.strict.equal(r.written, false, name)
            }
        })

        it(`should take the default for a non-strict key (geographic typeGeoKey) when it is invalid`, async function() {
            for (let [i, v] of ['abc', 102100, 0, null, {}, []].entries()) {
                let r = await run(`geo-${i}`, { typeGeoKey: v })
                assert.strict.deepStrictEqual(r.r, { ok: undefined }, `${i}`)
                assert.strict.equal(r.written, true, `${i}`)
            }
        })
    })

    //轉傳(interp2之派發與interp2Grid、interp2Raster之funKriging): 每個鍵只對使用端之opt讀一次, 存取器不被再度觸發; 讀取拋錯之鍵照帶, 下層讀到者為固定訊息而非使用端拋出之值
    describe(`forwarded opt (each key is read once)`, function() {

        it(`should read each user accessor once when interp2 dispatches to a method`, async function() {
            for (let method of ['naturalNeighbor', 'kriging']) {
                let counts = {}
                let opt = { method }
                for (let k of ['keyX', 'keyY', 'keyZ', 'scale']) {
                    counts[k] = 0
                    Object.defineProperty(opt, k, {
                        enumerable: true,
                        get() {
                            counts[k]++
                            return { keyX: 'x', keyY: 'y', keyZ: 'z', scale: 1 }[k]
                        },
                    })
                }
                let r = await interp2(cl(ps), { x: 243, y: 207 }, opt)
                assert.strict.equal(typeof r.z, 'number')
                assert.strict.deepStrictEqual(counts, { keyX: 1, keyY: 1, keyZ: 1, scale: 1 }, method)
            }
        })

        it(`should forward a key whose read throws as a key that throws a fixed message, and still compute (interp2 dispatcher, interp2Grid funKriging)`, async function() {
            let o = { method: 'kriging' }
            Object.defineProperty(o, 'sigma2', {
                enumerable: true,
                get() {
                    throw new Error(SECRET)
                },
            })
            let r = await interp2(cl(ps), { x: 243, y: 207 }, o)
            assert.strict.equal(typeof r.z, 'number')
            let seen
            let o2 = {
                funKriging: (pts, vpts, op) => {
                    seen = op
                    return vpts.map((p) => ({ ...p, z: 1 }))
                },
                custom: 'x',
                nlags: 5,
            }
            Object.defineProperty(o2, 'broken', {
                enumerable: true,
                get() {
                    throw new Error(SECRET)
                },
            })
            await interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o2)
            let keys = Object.keys(seen).sort()
            assert.strict.ok(keys.includes('custom') && keys.includes('nlags'), keys.join())
            assert.strict.equal(seen.custom, 'x') //使用端自定之鍵原樣轉傳給funKriging
            assert.strict.equal(seen.nlags, 5)
            assert.strict.ok(keys.includes('broken'), keys.join()) //照帶, 使funKriging能分辨未給與讀不到
            assert.strict.throws(() => seen.broken, { message: 'invalid opt.broken: must be a readable value' })
        })

        //withBad, 於opt之複本加上讀取即拋錯之鍵
        let withBad = (o, key) => Object.defineProperty({ ...o }, key, {
            enumerable: true,
            get() {
                throw new Error(SECRET)
            },
        })
        let ops = [{ x: 0, y: 0, z: 1 }, { x: 4, y: 0, z: 2 }, { x: 0, y: 4, z: 3 }, { x: 4, y: 4, z: 5 }]
        let forwards = [
            { name: 'interp2', base: { method: 'kriging' }, run: (o) => interp2(cl(ps), { x: 243, y: 207 }, o) },
            { name: 'interp2Grid', base: {}, run: (o) => interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o) },
            { name: 'interp2Raster', base: { dx: 2, dy: 2 }, run: (o) => interp2Raster(cl(ops), o) },
        ]

        //內建之下層函數: 讀取拋錯之鍵取預設(結果同未給), opt.debug時由讀該鍵之函數提示一次
        for (let { name, base, run } of forwards) {
            it(`should compute as if an unreadable key were not given and warn once by the function that reads it: ${name}`, async function() {
                let want = await run(base)
                getOptReader.resetWarned()
                let msgs = []
                let r = await run(withBad({ ...base, debug: true, funLog: (m) => msgs.push(m) }, 'scale'))
                assert.strict.deepStrictEqual(r, want)
                assert.strict.deepStrictEqual(msgs, ['[w-gis interp2Kriging] invalid opt.scale: must be a positive number, using default 1'])
            })
        }

        //轉傳途中不讀值: 座標鍵以本函數解析後之預設轉傳, modePick照帶而由funKriging自行讀取
        for (let { name, base, run } of forwards.slice(1)) {
            it(`should not read an unreadable key while forwarding: ${name}`, async function() {
                let seen = null
                let funKriging = (pts, vpts, op) => {
                    seen = op
                    return vpts.map((p) => ({ ...p, z: 1 }))
                }
                for (let key of ['keyX', 'keyY', 'keyZ']) {
                    let r = await run(withBad({ ...base, funKriging }, key))
                    assert.strict.equal(r.grds[0][0], 1)
                    assert.strict.deepStrictEqual([seen.keyX, seen.keyY, seen.keyZ], ['x', 'y', 'z'], key)
                    assert.strict.equal('modePick' in seen, false)
                }
                let r = await run(withBad({ ...base, funKriging }, 'modePick'))
                assert.strict.equal(r.grds[0][0], 1)
                assert.strict.throws(() => seen.modePick, { message: 'invalid opt.modePick: must be a readable value' })
            })

            //自有之'__proto__'鍵照帶為自有資料屬性, 不改變複本之原型
            it(`should forward an own __proto__ key without changing the prototype: ${name}`, async function() {
                let seen = null
                let funKriging = (pts, vpts, op) => {
                    seen = op
                    return vpts.map((p) => ({ ...p, z: 1 }))
                }
                await run(Object.assign(JSON.parse('{"__proto__":{"a":1},"b":2}'), base, { funKriging }))
                assert.strict.equal(Object.getPrototypeOf(seen), Object.prototype)
                assert.strict.deepStrictEqual(Object.getOwnPropertyDescriptor(seen, '__proto__').value, { a: 1 })
                assert.strict.equal(seen.a, undefined)
                assert.strict.equal(seen.b, 2)
            })
        }

        it(`should read each user accessor of interp2Grid once even when forwarding to funKriging`, async function() {
            let counts = { custom: 0, nlags: 0, keyZ: 0 }
            let o = { funKriging: (pts, vpts) => vpts.map((p) => ({ ...p, z: 1 })) }
            for (let k of Object.keys(counts)) {
                Object.defineProperty(o, k, {
                    enumerable: true,
                    get() {
                        counts[k]++
                        return { custom: 'x', nlags: 5, keyZ: 'z' }[k]
                    },
                })
            }
            await interp2Grid(cl(ps), 0, 2, 1, 0, 2, 1, o)
            assert.strict.deepStrictEqual(counts, { custom: 1, nlags: 1, keyZ: 1 })
        })
    })
})
