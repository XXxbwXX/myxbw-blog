---
title: 无头浏览器录屏：用 puppeteer-core 驱动 Edge 抓真实操作画面
date: '2026-12-07'
description: 用 CDP 的 Page.startScreencast 把真实页面操作录成 JPG 序列，实测 20 帧 1.22 秒、平均 16.4 fps；附最小可运行脚本和几个坑。
tags: [自动化, 浏览器, 工具]
readingTime: 7
---

# 无头浏览器录屏：用 puppeteer-core 驱动 Edge 抓真实操作画面

做项目介绍视频时，截图太死板，真实操作画面才有说服力。做法是让无头浏览器按脚本操作页面，同时用 CDP 的 `Page.startScreencast` 把画面抓成图片序列，最后交给 ffmpeg 合成。下面是实测能跑的最小版本。

## 1. 依赖

只需要 `puppeteer-core` 加本机已装的 Edge，不用下载 Chromium：

```json
{
  "dependencies": {
    "puppeteer-core": "^23.11.1"
  }
}
```

实测环境：puppeteer-core 23.11.1，Edge 150.0.4078.48。

## 2. 最小脚本

```js
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const outDir = './frames'
fs.mkdirSync(outDir, { recursive: true })

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--no-sandbox', '--disable-gpu']
})

const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 720 })
await page.setContent('<body style="background:#111;color:#eee"><h1>录屏验证</h1></body>')

const client = await page.createCDPSession()
const frames = []
client.on('Page.screencastFrame', async (event) => {
  frames.push({ data: event.data, timestamp: event.metadata.timestamp })
  try {
    await client.send('Page.screencastFrameAck', { sessionId: event.sessionId })
  } catch {}
})

await client.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 })

// 真实操作：这里用脚本改 DOM 顶替，实际项目里是点击、输入、滚动
for (let step = 0; step < 20; step += 1) {
  await page.evaluate((value) => {
    document.querySelector('h1').style.marginLeft = value + 'px'
  }, step * 20)
  await new Promise((resolve) => setTimeout(resolve, 60))
}

await client.send('Page.stopScreencast')
await browser.close()

frames.forEach((frame, index) => {
  const name = 'f' + String(index).padStart(5, '0') + '.jpg'
  fs.writeFileSync(path.join(outDir, name), Buffer.from(frame.data, 'base64'))
})

const duration = Number((frames.at(-1).timestamp - frames[0].timestamp).toFixed(2))
fs.writeFileSync(
  path.join(outDir, 'meta.json'),
  JSON.stringify({ frames: frames.length, duration, fps: Number((frames.length / duration).toFixed(1)) }, null, 2)
)
```

## 3. 实测结果

跑出来是 20 帧、1.22 秒、平均 16.4 fps，首帧 8.6 KB。

注意帧率是**浮动的**：画面没变化就不会产生新帧，所以它不是固定帧率视频，合成时必须先归一化（见上一篇）。同时把帧数、时长、平均帧率写进 `meta.json`，后面排时间轴要用。

## 4. 每帧都要 ack

`Page.screencastFrame` 事件里带 `sessionId`，必须回一个 `Page.screencastFrameAck`，否则抓帧会停住。脚本里用 try/catch 包住，避免浏览器已关闭时抛错。

## 5. 实际录制时踩的坑

- 元素滚出视口后 `getBoundingClientRect().y` 是负数，直接点会点到屏幕外。点击前先判断元素是否在视口内，不在就先滚动；
- 想覆盖页面自带的 `window.confirm`，必须在 `readyState === 'complete'` 之后安装并再校验一次，否则会被页面自己的脚本覆盖回去；
- 后台的宽表格要先把页面整体缩放，操作按钮才进得了视口。

## 6. 落盘约定

文件名用 `f00000.jpg` 这种补零序号，配一个 `meta.json`。这样 ffmpeg 侧可以直接按序号读序列，也能拿到真实帧数和时间跨度。
