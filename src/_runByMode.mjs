import get from 'lodash-es/get.js'
import isbol from 'wsemi/src/isbol.mjs'
import isestr from 'wsemi/src/isestr.mjs'


//同步與非同步模式之統一(主控跨套件規格〈同步與非同步模式之統一〉S1~S8, 規則帳本R-I3)
//計算與檢測只有core一份(回傳結果, 或回傳{ err: 失敗訊息字串 }, 或拋錯), 兩種模式共用此一份:
//  useSync=true: 直接呼叫, 失敗拋出Error, 其message等於非同步reject之字串(S5)
//  非同步(預設): 一律回傳Promise, 不同步拋錯, 失敗reject同一字串(S5)
//失敗之字串: core回傳{ err }者為該err; core拋出者為String(拋出值)(例如'TypeError: ...'), 與修前interp2之reject內容相同


//readUseSync, 讀取opt.useSync(S2): 給了而非布林、或讀取拋錯者視為未給, 取預設false; 由呼叫端(interp1、interp2)建立之rd讀取, 與其核心共用同一個reader(opt每鍵只讀一次, 帳本R-OPT)
function readUseSync(rd) {
    return rd('useSync', false, isbol, 'a boolean', 'false')
}


//toMsg, 取失敗訊息字串: Error取其toString結果(如'TypeError: ...'), 其餘取String(值)
function toMsg(err) {
    return String(err)
}


function runByMode(core, useSync) {

    //_sync, 計算與檢測之唯一一份, 失敗一律拋出Error(message為失敗訊息字串, 不帶code)
    let _sync = () => {
        let r = null
        try {
            r = core()
        }
        catch (err) {
            throw new Error(toMsg(err))
        }
        let err = get(r, 'err')
        if (isestr(err)) {
            throw new Error(err)
        }
        return r
    }

    //_async, 非同步一律回傳Promise, 把_sync拋出之message轉為reject之字串
    let _async = async () => {
        try {
            return _sync()
        }
        catch (err) {
            return Promise.reject(err.message)
        }
    }

    if (useSync) {
        return _sync()
    }
    else {
        return _async()
    }
}


export { readUseSync }
export default runByMode
