import cors from 'cors';
import express from 'express';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { apiRouter } from './routes/api.js';

const START_PORT = Number(process.env.PORT ?? 3001);
const MAX_PORT_TRIES = 15;
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/api', apiRouter);

// Serve built SPA in production / packaged mode
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

function openBrowser(url: string) {
  try {
    if (process.platform === 'win32') {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (process.platform === 'darwin') {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Non-fatal if OS cannot auto-open browser
  }
}

function startListening(port: number, attempt = 0) {
  const server = app.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}`;
    console.log('');
    console.log('==================================================');
    console.log(`  ChuniPulse 已启动: ${url}`);
    console.log('  保持此窗口开启即可正常使用，关闭窗口即停止服务');
    console.log('==================================================');
    console.log('');
    if (process.env.AUTO_OPEN === '1') {
      openBrowser(url);
    }
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && attempt < MAX_PORT_TRIES) {
      console.log(`[ChuniPulse] 端口 ${port} 已被占用，自动尝试 ${port + 1}...`);
      startListening(port + 1, attempt + 1);
      return;
    }
    console.error('[ChuniPulse] 启动失败:', err.message);
    process.exit(1);
  });
}

startListening(START_PORT);
