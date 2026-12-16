# christmas_12.25 · 星尘圣诞树

基于 Three.js 的 3D 交互式圣诞树网页应用：8000+ 粒子组成动态圣诞树，支持摄像头手势控制、照片悬挂展示与自定义粒子文字效果。

[![GitHub stars](https://img.shields.io/github/stars/Mortal0428/christmas_12.25?style=flat-square)](https://github.com/Mortal0428/christmas_12.25/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/Mortal0428/christmas_12.25?style=flat-square)](https://github.com/Mortal0428/christmas_12.25/forks)
[![Last commit](https://img.shields.io/github/last-commit/Mortal0428/christmas_12.25?style=flat-square)](https://github.com/Mortal0428/christmas_12.25/commits)
[![Repo size](https://img.shields.io/github/repo-size/Mortal0428/christmas_12.25?style=flat-square)](https://github.com/Mortal0428/christmas_12.25)

## 功能特性

- **3D 粒子圣诞树**：Three.js 渲染的动态粒子树，点击可在「圣诞树 ↔ 散开 ↔ 文字」状态间切换。
- **手势控制**：MediaPipe Hands 识别摄像头手势——握拳恢复树形、张开手掌散开粒子、单指/双指/三指显示三组粒子文字、左右挥手旋转场景、捏合放大照片（手势保持约 0.4 秒识别，避免误触发）。
- **照片展示**：上传照片（支持多选）悬挂到圣诞树上，悬停轻微放大，捏合手势大幅放大查看。
- **自定义粒子文字**：页面顶部选择手势槽位并输入文字（支持中文，最多 8 个字符），粒子会组成文字形状；设置自动保存到浏览器，刷新后恢复。
- **场景交互**：鼠标/触摸拖动旋转视角、滚轮缩放、点击照片放大；可开关背景音乐。
- **动画与部署**：GSAP 驱动动画，Vite 构建，附带 Dockerfile（Node 构建 + Nginx 托管）。

## 快速开始

环境要求：Node.js（Docker 构建使用 Node 18）、支持 WebGL 的现代浏览器（Chrome / Edge / Safari）；手势功能需要 HTTPS 环境与摄像头权限。

```bash
git clone https://github.com/Mortal0428/christmas_12.25.git
cd christmas_12.25
npm install
npm run dev        # 开发服务器，默认 http://localhost:5173
```

打包与预览：

```bash
npm run build      # 生成 dist/，可部署到任意静态托管服务
npm run preview
```

Docker 部署：

```bash
docker build -t christmas-tree .
docker run -p 8080:80 christmas-tree
# 打开 http://localhost:8080
```

> 部署提示：确保 `index.html` 位于托管根目录而非子文件夹；手机使用手势功能时必须通过 `https://` 访问。

## 项目结构

```text
christmas_12.25/
├── index.html                  # 页面入口
├── package.json                # three / @mediapipe/hands / gsap，Vite 脚本
├── vite.config.js              # Vite 配置（端口 5173，输出 dist）
├── Dockerfile                  # Node 构建 + Nginx 托管
├── docs/ORIGINAL-README.md     # 标准化前的原 README 存档（产品使用说明书）
└── src/
    ├── main.js                 # 应用入口，初始化 World
    ├── World/
    │   ├── World.js            # 场景主体
    │   ├── components/GeometricTree.js  # 粒子圣诞树组件
    │   └── systems/interaction.js       # 交互系统
    ├── input/GestureTracker.js # MediaPipe 手势识别
    └── styles/style.css        # 页面样式
```

## 文档

- [原 README 存档（产品使用说明书）](docs/ORIGINAL-README.md)：完整的手势对照表、粒子文字自定义、照片功能、部署与常见问题说明。

## 许可证

本仓库未声明开源许可证（无 LICENSE 文件），默认保留全部权利；如需使用请先联系作者。
