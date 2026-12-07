import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { BLOG_ORIGIN } from './post.js'

marked.setOptions({ gfm: true, breaks: true })

// 预览渲染：先把 /uploads/ 相对路径补成线上绝对地址，再交给 DOMPurify 清洗。
export function renderPreview(body) {
  if (!body) return ''
  const raw = marked.parse(body)
  const withUploadOrigin = raw.replace(/(src|href)="\/uploads\//g, `$1="${BLOG_ORIGIN}/uploads/`)
  return DOMPurify.sanitize(withUploadOrigin)
}
