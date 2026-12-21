import get from 'lodash-es/get.js'
import isenum from 'wsemi/src/isenum.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'


//本檔為套件內部使用(不公開): ptXYtoObj之主體, 只接收已檢測之keyX、keyY, 不讀opt, 供逐點呼叫之函數(isPointInPolygons、findPointIn*、buildFindPointInTiff)於自己讀完opt後直接使用(帳本R-OPT)
function ptXYtoObjCore(p, keyX, keyY) {

    //check
    if (!isearr(p) && !iseobj(p)) {
        return {}
    }

    //x, y
    let x = ''
    let y = ''
    if (isearr(p)) {
        x = get(p, 0, '')
        y = get(p, 1, '')
    }
    else if (iseobj(p)) {
        x = get(p, keyX, '')
        y = get(p, keyY, '')
    }

    //check
    if (!isenum(x)) {
        // throw new Error(`x from p[0] or p['${keyX}'] is not an effective number`)
        return {}
    }
    if (!isenum(y)) {
        // throw new Error(`y from p[1] or p['${keyY}'] is not an effective number`)
        return {}
    }
    x = Number(x) //檢測之值即使用之值(帳本R-NUM)
    y = Number(y)

    return { x, y }
}


export default ptXYtoObjCore
