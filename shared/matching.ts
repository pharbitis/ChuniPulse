import type { ChunirecChartStat, DifficultyCode, WikiTagEntry } from './types.js';

/**
 * Known occasional title spelling differences between LXNS CN DB and chunirec/wikiwiki JP DB.
 */
const TITLE_OVERRIDES: Record<string, string> = {
  // Normalized LXNS title -> Normalized JP title
  'link(maimai)': 'link',
};

/**
 * Normalizes a CHUNITHM song title for reliable cross-source matching
 * (NFKC, smart quotes, wave dashes, punctuation stripping, whitespace removal, lowercase).
 */
export function normalizeTitle(raw: string): string {
  const nfkc = raw
    .normalize('NFKC')
    .replace(/[～〜~]/g, '~')
    .replace(/[’‘`´]/g, "'")
    .replace(/[”“]/g, '"')
    .replace(/[‐‑‒–—―ー−]/g, '-')
    .replace(/[・･·]/g, '')
    .replace(/[☆★♪♫♥♡♠♣♦※]/g, '')
    .toLowerCase();

  // Keep letters, digits, CJK/kana, strip punctuation & whitespace
  const stripped = nfkc.replace(/[\s.,!?:;'"()[\]{}<>/\\|_+=~-]+/g, '');
  return TITLE_OVERRIDES[stripped] ?? stripped;
}

/**
 * Determines whether a chart is released on CN servers based on its `release_date` (YYYY-MM-DD, effective 07:00 UTC+8).
 */
export function isChartReleasedCN(releaseDate?: string | null, now: Date = new Date()): boolean {
  if (!releaseDate) return false;
  const trimmed = releaseDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  // Effective at 07:00 UTC+8 on release day
  const releaseTs = Date.parse(`${trimmed}T07:00:00+08:00`);
  if (Number.isNaN(releaseTs)) return false;
  return now.getTime() >= releaseTs;
}

export function buildChunirecIndex(stats: ChunirecChartStat[]): Map<string, ChunirecChartStat> {
  const index = new Map<string, ChunirecChartStat>();
  for (const stat of stats) {
    const key = `${normalizeTitle(stat.title)}::${stat.difficulty}`;
    const existing = index.get(key);
    // Prefer higher player count if duplicates exist
    if (!existing || stat.players > existing.players) {
      index.set(key, stat);
    }
  }
  return index;
}

export function matchChunirecStat(
  title: string,
  difficulty: DifficultyCode,
  index: Map<string, ChunirecChartStat>
): ChunirecChartStat | null {
  const norm = normalizeTitle(title);
  return index.get(`${norm}::${difficulty}`) ?? null;
}

export function buildWikiTagIndex(entries: WikiTagEntry[]): Map<string, WikiTagEntry[]> {
  const map = new Map<string, WikiTagEntry[]>();
  for (const entry of entries) {
    const key = normalizeTitle(entry.title);
    const list = map.get(key);
    if (list) {
      list.push(entry);
    } else {
      map.set(key, [entry]);
    }
  }
  return map;
}

function parseLevelRough(level: string): number | null {
  const m = level.match(/(\d+)(\+)?/);
  if (!m) return null;
  return Number(m[1]) + (m[2] ? 0.5 : 0);
}

export function matchWikiTagsForChart(
  title: string,
  difficulty: DifficultyCode,
  level: string,
  entriesOrIndex: WikiTagEntry[] | Map<string, WikiTagEntry[]>
): WikiTagEntry[] {
  const norm = normalizeTitle(title);
  const candidates =
    entriesOrIndex instanceof Map
      ? (entriesOrIndex.get(norm) ?? [])
      : entriesOrIndex.filter((e) => normalizeTitle(e.title) === norm);

  if (candidates.length === 0) return [];

  const chartRough = parseLevelRough(level);
  const matched: WikiTagEntry[] = [];
  const seenCategories = new Set<string>();

  for (const entry of candidates) {
    if (entry.difficulty) {
      if (entry.difficulty !== difficulty) continue;
    } else {
      // Wiki entries without explicit difficulty default to MASTER unless level closely matches another diff
      const entryRough = parseLevelRough(entry.level);
      if (chartRough !== null && entryRough !== null) {
        if (Math.abs(chartRough - entryRough) > 0.6) continue;
      } else if (difficulty !== 'MAS') {
        continue;
      }
    }

    if (!seenCategories.has(entry.rawCategory)) {
      seenCategories.add(entry.rawCategory);
      matched.push(entry);
    }
  }

  return matched;
}

export function matchesSearchQuery(
  query: string,
  target: {
    title: string;
    artist: string;
    noteDesigner: string;
    aliases: string[];
  }
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const qNorm = normalizeTitle(q);

  if (target.title.toLowerCase().includes(q)) return true;
  if (qNorm && normalizeTitle(target.title).includes(qNorm)) return true;
  if (target.artist.toLowerCase().includes(q)) return true;
  if (target.noteDesigner.toLowerCase().includes(q)) return true;
  for (const alias of target.aliases) {
    if (alias.toLowerCase().includes(q)) return true;
    if (qNorm && normalizeTitle(alias).includes(qNorm)) return true;
  }
  return false;
}
