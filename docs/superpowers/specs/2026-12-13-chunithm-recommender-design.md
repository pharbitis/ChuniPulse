# CHUNITHM 推分推荐与个人水平诊断网页 — 设计规格书

**日期**: 2026-12-13  
**项目路径**: `e:\geminiProject\chunithm-recommender`  
**架构模式**: 本地轻全栈（React 19 + Vite + TypeScript 前端 + 轻量 Node/Express 代理与本地 JSON 持久化）

---

## 1. 目标与核心场景

面向 CHUNITHM（中二节奏）国服 / 日服玩家，构建一个兼具 **精确推分推荐** 与 **个人能力深度诊断** 的本地 Web 工具：

1. **精准 VERSE / X-VERSE Rating 模型**：严格按照官方分段线性公式拆解 Best 30（旧曲）与 New 20（当前版本新曲），给出地板分及距离下一次总 Rating +0.01 所需的精确单曲增量。
2. **日服大数据吃分度量化（chunirec 永久本地备份）**：抓取并本地持久化 `chunirec.net/stat/records/{exp,mas,ult}`（鉴于 chunirec 将于 2027-01-13 停服，本地快照可永久离线使用），通过同定数人群达成率百分位识别「吃分水曲」与「诈称预警」。
3. **双层混合谱面特征引擎**：
   - **第一层（全曲 100% 覆盖）**：基于落雪 API `notes` 六维物量（TAP/HOLD/SLIDE/AIR/FLICK/TOTAL）、BPM 及 chunirec 达成率断层比值（AJ/SSS 稳定度、SSS/SS 准度断崖）在同定数内推导量化特征。
   - **第二层（社区实战精细标签 + 个人自定标签）**：抓取并缓存日服 CHUNITHM WIKIWIKI《譜面傾向別おすすめ練習曲》的 33 类实战技巧标签（4键/5键/Tap-Slide大划/体力物量/交互/楼梯/纵连/变速/防蹭/认识难/跨手等），并允许用户在界面随时增删本地自定义标签。
4. **去混淆个人水平诊断与练图处方**：控制定数后按残差评估六维谱面能力、实战标签强弱、定数曲线与打法风格、B30/N20 结构失衡、谱师/曲风亲和度，自动输出中文教练建议及阶梯式专项练图曲单。
5. **多模式落雪查分器接入 + 免密钥演示模式**：支持个人 API Token（`X-User-Token`）、开发者 API Token（`Authorization` + 好友码/QQ），以及基于真实国服曲库的演示模式。

---

## 2. 系统架构与目录边界

```text
chunithm-recommender/
├── shared/                # 纯 TypeScript 领域核心（零框架依赖，全量单元测试）
│   ├── types.ts           # 全站领域类型定义
│   ├── rating.ts          # 精确 Rating 分段公式、反推目标分、B30/N20 拆解
│   ├── matching.ts        # 跨源曲名归一化匹配与国服配信过滤
│   ├── features.ts        # 双层谱面特征推导、同定数水度百分位与贝叶斯平滑
│   ├── recommender.ts     # 四赛道推分引擎、排序策略与筛选管线
│   ├── diagnosis.ts       # 去混淆残差六维诊断、谱师/曲风亲和度与练图处方
│   └── demo.ts            # 基于真实国服曲库的拟真 16.25 玩家数据生成器
├── server/                # 轻量 Node/Express 本地代理与持久化服务
│   ├── parsers/           # chunirec & WIKIWIKI HTML 解析器
│   ├── services/          # 本地文件缓存管理与 LXNS API 代理客户端
│   ├── routes/api.ts      # REST 路由（同步、查分、标签、快照、配置）
│   └── index.ts           # 服务入口（开发期 3001 端口，生产期兼托管 dist/）
├── scripts/
│   └── bootstrap-data.ts  # 预抓取 LXNS 曲库/别名、chunirec、WIKIWIKI 到 data/
├── data/                  # 本地持久化快照与用户配置（含预置基准数据）
└── src/                   # React 19 + Vite 前端（街机光感中控台视觉）
    ├── styles/theme.css   # CHUNITHM 专属色彩语义与排版系统
    ├── api/client.ts      # 前端 API 调用封装
    ├── hooks/             # 应用状态编排
    └── components/        # 顶部遥测栏、推分中心、详情抽屉、B30/N20 看板、个人诊断、成长追踪
```

---

## 3. 核心数学模型与算法规格

### 3.1 单曲 Rating 分段公式（CHUNITHM NEW ~ X-VERSE）
设谱面定数为 $c$，分数为 $s \in [0, 1010000]$，单曲 Rating 结果精确到小数点后两位向下取整：
- $s \ge 1,009,000$（SSS+）：$r = c + 2.15$
- $1,007,500 \le s < 1,009,000$（SSS ~ SSS+）：$r = c + 2.00 + \lfloor (s - 1,007,500) / 100 \rfloor \times 0.01$
- $1,005,000 \le s < 1,007,500$（SS+ ~ SSS，**双倍高斜率黄金区间**）：$r = c + 1.50 + \lfloor (s - 1,005,000) / 50 \rfloor \times 0.01$
- $1,000,000 \le s < 1,005,000$（SS ~ SS+）：$r = c + 1.00 + \lfloor (s - 1,000,000) / 100 \rfloor \times 0.01$
- $975,000 \le s < 1,000,000$（S ~ SS）：$r = c + \lfloor (s - 975,000) / 250 \rfloor \times 0.01$
- $925,000 \le s < 975,000$（AA ~ S）：$r = \max(0, \lfloor (c - 3.00 + \frac{s - 925,000}{50,000} \times 3.00) \times 100 \rfloor / 100)$
- $900,000 \le s < 925,000$（A ~ AA）：$r = \max(0, \lfloor (c - 5.00 + \frac{s - 900,000}{25,000} \times 2.00) \times 100 \rfloor / 100)$
- $800,000 \le s < 900,000$：$r = \max(0, \lfloor (\frac{c - 5.00}{2} \times (1 + \frac{s - 800,000}{100,000})) \times 100 \rfloor / 100)$
- $500,000 \le s < 800,000$：$r = \max(0, \lfloor (\frac{c - 5.00}{2} \times \frac{s - 500,000}{300,000}) \times 100 \rfloor / 100)$
- $s < 500,000$：$r = 0$

总 Rating（VERSE / X-VERSE）：
$$\text{TotalRating} = \frac{\lfloor \frac{\sum \text{B30} + \sum \text{N20}}{50} \times 100 \rfloor}{100}$$
- 新曲池判断：`difficulty.version >= currentVersion`（默认 `24000` = CHUNITHM X-VERSE，支持在界面切换版本基准）。
- 距离下一 +0.01 总 Rating 所需最小单曲增量：`0.50 - ((sum50 * 100) % 50) / 100`（若刚好整除则为 `0.50`）。

### 3.2 同定数水度评分（Ease Score）
- 对 chunirec 每张谱面，计算 `sssPlusRate = sssPlus / players`、`sssRate = sss / players`、`ssPlusRate = ssPlus / players`、`ssRate = ss / players`、`ajRate = aj / players`、`fcRate = fc / players`。
- 为消除小样本噪声，在同定数分组（精确到 `0.1`）内做贝叶斯平滑：
  $$\hat{p} = \frac{k + m \cdot \bar{p}_c}{n + m}, \quad m = 80$$
- 按目标评级（SS+ / SSS / SSS+）取该定数分组内的平滑达成率百分位（0 ~ 100）作为 `easePercentile`，并分类标签：
  - `≥ 75`：吃分水曲（Farm Gem）
  - `40 ~ 74`：正常定数（Standard）
  - `< 25`：诈称预警（Trap Warning）

### 3.3 去混淆个人水平诊断
- 对玩家全部已游玩且分数 ≥ 900,000 的谱面，按定数 0.2 窗口（或回归平滑）构建玩家自己的「定数→预期单曲 Rating 偏移（`rating - constant`）」基线函数 $E(c)$。
- 每张谱面的去混淆表现残差为 $\delta_i = (r_i - c_i) - E(c_i)$（正值表示在该定数下发挥高于个人常态，负值表示吃力/失常）。
- 分别计算高 TAP 占比、高 SLIDE 占比、高 AIR 占比、高 FLICK 占比、高物量 TOTAL、高 BPM 谱面集合（各自定数内前 30% 显著特征谱面）的加权平均残差，映射为 0~100 分六维雷达（50 分为个人均衡线）。
- 同样对 WIKIWIKI 倾向标签、谱师（至少游玩 3 张）、曲风（至少游玩 4 张）计算平均残差，自动生成 3~5 条可执行中文建议与针对最弱维度的阶梯练图曲单。

---

## 4. 错误处理与测试验证

- **LXNS 错误码中文映射**：401（密钥错误或过期）、403（好友未开启第三方查分权限）、404（好友码/QQ 未绑定账号）、429（请求频繁，稍后重试）、网络异常（提示检查连接或切换演示模式）。
- **外部抓取降级**：chunirec / WIKIWIKI 同步失败时保留并继续使用本地 `data/*.json` 快照，返回明确告警而非白屏。
- **测试矩阵**：Vitest 全量覆盖 `shared/` 与 `server/parsers/`，TypeScript 严格编译检查（`tsc --noEmit`），Vite 生产构建检查，以及浏览器端到端界面与交互实测。
