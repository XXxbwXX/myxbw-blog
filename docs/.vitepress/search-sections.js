import fs from 'node:fs'
import matter from 'gray-matter'

// 本地搜索的分节器：替换 VitePress 默认的 splitPageIntoSections。
// 默认实现有两个问题：
// 1. 第一个标题之前的内容会被直接丢掉；
// 2. 没有任何标题的页面（例如只有组件的页面）整页都进不了索引；
// 3. frontmatter 里的标签和摘要不参与搜索。
// 这里补上这三块，同时保持产出结构与默认实现一致：{ anchor, titles, text }。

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

function pageTitleOf(file, data, fallback) {
  const fromFrontmatter = String(data.title || '').trim()
  if (fromFrontmatter) return fromFrontmatter
  if (fallback) return fallback
  return String(file).split(/[\\/]/).pop().replace(/\.md$/i, '')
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
    // 渲染出来的 href 自带 '#'，而插件会再用 '#' 拼一次 id；
    // 不去掉的话 id 会变成 'path##anchor'，客户端 split('#') 取不到锚点，
    // 详细视图拿不到正文片段，结果链接也跳不到对应小节。
    const anchor = (matched?.[2] ?? '').replace(/^#/, '')
    if (!title || !content) continue
    const titles = parentTitles.slice(0, level)
    titles[level] = title
    sections.push({ anchor, titles: titles.filter(Boolean), text: toText(content) })
    if (level === 0) {
      parentTitles = [title]
    } else {
      parentTitles[level] = title
    }
  }

  const firstHeading = sections.length ? sections[0].titles.at(-1) : ''
  const pageTitle = pageTitleOf(file, data, firstHeading)
  const intro = [leading, extra].filter(Boolean).join(' ').trim()
  if (intro) {
    yield { anchor: '', titles: [pageTitle], text: intro }
  }
  for (const section of sections) {
    yield section
  }
}
