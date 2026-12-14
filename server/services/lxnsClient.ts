import { normalizeLxnsTrend } from '../../shared/rating.js';
import type {
  ChunirecCache,
  ChunirecChartStat,
  LxnsCatalog,
  LxnsGenre,
  LxnsRatingTrendPoint,
  LxnsSong,
  LxnsVersion,
  PlayerProfile,
  PlayerScore,
  WikiTagsCache,
} from '../../shared/types.js';
import { parseChunirecRecordsHtml } from '../parsers/chunirecParser.js';
import { parseWikiwikiTendencyHtml } from '../parsers/wikiwikiParser.js';

const LXNS_BASE = 'https://maimai.lxns.net/api/v0';
const USER_AGENT = 'ChuniPulse-LocalRecommender/1.0 (+https://github.com/local)';

export class ApiClientError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(504, `请求超时（${url}），请检查网络或稍后重试`);
    }
    throw new ApiClientError(502, `网络请求失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    clearTimeout(timer);
  }
}

function mapLxnsError(status: number, context: 'personal' | 'dev', rawMsg?: string): ApiClientError {
  if (status === 401) {
    return new ApiClientError(
      401,
      context === 'personal'
        ? '个人 API 密钥无效或已过期，请在落雪查分器「账号设置 → 第三方应用/个人 API 密钥」重新复制。'
        : '开发者 API 密钥无效，请检查落雪开发者面板中的 Authorization Token。'
    );
  }
  if (status === 403) {
    return new ApiClientError(
      403,
      context === 'dev'
        ? '该玩家未开启第三方查分权限（allow_third_party_fetch_scores），或开发者密钥权限不足。'
        : '当前密钥权限不足，无法读取该接口。'
    );
  }
  if (status === 404) {
    return new ApiClientError(
      404,
      context === 'dev'
        ? '未找到对应好友码或 QQ 号绑定的中二节奏玩家数据，请确认已同步过 CHUNITHM 成绩。'
        : '当前账号尚未在落雪查分器同步过 CHUNITHM 玩家数据。'
    );
  }
  if (status === 429) {
    return new ApiClientError(429, '落雪 API 请求频率过高（429），请稍等几秒再试。');
  }
  return new ApiClientError(status, `落雪 API 返回错误 (${status})${rawMsg ? `：${rawMsg}` : ''}`);
}

export async function fetchLxnsCatalog(): Promise<LxnsCatalog> {
  const [songsRes, aliasRes] = await Promise.all([
    fetchWithTimeout(`${LXNS_BASE}/chunithm/song/list?notes=true`, {}, 25000),
    fetchWithTimeout(`${LXNS_BASE}/chunithm/alias/list`, {}, 20000).catch(() => null),
  ]);

  if (!songsRes.ok) {
    throw new ApiClientError(songsRes.status, `拉取落雪 CHUNITHM 曲库失败 (${songsRes.status})`);
  }

  const songsPayload = (await songsRes.json()) as {
    songs: LxnsSong[];
    versions?: LxnsVersion[];
    genres?: LxnsGenre[];
  };

  const aliases: Record<number, string[]> = {};
  if (aliasRes && aliasRes.ok) {
    const aliasPayload = (await aliasRes.json()) as {
      aliases?: Array<{ song_id: number; aliases: string[] }>;
    };
    for (const item of aliasPayload.aliases ?? []) {
      if (item && typeof item.song_id === 'number' && Array.isArray(item.aliases)) {
        aliases[item.song_id] = item.aliases;
      }
    }
  }

  return {
    songs: songsPayload.songs ?? [],
    versions: songsPayload.versions ?? [],
    genres: songsPayload.genres ?? [],
    aliases,
    syncedAt: new Date().toISOString(),
  };
}

export async function fetchPersonalLxnsTrend(
  personalToken: string,
  version: number = 24000
): Promise<LxnsRatingTrendPoint[]> {
  const token = personalToken.trim();
  if (!token) return [];
  try {
    const res = await fetchWithTimeout(
      `${LXNS_BASE}/user/chunithm/player/trend?version=${encodeURIComponent(String(version))}`,
      { headers: { 'X-User-Token': token } },
      20000
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: LxnsRatingTrendPoint[] } | LxnsRatingTrendPoint[];
    const list = Array.isArray(json) ? json : (json.data ?? []);
    return normalizeLxnsTrend(list);
  } catch {
    return [];
  }
}

export async function fetchDevLxnsTrend(opts: {
  devToken: string;
  friendCode: string;
  version?: number;
}): Promise<LxnsRatingTrendPoint[]> {
  const token = opts.devToken.trim();
  const fc = opts.friendCode.trim();
  if (!token || !fc) return [];
  try {
    const ver = opts.version ?? 24000;
    const res = await fetchWithTimeout(
      `${LXNS_BASE}/chunithm/player/${encodeURIComponent(fc)}/trend?version=${encodeURIComponent(String(ver))}`,
      { headers: { Authorization: token } },
      20000
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: LxnsRatingTrendPoint[] } | LxnsRatingTrendPoint[];
    const list = Array.isArray(json) ? json : (json.data ?? []);
    return normalizeLxnsTrend(list);
  } catch {
    return [];
  }
}

export async function fetchPersonalLxnsData(
  personalToken: string,
  version: number = 24000
): Promise<{
  profile: PlayerProfile;
  scores: PlayerScore[];
  trend: LxnsRatingTrendPoint[];
}> {
  const token = personalToken.trim();
  if (!token) {
    throw new ApiClientError(400, '请输入落雪个人 API 密钥（X-User-Token）');
  }

  const headers = { 'X-User-Token': token };
  const [playerRes, scoresRes, trend] = await Promise.all([
    fetchWithTimeout(`${LXNS_BASE}/user/chunithm/player`, { headers }),
    fetchWithTimeout(`${LXNS_BASE}/user/chunithm/player/scores`, { headers }, 30000),
    fetchPersonalLxnsTrend(token, version),
  ]);

  if (!playerRes.ok) {
    const body = await playerRes.text().catch(() => '');
    throw mapLxnsError(playerRes.status, 'personal', body.slice(0, 120));
  }
  if (!scoresRes.ok) {
    const body = await scoresRes.text().catch(() => '');
    throw mapLxnsError(scoresRes.status, 'personal', body.slice(0, 120));
  }

  const playerJson = (await playerRes.json()) as { data?: Partial<PlayerProfile> } & Partial<PlayerProfile>;
  const scoresJson = (await scoresRes.json()) as { data?: PlayerScore[] } | PlayerScore[];

  const p = playerJson.data ?? playerJson;
  const scores = Array.isArray(scoresJson) ? scoresJson : (scoresJson.data ?? []);

  const profile: PlayerProfile = {
    name: p.name ?? 'CHUNITHM Player',
    level: p.level ?? 1,
    rating: p.rating ?? 0,
    rating_possession: p.rating_possession,
    friend_code: p.friend_code,
    over_power: p.over_power,
    over_power_progress: p.over_power_progress,
    total_play_count: p.total_play_count,
    upload_time: p.upload_time,
    source: 'personal',
  };

  return { profile, scores, trend };
}

export async function fetchDevLxnsData(opts: {
  devToken: string;
  friendCode?: string;
  qq?: string;
  version?: number;
}): Promise<{
  profile: PlayerProfile;
  scores: PlayerScore[];
  trend: LxnsRatingTrendPoint[];
}> {
  const token = opts.devToken.trim();
  if (!token) {
    throw new ApiClientError(400, '请输入落雪开发者 API 密钥（Authorization）');
  }

  const headers = { Authorization: token };
  let friendCode = opts.friendCode?.trim();
  let playerObj: Partial<PlayerProfile> | null = null;

  if (!friendCode && opts.qq?.trim()) {
    const qqRes = await fetchWithTimeout(`${LXNS_BASE}/chunithm/player/qq/${encodeURIComponent(opts.qq.trim())}`, {
      headers,
    });
    if (!qqRes.ok) {
      const body = await qqRes.text().catch(() => '');
      throw mapLxnsError(qqRes.status, 'dev', body.slice(0, 120));
    }
    const qqJson = (await qqRes.json()) as { data?: Partial<PlayerProfile> } & Partial<PlayerProfile>;
    playerObj = qqJson.data ?? qqJson;
    if (playerObj.friend_code) {
      friendCode = String(playerObj.friend_code);
    }
  }

  if (!friendCode) {
    throw new ApiClientError(400, '请输入好友码（Friend Code）或 QQ 号');
  }

  if (!playerObj) {
    const pRes = await fetchWithTimeout(`${LXNS_BASE}/chunithm/player/${encodeURIComponent(friendCode)}`, { headers });
    if (!pRes.ok) {
      const body = await pRes.text().catch(() => '');
      throw mapLxnsError(pRes.status, 'dev', body.slice(0, 120));
    }
    const pJson = (await pRes.json()) as { data?: Partial<PlayerProfile> } & Partial<PlayerProfile>;
    playerObj = pJson.data ?? pJson;
  }

  // Try full /scores first; fallback to /bests if player restricted full scores
  let scores: PlayerScore[] = [];
  const scoresRes = await fetchWithTimeout(
    `${LXNS_BASE}/chunithm/player/${encodeURIComponent(friendCode)}/scores`,
    { headers },
    30000
  );

  if (scoresRes.ok) {
    const scoresJson = (await scoresRes.json()) as { data?: PlayerScore[] } | PlayerScore[];
    scores = Array.isArray(scoresJson) ? scoresJson : (scoresJson.data ?? []);
  } else {
    const bestsRes = await fetchWithTimeout(
      `${LXNS_BASE}/chunithm/player/${encodeURIComponent(friendCode)}/bests`,
      { headers }
    );
    if (!bestsRes.ok) {
      const body = await bestsRes.text().catch(() => '');
      throw mapLxnsError(bestsRes.status, 'dev', body.slice(0, 120));
    }
    const bestsJson = (await bestsRes.json()) as {
      data?: { bests?: PlayerScore[]; selections?: PlayerScore[]; new_bests?: PlayerScore[] };
    };
    const d = bestsJson.data ?? {};
    scores = [...(d.bests ?? []), ...(d.selections ?? []), ...(d.new_bests ?? [])];
  }

  const trend = await fetchDevLxnsTrend({
    devToken: token,
    friendCode,
    version: opts.version ?? 24000,
  });

  const profile: PlayerProfile = {
    name: playerObj.name ?? `Player ${friendCode}`,
    level: playerObj.level ?? 1,
    rating: playerObj.rating ?? 0,
    rating_possession: playerObj.rating_possession,
    friend_code: playerObj.friend_code ?? Number(friendCode),
    over_power: playerObj.over_power,
    over_power_progress: playerObj.over_power_progress,
    total_play_count: playerObj.total_play_count,
    upload_time: playerObj.upload_time,
    source: 'dev',
  };

  return { profile, scores, trend };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchChunirecStatsLive(): Promise<ChunirecCache> {
  const diffs = ['exp', 'mas', 'ult'] as const;
  const allStats: ChunirecChartStat[] = [];

  for (let i = 0; i < diffs.length; i++) {
    const diff = diffs[i];
    const res = await fetchWithTimeout(`https://chunirec.net/stat/records/${diff}`, {}, 25000);
    if (!res.ok) {
      throw new ApiClientError(res.status, `抓取 chunirec /${diff} 失败 (${res.status})`);
    }
    const html = await res.text();
    const parsed = parseChunirecRecordsHtml(html);
    allStats.push(...parsed);
    if (i < diffs.length - 1) {
      await sleep(350); // polite spacing between requests
    }
  }

  return {
    syncedAt: new Date().toISOString(),
    sourceNote: 'chunirec.net/stat/records/{exp,mas,ult} 本地持久化备份（注：chunirec 将于 2027-01-13 停服，本地快照可永久离线复用）',
    stats: allStats,
  };
}

export async function fetchWikiwikiTagsLive(): Promise<WikiTagsCache> {
  const url =
    'https://wikiwiki.jp/chunithmwiki/%E8%AD%9C%E9%9D%A2%E5%82%BE%E5%90%91%E5%88%A5%E3%81%8A%E3%81%99%E3%81%99%E3%82%81%E7%B7%B4%E7%BF%92%E6%9B%B2';
  const res = await fetchWithTimeout(url, {}, 25000);
  if (!res.ok) {
    throw new ApiClientError(res.status, `抓取 CHUNITHM WIKIWIKI 谱面倾向库失败 (${res.status})`);
  }
  const html = await res.text();
  const entries = parseWikiwikiTendencyHtml(html);
  return {
    syncedAt: new Date().toISOString(),
    entries,
  };
}
