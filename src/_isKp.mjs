import iseobj from 'wsemi/src/iseobj.mjs'
import isPlainObj from 'wsemi/src/isPlainObj.mjs'


//本檔為套件內部使用(不公開): 區域字典(kpPgs、kpFt)之判定, findPointInKp*共用(帳本R-EMPTY)
//有鍵之物件, 或沒有鍵之一般物件(沒有任何區域, 不是錯誤); null、陣列、字串、Map、Date、類別之空實例等為無效
function isKp(v) {
    return iseobj(v) || isPlainObj(v)
}


export default isKp
