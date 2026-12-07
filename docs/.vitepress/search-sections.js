import fs from 'node:fs'
import matter from 'gray-matter'

// 本地搜索的分节器：替换 VitePress 默认的 splitPageIntoSections。
// 默认实现有三个问题：
// 1. 第一个标题之前的内容会被直接丢掉；
// 2. frontmatter 里的标签和摘要不参与搜索；
// 3. 渲染出来的锚点 href 自带 '#'，再被拼一次会变成 'path##anchor'，
//    客户端 split('#') 取不到锚点，详细视图拿不到正文片段，结果链接也跳不到小节。
//
// 这里把标签、摘要和开头正文并入第一个标题片段，并规范化锚点。
// 注意：所有片段都必须带锚点。客户端取正文片段时用 id.slice(0, id.indexOf('#'))，
// 没有 '#' 的 id 会被截掉最后一个字符，导致控制台报 Cannot find file for id。
// 因此完全没有标题的页面不进索引（与 VitePress 默认行为一致）。

const HEADING_RE = /<h(\d*).*?>(.*?<a.*? href="#.*?".*?>.*?<\/a>)<\/h\1>/gi
const HEADING_CONTENT_RE = /(.*?)<a.*? href="(.*?)".*?>.*?<\/a>/i

function toText(html) {
  return String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function readFrontmatter(file) {
  try {
    return matter(fs.readFileSync(file, 'utf-8')).data || {}
  } catch {
    return {}
  }
}

export function* splitIntoSections(file, html) {
  // frontmatter 里写了 search: false 的页面，渲染结果为空，这里必须同样跳过。
  if (!html) return

  const data = readFrontmatter(file)
  const tags = Array.isArray(data.tags)
    ? data.tags.map(String)
    : data.tags
      ? [String(data.tags)]
      : []
  const extra = [String(data.description || '').trim(), tags.join(' ')]
    .filter(Boolean)
    .join(' ')
    .trim()

  const parts = String(html).split(HEADING_RE)
  const leading = toText(parts.shift())

  const sections = []
  let parentTitles = []
  for (let index = 0; index < parts.length; index += 3) {
    const level = parseInt(parts[index], 10) - 1
    const heading = parts[index + 1] || ''
    const content = parts[index + 2]
    const matched = HEADING_CONTENT_RE.exec(heading)
    const title = toText(matched?.[1] ?? '')
    const anchor = (matched?.[2] ?? '').replace(/^#/, '')
    if (!title || !content || !anchor) continue
    const titles = parentTitles.slice(0, level)
    titles[level] = title
    sections.push({ anchor, titles: titles.filter(Boolean), text: toText(content) })
    if (level === 0) {
      parentTitles = [title]
    } else {
      parentTitles[level] = title
    }
  }

  if (!sections.length) return

  const boost = [extra, leading].filter(Boolean).join(' ').trim()
  if (boost) {
    sections[0].text = [boost, sections[0].text].filter(Boolean).join(' ')
  }

  for (const section of sections) {
    yield section
  }
}
