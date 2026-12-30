import JSON5 from 'json5'


//本檔為套件內部使用(不公開): 收GeoJSON字串之各函數共用之解析(帳本R-GJ2), 收JSON與JSON5寫法, 字串開頭可帶BOM; 無法解析時拋固定訊息(不含輸入內容)
function parseGeojson(str) {

    //去除開頭之BOM
    if (str.charCodeAt(0) === 0xFEFF) {
        str = str.slice(1)
    }

    //先以原生解析(大檔較快), 不合JSON者再以JSON5解析
    try {
        return JSON.parse(str)
    }
    catch (err) {}
    try {
        return JSON5.parse(str)
    }
    catch (err) {
        throw new Error('invalid geojson: must be a valid JSON text')
    }

}


export default parseGeojson
