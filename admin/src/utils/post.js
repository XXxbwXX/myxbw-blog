// 文章表单与媒体条目相关的纯函数：不依赖 DOM / Vue，可直接在 Node 里单测。

export const BLOG_ORIGIN = 'https://blog.myxbw.cn'
export const UPLOAD_LIMIT = 3 * 1024 * 1024
export const SNIPPET_CODEBLOCK = '```\n\n```'
export const SNIPPET_TABLE = '| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |'

export function serialize(value) {
  return JSON.stringify({
    slug: value.slug || '',
    title: value.title || '',
    date: value.date || '',
    description: value.description || '',
    tagsText: value.tagsText || '',
    readingTime: value.readingTime || '',
    body: value.body || ''
  })
}

export function today() {
  return new Date().toISOString().slice(0, 10)
}

export function dateValue(value) {
  const match = String(value || '').match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

export function randomSlug() {
  const suffix = Math.random().toString(36).slice(2, 6)
  return `${today().replace(/-/g, '')}-${suffix}`
}

export function emptyForm(overrides = {}) {
  return {
    slug: randomSlug(),
    type: 'draft',
    isNew: true,
    title: '',
    date: today(),
    description: '',
    tagsText: '',
    readingTime: '',
    body: '',
    ...overrides
  }
}

export function splitTags(tagsText) {
  return String(tagsText || '')
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function formatDate(value) {
  return value ? String(value).replaceAll('-', '.') : ''
}

export function slugFromFilename(name) {
  const slug = String(name || '')
    .replace(/\.md$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return /^[a-z0-9][a-z0-9-]{1,80}$/.test(slug) ? slug : randomSlug()
}

export function isUploadAllowed(file) {
  const name = String(file?.name || '')
  return /\.(png|jpe?g|gif|webp|avif|pdf|txt|md|zip)$/i.test(name) || /^image\//.test(file?.type || '')
}

export function mediaSizeLabel(size) {
  if (!size) return '—'
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(size / 1024))} KB`
}

export function extLabel(name) {
  const match = String(name || '').match(/\.([A-Za-z0-9]+)$/)
  return match ? match[1].toUpperCase() : 'FILE'
}

export function mediaMarkdown(item) {
  const base = String(item.name).replace(/\.[^.]+$/, '').replace(/[\[\]]/g, '-') || 'file'
  return item.kind === 'image' ? `![${base}](${item.url})` : `[${base}](${item.url})`
}
