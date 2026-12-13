import { useCallback, useEffect, useMemo, useState } from 'react';
import { generateDemoPlayer } from '@shared/demo';
import { analyzePlayerSkill } from '@shared/diagnosis';
import { enrichCatalog } from '@shared/features';
import { computeBestsBreakdown } from '@shared/rating';
import { pickDefaultTargetRank } from '@shared/recommender';
import type {
  ChunirecCache,
  HistorySnapshot,
  LxnsCatalog,
  PlayerProfile,
  PlayerScore,
  TargetRank,
  WikiTagsCache,
} from '@shared/types';
import { apiClient, type BootstrapResponse } from '../api/client';

export type ActiveTab = 'recommend' | 'bests' | 'diagnosis' | 'history';

export function useChuniApp() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [catalog, setCatalog] = useState<LxnsCatalog | null>(null);
  const [chunirec, setChunirec] = useState<ChunirecCache | null>(null);
  const [wikiwiki, setWikiwiki] = useState<WikiTagsCache | null>(null);
  const [customTags, setCustomTags] = useState<Record<string, string[]>>({});
  const [snapshots, setSnapshots] = useState<HistorySnapshot[]>([]);
  const [savedConfig, setSavedConfig] = useState<BootstrapResponse['savedConfig']>({
    hasPersonalToken: false,
    hasDevToken: false,
    friendCode: '',
    qq: '',
    currentVersion: 24000,
  });

  const [currentVersion, setCurrentVersion] = useState<number>(24000);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [scores, setScores] = useState<PlayerScore[]>([]);
  const [demoHistory, setDemoHistory] = useState<HistorySnapshot[]>([]);
  const [syncingKey, setSyncingKey] = useState<'songs' | 'chunirec' | 'wikiwiki' | 'player' | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // Load bootstrap data on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiClient.bootstrap();
        if (!active) return;
        setCatalog(res.catalog);
        setChunirec(res.chunirec);
        setWikiwiki(res.wikiwiki);
        setCustomTags(res.customTags ?? {});
        setSnapshots(res.snapshots ?? []);
        setSavedConfig(res.savedConfig);
        const initVer = res.savedConfig.currentVersion || 24000;
        setCurrentVersion(initVer);
        setWarnings(res.warnings ?? []);

        // Pre-populate Demo Mode synchronously before clearing loading so rating & targetRank never flash 0
        if (res.catalog) {
          const initEnriched = enrichCatalog(
            res.catalog,
            res.chunirec?.stats ?? [],
            res.wikiwiki?.entries ?? [],
            res.customTags ?? {},
            initVer
          );
          if (initEnriched.charts.length > 0) {
            const demo = generateDemoPlayer(initEnriched.charts);
            setProfile(demo.profile);
            setScores(demo.scores);
            setDemoHistory(demo.demoHistory);
          }
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : '初始化加载失败');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const enriched = useMemo(() => {
    if (!catalog) return { charts: [], chartMap: new Map() };
    return enrichCatalog(
      catalog,
      chunirec?.stats ?? [],
      wikiwiki?.entries ?? [],
      customTags,
      currentVersion
    );
  }, [catalog, chunirec, wikiwiki, customTags, currentVersion]);

  // Auto-load Demo Mode initially once catalog is ready and no real profile is loaded yet
  useEffect(() => {
    if (!profile && enriched.charts.length > 0) {
      const demo = generateDemoPlayer(enriched.charts);
      setProfile(demo.profile);
      setScores(demo.scores);
      setDemoHistory(demo.demoHistory);
    }
  }, [enriched.charts, profile]);

  const bests = useMemo(
    () => computeBestsBreakdown(scores, enriched.chartMap, currentVersion),
    [scores, enriched.chartMap, currentVersion]
  );

  const diagnosis = useMemo(
    () => analyzePlayerSkill(enriched.charts, scores, bests),
    [enriched.charts, scores, bests]
  );

  const scoreMap = useMemo(() => {
    const map = new Map<string, PlayerScore>();
    for (const s of scores) {
      const key = `${s.id}:${s.level_index}`;
      const existing = map.get(key);
      if (!existing || s.score > existing.score) {
        map.set(key, s);
      }
    }
    return map;
  }, [scores]);

  const defaultTargetRank: TargetRank = useMemo(
    () => pickDefaultTargetRank(bests.totalRating),
    [bests.totalRating]
  );

  const loadDemoMode = useCallback(() => {
    if (enriched.charts.length === 0) return;
    const demo = generateDemoPlayer(enriched.charts);
    setProfile(demo.profile);
    setScores(demo.scores);
    setDemoHistory(demo.demoHistory);
    showToast('已切换到演示模式（16.25 Rating 拟真样本）');
  }, [enriched.charts, showToast]);

  const connectPersonal = useCallback(
    async (token: string, remember: boolean) => {
      setSyncingKey('player');
      try {
        const data = await apiClient.fetchPersonalPlayer(token, remember);
        setProfile(data.profile);
        setScores(data.scores);
        if (remember && token.trim()) {
          setSavedConfig((prev) => ({ ...prev, hasPersonalToken: true }));
        }
        showToast(`已载入 ${data.profile.name}（共 ${data.scores.length} 条成绩）`);
      } finally {
        setSyncingKey(null);
      }
    },
    [showToast]
  );

  const connectDev = useCallback(
    async (payload: { devToken: string; friendCode?: string; qq?: string; remember: boolean }) => {
      setSyncingKey('player');
      try {
        const data = await apiClient.fetchDevPlayer(payload);
        setProfile(data.profile);
        setScores(data.scores);
        if (payload.remember) {
          setSavedConfig((prev) => ({
            ...prev,
            hasDevToken: prev.hasDevToken || Boolean(payload.devToken.trim()),
            friendCode: payload.friendCode?.trim() || prev.friendCode,
            qq: payload.qq?.trim() || prev.qq,
          }));
        }
        showToast(`已载入好友 ${data.profile.name}（共 ${data.scores.length} 条成绩）`);
      } finally {
        setSyncingKey(null);
      }
    },
    [showToast]
  );

  const syncSongs = useCallback(async () => {
    setSyncingKey('songs');
    try {
      const res = await apiClient.syncSongs();
      setCatalog(res.catalog);
      showToast(`落雪曲库同步成功：${res.count} 首曲目`);
    } catch (e) {
      showToast(`同步失败：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSyncingKey(null);
    }
  }, [showToast]);

  const syncChunirec = useCallback(async () => {
    setSyncingKey('chunirec');
    try {
      const res = await apiClient.syncChunirec();
      setChunirec(res.chunirec);
      showToast(`chunirec 日服统计已更新并永久留存本地：${res.count} 条谱面`);
    } catch (e) {
      showToast(`chunirec 同步失败（已保留本地缓存）：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSyncingKey(null);
    }
  }, [showToast]);

  const syncWikiwiki = useCallback(async () => {
    setSyncingKey('wikiwiki');
    try {
      const res = await apiClient.syncWikiwiki();
      setWikiwiki(res.wikiwiki);
      showToast(`WIKIWIKI 33 类实战倾向库同步完成：${res.count} 条记录`);
    } catch (e) {
      showToast(`WIKIWIKI 同步失败（已保留本地缓存）：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSyncingKey(null);
    }
  }, [showToast]);

  const updateCustomTags = useCallback(
    async (chartKey: string, tags: string[]) => {
      const res = await apiClient.updateChartCustomTags(chartKey, tags);
      setCustomTags(res.customTags);
      showToast('个人标签已保存至本地');
    },
    [showToast]
  );

  const importCustomTags = useCallback(
    async (allTags: Record<string, string[]>) => {
      const res = await apiClient.replaceAllCustomTags(allTags);
      setCustomTags(res.customTags);
      showToast('已导入自定义标签配置');
    },
    [showToast]
  );

  const saveCurrentSnapshot = useCallback(async () => {
    if (!profile) return;
    const snap: HistorySnapshot = {
      id: `snap-${Date.now()}`,
      capturedAt: new Date().toISOString(),
      playerName: profile.name,
      source: profile.source,
      totalRating: bests.totalRating,
      b30Average: Number(bests.b30Average.toFixed(2)),
      n20Average: Number(bests.n20Average.toFixed(2)),
      scoreCount: scores.length,
    };
    const res = await apiClient.saveSnapshot(snap);
    setSnapshots(res.snapshots);
    showToast(`已记录快照：${profile.name} (${bests.totalRating.toFixed(2)})`);
  }, [profile, bests, scores.length, showToast]);

  const removeSnapshot = useCallback(
    async (id: string) => {
      const res = await apiClient.deleteSnapshot(id);
      setSnapshots(res.snapshots);
      showToast('已删除该历史快照');
    },
    [showToast]
  );

  const changeCurrentVersion = useCallback(
    async (version: number) => {
      setCurrentVersion(version);
      await apiClient.saveCurrentVersion(version).catch(() => {});
      showToast(`已切换 New 20 版本基准为 ${version}`);
    },
    [showToast]
  );

  const displaySnapshots = useMemo(() => {
    if (profile?.source === 'demo' && snapshots.length === 0) {
      return [
        ...demoHistory,
        {
          id: 'demo-now',
          capturedAt: new Date().toISOString(),
          playerName: profile.name,
          source: 'demo' as const,
          totalRating: bests.totalRating,
          b30Average: Number(bests.b30Average.toFixed(2)),
          n20Average: Number(bests.n20Average.toFixed(2)),
          scoreCount: scores.length,
        },
      ];
    }
    return snapshots;
  }, [profile, snapshots, demoHistory, bests, scores.length]);

  return {
    loading,
    error,
    warnings,
    toast,
    catalog,
    chunirec,
    wikiwiki,
    customTags,
    snapshots: displaySnapshots,
    rawSnapshots: snapshots,
    savedConfig,
    currentVersion,
    profile,
    scores,
    scoreMap,
    charts: enriched.charts,
    chartMap: enriched.chartMap,
    bests,
    diagnosis,
    defaultTargetRank,
    syncingKey,
    loadDemoMode,
    connectPersonal,
    connectDev,
    syncSongs,
    syncChunirec,
    syncWikiwiki,
    updateCustomTags,
    importCustomTags,
    saveCurrentSnapshot,
    removeSnapshot,
    changeCurrentVersion,
  };
}
