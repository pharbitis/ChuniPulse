import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { apiRouter } from './routes/api.js';

const PORT = Number(process.env.PORT ?? 3001);
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/api', apiRouter);

// Serve built SPA in production mode (`npm run build && npm start`)
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[CHUNI//PULSE API] Running on http://127.0.0.1:${PORT}`);
});
