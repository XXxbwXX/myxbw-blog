---
title: 给 VitePress 本地搜索做中文分词：三个真实踩到的坑
date: '2026-12-07'
description: 默认分词搜不到中文子串；修好后又因 CSP 禁 unsafe-eval 让整页脚本失效；再修一次无锚点 id 的报错。附可复用代码与验证方法。
tags: [VitePress, 建站, 搜索]
readingTime: 8
---

# 给 VitePress 本地搜索做中文分词：三个真实踩到的坑

之前在《VitePress 建站踩坑清单》里写过一句「本地搜索的中文分词对内容站够用」。这次真去用搜索框才发现不对：站内搜「缺失值」搜不到，可文章里明明有这个词。顺着改下去一共踩了三个坑，其中一个直接让线上整页脚本失效。这篇按顺序记下来。

## 1. 默认分词为什么搜不到中文子串

VitePress 的本地搜索用的是 MiniSearch（当前 7.2.0）。它默认按空白和标点切词，中文没有空格，于是「本文用 pandas 梳理一套最常见的清洗流程」会被切成「本文用」「pandas」「梳理一套最常见的清洗流程」这样的整段 token。

查询时的默认参数是 `fuzzy: 0.2`、`prefix: true`：

- `prefix` 只能匹配 token 开头，搜「清洗流程」有机会命中，搜句中的「缺失值」就没戏；
- `fuzzy` 按词长换算允许的编辑距离，两个字的中文词几乎等于不允许出错。

结论：默认配置下中文只能搜「整段开头」，子串检索做不到。

## 2. 换成中英文分词

思路很简单：拉丁字母和数字按单词切，中文按「单字 + 相邻双字」切。

```js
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
```

「数据清洗」会被切成 `数 数据 据 据清 清 清洗 洗`。单字保证子串能命中，双字让「数据」「清洗」这类词拿到更高权重。

VitePress 的本地搜索插件在服务端和浏览器端都会把 `themeConfig.search.options.miniSearch.options` 展开进 MiniSearch 的配置，所以把 `tokenize` 放进去，建索引和查询用的就是同一套分词。

再把多关键词组合改成 AND、标题权重调高：

```js
searchOptions: {
  combineWith: 'AND',
  fuzzy: 0.2,
  prefix: true,
  boost: { title: 5, titles: 3, text: 1 }
}
```

代价是精度换召回：两个词里有一个没出现就整条无结果。搜不到时把词缩短即可，这个取舍我认了。

## 3. 坑一：函数被序列化，撞上 CSP，整页脚本失效

本地构建一切正常，推上线后搜索按钮点了没反应，评论区、深色模式一起失效。控制台两条错误：

```text
EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive ...
TypeError: Cannot read properties of undefined (reading 'locales')
```

原因是 VitePress 会把 `themeConfig` 里的函数用 `serializeFunctions` 序列化成 `_vp-fn_` 字符串，浏览器端再用 `new Function` 还原。而站点 `vercel.json` 的 CSP 是 `script-src 'self' 'unsafe-inline' https://giscus.app`，没有 `unsafe-eval`，`new Function` 直接被拦，`window.__VP_SITE_DATA__` 建不出来，hydration 整体失败。

本地没有 CSP，所以完全测不出来。修法是让函数不进序列化：服务端建索引靠不可枚举属性读取，浏览器端在主题的 `enhanceApp` 里挂同一个函数。

```js
const searchMiniSearch = Object.defineProperty(
  {
    searchOptions: { combineWith: 'AND', fuzzy: 0.2, prefix: true, boost: { title: 5, titles: 3, text: 1 } },
    _splitIntoSections: splitIntoSections
  },
  'options',
  { value: { tokenize: cjkTokenize }, enumerable: false }
)
```

`serializeFunctions` 用 `Object.keys` 遍历，不可枚举属性自然被跳过；插件在 Node 里是直接属性访问，读得到。浏览器端：

```js
enhanceApp({ app, siteData }) {
  if (siteData?.value) siteData.value = withSearchTokenizer(siteData.value)
}
```

顺手加了一条回归测试：`themeConfig` 里不允许出现会被序列化的函数。

## 4. 坑二：无锚点 id 触发 Cannot find file for id

修好之后搜索能用了，但详细视图仍然报错：

```text
Error: Cannot find file for id: /posts/data-mining-clean
```

为了把「第一个标题之前的正文」和 frontmatter 的标签、摘要也纳入搜索，我额外产出了一条没有锚点的片段，id 就是页面路径本身。而客户端取正文片段时用 `id.slice(0, id.indexOf('#'))`，`indexOf` 返回 -1 时 `slice(0, -1)` 会截掉最后一个字符，路径直接错掉。

修法：标签、摘要和开头正文并入第一个标题片段，不再单独产出无锚点条目；完全没有标题的页面不进索引（与 VitePress 默认行为一致）。代价是这类页面搜不到，换来控制台干净。

## 5. 顺带修掉的既有缺陷

默认分节器抓锚点时把 `href` 的值整段取走（自带 `#`），插件又用 `#` 拼一次，id 变成 `path##anchor`。后果是客户端 `split('#')` 取不到锚点、详细视图没有摘录、结果链接跳不到小节。这是 VitePress 1.6.4 自身的问题，在自定义分节器里把锚点规范化掉即可：

```js
const anchor = (matched?.[2] ?? '').replace(/^#/, '')
```

## 6. 怎么验证

1. 单元测试 `npm test`，8 项，覆盖分词、自包含性、中文子串、AND 组合、分节与 CSP 回归；
2. 用构建产物里的真实索引跑查询：`docs/.vitepress/dist/assets/chunks/@localSearchIndexroot.*.js` 里是 MiniSearch 的 JSON，用同一套分词 `loadJSON` 后查询；
3. 线上实测：搜「缺失值」4 条、「学习」12 条、「pandas 超时」0 条并显示「没有找到结果」；点首条结果跳到 `#_2-处理缺失值`，目标标题在视口内；控制台与网络无报错。

## 7. 小结

- 中文子串搜不到，换分词器；
- 换分词器就要往 `themeConfig` 塞函数，CSP 禁 `unsafe-eval` 的站点必须绕开序列化；
- 索引 id 必须带 `#`，否则客户端取片段会出错。

改完之后站点搜索的可用性上了一个台阶，代价是多了两个必须记住的约束。
