import { Router } from 'express';
import type { HistorySnapshot, SavedConfig } from '../../shared/types.js';
import {
  appendHistorySnapshot,
  deleteHistorySnapshot,
  loadChunirecCache,
  loadCustomTags,
  loadHistorySnapshots,
  loadSavedConfig,
  loadSongsCache,
  loadWikiCache,
  saveChunirecCache,
  saveConfig,
  saveCustomTags,
  saveSongsCache,
  saveWikiCache,
} from '../services/cacheStore.js';
import {
  ApiClientError,
  fetchChunirecStatsLive,
  fetchDevLxnsData,
  fetchDevLxnsTrend,
  fetchLxnsCatalog,
  fetchPersonalLxnsData,
  fetchPersonalLxnsTrend,
  fetchWikiwikiTagsLive,
} from '../services/lxnsClient.js';

export const apiRouter = Router();

function handleRouteError(err: unknown, res: import('express').Response) {
  if (err instanceof ApiClientError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : '服务器内部错误';
  res.status(500).json({ error: msg });
}

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

/**
 * Bootstraps the frontend with all locally cached datasets (fetching LXNS songs on-demand if missing).
 */
apiRouter.get('/bootstrap', async (_req, res) => {
  try {
    let catalog = await loadSongsCache();
    let chunirec = await loadChunirecCache();
    let wikiwiki = await loadWikiCache();
    const warnings: string[] = [];

    if (!catalog) {
      try {
        catalog = await fetchLxnsCatalog();
        await saveSongsCache(catalog);
      } catch (e) {
        warnings.push(`未能在线拉取落雪曲库：${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!chunirec) {
      try {
        chunirec = await fetchChunirecStatsLive();
        await saveChunirecCache(chunirec);
      } catch (e) {
        warnings.push(`未能在线拉取 chunirec 统计：${e instanceof Error ? e.message : String(e)}`);
      }
    }

    if (!wikiwiki) {
      try {
        wikiwiki = await fetchWikiwikiTagsLive();
        await saveWikiCache(wikiwiki);
      } catch (e) {
        warnings.push(`未能在线拉取 WIKIWIKI 倾向库：${e instanceof Error ? e.message : String(e)}`);
      }
    }

    const [customTags, snapshots, savedConfig] = await Promise.all([
      loadCustomTags(),
      loadHistorySnapshots(),
      loadSavedConfig(),
    ]);

    res.json({
      catalog,
      chunirec,
      wikiwiki,
      customTags,
      snapshots,
      savedConfig: {
        hasPersonalToken: Boolean(savedConfig.personalToken),
        hasDevToken: Boolean(savedConfig.devToken),
        friendCode: savedConfig.friendCode ?? '',
        qq: savedConfig.qq ?? '',
        currentVersion: savedConfig.currentVersion ?? 24000,
      },
      warnings,
    });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/sync/songs', async (_req, res) => {
  try {
    const catalog = await fetchLxnsCatalog();
    await saveSongsCache(catalog);
    res.json({ ok: true, count: catalog.songs.length, syncedAt: catalog.syncedAt, catalog });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/sync/chunirec', async (_req, res) => {
  try {
    const chunirec = await fetchChunirecStatsLive();
    await saveChunirecCache(chunirec);
    res.json({ ok: true, count: chunirec.stats.length, syncedAt: chunirec.syncedAt, chunirec });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/sync/wikiwiki', async (_req, res) => {
  try {
    const wikiwiki = await fetchWikiwikiTagsLive();
    await saveWikiCache(wikiwiki);
    res.json({ ok: true, count: wikiwiki.entries.length, syncedAt: wikiwiki.syncedAt, wikiwiki });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/player/personal', async (req, res) => {
  try {
    const body = req.body as { token?: string; remember?: boolean; version?: number };
    const saved = await loadSavedConfig();
    const token = body.token?.trim() || saved.personalToken || '';
    const version = body.version ?? saved.currentVersion ?? 24000;
    const data = await fetchPersonalLxnsData(token, version);

    if (body.remember && body.token?.trim()) {
      await saveConfig({ ...saved, personalToken: body.token.trim() });
    }

    res.json(data);
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/player/dev', async (req, res) => {
  try {
    const body = req.body as {
      devToken?: string;
      friendCode?: string;
      qq?: string;
      remember?: boolean;
      version?: number;
    };
    const saved = await loadSavedConfig();
    const devToken = body.devToken?.trim() || saved.devToken || '';
    const version = body.version ?? saved.currentVersion ?? 24000;
    const data = await fetchDevLxnsData({
      devToken,
      friendCode: body.friendCode,
      qq: body.qq,
      version,
    });

    if (body.remember) {
      const nextCfg: SavedConfig = {
        ...saved,
        ...(body.devToken?.trim() ? { devToken: body.devToken.trim() } : {}),
        ...(body.friendCode?.trim() ? { friendCode: body.friendCode.trim() } : {}),
        ...(body.qq?.trim() ? { qq: body.qq.trim() } : {}),
      };
      await saveConfig(nextCfg);
    }

    res.json(data);
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/player/trend', async (req, res) => {
  try {
    const body = req.body as {
      source?: 'personal' | 'dev';
      friendCode?: string;
      version?: number;
    };
    const saved = await loadSavedConfig();
    const version = body.version ?? saved.currentVersion ?? 24000;
    if (body.source === 'dev') {
      const trend = await fetchDevLxnsTrend({
        devToken: saved.devToken ?? '',
        friendCode: body.friendCode ?? saved.friendCode ?? '',
        version,
      });
      res.json({ trend });
      return;
    }
    const trend = await fetchPersonalLxnsTrend(saved.personalToken ?? '', version);
    res.json({ trend });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.put('/config', async (req, res) => {
  try {
    const body = req.body as Partial<SavedConfig>;
    const existing = await loadSavedConfig();
    const next: SavedConfig = { ...existing, ...body };
    await saveConfig(next);
    res.json({ ok: true });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.put('/custom-tags', async (req, res) => {
  try {
    const body = req.body as { chartKey?: string; tags?: string[]; replaceAll?: Record<string, string[]> };
    if (body.replaceAll && typeof body.replaceAll === 'object') {
      await saveCustomTags(body.replaceAll);
      res.json({ ok: true, customTags: body.replaceAll });
      return;
    }

    if (!body.chartKey || !Array.isArray(body.tags)) {
      res.status(400).json({ error: '缺少 chartKey 或 tags 数组' });
      return;
    }

    const current = await loadCustomTags();
    const cleaned = Array.from(new Set(body.tags.map((t) => String(t).trim()).filter(Boolean))).slice(0, 12);
    if (cleaned.length === 0) {
      delete current[body.chartKey];
    } else {
      current[body.chartKey] = cleaned;
    }
    await saveCustomTags(current);
    res.json({ ok: true, customTags: current });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.post('/snapshots', async (req, res) => {
  try {
    const snap = req.body as HistorySnapshot;
    if (!snap || !snap.id || typeof snap.totalRating !== 'number') {
      res.status(400).json({ error: '快照数据格式无效' });
      return;
    }
    const snapshots = await appendHistorySnapshot(snap);
    res.json({ ok: true, snapshots });
  } catch (err) {
    handleRouteError(err, res);
  }
});

apiRouter.delete('/snapshots/:id', async (req, res) => {
  try {
    const snapshots = await deleteHistorySnapshot(req.params.id);
    res.json({ ok: true, snapshots });
  } catch (err) {
    handleRouteError(err, res);
  }
});
