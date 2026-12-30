import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import isEqual from 'lodash-es/isEqual.js'
import isearr from 'wsemi/src/isearr.mjs'
import toMultiPolygonCore from './_toMultiPolygonCore.mjs'


//本檔為套件內部使用(不公開): fixCloseMultiPolygon之修復本體, 收已檢測之supposeType('polygons'或'ringStrings'), 不讀opt
//公開之fixCloseMultiPolygon讀完opt後呼叫本檔; 套件內其他函數已讀得supposeType者直接呼叫本檔, 不再把opt傳給會重讀同鍵之函數(帳本R-OPT)
function fixCloseMultiPolygonCore(pgs, supposeType) {

    //check pgs
    if (!isearr(pgs)) {
        throw new Error(`no pgs`)
    }

    //toMultiPolygon
    pgs = toMultiPolygonCore(pgs, supposeType)

    //修復成為閉合
    pgs = map(pgs, (pg) => {
        pg = map(pg, (rs) => {
            let i0 = 0
            let i1 = size(rs) - 1
            let rs0 = rs[i0]
            let rs1 = rs[i1]
            if (!isEqual(rs0, rs1)) {
                rs = rs.slice() //只複製須補首點之環, 不改寫輸入(帳本R-PURE)
                rs.push(rs0)
            }
            return rs
        })
        return pg
    })

    return pgs
}


export default fixCloseMultiPolygonCore
