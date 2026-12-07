import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import MiniSearch from 'minisearch'
import { cjkTokenize } from '../docs/.vitepress/search-tokenize.js'
import { splitIntoSections } from '../docs/.vitepress/search-sections.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const postFile = path.join(here, '../docs/posts/linux-ssh-notes.md')

function buildIndex(documents, options = {}) {
  const index = new MiniSearch({
    fields: ['title', 'titles', 'text'],
    storeFields: ['title', 'titles'],
    ...options
  })
  documents.forEach((doc, position) => index.add({ id: String(position), ...doc }))
  return index
}

test('分词：拉丁单词转小写，中文切单字与双字', () => {
  assert.deepEqual(cjkTokenize('SSH 远程登录'), ['ssh', '远', '远程', '程', '程登', '登', '登录', '录'])
  assert.deepEqual(cjkTokenize('pandas'), ['pandas'])
  assert.deepEqual(cjkTokenize('数据清洗'), ['数', '数据', '据', '据清', '清', '清洗', '洗'])
  assert.deepEqual(cjkTokenize('Web安全、Linux'), ['web', '安', '安全', '全', 'linux'])
  assert.deepEqual(cjkTokenize(''), [])
  assert.deepEqual(cjkTokenize(null), [])
})

test('分词函数自包含：不依赖外部变量，单独执行结果一致', () => {
  const revived = new Function(`return ${cjkTokenize.toString()}`)()
  assert.equal(typeof revived, 'function')
  assert.deepEqual(revived('数据清洗 pandas'), cjkTokenize('数据清洗 pandas'))
})

test('中文子串能被搜到（默认分词器做不到）', () => {
  const documents = [
    { title: '数据挖掘第一步', titles: [], text: '用 pandas 处理缺失值和重复值' },
    { title: 'Linux 远程登录', titles: [], text: 'ssh 用户名@服务器地址' }
  ]
  const custom = buildIndex(documents, { tokenize: cjkTokenize })
  const fallback = buildIndex(documents)

  assert.equal(custom.search('缺失值').length, 1)
  assert.equal(custom.search('服务器').length, 1)
  assert.equal(fallback.search('缺失值').length, 0)
  assert.equal(fallback.search('服务器').length, 0)
})

test('多关键词按 AND 组合，避免噪声', () => {
  const index = buildIndex([
    { title: '数据清洗', titles: [], text: 'pandas 处理缺失值' },
    { title: 'SSH 排错', titles: [], text: 'ssh 连接超时怎么排查' }
  ], { tokenize: cjkTokenize })

  assert.equal(index.search('缺失值', { combineWith: 'AND' }).length, 1)
  assert.equal(index.search('pandas 缺失值', { combineWith: 'AND' }).length, 1)
  assert.equal(index.search('pandas 超时', { combineWith: 'AND' }).length, 0)
})

test('分节：补上正文开头、标签与摘要', () => {
  // 与 VitePress 真实渲染结果一致：标题文字在锚点之前，锚点里是零宽字符
  const html = [
    '<p>开头这段话在第一个标题之前。</p>',
    '<h1 id="title" tabindex="-1">标题<a class="header-anchor" href="#title">&#8203;</a></h1>',
    '<p>正文内容。</p>',
    '<h2 id="part" tabindex="-1">小节<a class="header-anchor" href="#part">&#8203;</a></h2>',
    '<p>小节内容。</p>'
  ].join('')
  const sections = [...splitIntoSections(postFile, html)]

  assert.equal(sections.length, 2)
  assert.deepEqual(sections[0].titles, ['标题'])
  assert.equal(sections[0].anchor, 'title')
  assert.match(sections[0].text, /开头这段话/)
  assert.match(sections[0].text, /SSH/)
  assert.match(sections[0].text, /常用的 SSH 命令清单/)
  assert.deepEqual(sections[1].titles, ['标题', '小节'])
  assert.equal(sections[1].anchor, 'part')
  for (const section of sections) {
    assert.ok(section.anchor && !section.anchor.startsWith('#'), '每个片段都要带规范化后的锚点')
  }
})

test('分节：没有标题的页面不进索引（无锚点 id 会让客户端取不到正文片段）', () => {
  assert.deepEqual([...splitIntoSections(postFile, '<p>只有一段话，没有任何标题。</p>')], [])

  const sections = [...splitIntoSections(postFile, '<h1 id="t" tabindex="-1">标题<a class="header-anchor" href="#t">&#8203;</a></h1><p>内容</p>')]
  assert.equal(sections.length, 1)
  for (const section of sections) {
    assert.ok(section.anchor, '片段必须带锚点')
    assert.ok(section.text || section.titles.length, '不能产出既无正文也无标题的片段')
  }
})

test('themeConfig 里不能出现会被序列化的函数（否则 CSP 禁 unsafe-eval 会让整页脚本挂掉）', async () => {
  const { default: config } = await import('../docs/.vitepress/config.mjs')
  const themeConfig = config.themeConfig
  const serializedFunctions = []
  const walk = (value, path) => {
    if (typeof value === 'function') {
      serializedFunctions.push(path)
      return
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, path + '[' + index + ']'))
      return
    }
    if (value && typeof value === 'object') {
      // 与 VitePress 的 serializeFunctions 一致：以下划线开头的键会被跳过
      for (const key of Object.keys(value)) {
        if (key.startsWith('_')) continue
        walk(value[key], path + '.' + key)
      }
    }
  }
  walk(themeConfig, 'themeConfig')
  assert.deepEqual(serializedFunctions, [])

  const miniSearch = themeConfig.search.options.miniSearch
  assert.equal(Object.keys(miniSearch).includes('options'), false, 'options 必须是不可枚举属性')
  assert.equal(typeof miniSearch.options.tokenize, 'function', '服务端建索引仍然要能读到分词函数')
})

test('分节：渲染结果为空（search: false）时整页跳过', () => {
  assert.deepEqual([...splitIntoSections(postFile, '')], [])
})
