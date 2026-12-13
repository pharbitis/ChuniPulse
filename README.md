# CHUNI//PULSE — CHUNITHM 推分推荐与个人水平诊断终端

面向 CHUNITHM（中二节奏）玩家的本地轻全栈推分推荐与能力诊断网页。整合 **落雪查分器（LXNS）**、**日服 chunirec 永久本地统计快照** 与 **CHUNITHM WIKIWIKI 33 类谱面实战倾向库**。

## 核心功能

- **精准 VERSE / X-VERSE 计分引擎**：完整拆解 Best 30（旧曲）与 New 20（当前版本新曲），实时算出地板线及距下次总 Rating `+0.01` 还差多少单曲增量。
- **日服大数据吃分水度（永久本地备份）**：内置 `chunirec.net/stat/records/{exp,mas,ult}` 共 3,315 张谱面统计快照，在同定数分组内做贝叶斯平滑与百分位排名，精准标识「吃分水曲」与「诈称预警」（即使 chunirec 于 2027-01-13 停服仍可长期离线使用）。
- **四赛道推分中心**：`N20 极速提分`、`临门一脚（SS+→SSS 双倍斜率黄金区）`、`未打遗珠 / 综合推荐`、`日服水曲总榜`，支持按目标评级、定数、难度、谱面特征标签、别名搜索自由筛选。
- **双层混合谱面特征系统**：
  1. 全曲 100% 覆盖的量化特征（基于落雪六维物量 TAP/HOLD/SLIDE/AIR/FLICK/TOTAL + BPM + chunirec 准度断层比值）。
  2. 日服 WIKIWIKI 33 类实战倾向标签（4键/5键/Tap-Slide大划/物量体力/楼梯/交互/纵连/变速/认识难/防蹭/跨手等）+ 个人自定义标签本地持久化。
- **去混淆个人水平诊断与练图教练**：控制谱面定数残差后的六维能力雷达图、标签强弱榜、定数表现曲线与散点图、本命/天敌谱师与曲风亲和度、可执行中文练图处方与阶梯曲单。
- **双模式落雪接入 + 演示模式**：支持个人 API 密钥（`X-User-Token`）、开发者密钥（`Authorization` + 好友码/QQ）与免密钥拟真演示模式。

## 快速启动

```bash
# 安装依赖
npm install

# （可选）重新在线拉取最新落雪曲库、chunirec 与 WIKIWIKI 数据到 data/
npm run bootstrap:data

# 开发模式启动（前端 http://localhost:5173 + 本地代理 http://127.0.0.1:3001）
npm run dev

# 或生产构建后单进程启动（访问 http://127.0.0.1:3001）
npm run build
npm start
```

## 测试与校验

```bash
npm test
npm run typecheck
```
