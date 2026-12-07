---
title: 给 VitePress 博客加 GitHub Actions CI：四个 job 的取舍
date: '2026-12-07'
description: 构建博客、Markdown 规范、构建写作后台、死链检查四个 job 怎么配，Node 版本、lint 规则与写作风格的冲突、非阻塞死链检查这些坑怎么绕。
tags: [CI, GitHub, 建站]
readingTime: 6
---

# 给 VitePress 博客加 GitHub Actions CI：四个 job 的取舍

博客和写作后台之前都没有 CI：改坏了只有推上去、等 Vercel 构建失败才知道。这次补了一套 GitHub Actions，把能自动化的检查都接了进去。四个 job 的分工和几个坑记在这里。

## 1. 四个 job 各管什么

```yaml
jobs:
  site:    # 构建博客 + 上传产物
  lint:    # Markdown 规范
  admin:   # 构建写作后台（含单元测试）
  links:   # 死链检查（非阻塞）
```

- `site`：`npm ci` → `npm test` → `npm run docs:build` → 上传 `docs/.vitepress/dist`，保留 7 天；
- `lint`：`npx markdownlint-cli2`，扫 `docs/**/*.md`；
- `admin`：`working-directory: admin`，先 `npm test` 再 `npm run build`；
- `links`：构建后用 lychee 扫产物里的外链。

并发上加了 `concurrency`，同一分支的新提交会取消旧的运行，省额度。

## 2. Node 版本不能随便写 18

`markdownlint-cli2` 0.24.2 的 `engines` 要求 Node 22 及以上，所以整套 workflow 统一用 Node 22。写 18 或 20 会在 `npm ci` 阶段就报引擎不兼容。

## 3. lint 规则要迁就写作风格

直接开默认规则会报一堆「问题」，但大部分是风格冲突。我的做法是只放行真正冲突的 5 条，其余保留：

```jsonc
{
  "config": {
    "default": true,
    "MD013": false,  // 中文长句不换行，行长限制没有意义
    "MD025": false,  // 文章标题写在 frontmatter 里，正文另有 H1
    "MD033": false,  // VitePress 自定义组件
    "MD036": false,  // 允许用加粗短句当小标题
    "MD060": false   // 表格分隔行风格不统一
  }
  "globs": ["docs/**/*.md"]
}
```

`MD012`（多余空行）保留，并直接用 `--fix` 清掉了历史文章里的 7 处连续空行——纯空白改动，不影响内容。

## 4. 死链检查设为非阻塞

外链检查最容易误报：对方站点拦爬虫、临时 5xx 都会让 CI 变红。所以 job 级 `continue-on-error: true`，lychee 也传 `fail: false`，只当提示看。

内链不用额外检查——VitePress 构建本身就会拦死链，指向不存在页面的内链直接构建失败。

## 5. 本地先跑一遍

CI 里的每条命令都能在本地跑，推之前先过一遍能省掉大部分红灯：

```bash
npm test
npx markdownlint-cli2
npm run docs:build
npm --prefix admin test
npm --prefix admin run build
```

Windows 上 `npm`、`npx` 会被执行策略拦，用 `npm.cmd`、`npx.cmd`。

## 6. 第一次运行的观察

推上去之后三次运行都是四个 job 全绿，`admin` job 的单测和构建都在里面。真正起作用的是「构建 + 单测」这两条：本地能过，线上才稳。

## 7. 还没做到的

CI 只覆盖构建和单测，界面行为不在里面。写作后台走 Vercel SSO，登录后的保存、发布、上传仍然要人工点一遍——这也是我下一步想补的：要么加端到端测试，要么把关键路径拆成更细的可测单元。
