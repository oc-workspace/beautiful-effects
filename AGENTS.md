# Beautiful Effects 项目开发约定

## 项目概况

- 项目名称：`beautiful-effects`（光影特效馆）
- 用途：收集、分类、交互预览与沉淀各类高质量 Web 视觉特效（WebGL / GLSL、Canvas 2D、CSS 3D、SVG 滤镜与微交互）。
- 技术栈：Vite 6 + React 19 + TypeScript + Tailwind CSS v4 + Nginx (Docker)。

## 开发流程

- 如果开发机本地存在 `AGENTS.local.md`，先阅读它；该文件记录环境相关的部署与推送说明，不入库。
- 推送前运行校验与构建：
  ```bash
  npm run typecheck && npm test && npm run build
  ```
- 每日进度日志：每个自然日使用 `docs/progress/YYYY-MM-DD.md` 记录当天进度（同一天追加到同一文件），并更新 `docs/progress/README.md` 索引。
- 推送前核对 `git status --short`、`git diff --check` 及脱敏要求。

## 公开仓库脱敏规范（强制）

本仓库按公开仓库维护，代码、文档、配置、测试数据、进度日志与提交说明均视为公开内容。严禁提交以下信息：

- **凭据与密钥**：密码、API Key、PAT、Token、Cookie、私钥、数据库连接串或含凭据的配置/日志。
- **内部环境信息**：服务器 SSH 别名、主机名、公网或内网 IP、宿主机专属端口、服务器绝对路径、内部部署/发布脚本名、私有仓库链接及内部 dev 站地址。环境相关配置统一放在不入库的 `.env` 或 `*.local.*` 文件中。
- **个人隐私信息**：真实姓名、个人邮箱、手机号或可拼出身份的敏感细节。

## 新增特效约定

- 每个特效放在独立目录 `src/effects/<slug>/index.tsx`（若有拆分样式、着色器或音频/物理辅助模块，一并放入同目录）。
- 遵循 `src/effects/types.ts` 中定义的 `EffectDefinition` 接口，导出默认参数与组件，并在 `src/effects/registry.ts` 注册。
- 源码查看器（`src/effects/sourceLoader.ts`）会自动发现 `src/effects/<slug>/` 下的真实源码文件并生成多文件 Tab（按需懒加载）。
- 组件应支持 `mode: "card" | "stage"`（卡片预览与全屏舞台模式）、`paused` 暂停控制，以及尊重 `prefers-reduced-motion` 和容器自适应尺寸（`ResizeObserver` / `devicePixelRatio`）。
