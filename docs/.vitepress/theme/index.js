import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import BlogHome from './components/BlogHome.vue'
import PostList from './components/PostList.vue'
import TagCloud from './components/TagCloud.vue'
import ProfileCard from './components/ProfileCard.vue'
import { cjkTokenize } from '../search-tokenize.js'
import './custom.css'

// 站点 CSP 禁止 unsafe-eval，所以分词函数不能走 VitePress 的函数序列化（它用 new Function 还原）。
// 这里在浏览器端直接把同一个分词函数挂到站点数据上，查询与建索引保持同一套分词。
function withSearchTokenizer(siteData) {
  const themeConfig = siteData.themeConfig || {}
  const search = themeConfig.search || {}
  const options = search.options || {}
  const miniSearch = options.miniSearch || {}
  return {
    ...siteData,
    themeConfig: {
      ...themeConfig,
      search: {
        ...search,
        options: {
          ...options,
          miniSearch: {
            ...miniSearch,
            options: { ...(miniSearch.options || {}), tokenize: cjkTokenize }
          }
        }
      }
    }
  }
}

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app, siteData }) {
    app.component('BlogHome', BlogHome)
    app.component('PostList', PostList)
    app.component('TagCloud', TagCloud)
    app.component('ProfileCard', ProfileCard)
    if (siteData?.value) {
      siteData.value = withSearchTokenizer(siteData.value)
    }
  }
}
