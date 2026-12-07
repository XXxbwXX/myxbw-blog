---
title: 用 ffmpeg 把录屏帧和配音合成一条视频：实测过的几条结论
date: '2026-12-07'
description: 没有 ffprobe 怎么量时长和帧数、可变帧率素材为什么必须先归一化、字幕烧录与配音混音的命令，以及实测中哪些经验其实不成立。
tags: [ffmpeg, 视频, 工具]
readingTime: 7
---

# 用 ffmpeg 把录屏帧和配音合成一条视频：实测过的几条结论

给一个项目做 60 秒介绍片时，素材是浏览器录屏出来的 JPG 序列加九段配音，最后用 ffmpeg 合成。这篇只写我实测确认过的做法，也写一条我原本以为成立、实测却不成立的「经验」。

## 1. 素材和成片长什么样

- 录屏片段是图片序列：一个片段 231 帧、8.1 秒、平均 28.3 fps，帧间隔不固定；
- 成片 64.8 秒、1920×1080、30 fps，h264 + aac，共 1944 帧。

## 2. 没有 ffprobe 也能量

机器上只有 `ffmpeg`，没有 `ffprobe`。两件事照样能做：

```powershell
& ffmpeg -i video.mp4 2>&1 | Select-String 'Duration'
& ffmpeg -i video.mp4 -map 0:v -f null - 2>&1 | Select-String 'frame=' | Select-Object -Last 1
```

第一条读时长，第二条把视频解码一遍数帧，看最后一行的 `frame= 1944`。做时间轴时用实测帧数，不要用「时长 × 标称帧率」去推。

## 3. 标称帧率不可信

把不等间隔的帧序列编码成 mp4 后，`ffmpeg -i` 报的是 `14.54 fps, 25 tbr`。`tbr` 只是容器里的标称值，真实帧率完全对不上。这就是为什么必须先归一化：

```bash
ffmpeg -i clip.mp4 -vf 'fps=30,scale=1920:1080,format=yuv420p' out.mp4
```

先固定帧率、统一分辨率和像素格式，后面的裁剪、拼接、字幕才有稳定的坐标系。

## 4. trim 和 fps 的顺序：实测没有差别

我原本以为「`fps` 放在 `trim` 之后会把时长补回全长」。实测三种写法：

```bash
ffmpeg -i in.mp4 -vf 'trim=0:2,fps=30' a.mp4
ffmpeg -i in.mp4 -vf 'fps=30,trim=0:2,setpts=PTS-STARTPTS' b.mp4
ffmpeg -i in.mp4 -vf 'trim=0:2,setpts=PTS-STARTPTS,fps=30' c.mp4
```

在恒定帧率的成片和人为构造的可变帧率素材上，三种写法结果完全一致：都是 2.00 秒、60 帧。所以顺序不用纠结，真正要盯的是「先归一化」和「按实测帧数算时间轴」。

## 5. 烧录字幕

机器上的 ffmpeg 带 libass，`subtitles` 滤镜可用，实测 3 秒片段正常输出：

```bash
ffmpeg -t 3 -i in.mp4 -an -vf 'subtitles=subs/test.srt' out.mp4
```

Windows 上路径里的盘符冒号会和滤镜参数冲突，用相对路径最省事。

## 6. 配音延迟混音

九段配音要按时间轴错开再叠到一起，用 `asplit` + `adelay` + `amix`：

```bash
ffmpeg -t 3 -i in.mp4 -filter_complex '[0:a]asplit=2[a1][a2];[a2]adelay=1000[a2d];[a1][a2d]amix=inputs=2:duration=first[a]' -map 0:v -map '[a]' out.mp4
```

实测输出保留原时长并带上音轨。`duration=first` 很关键，否则混音会把视频拉长或缩短。

## 7. 合成前的清单

- [ ] 素材先归一化到固定帧率、分辨率、像素格式
- [ ] 时间轴按实测帧数算，不信标称帧率
- [ ] 字幕路径用相对路径，避开盘符冒号
- [ ] 混音加 `duration=first`
- [ ] 导出后再量一次时长和帧数，和预期对得上再交付

视频合成里最花时间的不是滤镜，而是把「我以为」逐条测一遍。
