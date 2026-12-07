---
title: 把 1064 行的 App.vue 拆成可单测模块
date: '2026-12-07'
description: 写作后台的单文件组件太大又没法测。抽出纯函数与快照存储，用 Node 内置测试跑 13 项用例，顺手修掉一个删除草稿不清本地快照的漏洞。
tags: [前端, Vue, 测试]
readingTime: 7
---

# 把 1064 行的 App.vue 拆成可单测模块

写作后台的 `App.vue` 一直是一个 1064 行的单文件组件：状态、请求、编辑器、上传、媒体库全在里面。功能都能用，但没有任何测试，改一行都要靠手动点一遍。这次的思路是「先把能测的部分搬出来」。

## 1. 什么能搬

判断标准很简单：是否依赖浏览器 DOM 或 Vue 响应式。

- 纯函数：序列化、slug 生成、标签切分、日期格式化、文件类型判断、媒体条目文案，直接搬；
- 依赖 `localStorage` 的自动保存快照，把 storage 作为参数注入，测试里传一个内存实现；
- 预览渲染（marked + DOMPurify）、文件读取、图片压缩，留在组件里。

最后拆出三个模块：

```text
src/utils/post.js        // 表单与媒体条目的纯函数
src/utils/snapshots.js   // 本地自动保存快照，storage 可注入
src/utils/markdown.js    // 预览渲染
```

`App.vue` 从 1064 行降到 933 行，剩下的主要是状态和请求编排。

## 2. 快照存储为什么要注入

原来的自动保存直接读写 `localStorage`，没法在 Node 里测。改成工厂函数：

```js
export function createSnapshotStore(storage = null, key = AUTOSAVE_KEY) {
  // read / write / keyFor / fieldsFor / matches / find / remove / clearFor
  return { read, write, keyFor, fieldsFor, matches, find, remove, clearFor }
}
```

好处有两个：测试里用一个 Map 模拟 storage 就能覆盖读写、键名、比对和清理；`storage` 为 `null` 或写入抛错时也能验证「静默放弃，不影响编辑」。

## 3. 零依赖的 13 项测试

没有引入 Vitest 或 Jest，直接用 Node 内置的 `node:test`：

```json
"test": "node --test tests/**/*.test.mjs"
```

13 项覆盖：序列化稳定性、全角与半角逗号切标签、日期截取、文件名转 slug、上传白名单、媒体文案、快照键名与比对、清理与删除、存储损坏时的容错。跑一遍几十毫秒。

## 4. 顺手修掉的漏洞

写测试时发现：删除草稿或文章时没有清掉本地自动保存快照。之后用同一个 slug 重建，会误弹「发现未保存的编辑」，把旧内容恢复回来。在 `deleteDraft` 和 `deleteManaged` 里补上 `snapshots.clearFor(slug)` 即可。

这类问题正是「没有测试就发现不了」的那种：路径不常见，但一旦踩到就让人以为数据丢了。

## 5. 接入 CI

`npm test` 加进 GitHub Actions 的 `admin` job，构建前先跑测试。改完后台再推，CI 会先替你确认 13 项用例和构建都过。

## 6. 没验证的部分

后台部署在 `write.myxbw.cn`，走 Vercel SSO，本地无法登录。所以这次只验证了单测与构建，界面上「保存、发布、上传、媒体库」这条链路没有实机点过。抽出来的都是纯函数且逐字搬迁，风险不高，但上线后仍建议手动走一遍。
