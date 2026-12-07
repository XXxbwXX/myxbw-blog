// 本地自动保存快照。storage 由调用方注入（浏览器传 localStorage），
// 这样读写、键名、比对逻辑都能在 Node 里单测，不依赖浏览器环境。

export const AUTOSAVE_KEY = 'myxbw-admin:autosave:v1'

export function createSnapshotStore(storage = null, key = AUTOSAVE_KEY) {
  function read() {
    if (!storage) return {}
    try {
      return JSON.parse(storage.getItem(key) || '{}') || {}
    } catch {
      return {}
    }
  }

  function write(map) {
    if (!storage) return
    try {
      storage.setItem(key, JSON.stringify(map))
    } catch {
      // 存储满了或被禁用时静默放弃，不影响编辑
    }
  }

  function keyFor(value) {
    if (!value) return ''
    if (value.isNew) return 'new'
    return `${value.type || 'draft'}:${value.slug}`
  }

  function fieldsFor(value) {
    return {
      title: value.title || '',
      date: value.date || '',
      description: value.description || '',
      tagsText: value.tagsText || '',
      readingTime: value.readingTime || '',
      body: value.body || '',
      savedAt: Date.now()
    }
  }

  function matches(value, snap) {
    if (!snap) return true
    return snap.title === (value.title || '') &&
      snap.date === (value.date || '') &&
      snap.description === (value.description || '') &&
      snap.tagsText === (value.tagsText || '') &&
      snap.readingTime === (value.readingTime || '') &&
      snap.body === (value.body || '')
  }

  function find(value) {
    return read()[keyFor(value)]
  }

  function remove(value) {
    const map = read()
    delete map[keyFor(value)]
    write(map)
  }

  function clearFor(slug) {
    const map = read()
    let changed = false
    for (const entry of [`draft:${slug}`, `post:${slug}`, 'new']) {
      if (map[entry]) {
        delete map[entry]
        changed = true
      }
    }
    if (changed) write(map)
  }

  return { read, write, keyFor, fieldsFor, matches, find, remove, clearFor }
}
