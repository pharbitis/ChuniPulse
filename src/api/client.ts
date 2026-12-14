import type {
  ChunirecCache,
  HistorySnapshot,
  LxnsCatalog,
  LxnsRatingTrendPoint,
  PlayerProfile,
  PlayerScore,
  WikiTagsCache,
} from '@shared/types';

export interface BootstrapResponse {
  catalog: LxnsCatalog | null;
  chunirec: ChunirecCache | null;
  wikiwiki: WikiTagsCache | null;
  customTags: Record<string, string[]>;
  snapshots: HistorySnapshot[];
  savedConfig: {
    hasPersonalToken: boolean;
    hasDevToken: boolean;
    friendCode: string;
    qq: string;
    currentVersion: number;
  };
  warnings: string[];
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const apiClient = {
  bootstrap: () => apiJson<BootstrapResponse>('/api/bootstrap'),

  syncSongs: () =>
    apiJson<{ ok: boolean; count: number; syncedAt: string; catalog: LxnsCatalog }>('/api/sync/songs', {
      method: 'POST',
    }),

  syncChunirec: () =>
    apiJson<{ ok: boolean; count: number; syncedAt: string; chunirec: ChunirecCache }>('/api/sync/chunirec', {
      method: 'POST',
    }),

  syncWikiwiki: () =>
    apiJson<{ ok: boolean; count: number; syncedAt: string; wikiwiki: WikiTagsCache }>('/api/sync/wikiwiki', {
      method: 'POST',
    }),

  fetchPersonalPlayer: (token: string, remember: boolean, version?: number) =>
    apiJson<{ profile: PlayerProfile; scores: PlayerScore[]; trend: LxnsRatingTrendPoint[] }>(
      '/api/player/personal',
      {
        method: 'POST',
        body: JSON.stringify({ token, remember, version }),
      }
    ),

  fetchDevPlayer: (payload: {
    devToken: string;
    friendCode?: string;
    qq?: string;
    remember: boolean;
    version?: number;
  }) =>
    apiJson<{ profile: PlayerProfile; scores: PlayerScore[]; trend: LxnsRatingTrendPoint[] }>(
      '/api/player/dev',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  fetchPlayerTrend: (payload: { source: 'personal' | 'dev'; friendCode?: string; version: number }) =>
    apiJson<{ trend: LxnsRatingTrendPoint[] }>('/api/player/trend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveCurrentVersion: (currentVersion: number) =>
    apiJson<{ ok: boolean }>('/api/config', {
      method: 'PUT',
      body: JSON.stringify({ currentVersion }),
    }),

  updateChartCustomTags: (chartKey: string, tags: string[]) =>
    apiJson<{ ok: boolean; customTags: Record<string, string[]> }>('/api/custom-tags', {
      method: 'PUT',
      body: JSON.stringify({ chartKey, tags }),
    }),

  replaceAllCustomTags: (replaceAll: Record<string, string[]>) =>
    apiJson<{ ok: boolean; customTags: Record<string, string[]> }>('/api/custom-tags', {
      method: 'PUT',
      body: JSON.stringify({ replaceAll }),
    }),

  saveSnapshot: (snapshot: HistorySnapshot) =>
    apiJson<{ ok: boolean; snapshots: HistorySnapshot[] }>('/api/snapshots', {
      method: 'POST',
      body: JSON.stringify(snapshot),
    }),

  deleteSnapshot: (id: string) =>
    apiJson<{ ok: boolean; snapshots: HistorySnapshot[] }>(`/api/snapshots/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
