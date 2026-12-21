import map from 'lodash-es/map.js'
import getPointDepth from './getPointDepth.mjs'


//本檔為套件內部使用(不公開): toMultiPolygon之轉換本體, 收已檢測之supposeType('polygons'或'ringStrings'), 不讀opt
//公開之toMultiPolygon讀完opt後呼叫本檔; 套件內其他函數已讀得supposeType者直接呼叫本檔, 不再把opt傳給會重讀同鍵之函數(帳本R-OPT)
function toMultiPolygonCore(v, supposeType) {

    //d
    let d = getPointDepth(v)
    // console.log('supposeType', supposeType, 'dp', d)
    if (d === 3) {
        return v
    }
    else if (d === 2) {
        if (supposeType === 'polygons') {
            return map(v, (vv) => {
                return [vv] //預設輸入為polygon的陣列, 故採用此法, 但若是polygon的多ringString(外包內剔除), 就會有問題
            })
        }
        else {
            return [v]
        }
    }
    else if (d === 1) {
        return [[v]]
    }
    else if (d === 0) {
        return []
    }
    return v
}


export default toMultiPolygonCore
