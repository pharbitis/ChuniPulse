import {
  buildChunirecIndex,
  buildWikiTagIndex,
  isChartReleasedCN,
  matchChunirecStat,
  matchWikiTagsForChart,
} from './matching.js';
import { DIFFICULTY_CODES } from './rating.js';
import type {
  ChartEaseMetrics,
  ChartTagBadge,
  ChunirecChartStat,
  EnrichedChart,
  LxnsCatalog,
  NoteCompositionRatios,
  NoteCounts,
  TargetRank,
  TendencyGroupId,
  WikiTagEntry,
} from './types.js';

const BAYESIAN_PRIOR_WEIGHT = 80;

export const TENDENCY_GROUPS: Record<TendencyGroupId, { label: string; color: string }> = {
  keyboard: { label: '键盘指押', color: '#ca8a04' },
  'tap-slide': { label: '点划与滑条', color: '#0284c7' },
  stamina: { label: '体力物量', color: '#ea580c' },
  'trill-stair': { label: '交互与楼梯', color: '#7c3aed' },
  jack: { label: '纵连爆发', color: '#dc2626' },
  'reading-tech': { label: '读谱与技巧', color: '#059669' },
  'rhythm-soflan': { label: '节奏与变速', color: '#2563eb' },
  'flick-scratch': { label: '划键与擦键', color: '#db2777' },
};

const WIKI_CATEGORY_MAP: Record<string, { zhTag: string; groupId: TendencyGroupId }> = {
  片手3鍵: { zhTag: '单手3键', groupId: 'keyboard' },
  '4鍵': { zhTag: '4键指押', groupId: 'keyboard' },
  '5鍵': { zhTag: '5键多指', groupId: 'keyboard' },
  AIR読み替え: { zhTag: 'air换手', groupId: 'reading-tech' },
  認識難: { zhTag: '读谱难', groupId: 'reading-tech' },
  巻き込み回避: { zhTag: '防蹭', groupId: 'reading-tech' },
  タプスラ: { zhTag: '点划大滑', groupId: 'tap-slide' },
  敷譜面: { zhTag: '敷铺面', groupId: 'reading-tech' },
  '縦連(交互)': { zhTag: '交互纵连', groupId: 'jack' },
  '縦連(腕押し)': { zhTag: '硬抗纵连', groupId: 'jack' },
  全押し: { zhTag: '全押处理', groupId: 'reading-tech' },
  フリック: { zhTag: '划键', groupId: 'flick-scratch' },
  混フレ: { zhTag: '分脑混拍', groupId: 'rhythm-soflan' },
  物量: { zhTag: '体力物量', groupId: 'stamina' },
  小粒: { zhTag: '小键精准', groupId: 'keyboard' },
  ソフラン: { zhTag: '变速', groupId: 'rhythm-soflan' },
  トリル: { zhTag: '交互', groupId: 'trill-stair' },
  片手トリル: { zhTag: '单手交互', groupId: 'trill-stair' },
  両手トリル: { zhTag: '双手交互', groupId: 'trill-stair' },
  ホールドトリル: { zhTag: '长条交互', groupId: 'trill-stair' },
  'ホールド＆スライド': { zhTag: 'HOLD&SLIDE', groupId: 'tap-slide' },
  階段: { zhTag: '楼梯', groupId: 'trill-stair' },
  リズム難: { zhTag: '节奏难', groupId: 'rhythm-soflan' },
  インペリ配置: { zhTag: 'air键盘混打', groupId: 'reading-tech' },
  布配置: { zhTag: '布配置', groupId: 'stamina' },
  盆踊り: { zhTag: '交替大抬手', groupId: 'stamina' },
  ハネリズム: { zhTag: '摇摆拍', groupId: 'rhythm-soflan' },
  微ズレ: { zhTag: 'zure', groupId: 'rhythm-soflan' },
  交差: { zhTag: '交叉出张', groupId: 'reading-tech' },
  拘束: { zhTag: '长按拘束', groupId: 'keyboard' },
  分割: { zhTag: '分割小键', groupId: 'keyboard' },
  擦り: { zhTag: '擦键', groupId: 'flick-scratch' },
};

export function mapWikiCategoryToZh(rawCategory: string): { zhTag: string; groupId: TendencyGroupId } {
  const clean = rawCategory.trim();
  if (WIKI_CATEGORY_MAP[clean]) return WIKI_CATEGORY_MAP[clean];
  if (clean.startsWith('総合力')) {
    return { zhTag: '综合底力', groupId: 'stamina' };
  }
  return { zhTag: clean, groupId: 'reading-tech' };
}

export function computeNoteRatios(notes?: NoteCounts | null): NoteCompositionRatios | null {
  if (!notes || notes.total <= 0) return null;
  const total = notes.total;
  return {
    tapRatio: notes.tap / total,
    holdRatio: notes.hold / total,
    slideRatio: notes.slide / total,
    airRatio: notes.air / total,
    flickRatio: notes.flick / total,
  };
}

function constantBucketKey(constant: number): string {
  return (Math.round(constant * 10) / 10).toFixed(1);
}

function percentileOf(sortedValues: number[], value: number): number {
  if (sortedValues.length === 0) return 50;
  if (sortedValues.length === 1) return 50;
  let less = 0;
  let equal = 0;
  for (const v of sortedValues) {
    if (v < value - 1e-9) less++;
    else if (Math.abs(v - value) <= 1e-9) equal++;
  }
  const rank = (less + (equal - 1) * 0.5) / (sortedValues.length - 1);
  return Math.round(Math.max(0, Math.min(1, rank)) * 100);
}

function getEaseVerdict(sssPercentile: number): ChartEaseMetrics['easeVerdict'] {
  if (sssPercentile >= 75) return 'farm';
  if (sssPercentile >= 55) return 'friendly';
  if (sssPercentile >= 35) return 'standard';
  if (sssPercentile >= 20) return 'hard';
  return 'trap';
}

/**
 * Enriches the raw LXNS song catalog with chunirec Bayesian ease metrics,
 * Layer 1 quantitative note/BPM/dropoff tags, Layer 2 WIKIWIKI tags, and custom user tags.
 */
export function enrichCatalog(
  catalog: LxnsCatalog,
  chunirecStats: ChunirecChartStat[],
  wikiEntries: WikiTagEntry[],
  customTagsMap: Record<string, string[]> = {},
  currentVersion: number = 24000,
  now: Date = new Date()
): { charts: EnrichedChart[]; chartMap: Map<string, EnrichedChart> } {
  const chunirecIndex = buildChunirecIndex(chunirecStats);
  const wikiIndex = buildWikiTagIndex(wikiEntries);

  const charts: EnrichedChart[] = [];

  for (const song of catalog.songs) {
    const aliases = catalog.aliases[song.id] ?? [];
    for (const diff of song.difficulties) {
      // Skip WORLD'S END (5) from rating recommendation catalog
      if (diff.difficulty === 5) continue;
      const diffCode = DIFFICULTY_CODES[diff.difficulty];
      const chartKey = `${song.id}:${diff.difficulty}`;
      const releaseDate = diff.release_date ?? song.release_date ?? null;
      const chunirec = matchChunirecStat(song.title, diffCode, chunirecIndex);
      const rawWikiTags = matchWikiTagsForChart(song.title, diffCode, diff.level, wikiIndex);
      const wikiTags = rawWikiTags.map((w) => {
        const mapped = mapWikiCategoryToZh(w.rawCategory);
        return { ...w, zhTag: mapped.zhTag, groupId: mapped.groupId };
      });
      const customTags = customTagsMap[chartKey] ?? [];

      charts.push({
        chartKey,
        songId: song.id,
        title: song.title,
        artist: song.artist,
        genre: song.genre,
        bpm: song.bpm,
        aliases,
        difficulty: diff.difficulty,
        difficultyCode: diffCode,
        level: diff.level,
        constant: diff.level_value,
        noteDesigner: diff.note_designer || '未知谱师',
        songVersion: song.version,
        chartVersion: diff.version || song.version,
        releaseDate,
        isReleasedCN: isChartReleasedCN(releaseDate, now),
        isNewPool: (diff.version || song.version) >= currentVersion,
        jacketUrl: `https://assets2.lxns.net/chunithm/jacket/${song.id}.png`,
        notes: diff.notes ?? null,
        noteRatios: computeNoteRatios(diff.notes),
        chunirec,
        ease: null,
        wikiTags,
        quantTags: [],
        customTags,
        allTags: [],
      });
    }
  }

  // Pass 1: Compute constant-cohort Bayesian-smoothed chunirec ease metrics
  const byConstant = new Map<string, EnrichedChart[]>();
  for (const ch of charts) {
    if (!ch.chunirec || ch.chunirec.players <= 0) continue;
    const key = constantBucketKey(ch.constant);
    const arr = byConstant.get(key);
    if (arr) arr.push(ch);
    else byConstant.set(key, [ch]);
  }

  const getCohortCharts = (constant: number): EnrichedChart[] => {
    const exact = byConstant.get(constantBucketKey(constant)) ?? [];
    if (exact.length >= 4) return exact;
    // Widen by ±0.1 if sparse (e.g. 15.5/15.6)
    const combined: EnrichedChart[] = [...exact];
    const lo = byConstant.get(constantBucketKey(constant - 0.1)) ?? [];
    const hi = byConstant.get(constantBucketKey(constant + 0.1)) ?? [];
    combined.push(...lo, ...hi);
    return combined;
  };

  // Precompute cohort means & smoothed rates
  const smoothedMap = new Map<
    string,
    {
      cohortSize: number;
      cohortAvgRates: Record<TargetRank, number>;
      smoothedRates: Record<TargetRank, number>;
    }
  >();

  for (const ch of charts) {
    if (!ch.chunirec || ch.chunirec.players <= 0) continue;
    const cohort = getCohortCharts(ch.constant);
    let sumPlayers = 0;
    let sumSS = 0;
    let sumSSPlus = 0;
    let sumSSS = 0;
    let sumSSSPlus = 0;

    for (const c of cohort) {
      const s = c.chunirec!;
      sumPlayers += s.players;
      sumSS += s.ss;
      sumSSPlus += s.ssPlus;
      sumSSS += s.sss;
      sumSSSPlus += s.sssPlus;
    }

    const avgRates: Record<TargetRank, number> = {
      SS: sumPlayers > 0 ? sumSS / sumPlayers : 0.5,
      'SS+': sumPlayers > 0 ? sumSSPlus / sumPlayers : 0.35,
      SSS: sumPlayers > 0 ? sumSSS / sumPlayers : 0.2,
      'SSS+': sumPlayers > 0 ? sumSSSPlus / sumPlayers : 0.08,
    };

    const st = ch.chunirec;
    const denom = st.players + BAYESIAN_PRIOR_WEIGHT;
    const smoothed: Record<TargetRank, number> = {
      SS: (st.ss + BAYESIAN_PRIOR_WEIGHT * avgRates.SS) / denom,
      'SS+': (st.ssPlus + BAYESIAN_PRIOR_WEIGHT * avgRates['SS+']) / denom,
      SSS: (st.sss + BAYESIAN_PRIOR_WEIGHT * avgRates.SSS) / denom,
      'SSS+': (st.sssPlus + BAYESIAN_PRIOR_WEIGHT * avgRates['SSS+']) / denom,
    };

    smoothedMap.set(ch.chartKey, {
      cohortSize: cohort.length,
      cohortAvgRates: avgRates,
      smoothedRates: smoothed,
    });
  }

  for (const ch of charts) {
    if (!ch.chunirec || ch.chunirec.players <= 0) continue;
    const info = smoothedMap.get(ch.chartKey)!;
    const cohort = getCohortCharts(ch.constant);

    const ranks: TargetRank[] = ['SS', 'SS+', 'SSS', 'SSS+'];
    const easePercentiles = {} as Record<TargetRank, number>;
    for (const rank of ranks) {
      const sorted = cohort
        .map((c) => smoothedMap.get(c.chartKey)?.smoothedRates[rank] ?? 0)
        .sort((a, b) => a - b);
      easePercentiles[rank] = percentileOf(sorted, info.smoothedRates[rank]);
    }

    const st = ch.chunirec;
    const n = st.players;
    const sssRate = st.sss / n;
    const ssRate = st.ss / n;
    const ajRate = st.aj / n;

    ch.ease = {
      players: n,
      maxRate: st.max / n,
      sssPlusRate: st.sssPlus / n,
      sssRate,
      ssPlusRate: st.ssPlus / n,
      ssRate,
      sRate: st.s / n,
      ajRate,
      fcRate: st.fc / n,
      smoothedRates: info.smoothedRates,
      easePercentiles,
      cohortAvgRates: info.cohortAvgRates,
      cohortSize: info.cohortSize,
      easeVerdict: getEaseVerdict(easePercentiles.SSS),
      ajToSssRatio: st.sss > 0 ? st.aj / st.sss : 0,
      sssToSsRatio: st.ss > 0 ? st.sss / st.ss : 0,
    };
  }

  // Pass 2: Layer 1 quantitative tags based on level-band percentiles (notes + BPM + chunirec dropoffs)
  const levelBandGroups = new Map<number, EnrichedChart[]>();
  for (const ch of charts) {
    if (!ch.notes || !ch.noteRatios) continue;
    const band = Math.floor(ch.constant);
    const arr = levelBandGroups.get(band);
    if (arr) arr.push(ch);
    else levelBandGroups.set(band, [ch]);
  }

  const bandDistributions = new Map<
    number,
    {
      tap: number[];
      slide: number[];
      air: number[];
      flick: number[];
      total: number[];
    }
  >();

  for (const [band, group] of levelBandGroups) {
    bandDistributions.set(band, {
      tap: group.map((c) => c.noteRatios!.tapRatio).sort((a, b) => a - b),
      slide: group.map((c) => c.noteRatios!.slideRatio).sort((a, b) => a - b),
      air: group.map((c) => c.noteRatios!.airRatio).sort((a, b) => a - b),
      flick: group.map((c) => c.noteRatios!.flickRatio).sort((a, b) => a - b),
      total: group.map((c) => c.notes!.total).sort((a, b) => a - b),
    });
  }

  const chartMap = new Map<string, EnrichedChart>();

  for (const ch of charts) {
    const qTags: ChartTagBadge[] = [];
    const dist = bandDistributions.get(Math.floor(ch.constant));

    if (ch.notes && ch.noteRatios && dist) {
      const tapP = percentileOf(dist.tap, ch.noteRatios.tapRatio);
      const slideP = percentileOf(dist.slide, ch.noteRatios.slideRatio);
      const airP = percentileOf(dist.air, ch.noteRatios.airRatio);
      const flickP = percentileOf(dist.flick, ch.noteRatios.flickRatio);
      const totalP = percentileOf(dist.total, ch.notes.total);

      if (tapP >= 75 && ch.noteRatios.tapRatio >= 0.42) {
        qTags.push({
          id: 'q-tap',
          label: '偏键盘',
          source: 'quant',
          groupId: 'keyboard',
          detail: `TAP 占比 ${(ch.noteRatios.tapRatio * 100).toFixed(1)}%（同级前 ${100 - tapP}%）`,
        });
      }
      if (slideP >= 75 && ch.noteRatios.slideRatio >= 0.16) {
        qTags.push({
          id: 'q-slide',
          label: '多滑条',
          source: 'quant',
          groupId: 'tap-slide',
          detail: `SLIDE 占比 ${(ch.noteRatios.slideRatio * 100).toFixed(1)}%（同级前 ${100 - slideP}%）`,
        });
      }
      if (airP >= 75 && ch.noteRatios.airRatio >= 0.13) {
        qTags.push({
          id: 'q-air',
          label: '多抬手',
          source: 'quant',
          groupId: 'stamina',
          detail: `AIR 占比 ${(ch.noteRatios.airRatio * 100).toFixed(1)}%（同级前 ${100 - airP}%）`,
        });
      }
      if (flickP >= 75 && ch.noteRatios.flickRatio >= 0.08) {
        qTags.push({
          id: 'q-flick',
          label: '多划键',
          source: 'quant',
          groupId: 'flick-scratch',
          detail: `FLICK 占比 ${(ch.noteRatios.flickRatio * 100).toFixed(1)}%（同级前 ${100 - flickP}%）`,
        });
      }
      if (totalP >= 80 && ch.notes.total >= 1600) {
        qTags.push({
          id: 'q-stamina',
          label: '大物量',
          source: 'quant',
          groupId: 'stamina',
          detail: `总物量 ${ch.notes.total}（同级前 ${100 - totalP}%）`,
        });
      }
    }

    if (ch.bpm >= 200) {
      qTags.push({
        id: 'q-high-bpm',
        label: '高速曲',
        source: 'quant',
        groupId: 'stamina',
        detail: `BPM ${ch.bpm}`,
      });
    }

    if (ch.ease && ch.ease.players >= 300) {
      if (ch.ease.sssRate >= 0.25 && ch.ease.ajToSssRatio < 0.28) {
        qTags.push({
          id: 'q-trap-miss',
          label: '易断连',
          source: 'quant',
          groupId: 'reading-tech',
          detail: `日服 AJ/SSS 比仅 ${(ch.ease.ajToSssRatio * 100).toFixed(0)}%，局部易断连或出蹭`,
        });
      }
      if (ch.ease.ssRate >= 0.5 && ch.ease.sssToSsRatio < 0.34) {
        qTags.push({
          id: 'q-precision-cliff',
          label: '准度难',
          source: 'quant',
          groupId: 'rhythm-soflan',
          detail: `SS→SSS 转化率仅 ${(ch.ease.sssToSsRatio * 100).toFixed(0)}%，准度或后段考验突出`,
        });
      }
    }

    ch.quantTags = qTags;

    const merged: ChartTagBadge[] = [];
    const seenLabels = new Set<string>();

    // Priority order: wiki (human curated) -> custom (user) -> quant (auto derived)
    for (const w of ch.wikiTags) {
      if (!seenLabels.has(w.zhTag)) {
        seenLabels.add(w.zhTag);
        merged.push({
          id: `wiki:${w.rawCategory}`,
          label: w.zhTag,
          source: 'wiki',
          groupId: w.groupId,
          detail: w.comment || `WIKIWIKI 分类：${w.rawCategory}`,
        });
      }
    }
    for (const cTag of ch.customTags) {
      const trimmed = cTag.trim();
      if (trimmed && !seenLabels.has(trimmed)) {
        seenLabels.add(trimmed);
        merged.push({
          id: `custom:${trimmed}`,
          label: trimmed,
          source: 'custom',
          detail: '个人自定义标签',
        });
      }
    }
    for (const q of qTags) {
      if (!seenLabels.has(q.label)) {
        seenLabels.add(q.label);
        merged.push(q);
      }
    }

    ch.allTags = merged;
    chartMap.set(ch.chartKey, ch);
  }

  return { charts, chartMap };
}
