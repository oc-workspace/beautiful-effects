# Beautiful Effects · 光影特效馆

一个用于收集、预览、交互调参与阅读真实源码的高颜值 Web 视觉特效画廊站点。

- **技术栈**：Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Nginx (Docker)

## 已收录特效

| 特效 ID | 名称 | 分类 | 技术实现 |
|---|---|---|---|
| `aurora-ribbon` | 极光丝带 Aurora Mesh Ribbon | Shader / WebGL | WebGL Fragment Shader + 指针能量场扰动 |
| `let-it-snow` | 冬夜飘雪 Let It Snow | Canvas 2D | 动态积雪高度场 + 堆雪人互动 + 场景机关 + 离屏霜窗 + Web Audio 合成音效 |
| `let-it-snow-papercut` | 剪纸冬夜 Let It Snow · Papercut | Canvas 2D | 扁平剪影场景 + 动态积雪高度场 + 一键铲雪 + Web Audio 原创配乐 |
| `let-it-snow-papercut-cozy` | 剪纸冬夜 · 暖屋 Let It Snow · Cozy Papercut | Canvas 2D | 屋顶 / 松枝 / 地面多表面积雪 + 炊烟与摇曳灯火 + 点击阵风 + 堆雪人 + 原创配乐 |
| `snow-veil` | 轻雪图层 Snow Veil Overlay | Canvas 2D | 透明飘雪图层，不挡点击 + 零依赖单文件脚本，可嵌入任意网页 |
| `magnetic-constellation` | 磁力星图 Magnetic Constellation | Canvas 2D | 高帧率粒子引力网 + 点击脉冲冲击波 |
| `prismatic-holo-card` | 棱镜全息卡 Prismatic Holo Card | CSS 3D | 3D 倾角追踪 + 虹彩镭射箔片与高光反射 |
| `liquid-metaball` | 液态融球 Liquid Metaball Glow | SVG / Physics | SVG Gooey 滤镜 + 物理融合追踪 |

## 核心特性

- **实时画廊与离屏节能**：卡片内实时渲染特效，结合 `IntersectionObserver` 在离屏或弹窗打开时自动暂停，保持流畅帧率。
- **沉浸式全屏舞台**：支持 `/effect/:slug` 直达路由、实时参数滑块调节、纯净观赏模式（`H`）与键盘快捷切换（`←`/`→`/`Space`/`Esc`）。
- **多文件 Tab 实时源码查看器**：基于 Vite `?raw` 按需懒加载特效目录下的真实运行源码，自动识别多文件并生成 Tab，支持语法高亮、行号、自动换行、一键复制与单文件下载，支持卡片直达与全屏舞台侧边分屏对照（快捷键 `C`）。

## 目录结构

```text
.
├── deploy/nginx.conf        # 容器内静态站点与 SPA 路由配置
├── docker-compose.yml       # Docker Compose 部署编排
├── Dockerfile               # 多阶段构建（node:22-alpine -> nginx:alpine）
├── docs/progress/           # 开发进度日志与索引
├── src/
│   ├── components/          # 画廊顶部栏、卡片、舞台全屏预览、参数面板与源码查看器
│   ├── effects/
│   │   ├── types.ts         # 特效元数据与参数定义接口
│   │   ├── registry.ts      # 统一注册表与筛选工具
│   │   ├── sourceLoader.ts  # 基于 Vite ?raw 的自动源码发现与懒加载器
│   │   └── <slug>/          # 独立特效模块目录
│   ├── lib/                 # 轻量语法高亮等通用工具
│   ├── App.tsx
│   └── index.css
└── tests/                   # 注册表与源码加载单元测试
```

## 本地开发与验证

```bash
npm install
npm run dev
```

运行类型检查、单元测试与生产构建：

```bash
npm run typecheck && npm test && npm run build
```

## Docker 部署

```bash
cp .env.example .env
docker compose up -d --build
```

默认监听 `127.0.0.1:8080`，可在 `.env` 中通过 `BIND_ADDR` 与 `HOST_PORT` 按需覆盖。

## 如何新增一个特效

1. 在 `src/effects/<your-effect-slug>/index.tsx` 创建特效模块，实现 `EffectDefinition`（如有拆分样式、着色器或辅助模块，一并放入同一目录下即可）。
2. 在 `src/effects/registry.ts` 中导入并加入 `EFFECTS` 数组；源码查看器会自动发现该目录下的全部源码文件并生成多文件 Tab（按需懒加载）。
3. 运行 `npm run typecheck && npm test && npm run build` 确认注册表校验、源码加载测试、类型与构建通过。
