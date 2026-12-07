import { defineConfig } from 'vitepress'
import { cjkTokenize } from './search-tokenize.js'
import { splitIntoSections } from './search-sections.js'

const SITE_ORIGIN = 'https://blog.myxbw.cn'
const SITE_TITLE = 'myxbw 的博客'
const SITE_DESCRIPTION = '记录 Web 安全、Linux、数据挖掘，以及一个普通学生的折腾过程。'
const AUTHOR_NAME = 'myxbw'
const DEFAULT_OG_IMAGE = '/og-default.png'

/** 'posts/index.md' → '/posts/'，'posts/hello-blog.md' → '/posts/hello-blog'（配合 cleanUrls） */
function pagePath(relativePath) {
  let path = '/' + String(relativePath || '').replace(/\.md$/, '')
  if (path.endsWith('/index')) path = path.slice(0, -'index'.length)
  if (path === '/index') path = '/'
  return path
}

function absoluteUrl(value) {
  const url = String(value || DEFAULT_OG_IMAGE)
  if (/^https?:\/\//.test(url)) return url
  return SITE_ORIGIN + (url.startsWith('/') ? url : '/' + url)
}

/** 兼容 'YYYY-MM-DD'、Date、秒级与毫秒级时间戳 */
function toIso(value) {
  if (value === undefined || value === null || value === '') return null
  let input = value
  if (typeof input === 'number') input = input > 1e12 ? input : input * 1000
  const date = input instanceof Date ? input : new Date(input)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

// miniSearch.options 里放的是分词函数。VitePress 会把 themeConfig 里的函数用 new Function
// 还原到浏览器，而站点 CSP 禁止 unsafe-eval：只要函数被序列化，整页脚本就会挂掉。
// 所以把 options 定义成不可枚举属性——服务端建索引直接读得到，序列化时被 Object.keys 跳过；
// 浏览器端由 theme/index.js 的 enhanceApp 挂上同一个函数。
const searchMiniSearch = Object.defineProperty(
  {
    searchOptions: {
      combineWith: 'AND',
      fuzzy: 0.2,
      prefix: true,
      boost: { title: 5, titles: 3, text: 1 }
    },
    // 补齐默认分节丢掉的正文开头、无标题页面，以及 frontmatter 的标签与摘要
    _splitIntoSections: splitIntoSections
  },
  'options',
  { value: { tokenize: cjkTokenize }, enumerable: false }
)

export default defineConfig({
  lang: 'zh-CN',
  title: 'myxbw 的博客',
  description: '记录 Web 安全、Linux、数据挖掘，以及一个普通学生的折腾过程。',
  cleanUrls: true,
  lastUpdated: true,
  sitemap: { hostname: 'https://blog.myxbw.cn' },
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: 'myxbw 的博客', href: '/feed.xml' }],
    ['meta', { name: 'theme-color', content: '#fbfaf7' }],
    ['meta', { name: 'author', content: 'myxbw' }],
    ['meta', { property: 'og:site_name', content: 'myxbw 的博客' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { 'http-equiv': 'Referrer-Policy', content: 'strict-origin-when-cross-origin' }]
  ],
  themeConfig: {
    siteTitle: '✍️ myxbw 的博客',
    nav: [
      { text: '首页', link: '/' },
      { text: '文章', link: '/posts/' },
      { text: '标签', link: '/tags' },
      { text: '关于', link: '/about' },
      {
        text: '学习站',
        items: [
          { text: '🌐 全站导航（门户）', link: 'https://learn.myxbw.cn/' },
          { text: '🧱 Web 基础学习站', link: 'https://web-basics.myxbw.cn/' },
          { text: '🐧 Linux 命令行站', link: 'https://linux.myxbw.cn/' },
          { text: '🗄️ 数据库原理及其应用', link: 'https://mysql.myxbw.cn/' },
          { text: '⛏️ 数据挖掘学习站', link: 'https://dm.myxbw.cn/' },
          { text: '🚩 CTF 学习站', link: 'https://ctf.myxbw.cn/' },
          { text: '🌿 Git 与版本控制', link: 'https://git.myxbw.cn/' },
          { text: '🧰 开发者工具箱', link: 'https://tools.myxbw.cn/' }
        ]
      }
    ],
    socialLinks: [
      { icon: 'github', link: 'https://github.com/XXxbwXX' }
    ],
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    editLink: {
      pattern: 'https://github.com/XXxbwXX/myxbw-blog/edit/main/docs/:path',
      text: '在 GitHub 上编辑此页'
    },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '主题',
    lightModeSwitchLabel: '浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    lightModeSwitchTitle: '切换到浅色模式',
    externalLinkIcon: true,
    lastUpdated: {
      text: '最近更新',
      formatOptions: { dateStyle: 'short', timeStyle: 'short' }
    },
    search: {
      provider: 'local',
      options: {
        // 结果列表默认展开匹配到的正文片段
        detailedView: true,
        miniSearch: searchMiniSearch,
        translations: {
          button: { buttonText: '搜索', buttonAriaLabel: '搜索' },
          modal: {
            displayDetails: '显示详细列表',
            noResultsText: '没有找到结果',
            resetButtonTitle: '清空关键词',
            backButtonTitle: '关闭搜索',
            footer: {
              selectText: '选择',
              selectKeyAriaLabel: '回车',
              navigateText: '切换',
              navigateUpKeyAriaLabel: '上箭头',
              navigateDownKeyAriaLabel: '下箭头',
              closeText: '关闭',
              closeKeyAriaLabel: 'Esc'
            }
          }
        }
      }
    },
    footer: {
      message: '<a href="https://learn.myxbw.cn/">全站导航</a> · <a href="https://www.myxbw.cn/">知识库</a> · <a href="/about">关于</a> · <a href="/feed.xml">RSS</a>',
      copyright: 'Copyright © 2026 myxbw · 记录本身就有意义'
    }
  },
  markdown: {
    lineNumbers: true
  },
  // 按页面生成分享与 SEO 元数据：og:*、canonical、文章页额外输出 JSON-LD
  transformHead({ pageData, title, description }) {
    const frontmatter = pageData?.frontmatter || {}
    const relativePath = String(pageData?.relativePath || '').replace(/\\/g, '/')
    const path = pagePath(relativePath)
    const url = SITE_ORIGIN + path
    const isPost = relativePath.startsWith('posts/') && frontmatter.date !== undefined

    const ogTitle = String(frontmatter.title || title || SITE_TITLE)
    const ogDescription = String(description || frontmatter.description || SITE_DESCRIPTION)
    const ogImage = absoluteUrl(frontmatter.ogImage)
    const published = toIso(frontmatter.date)
    const modified = toIso(pageData?.lastUpdated)

    const head = [
      ['meta', { property: 'og:type', content: isPost ? 'article' : 'website' }],
      ['meta', { property: 'og:title', content: ogTitle }],
      ['meta', { property: 'og:description', content: ogDescription }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:image', content: ogImage }],
      ['meta', { property: 'og:locale', content: 'zh_CN' }],
      ['meta', { name: 'twitter:title', content: ogTitle }],
      ['meta', { name: 'twitter:description', content: ogDescription }],
      ['meta', { name: 'twitter:image', content: ogImage }],
      ['link', { rel: 'canonical', href: url }]
    ]

    if (isPost && published) {
      head.push(['meta', { property: 'article:published_time', content: published }])
      if (modified) head.push(['meta', { property: 'article:modified_time', content: modified }])

      const tags = Array.isArray(frontmatter.tags)
        ? frontmatter.tags.map(String)
        : frontmatter.tags
          ? [String(frontmatter.tags)]
          : []

      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: ogTitle,
        description: ogDescription,
        datePublished: published,
        ...(modified ? { dateModified: modified } : {}),
        author: { '@type': 'Person', name: AUTHOR_NAME, url: SITE_ORIGIN },
        publisher: { '@type': 'Person', name: AUTHOR_NAME, url: SITE_ORIGIN },
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        image: [ogImage],
        inLanguage: 'zh-CN',
        ...(tags.length ? { keywords: tags.join(', ') } : {})
      }
      head.push(['script', { type: 'application/ld+json' }, JSON.stringify(jsonLd)])
    }

    return head
  }
})
