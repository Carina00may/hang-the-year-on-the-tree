# GitHub 发布资料

仓库名为 `hang-the-year-on-the-tree`，默认分支为 `main`。

> An interactive 3D Christmas tree that turns your year's memories into a little world of lights, photographs, and snow.

Topics 已设置为 christmas、christmas-tree、interactive-art、creative-coding、memories、webgl、3d、open-source、digital-art、threejs、react、typescript。

[公开仓库](https://github.com/Carina00may/hang-the-year-on-the-tree) · [在线体验](https://carina00may.github.io/hang-the-year-on-the-tree/) · [首次部署记录](https://github.com/Carina00may/hang-the-year-on-the-tree/actions/runs/47083660634)

## 更新线上版本

1. 在 main 分支检查改动，运行 npm ci 和 npm run build，使用 npm run preview 验证静态版。
2. 在单独目录检出 gh-pages 分支，将其旧静态文件替换为 dist 的内容，保留 .git 与 .nojekyll。将 index.html 的 og:image 设置为本站 cover.jpg 的绝对网址。
3. 检查 git diff 和文件清单，只提交构建结果。推送 gh-pages 后 GitHub 内置 Pages 工作流会自动部署。Settings → Pages 中的发布来源为 gh-pages 的根目录。
4. 检查部署状态，用新浏览器环境验证首页、日夜切换、选图和导出。发布下载包时，包含已审查的源码及同版 dist。

仓库还附有从源码构建的可选工作流模板。要启用它，可用具有 workflow 权限的登录将模板移至 .github/workflows/pages.yml，改选 GitHub Actions 作为 Pages 来源，并手动运行 Publish the tree。[工作流模板](pages-workflow.yml)
