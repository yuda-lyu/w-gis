import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import isestr from 'wsemi/src/isestr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import turf from './importTurf.mjs'
import fixCloseMultiPolygonCore from './_fixCloseMultiPolygonCore.mjs'
import ptXYtoObjCore from './_ptXYtoObjCore.mjs'
import isKp from './_isKp.mjs'
import { rdKey, readDef, readToTurfMultiPolygon, readSupposeType } from './_readOpt.mjs'


//eachKp, 依序走訪區域, kpPgs為Map(內部呼叫者)或字典物件(公開呼叫者), fun回傳false者停止
function eachKp(kpPgs, fun) {
    if (kpPgs instanceof Map) {
        for (let [k, v] of kpPgs) {
            if (fun(v, k) === false) {
                return
            }
        }
        return
    }
    each(kpPgs, fun)
}


//本檔為套件內部使用(不公開): findPointInKpBoxPolygons之主體, 由已建立之rd讀opt(只讀一次); toTurfFixed為布林時以其為toTurfMultiPolygon而不讀opt(供buildFindPointInKpBoxPolygons之getPoint, 其kpPgs為Map, 其kp已先轉換), 否則讀opt.toTurfMultiPolygon(帳本R-OPT)
function findPointInKpBoxPolygonsCore(rd, p, kpPgs, toTurfFixed) {

    //keyX
    let keyX = rdKey(rd, 'keyX')

    //keyY
    let keyY = rdKey(rd, 'keyY')

    //pt
    let pt = ptXYtoObjCore(p, keyX, keyY)

    //check
    if (!iseobj(pt)) {
        throw new Error('p need to be [x,y] or {x,y}')
    }

    //x, y, ptXYtoObj已保證為有效數字(帳本R-NUM)
    let x = pt.x
    let y = pt.y

    //isInner, 內部呼叫者之kpPgs為Map, 不須檢測
    let isInner = isbol(toTurfFixed)

    //check
    if (!isInner && !isKp(kpPgs)) {
        throw new Error(`kpPgs is not an effective object`)
    }

    //def
    let def = readDef(rd)

    //toTurfMultiPolygon
    let toTurfMultiPolygon = isInner ? toTurfFixed : readToTurfMultiPolygon(rd)

    //supposeType
    let supposeType = readSupposeType(rd)

    //point
    p = turf.point([x, y])
    // console.log('p', p)

    //booleanPointInPolygon
    let name = ''
    eachKp(kpPgs, (v, kpgs) => {
        // console.log(kpgs, v)

        //box
        let box = get(v, 'box', {})

        //check
        if (!iseobj(box)) {
            // throw new Error(`kpPgs['${kpgs}'].box is not an effective object`)
            return true //跳出換下一個
        }

        //pgs
        let pgs = get(v, 'pgs', [])

        //check
        if (!isearr(pgs) && !iseobj(pgs)) { //有可能為加速由外部先轉Turf的Feature或MultiPolygon, 此為物件
            // throw new Error(`kpPgs['${kpgs}'].pgs is not an effective array`)
            return true //跳出換下一個
        }

        //toTurfMultiPolygon
        if (toTurfMultiPolygon) {

            //fixCloseMultiPolygon裡面已有toMultiPolygon故不用另外呼叫處理

            //fixCloseMultiPolygon
            pgs = fixCloseMultiPolygonCore(pgs, supposeType)
            // console.log('fixCloseMultiPolygon pgs', JSON.stringify(pgs))

            //multiPolygon
            pgs = turf.multiPolygon(pgs)

        }

        //check
        if (x < box.xmin || x > box.xmax || y < box.ymin || y > box.ymax) {
            return true //跳出換下一個
        }

        //booleanPointInPolygon
        let b = turf.booleanPointInPolygon(p, pgs)
        // console.log(b)

        //check
        if (b) {
            name = kpgs
            return false //跳出
        }

    })
    // console.log('name', name)

    //check
    if (!isestr(name)) {
        name = def
        // console.log('name(def)', name)
    }

    return name
}


export default findPointInKpBoxPolygonsCore
