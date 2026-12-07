---
title: Windows + PowerShell 跑前端工具链的四个坑
date: '2026-12-07'
description: npm.ps1 被执行策略拦、PowerShell 5.1 不认 &&、node --test 不接受目录参数、npm 脚本的 cwd 是包根——都是实测踩过的。
tags: [Windows, PowerShell, 工具]
readingTime: 6
---

# Windows + PowerShell 跑前端工具链的四个坑

在 Windows 上跑 Node 工具链，命令行本身就能耗掉半小时。下面四条都是这次实测确认的，附上报错原文。

## 1. npm 指向 npm.ps1，会被执行策略拦下

直接敲 `npm --version`：

```text
无法加载文件 E:\NOTEJS\npm.ps1，因为在此系统上禁止运行脚本。
```

换成 `npm.cmd --version` 就正常（实测 11.16.0）。`npx` 同理，用 `npx.cmd`。脚本里写 npm 命令也要用 `.cmd` 后缀。

## 2. PowerShell 5.1 不认 && 和 ||

写 `echo a && echo b` 会直接报：

```text
标记“&&”不是此版本中的有效语句分隔符。
```

关键是这是**解析期**错误：整段脚本都不执行，后面的命令一行都不会跑。所以不要指望用 try/catch 兜住它。写法上要么拆成多行，要么显式判断退出码：

```powershell
npm.cmd run build
if ($LASTEXITCODE -eq 0) { npm.cmd run deploy }
```

## 3. node --test 不接受目录参数

Node 24 下 `node --test tests/` 会报：

```text
Error: Cannot find module 'D:\project\tests'
```

它把目录当成了模块路径。改成 glob 就行：

```json
"test": "node --test tests/**/*.test.mjs"
```

## 4. npm run 的工作目录是包根

脚本里用了相对路径时，cwd 很要命。同一个 `scripts/gen-rss.mjs`：

- 在别的目录直接 `node scripts/gen-rss.mjs`：报 `readdir` 找不到目录；
- 用 `npm.cmd --prefix <项目根> run docs:build`：正常跑完，feed.xml 写出 10 条。

`npm run` 会把 cwd 设成包根，所以 `--prefix` 不只是「找 package.json」，它还决定了相对路径的基准。

## 5. 验证网页要看原始 HTML

有些抓取工具只返回提取后的正文，要确认 meta、canonical、JSON-LD 这类标签必须拿原始 HTML：

```powershell
$r = Invoke-WebRequest -Uri 'https://example.com/' -UseBasicParsing
$r.Content.Contains('rel="canonical"')
```

## 6. 小结

- `npm` / `npx` 一律加 `.cmd`；
- 不要在 PowerShell 5.1 里写 `&&`；
- `node --test` 用 glob，不用目录；
- 依赖相对路径的脚本，用 `npm --prefix <包根> run ...` 跑。
