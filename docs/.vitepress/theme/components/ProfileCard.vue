<script setup>
defineProps({
  postCount: { type: Number, default: 0 },
  tagCount: { type: Number, default: 0 },
  siteCount: { type: Number, default: 0 }
})
</script>

<template>
  <header class="home-head">
    <span class="home-avatar-wrap">
      <img class="home-avatar" src="/anime-avatar.jpg" alt="myxbw 的头像" width="96" height="96" />
    </span>
    <div class="home-body">
      <p class="home-eyebrow">PERSONAL BLOG</p>
      <h1 class="home-name">myxbw</h1>
      <p class="home-tagline">在学 Web 安全，也在折腾 Linux、数据挖掘和建站。</p>
      <p class="home-desc">
        这里不追热点，只记录能复用的东西：踩过的坑、跑通的命令、做完的项目，以及偶尔的游戏碎念。
      </p>
      <ul class="home-links">
        <li><a href="https://github.com/XXxbwXX" target="_blank" rel="noreferrer">GitHub</a></li>
        <li><a href="https://learn.myxbw.cn/" target="_blank" rel="noreferrer">学习站导航</a></li>
        <li><a href="https://www.myxbw.cn/" target="_blank" rel="noreferrer">知识库</a></li>
        <li><a href="/about">关于我</a></li>
      </ul>
      <ul class="home-stats">
        <li><strong>{{ postCount }}</strong> 篇文章</li>
        <li><strong>{{ tagCount }}</strong> 个标签</li>
        <li><strong>{{ siteCount }}</strong> 个学习站</li>
      </ul>
    </div>
  </header>
</template>
