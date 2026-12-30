import fs from 'fs'
import path from 'path'
import { parse } from 'acorn'
import getIndexNames from './getIndexNames.mjs'


/**
 * 文件(JSDoc、README、範例)與程式之對照用工具(規則帳本R-DOC), 以語法樹取函數簽名, 不以正規式判讀程式
 *
 * 盲點: 選項鍵須以字串字面值讀取(getOptReader之各讀法皆是), 經計算組出之鍵名不在候選鍵內
 */


//readText, 讀取檔案並統一換行為LF(工作樹內兩種換行並存)
let readText = (fp) => fs.readFileSync(fp, 'utf8').replace(/\r\n/g, '\n')

//walk, 走訪語法樹全部節點
function walk(node, f) {
    if (Array.isArray(node)) {
        node.forEach((v) => walk(v, f))
        return
    }
    if (node === null || typeof node !== 'object') {
        return
    }
    if (typeof node.type === 'string') {
        f(node)
    }
    for (let k of Object.keys(node)) {
        walk(node[k], f)
    }
}

//paramName, 取形式參數之名稱(含有預設值者)
let paramName = (p) => p.type === 'AssignmentPattern' ? p.left.name : p.name

//getDocOf, 取緊鄰函數之JSDoc, 回傳去除各列起首' * '之文字
function getDocOf(text, comments, fn) {
    let c = comments.filter((v) => v.type === 'Block' && v.value.startsWith('*') && v.end <= fn.start).at(-1)
    if (!c || text.slice(c.end, fn.start).trim() !== '') {
        return null
    }
    return c.value.split('\n').map((s) => s.replace(/^ ?\* ?/, '')).join('\n')
}

//parseDocParams, 由JSDoc取@param之名稱: names為參數名(不含opt.之鍵), keys為opt.之鍵; @example起為範例, 不取
function parseDocParams(doc) {
    let head = doc.split(/^@example/m)[0]
    let ns = [...head.matchAll(/^@param \{[^}]*\} \[?([\w$.]+)/gm)].map((m) => m[1])
    return {
        head,
        names: ns.filter((v) => !v.includes('.')),
        keys: ns.filter((v) => v.startsWith('opt.')).map((v) => v.slice(4)),
    }
}

//parseFunction, 由原始碼文字取預設匯出之函數之簽名與JSDoc, 預設匯出不是函數者回傳null
function parseFunction(text, name) {
    let comments = []
    let ast = parse(text, { ecmaVersion: 'latest', sourceType: 'module', onComment: comments })
    let ex = ast.body.find((v) => v.type === 'ExportDefaultDeclaration')
    let fn = ex && ast.body.find((v) => v.type === 'FunctionDeclaration' && v.id.name === ex.declaration.name)
    if (!fn) {
        return null
    }
    let doc = getDocOf(text, comments, fn)
    return { name, params: fn.params.map(paramName), doc, ...(doc === null ? { head: '', names: [], keys: [] } : parseDocParams(doc)) }
}

//getFunctions, 取全部公開函數之簽名與JSDoc
function getFunctions(fdSrc = './src/') {
    return getIndexNames(fdSrc).map((name) => parseFunction(readText(path.join(fdSrc, `${name}.mjs`)), name) || { name, params: null })
}

//getWords, 取src頂層各檔內全部可作為選項鍵之字串字面值, 供執行期記錄讀取之候選鍵
function getWords(fdSrc = './src/') {
    let ws = new Set()
    for (let fn of fs.readdirSync(fdSrc).filter((v) => v.endsWith('.mjs'))) {
        walk(parse(readText(path.join(fdSrc, fn)), { ecmaVersion: 'latest', sourceType: 'module' }), (n) => {
            if (n.type === 'Literal' && typeof n.value === 'string' && /^[a-zA-Z_]\w*$/.test(n.value)) {
                ws.add(n.value)
            }
        })
    }
    return [...ws]
}

//recordOpt, 建立記錄讀取之opt: 各候選鍵皆為自有存取器, 被取值即記入reads, 回傳base內之值(未列者為undefined, 視為未給)
function recordOpt(words, base = {}) {
    let reads = new Set()
    let opt = {}
    for (let k of new Set([...words, ...Object.keys(base)])) {
        Object.defineProperty(opt, k, {
            enumerable: true,
            configurable: true,
            get: () => {
                reads.add(k)
                return base[k]
            },
        })
    }
    return { opt, reads }
}

//getImports, 由原始碼文字取全部匯入之模組名稱(靜態與動態之字串字面值)
function getImports(text) {
    let rs = []
    walk(parse(text, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true }), (n) => {
        if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(n.type) && n.source && n.source.type === 'Literal') {
            rs.push(n.source.value)
        }
    })
    return rs
}

//getImportsByText, 由文件內之範例片段(未必可整段解析)逐列取匯入之模組名稱
function getImportsByText(text) {
    return [...text.matchAll(/^\s*import\s[^\n]*?from\s+['"]([^'"\n]+)['"]/gm)].map((m) => m[1])
}


export { readText, parseFunction, getFunctions, getWords, recordOpt, getImports, getImportsByText }
