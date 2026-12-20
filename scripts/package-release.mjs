import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build as esbuild } from 'esbuild';

const ROOT = process.cwd();
const RELEASE_DIR = path.join(ROOT, 'release');
const LITE_STAGE = path.join(RELEASE_DIR, 'ChuniPulse-轻量版');
const PORTABLE_STAGE = path.join(RELEASE_DIR, 'ChuniPulse-Windows-免环境版');

const PUBLIC_DATA_FILES = [
  'lxns-songs-cache.json',
  'chunirec-cache.json',
  'wikiwiki-tags-cache.json',
];

const START_BAT = `@echo off
chcp 65001 >nul
title ChuniPulse - CHUNITHM 推分与谱面分析
cd /d "%~dp0"
if not defined AUTO_OPEN set "AUTO_OPEN=1"

if exist "%~dp0runtime\\node.exe" goto :run_portable
where node >nul 2>nul
if errorlevel 1 goto :no_node
goto :run_system_node

:run_portable
"%~dp0runtime\\node.exe" "%~dp0server.cjs"
goto :done

:run_system_node
node "%~dp0server.cjs"
goto :done

:no_node
echo.
echo [提示] 未检测到 Node.js 环境。
echo 请先安装 Node.js（https://nodejs.org）或直接使用「免环境版」压缩包。
echo.
pause
exit /b 1

:done
echo.
pause
`;

const START_SH = `#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "[提示] 未检测到 Node.js，请先安装 Node.js 18+ (https://nodejs.org)"
  exit 1
fi
AUTO_OPEN=1 node ./server.cjs
`;

function buildTesterReadme(isPortable) {
  const launchSection = isPortable
    ? `## 快速启动（Windows 免安装）

1. 将整个压缩包**完整解压**到任意文件夹（不要在压缩包预览窗口里直接双击）。
2. 双击运行 **\`双击启动.bat\`**。
3. 稍等 1~2 秒，系统会自动在默认浏览器打开 **\`http://127.0.0.1:3001\`**（如端口被占用会自动顺延至 3002 等）。
4. 使用期间请保持黑色命令行窗口开启，不用时直接关闭窗口即可停止服务。`
    : `## 快速启动（需电脑已安装 Node.js 18+）

- **Windows**：解压后双击运行 **\`双击启动.bat\`**，会自动启动服务并打开浏览器。
- **macOS / Linux**：解压后在目录终端执行：
  \`\`\`bash
  chmod +x start.sh && ./start.sh
  \`\`\`
- 无需运行 \`npm install\`，所有依赖均已内置打包。`;

  return `# ChuniPulse — CHUNITHM（中二节奏）推分推荐与个人诊断工具

一款本地运行的 CHUNITHM 推分与谱面分析工具，整合了 **落雪查分器（LXNS）**、**日服 chunirec 达成率统计** 与 **WIKIWIKI 33 类谱面配置倾向库**。

${launchSection}

---

## 如何接入自己的成绩

首次打开默认进入 **演示模式**（可直接体验全部功能）。接入真实成绩只需一步：

1. 点击页面右上角玩家按钮（或演示提示条的 **「接入落雪账号」**）。
2. **个人 API 密钥（最推荐）**：
   - 登录落雪查分器官网：\`https://maimai.lxns.net\`
   - 进入 **账号设置** → 复制你的 **个人 API 密钥（X-User-Token）**
   - 粘贴进弹窗并勾选「本地保存」即可（下次打开网页会自动登录，无需重复输入）。
3. **开发者密钥 + 好友码 / QQ**：
   - 适用于持有落雪开发者 Token 的用户，可直接按好友码或 QQ 查询好友成绩。

> **隐私说明**：本工具完全运行在你自己的本机（\`127.0.0.1\`），落雪密钥仅保存在当前文件夹下的 \`data/config.json\`，不会上传到任何第三方服务器。

---

## 主要功能一览

- **推分推荐中心**：
  - 自动按 CHUNITHM VERSE / X-VERSE 规则拆分 **Best 30（旧曲）** 与 **New 20（当前版本新曲）**，实时显示地板线及距下次总 Rating \`+0.01\` 所需单曲增量。
  - 提供 **N20 极速提分 / 差一点出分 / 未打遗珠推荐 / 日服水曲总榜** 四大视角，支持按目标评级、定数、难度、物量特征与配置倾向标签、中文别名筛选。
- **谱面详情抽屉（点击任意曲目卡片打开）**：
  - **分数 → Rating 实时推演** + **最多 ATTACK / MISS 容错估算**（支持纯理论及 3%/5%/8% 实战红J预留切换）。
  - **日服 chunirec 人群达成率分布**（对比同定数均值）、六维物量构成、WIKIWIKI 配置解说，以及可保存到本地的个人自定义标签。
- **B30 / N20 构成看板**：完整展示当前 50 首评分对象曲，高亮易替换地板区，支持一键筛选未达 SSS 曲目。
- **个人水平诊断**：六维能力雷达（键盘 / 滑条 / 抬手 / 划键 / 物量耐力 / 高速）、配置倾向强弱榜、定数表现散点曲线、本命/天敌谱师分析，以及配套阶梯练图曲单。
- **成长与数据中心**：自动同步**落雪官方历史 Rating 趋势曲线**（含 B30 / N20 走势、区间涨幅与往期版本切换），并支持一键刷新落雪曲库、日服统计与配置标签。

---

## 常见问题

- **Windows 提示「Windows 已保护你的电脑」**：因本地批处理未购买商业签名，点击「更多信息 → 仍要运行」即可。
- **日服 chunirec 数据还能一直用吗？**：可以！压缩包已将 EXP / MAS / ULT 共 3,315 张谱面的完整日服统计内置在 \`data/chunirec-cache.json\`，离线也可长期使用。
- **转发给其他朋友时注意**：如果已经登录过自己的账号，请勿把运行后生成的 \`data/config.json\` 发给别人（里面存着你自己的落雪密钥）。
`;
}

function copyCommonFiles(targetDir, serverBundlePath, isPortable) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(targetDir, 'data'), { recursive: true });

  // 1. Single-file bundled server (zero node_modules!)
  fs.copyFileSync(serverBundlePath, path.join(targetDir, 'server.cjs'));

  // 2. Built frontend static assets
  fs.cpSync(path.join(ROOT, 'dist'), path.join(targetDir, 'dist'), { recursive: true });

  // 3. ONLY public benchmark caches (STRICTLY exclude private config.json / snapshots / custom-tags)
  for (const file of PUBLIC_DATA_FILES) {
    const src = path.join(ROOT, 'data', file);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required public cache file: ${src}`);
    }
    fs.copyFileSync(src, path.join(targetDir, 'data', file));
  }

  // 4. Launch scripts & Tester README
  fs.writeFileSync(path.join(targetDir, '双击启动.bat'), START_BAT.replace(/\r?\n/g, '\r\n'), 'utf8');
  if (!isPortable) {
    fs.writeFileSync(path.join(targetDir, 'start.sh'), START_SH, 'utf8');
  }
  fs.writeFileSync(path.join(targetDir, 'README.md'), buildTesterReadme(isPortable), 'utf8');
}

function zipFolderWindows(sourceDir, outZipPath) {
  if (fs.existsSync(outZipPath)) fs.rmSync(outZipPath, { force: true });
  // Use PowerShell Compress-Archive via -LiteralPath for reliable UTF-8 Chinese filenames
  const psScript = `Compress-Archive -LiteralPath '${sourceDir.replace(/'/g, "''")}' -DestinationPath '${outZipPath.replace(/'/g, "''")}' -CompressionLevel Optimal -Force`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
}

async function main() {
  console.log('1/4 Building latest production frontend...');
  execSync('npx vite build', { cwd: ROOT, stdio: 'inherit' });

  fs.mkdirSync(RELEASE_DIR, { recursive: true });
  const tempBundle = path.join(RELEASE_DIR, '_server.cjs');

  console.log('2/4 Bundling standalone Express server into single server.cjs (zero node_modules)...');
  await esbuild({
    entryPoints: [path.join(ROOT, 'server', 'index.ts')],
    outfile: tempBundle,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node18',
    minify: true,
    sourcemap: false,
  });

  console.log('3/4 Assembling clean release folders (strictly excluding private config/snapshots)...');
  copyCommonFiles(LITE_STAGE, tempBundle, false);
  copyCommonFiles(PORTABLE_STAGE, tempBundle, true);

  // Copy local node.exe into Windows Portable runtime/
  const runtimeDir = path.join(PORTABLE_STAGE, 'runtime');
  fs.mkdirSync(runtimeDir, { recursive: true });
  fs.copyFileSync(process.execPath, path.join(runtimeDir, 'node.exe'));

  fs.rmSync(tempBundle, { force: true });

  console.log('4/4 Creating distributable ZIP archives...');
  const liteZip = path.join(RELEASE_DIR, 'ChuniPulse-轻量版.zip');
  const portableZip = path.join(RELEASE_DIR, 'ChuniPulse-Windows-免环境版.zip');

  zipFolderWindows(LITE_STAGE, liteZip);
  zipFolderWindows(PORTABLE_STAGE, portableZip);

  const mb = (p) => `${(fs.statSync(p).size / (1024 * 1024)).toFixed(2)} MB`;
  console.log('\n=== Release Packaging Complete ===');
  console.log(`Windows 免环境版 (解压双击即用): ${portableZip} (${mb(portableZip)})`);
  console.log(`全平台轻量版 (需 Node.js):       ${liteZip} (${mb(liteZip)})`);
}

main().catch((err) => {
  console.error('Packaging failed:', err);
  process.exit(1);
});
