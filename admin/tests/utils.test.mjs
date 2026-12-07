import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dateValue,
  emptyForm,
  extLabel,
  formatDate,
  isUploadAllowed,
  mediaMarkdown,
  mediaSizeLabel,
  serialize,
  slugFromFilename,
  splitTags,
  today
} from '../src/utils/post.js'
import { AUTOSAVE_KEY, createSnapshotStore } from '../src/utils/snapshots.js'

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    raw: data
  }
}

test('serialize 只比较内容字段，顺序固定', () => {
  const a = serialize({ slug: 's', title: 't', body: 'b', extra: 'ignored' })
  const b = serialize({ body: 'b', title: 't', slug: 's' })
  assert.equal(a, b)
  assert.equal(a, '{"slug":"s","title":"t","date":"","description":"","tagsText":"","readingTime":"","body":"b"}')
})

test('splitTags 同时认半角与全角逗号，并去掉空白项', () => {
  assert.deepEqual(splitTags('VitePress, 建站，CTF ,, '), ['VitePress', '建站', 'CTF'])
  assert.deepEqual(splitTags(''), [])
  assert.deepEqual(splitTags(undefined), [])
})

test('dateValue 只取日期部分', () => {
  assert.equal(dateValue('2026-09-17T10:00:00Z'), '2026-09-17')
  assert.equal(dateValue('2026-09-17'), '2026-09-17')
  assert.equal(dateValue('not a date'), '')
  assert.equal(dateValue(null), '')
})

test('formatDate 把连字符换成点', () => {
  assert.equal(formatDate('2026-09-17'), '2026.09.17')
  assert.equal(formatDate(''), '')
})

test('slugFromFilename 合法则复用，否则回退随机 slug', () => {
  assert.equal(slugFromFilename('Hello Blog.md'), 'hello-blog')
  assert.equal(slugFromFilename('2026-09-17_notes.md'), '2026-09-17-notes')
  const fallback = slugFromFilename('中文标题.md')
  assert.match(fallback, /^\d{8}-[a-z0-9]{2,4}$/)
  const tooShort = slugFromFilename('a.md')
  assert.match(tooShort, /^\d{8}-[a-z0-9]{2,4}$/)
})

test('isUploadAllowed 按扩展名或图片 MIME 放行', () => {
  assert.equal(isUploadAllowed({ name: 'a.PNG', type: '' }), true)
  assert.equal(isUploadAllowed({ name: 'a.pdf', type: 'application/pdf' }), true)
  assert.equal(isUploadAllowed({ name: 'shot', type: 'image/png' }), true)
  assert.equal(isUploadAllowed({ name: 'a.exe', type: 'application/octet-stream' }), false)
  assert.equal(isUploadAllowed(null), false)
})

test('mediaSizeLabel / extLabel / mediaMarkdown 输出稳定', () => {
  assert.equal(mediaSizeLabel(0), '—')
  assert.equal(mediaSizeLabel(512), '1 KB')
  assert.equal(mediaSizeLabel(2 * 1024 * 1024), '2.0 MB')
  assert.equal(extLabel('a.tar.gz'), 'GZ')
  assert.equal(extLabel('noext'), 'FILE')
  assert.equal(mediaMarkdown({ name: 'a[1].png', url: '/uploads/2026/09/a.png', kind: 'image' }), '![a-1-](/uploads/2026/09/a.png)')
  assert.equal(mediaMarkdown({ name: 'doc.pdf', url: '/uploads/2026/09/doc.pdf', kind: 'file' }), '[doc](/uploads/2026/09/doc.pdf)')
})

test('emptyForm 默认是未保存的新草稿', () => {
  const form = emptyForm()
  assert.equal(form.type, 'draft')
  assert.equal(form.isNew, true)
  assert.equal(form.date, today())
  assert.match(form.slug, /^\d{8}-[a-z0-9]{2,4}$/)
  assert.equal(emptyForm({ title: 'x' }).title, 'x')
})

test('快照：键名区分草稿与已发布，新文章固定为 new', () => {
  const store = createSnapshotStore(memoryStorage())
  assert.equal(store.keyFor(null), '')
  assert.equal(store.keyFor({ isNew: true, slug: 'x' }), 'new')
  assert.equal(store.keyFor({ type: 'draft', slug: 'x' }), 'draft:x')
  assert.equal(store.keyFor({ slug: 'x' }), 'draft:x')
})

test('快照：写入后可按当前文章找回，并判断是否与线上内容不同', () => {
  const storage = memoryStorage()
  const store = createSnapshotStore(storage)
  const value = { type: 'draft', slug: 'x', title: '标题', body: '正文' }
  const map = store.read()
  map[store.keyFor(value)] = store.fieldsFor(value)
  store.write(map)

  const snap = store.find(value)
  assert.equal(snap.title, '标题')
  assert.equal(typeof snap.savedAt, 'number')
  assert.equal(store.matches(value, snap), true)
  assert.equal(store.matches({ ...value, body: '改过了' }, snap), false)
  assert.equal(store.matches(value, undefined), true)
  assert.ok(storage.raw.has(AUTOSAVE_KEY))
})

test('快照：clearFor 清掉同 slug 的草稿、已发布和 new', () => {
  const store = createSnapshotStore(memoryStorage({
    [AUTOSAVE_KEY]: JSON.stringify({ 'draft:x': { body: '1' }, 'post:x': { body: '2' }, new: { body: '3' }, 'draft:y': { body: '4' } })
  }))
  store.clearFor('x')
  const map = store.read()
  assert.deepEqual(Object.keys(map), ['draft:y'])
  assert.equal(store.find({ type: 'draft', slug: 'x' }), undefined)
})

test('快照：remove 只删当前文章对应的键', () => {
  const store = createSnapshotStore(memoryStorage({
    [AUTOSAVE_KEY]: JSON.stringify({ 'draft:x': { body: '1' }, new: { body: '2' } })
  }))
  store.remove({ type: 'draft', slug: 'x' })
  assert.deepEqual(Object.keys(store.read()), ['new'])
})

test('快照：存储损坏或不可用时不抛错', () => {
  const broken = {
    getItem: () => '{not json',
    setItem: () => { throw new Error('quota') }
  }
  const store = createSnapshotStore(broken)
  assert.deepEqual(store.read(), {})
  assert.doesNotThrow(() => store.write({ new: { body: '1' } }))

  const none = createSnapshotStore(null)
  assert.deepEqual(none.read(), {})
  assert.doesNotThrow(() => none.write({ new: {} }))
})
