![暖色树灯下的年度回忆树](public/cover.jpg)

# 把今年挂在树上 · Hang the Year on the Tree

一年里，有些瞬间只拍了一张照片。把它挂上枝头，给它挑一只金色相框，再写下当时没来得及说的话。等夜色落下来，点亮树顶的星星，就能沿着灯光重走这一年。

[在线体验](https://carina00may.github.io/hang-the-year-on-the-tree/) · [English](README_EN.md) · [看一段互动演示](screenshots/winter.mp4) · [隐私说明](PRIVACY.md)

## 在树前

2026 圣诞特辑。首次打开时，四幅冬景已经挂好。选「欣赏示例圣诞树」进入纯观赏，拖动树身绕行，用滚轮或双指靠近。点照片可以把相框从树上取下来，翻看前后两张，再归还枝头。

| 圣诞清晨 | 入夜 | 下雪时 |
| --- | --- | --- |
| ![日光下的树](screenshots/day.jpg) | ![夜间灯串](screenshots/night.jpg) | ![飘雪的房间](screenshots/snow.jpg) |

![从树上取下金框照片](screenshots/pendant.jpg)

## 制作我的年度圣诞树

1. 选「制作我的年度圣诞树」，拖入或多选 JPG、PNG、WebP，也可以导入整个文件夹。第一批个人照片会替换示例。
2. 在「回忆手记」里写标题、日期、地点和心情。六种相框可以替换，位置可以拖动或用滑杆细调。按月份筛选，每批最多展示 12 张，手动排序决定放映顺序。
3. 在「装饰圣诞树」里布置 13 种挂件，试试不同雪量和水晶球。打开音乐盒，点树下五只礼盒，或者给明年的自己留一封信。
4. 在「收藏与备份」里为整棵树起名。作品自动保存在当前浏览器。要带去另一台设备，导出完整 JSON 并在另一端导入。也可以输出高清 PNG、清空个人数据或恢复示例。
5. 用「重温 2026」放映回忆。方向键翻页，空格暂停，Esc 退出。点树顶星星或「点亮今年」开始灯光仪式。

| 挂上照片 | 编辑手记 |
| --- | --- |
| ![批量添加照片](screenshots/upload.jpg) | ![两张示例风景上传后的手记](screenshots/journal.jpg) |

## 本地体验与部署

如需在自己的设备运行或修改作品，请安装 Node.js 22.12 或更新版本，在项目目录执行以下命令。macOS 可以双击「启动回忆树.command」。交付 ZIP 内含 dist，有 Python 3 即可用启动器预览；从源码检出时启动器会使用 npm。

```sh
npm ci
npm run dev
```

打开终端显示的本机地址（默认端口 5186）。使用同一浏览器和地址继续编辑。浏览器需支持 WebGL 2，存储使用 IndexedDB，声音从用户操作后开启。

```sh
npm run build
npm run preview
```

预览默认端口 4186。将完整 dist 目录的内容上传至 HTTPS 静态主机即可，支持子目录。本项目将静态文件发布到 gh-pages 分支，由 GitHub Pages 自动部署。其他主机可将 index.html 的 og:image 改成实际封面地址。[维护与部署](docs/RELEASE.md)

## 作品背后

Three.js 实时绘制松针、玻璃球、丝带和挂件。白天与夜晚各有一幅生成布景。Web Audio 现场合成音乐盒和环境声，React、TypeScript 与 Vite 负责界面和构建。照片在浏览器中重新编码并存入 IndexedDB。完整备份含照片原貌与私人文字，请私下保存。[素材与授权](THIRD_PARTY_NOTICES.md) · [隐私说明](PRIVACY.md)

项目原创部分采用 MIT 许可。欢迎贡献触屏体验改进和翻译。后续方向包括更多真机测试、键盘选取树上物件和界面国际化。[许可证](LICENSE) · [贡献与维护](CONTRIBUTING.md) · [测试记录](docs/TESTING.md)
