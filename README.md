# ChuniPulse

面向 **CHUNITHM（中二节奏）** 玩家的本地全栈推分推荐、容错估算与个人水平诊断工具。  
整合 **落雪查分器（LXNS）**、**日服 chunirec 永久本地统计快照** 与 **CHUNITHM WIKIWIKI 33 类谱面配置倾向库**，开箱即用，支持演示模式与本地密钥自动登录。

![ChuniPulse 推分推荐中心](docs/screenshots/recommend.png)

## 核心功能

- **精准 VERSE / X-VERSE 计分拆解**：完整拆分 Best 30（旧曲）与 New 20（当前版本新曲），实时计算地板线及距下次总 Rating `+0.01` 所需单曲增量，支持 B30 / N20 看板一键筛选未达 SSS 曲目。
- **四赛道推分推荐中心**：提供 `N20 极速提分`、`差一点出分`、`未打遗珠推荐`、`日服水曲总榜` 四大视角，支持按目标评级（SS / SS+ / SSS / SSS+）、定数区间、难度（EXP / MAS / ULT）、谱面特征标签以及曲名 / 曲师 / 谱师 / 中文别名实时筛选。
- **谱面详情抽屉与实战容错计算器**：点击任意曲目即可拖动推演「分数 → 单曲与总 Rating 增量」，并基于中二节奏精确扣分机制估算**最多 ATTACK / 最多 MISS 容错上限**（支持 `0% / 3% / 5% / 8%` 红J预留预设）。
- **日服大数据吃分水度（永久本地备份）**：内置 `chunirec.net/stat/records/{exp,mas,ult}` 共 **3,315 张谱面**统计快照，在同定数分组内进行贝叶斯平滑与百分位排名，自动标示「吃分水曲」与「诈称预警」（即使 `chunirec.net` 于 2027-01-13 停服仍可长期离线使用）。
- **双层混合谱面特征系统**：
  1. **全曲量化特征**：基于落雪六维物量（TAP / HOLD / SLIDE / AIR / FLICK / TOTAL）、BPM 与 chunirec 准度断层比值自动提取。
  2. **WIKIWIKI 33 类配置倾向**：覆盖 `HOLD&SLIDE`、`布配置`、`air键盘混打`、`敷铺面`、`air换手`、`zure`、交互纵连、楼梯、大划等中文实战标签，并支持自定义标签本地持久化与 JSON 导入导出。
- **个人水平诊断与练图教练**：通过去定数混淆残差模型生成**六维能力雷达**（键盘底力 / 滑条控制 / 抬手协调 / 划键擦键 / 物量耐力 / 高速适应）、配置倾向强弱榜、定数表现散点曲线、本命/天敌谱师分析以及阶梯练图曲单。
- **落雪官方历史趋势 & 双模式接入**：支持个人 API 密钥（`X-User-Token`，本地保存后启动自动登录）、开发者密钥（`Authorization` + 好友码 / QQ）及免密钥演示模式；自动同步落雪官方多版本历史 Rating 趋势曲线。
- **浅色 / 暗黑双主题**：默认暖调纸感浅色主题，右上角一键切换护眼暗色模式。

## 界面预览

| 谱面详情与容错估算 | 个人水平诊断 |
| :---: | :---: |
| ![谱面详情抽屉](docs/screenshots/drawer.png) | ![个人诊断雷达与配置强弱榜](docs/screenshots/diagnosis.png) |

<details>
<summary>查看更多：落雪官方历史 Rating 趋势与数据管理</summary>

![落雪官方历史 Rating 趋势](docs/screenshots/history.png)

</details>

## 快速启动

环境要求：**Node.js 18+**（推荐 20+）

```bash
# 1. 克隆仓库并安装依赖
git clone https://github.com/pharbitis/ChuniPulse.git
cd ChuniPulse
npm install

# 2. 开发模式运行（前端 http://localhost:5173 + 本地 API 代理 http://127.0.0.1:3001）
npm run dev
```

或构建后单进程启动（访问 `http://127.0.0.1:3001`，若端口被占用会自动顺延至 `3002~3015`）：

```bash
npm run build
npm start
```

### 可选：刷新本地数据缓存

仓库已内置最新的公开数据快照（`data/lxns-songs-cache.json`、`data/chunirec-cache.json`、`data/wikiwiki-tags-cache.json`），克隆后可直接运行；如需重新拉取最新曲库或标签，可执行：

```bash
npm run bootstrap:data
```

或在网页「成长与数据」页面点击对应数据源的刷新按钮。

## 打包免安装测试版

如需分享给未安装开发环境的玩家直接运行，可执行打包脚本：

```bash
npm run package
```

脚本会通过 `esbuild` 将后端打包为单文件 `server.cjs`（零 `node_modules`），自动排除本地私密密钥 `data/config.json`，并在 `release/` 目录下生成两份压缩包：

- `ChuniPulse-Windows-免环境版.zip`：内置精简版 `node.exe` 运行时，解压后双击 `双击启动.bat` 即可自动启动并打开浏览器。
- `ChuniPulse-轻量版.zip`（< 1 MB）：适用于已安装 Node.js 18+ 的 Windows / macOS / Linux 用户。

## 测试与校验

```bash
npm test         # 运行 Vitest 单元测试（计分、容错、匹配、特征、推荐、诊断、解析器）
npm run typecheck # TypeScript 全量类型检查
npm run build    # 前端 Vite 构建 + 后端 TypeScript 编译
```

## 隐私与安全说明

- 本项目完全运行在你的本机（`127.0.0.1`），本地 Node 服务仅作为落雪查分器、chunirec 与 WIKIWIKI 的请求代理，不会将你的密钥或成绩上报到任何第三方服务器。
- 勾选「本地保存」后，密钥仅保存在 `data/config.json`（已列入 `.gitignore`，不会被提交或打包进发布压缩包）。

## 项目结构

```text
├── shared/          # 纯 TypeScript 领域引擎（Rating/容错计分、特征提取、推荐、诊断、演示生成）
├── server/          # Express 5 本地代理、HTML 解析器（chunirec / WIKIWIKI）与原子 JSON 缓存
├── src/             # React 19 + Vite 前端界面与可视化组件
├── scripts/         # 数据初始化抓取（bootstrap-data.ts）与便携版一键打包脚本（package-release.mjs）
├── tests/           # Vitest 核心算法与解析器单元测试
└── data/            # 预置的公开只读数据快照（曲库 / 日服统计 / WIKIWIKI 配置标签）
```

## 数据来源与致谢

- [落雪查分器（LXNS）](https://maimai.lxns.net/docs) — 国服曲库、六维物量、别名、个人成绩与官方历史 Rating 趋势接口
- [chunirec](https://chunirec.net/stat/records/mas) — 日服 EXP / MAS / ULT 人群达成率统计参考
- [CHUNITHM WIKIWIKI](https://wikiwiki.jp/chunithmwiki/) — 谱面倾向分类练习曲整理

## License

本项目采用 [MIT License](LICENSE) 开源。
