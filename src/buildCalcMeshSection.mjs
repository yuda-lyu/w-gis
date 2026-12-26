import { readMesh, readPlane, readSectionOpt } from './_meshSectionInput.mjs'
import { makeMeshState, buildBlocks } from './_meshSectionSegs.mjs'
import meshSectionCore from './_meshSectionCore.mjs'


let TAG = 'w-gis buildCalcMeshSection'


/**
 * 建立可重複計算同一三維三角網格切面之函數物件，結果與calcMeshSection相同，同一網格須切很多次(例如拖曳切面)時使用，各函數皆為同步
 *
 * init複製輸入之陣列，其後改動原陣列不影響結果，占用之記憶體與輸入相同(一般陣列之positions每值8位元組，indices每值4位元組)；第一次getSection逐一檢查三角形，第二次先將三角形依位置分塊，其後只檢查平面經過之塊，分塊另占用每個三角形約5位元組，建立時另需每個三角形約32位元組之暫存，完成後釋放
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-gis/blob/master/test/buildCalcMeshSection.test.mjs Github}
 * @memberOf w-gis
 * @returns {Object} 回傳函數物件，包含init、isInit、getSection函數。init為初始化，輸入mesh，無輸出，mesh無效時拋錯且不改變原有狀態，可再次呼叫以更換網格。isInit為回傳是否初始化布林值，無輸入。getSection為計算切面，輸入plane與opt，未初始化時拋錯。mesh、plane、opt與回傳之切面詳見calcMeshSection。
 * @example
 *
 * let mesh = {
 *     positions: [
 *         0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 3, 0,
 *         0, 0, 2, 4, 0, 2, 4, 3, 2, 0, 3, 2,
 *     ],
 *     indices: [
 *         0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
 *         0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5,
 *         2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7,
 *     ],
 * }
 * let r
 *
 * let BD = buildCalcMeshSection
 * let bd = new BD()
 * bd.init(mesh)
 *
 * r = bd.getSection({ origin: [0, 0, 1], normal: [0, 0, 1] }, { tolSimplify: 0.001 })
 * console.log(JSON.stringify(r.polygons))
 * // => [[[[0,0],[4,0],[4,3],[0,3],[0,0]]]]
 *
 * r = bd.getSection({ origin: [1, 0, 0], normal: [1, 0, 0] }, { tolSimplify: 0.001 })
 * console.log(JSON.stringify(r.polygons))
 * // => [[[[0,0],[3,0],[3,2],[0,2],[0,0]]]]
 *
 */
function Build() {
    let ms = null
    let num = 0

    function init(mesh) {

        //複製輸入, 其後改動原陣列不影響結果; 無效時拋錯, 原有之網格不變
        ms = makeMeshState(readMesh(TAG, mesh, true))
        num = 0

    }

    function isInit() {
        return ms !== null
    }

    function getSection(plane, opt = {}) {

        //check
        if (ms === null) {
            throw new Error('no init')
        }

        let pl = readPlane(TAG, plane)
        let o = readSectionOpt(TAG, opt)

        //第二次起建立分塊: 只切一次者不必付出建立之耗時與記憶體
        num += 1
        if (num === 2) {
            buildBlocks(ms)
        }

        return meshSectionCore(ms, pl, o)
    }

    return {
        init,
        isInit,
        getSection,
    }
}


export default Build
