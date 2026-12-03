# 素材与软件授权

原创应用代码、程序化树木与挂件、实时合成音乐及音效、项目图标和文档按项目 MIT 许可证分发。授权人采用作品的集体署名。生成式图像与基于示例的展示素材在贡献者有权许可的范围内一并按 MIT 分发。第三方组件继续适用各自条款。用户导入的照片和文字由用户自行管理。[项目许可](LICENSE)

## 图像与声音

| 内容 | 来源及使用位置 |
| --- | --- |
| 两幅空房间布景 | 原作品随附的生成记录表明由 ImageGen 生成。日夜各一幅，位于 public/assets/room-day.jpg 和 room-night.jpg。 |
| 四幅冬景 | 同一张生成风景联片裁切为 cabin、forest、village、lake 四张 JPEG。用于初始照片挂件。 |
| 封面、截图和 MP4 | 在本开源版的临时浏览器会话内拍摄，仅使用以上示例素材。 |
| 树、相框、灯串、礼盒与雪花 | src/models.ts 与 src/stage.ts 运行时生成几何与材质。 |
| 音乐盒、风声及铃声 | src/audio.ts 中的音符序列、振荡器和噪声合成。 |
| 字体 | 浏览器使用设备上已有的字体。项目不分发字体文件。 |

可核对原作品保存的生成提示词。OpenAI 条款说明了在适用法律允许范围内，用户与 OpenAI 之间的输出权利归属。[生成记录](public/assets/ASSETS.md) · [输出归属条款](https://openai.com/policies/terms-of-use/)

## 浏览器端第三方组件

| 依赖 | 作用 | 许可证与上游 |
| --- | --- | --- |
| three 0.180.0 | WebGL 渲染、几何合并、RoomEnvironment | [MIT](public/licenses/three.txt) · [Three.js](https://github.com/mrdoob/three.js) |
| Earcut 3.0.1 | Three.js 内含的轮廓三角化代码 | [ISC](public/licenses/earcut.txt) · [Mapbox](https://github.com/mapbox/earcut/tree/v3.0.1) |
| React / React DOM 19.3.1、scheduler 0.28.0 | 界面与调度 | [React MIT](public/licenses/react.txt) · [DOM MIT](public/licenses/react-dom.txt) · [Scheduler MIT](public/licenses/scheduler.txt) · [上游](https://github.com/facebook/react) |
| idb 8.0.4 | IndexedDB 封装 | [ISC](public/licenses/idb.txt) · [上游](https://github.com/jakearchibald/idb) |
| lucide-react 0.468.0 | 控件线条图标，含 Feather 衍生部分 | [Lucide ISC](public/licenses/lucide-react.txt) · [Feather MIT](public/licenses/feather.txt) · [上游](https://github.com/lucide-icons/lucide) |

构建时使用 Vite（MIT）及 TypeScript（Apache-2.0）。构建工具和类型包由 npm 安装，源码包不附带 node_modules。完整依赖、下载来源、版本、完整性摘要和包声明的许可证见锁文件。部署时保留 dist/licenses 下的全部原始声明。[依赖锁文件](package-lock.json)
