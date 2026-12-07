// 中英文混合分词：CJK 按「单字 + 相邻双字」切分，拉丁字母与数字按单词切分。
//
// 注意：这个函数会被 VitePress 的 serializeFunctions 序列化后送到浏览器执行，
// 因此必须完全自包含——不能引用本文件里的其他变量，也不能用 import 进来的东西。
export const cjkTokenize = (text) => {
  const tokens = []
  const pattern = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uac00-\ud7af]+|[A-Za-z0-9_]+/g
  const input = String(text == null ? '' : text)
  let match = pattern.exec(input)
  while (match !== null) {
    const chunk = match[0]
    if (/[A-Za-z0-9_]/.test(chunk[0])) {
      tokens.push(chunk.toLowerCase())
    } else {
      for (let index = 0; index < chunk.length; index += 1) {
        tokens.push(chunk[index])
        if (index + 1 < chunk.length) tokens.push(chunk.slice(index, index + 2))
      }
    }
    match = pattern.exec(input)
  }
  return tokens
}
