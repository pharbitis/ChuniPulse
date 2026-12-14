import type {
  BestSlotEntry,
  BestsBreakdown,
  DifficultyCode,
  DifficultyIndex,
  EnrichedChart,
  LxnsRatingTrendPoint,
  PlayerScore,
  RankLabel,
  TargetRank,
} from './types.js';

export const DIFFICULTY_CODES: Record<DifficultyIndex, DifficultyCode> = {
  0: 'BAS',
  1: 'ADV',
  2: 'EXP',
  3: 'MAS',
  4: 'ULT',
  5: 'WE',
};

export const TARGET_RANK_SCORES: Record<TargetRank, number> = {
  SS: 1000000,
  'SS+': 1005000,
  SSS: 1007500,
  'SSS+': 1009000,
};

const floor2 = (value: number): number => {
  // Add small epsilon to prevent IEEE-754 floor glitches like 15.70 * 100 = 1569.9999999999998
  return Math.floor(value * 100 + 1e-7) / 100;
};

/**
 * Exact CHUNITHM NEW ~ X-VERSE single-chart rating calculation (floored to 0.01).
 */
export function calculateSingleRating(constant: number, score: number): number {
  if (!Number.isFinite(constant) || !Number.isFinite(score) || score < 500000) {
    return 0;
  }

  let raw = 0;
  if (score >= 1009000) {
    raw = constant + 2.15;
  } else if (score >= 1007500) {
    raw = constant + 2.0 + Math.floor((score - 1007500) / 100) * 0.01;
  } else if (score >= 1005000) {
    raw = constant + 1.5 + Math.floor((score - 1005000) / 50) * 0.01;
  } else if (score >= 1000000) {
    raw = constant + 1.0 + Math.floor((score - 1000000) / 100) * 0.01;
  } else if (score >= 975000) {
    raw = constant + Math.floor((score - 975000) / 250) * 0.01;
  } else if (score >= 925000) {
    raw = constant - 3.0 + ((score - 925000) / 50000) * 3.0;
  } else if (score >= 900000) {
    raw = constant - 5.0 + ((score - 900000) / 25000) * 2.0;
  } else if (score >= 800000) {
    const base = (constant - 5.0) / 2;
    raw = base + ((score - 800000) / 100000) * base;
  } else {
    const base = (constant - 5.0) / 2;
    raw = base * ((score - 500000) / 300000);
  }

  return Math.max(0, floor2(raw));
}

export function getRankFromScore(score: number): RankLabel {
  if (score >= 1009000) return 'SSS+';
  if (score >= 1007500) return 'SSS';
  if (score >= 1005000) return 'SS+';
  if (score >= 1000000) return 'SS';
  if (score >= 990000) return 'S+';
  if (score >= 975000) return 'S';
  if (score >= 950000) return 'AAA';
  if (score >= 925000) return 'AA';
  if (score >= 900000) return 'A';
  if (score >= 800000) return 'BBB';
  if (score >= 700000) return 'BB';
  if (score >= 600000) return 'B';
  if (score >= 500000) return 'C';
  return 'D';
}

export function getTargetScoreForRank(rank: TargetRank): number {
  return TARGET_RANK_SCORES[rank];
}

/**
 * Returns the minimum score (in steps of 1) required to reach `targetRating` on a chart of `constant`.
 * Returns null if `targetRating` exceeds the chart's maximum possible rating (`constant + 2.15`).
 */
export function getMinimumScoreForRating(constant: number, targetRating: number): number | null {
  const desired = floor2(targetRating);
  const maxPossible = floor2(constant + 2.15);
  if (desired > maxPossible + 1e-6) return null;
  if (desired <= 0) return 500000;

  let lo = 500000;
  let hi = 1009000;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (calculateSingleRating(constant, mid) + 1e-7 >= desired) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

export function isInHighSlopeZone(score: number): boolean {
  return score >= 1005000 && score < 1007500;
}

export interface ScoreToleranceBudget {
  totalNotes: number;
  targetScore: number;
  allowedDeduction: number;
  pointsPerRedJustice: number;
  pointsPerAttack: number;
  pointsPerMiss: number;
  assumedRedJusticeRatio: number;
  assumedRedJusticeCount: number;
  assumedRedJusticeLoss: number;
  remainingDeduction: number;
  maxAttack: number;
  maxAttackExact: number;
  maxMiss: number;
  maxMissExact: number;
  maxRedJusticeOnly: number;
}

/**
 * Exact CHUNITHM judgment error budget for reaching `targetScore` on a chart with `totalNotes`.
 * Official weights: J-Crit = 1.01, JUSTICE (Red J) = 1.00 (-10,000/N),
 * ATTACK = 0.50 (-510,000/N), MISS = 0.00 (-1,010,000/N).
 * Optional `redJusticeRatio` (e.g. 0.05 = 5% notes hit as Red J) reserves realistic accuracy loss first.
 */
export function calculateScoreTolerance(
  totalNotes: number,
  targetScore: number,
  redJusticeRatio: number = 0
): ScoreToleranceBudget | null {
  if (!Number.isFinite(totalNotes) || totalNotes <= 0) return null;

  const clampedScore = Math.max(0, Math.min(1010000, targetScore));
  const clampedRatio = Math.max(0, Math.min(1, redJusticeRatio));

  const allowedDeduction = Math.max(0, 1010000 - clampedScore);
  const pointsPerRedJustice = 10000 / totalNotes;
  const pointsPerAttack = 510000 / totalNotes;
  const pointsPerMiss = 1010000 / totalNotes;

  const assumedRedJusticeCount = Math.round(totalNotes * clampedRatio);
  const assumedRedJusticeLoss = assumedRedJusticeCount * pointsPerRedJustice;
  const remainingDeduction = Math.max(0, allowedDeduction - assumedRedJusticeLoss);

  const maxAttackExact = remainingDeduction / pointsPerAttack;
  const maxMissExact = remainingDeduction / pointsPerMiss;

  return {
    totalNotes,
    targetScore: clampedScore,
    allowedDeduction,
    pointsPerRedJustice,
    pointsPerAttack,
    pointsPerMiss,
    assumedRedJusticeRatio: clampedRatio,
    assumedRedJusticeCount,
    assumedRedJusticeLoss,
    remainingDeduction,
    maxAttack: Math.floor(maxAttackExact + 1e-7),
    maxAttackExact: Number(maxAttackExact.toFixed(1)),
    maxMiss: Math.floor(maxMissExact + 1e-7),
    maxMissExact: Number(maxMissExact.toFixed(1)),
    maxRedJusticeOnly: Math.floor(allowedDeduction / pointsPerRedJustice + 1e-7),
  };
}

/**
 * Normalizes raw LXNS RatingTrend[] records: filters out empty/zero entries,
 * keeps the latest/highest entry per calendar day (YYYY-MM-DD), and sorts ascending by date.
 */
export function normalizeLxnsTrend(raw: LxnsRatingTrendPoint[]): LxnsRatingTrendPoint[] {
  const byDay = new Map<string, LxnsRatingTrendPoint>();
  for (const item of raw) {
    if (!item || !item.date || !Number.isFinite(item.rating) || item.rating <= 0) continue;
    const day = item.date.trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const normalized: LxnsRatingTrendPoint = {
      ...item,
      date: day,
      rating: Number(item.rating.toFixed(2)),
      bests_rating: Number((item.bests_rating ?? 0).toFixed(2)),
      selections_rating:
        item.selections_rating !== undefined ? Number(item.selections_rating.toFixed(2)) : undefined,
      recents_rating:
        item.recents_rating !== undefined && item.recents_rating !== null
          ? Number(item.recents_rating.toFixed(2))
          : null,
      new_bests_rating:
        item.new_bests_rating !== undefined && item.new_bests_rating !== null
          ? Number(item.new_bests_rating.toFixed(2))
          : null,
    };

    const existing = byDay.get(day);
    if (!existing || normalized.rating >= existing.rating) {
      byDay.set(day, normalized);
    }
  }

  return Array.from(byDay.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export interface RatingTierInfo {
  id:
    | 'rainbow-ex'
    | 'rainbow-gold'
    | 'rainbow'
    | 'platinum'
    | 'gold'
    | 'silver'
    | 'bronze'
    | 'purple'
    | 'red'
    | 'orange'
    | 'green';
  label: string;
  accentColor: string;
}

export function getRatingTier(rating: number): RatingTierInfo {
  if (rating >= 17.0) {
    return { id: 'rainbow-ex', label: '极虹 (17.00+)', accentColor: '#ffcf25' };
  }
  if (rating >= 16.5) {
    return { id: 'rainbow-gold', label: '金虹 (16.50+)', accentColor: '#38bdf8' };
  }
  if (rating >= 16.0) {
    return { id: 'rainbow', label: '彩虹 (16.00+)', accentColor: '#c084fc' };
  }
  if (rating >= 15.25) {
    return { id: 'platinum', label: '白金 (15.25+)', accentColor: '#e2e8f0' };
  }
  if (rating >= 14.5) {
    return { id: 'gold', label: '黄金 (14.50+)', accentColor: '#fbbf24' };
  }
  if (rating >= 13.25) {
    return { id: 'silver', label: '白银 (13.25+)', accentColor: '#94a3b8' };
  }
  if (rating >= 12.0) {
    return { id: 'bronze', label: '青铜 (12.00+)', accentColor: '#f97316' };
  }
  if (rating >= 10.0) {
    return { id: 'purple', label: '紫色', accentColor: '#a855f7' };
  }
  if (rating >= 7.0) {
    return { id: 'red', label: '红色', accentColor: '#ef4444' };
  }
  if (rating >= 4.0) {
    return { id: 'orange', label: '橙色', accentColor: '#fb923c' };
  }
  return { id: 'green', label: '入门', accentColor: '#4ade80' };
}

/**
 * Decomposes player scores into VERSE / X-VERSE Best 30 (Old) + New 20 (Current Version)
 * and computes exact floor lines and next +0.01 step distance.
 */
export function computeBestsBreakdown(
  scores: PlayerScore[],
  chartMap: Map<string, EnrichedChart>,
  currentVersion: number
): BestsBreakdown {
  // Deduplicate by chartKey keeping highest score
  const bestPerChart = new Map<string, { scoreObj: PlayerScore; chart: EnrichedChart; singleRating: number }>();

  for (const s of scores) {
    // WORLD'S END (5) never counts towards Rating
    if (s.level_index === 5) continue;
    const key = `${s.id}:${s.level_index}`;
    const chart = chartMap.get(key);
    if (!chart) continue;

    const singleRating = calculateSingleRating(chart.constant, s.score);
    const existing = bestPerChart.get(key);
    if (!existing || s.score > existing.scoreObj.score) {
      bestPerChart.set(key, { scoreObj: s, chart, singleRating });
    }
  }

  const oldCandidates: Array<{ scoreObj: PlayerScore; chart: EnrichedChart; singleRating: number }> = [];
  const newCandidates: Array<{ scoreObj: PlayerScore; chart: EnrichedChart; singleRating: number }> = [];

  for (const item of bestPerChart.values()) {
    const isNew = item.chart.chartVersion >= currentVersion;
    if (isNew) {
      newCandidates.push(item);
    } else {
      oldCandidates.push(item);
    }
  }

  const sorter = (
    a: { singleRating: number; scoreObj: PlayerScore; chart: EnrichedChart },
    b: { singleRating: number; scoreObj: PlayerScore; chart: EnrichedChart }
  ) => {
    if (b.singleRating !== a.singleRating) return b.singleRating - a.singleRating;
    if (b.scoreObj.score !== a.scoreObj.score) return b.scoreObj.score - a.scoreObj.score;
    return b.chart.constant - a.chart.constant;
  };

  oldCandidates.sort(sorter);
  newCandidates.sort(sorter);

  const b30Raw = oldCandidates.slice(0, 30);
  const n20Raw = newCandidates.slice(0, 20);

  const b30Floor = b30Raw.length === 30 ? b30Raw[29].singleRating : 0;
  const n20Floor = n20Raw.length === 20 ? n20Raw[19].singleRating : 0;

  const toSlot = (
    item: { scoreObj: PlayerScore; chart: EnrichedChart; singleRating: number },
    idx: number,
    isNewPool: boolean,
    poolFloor: number,
    poolLimit: number
  ): BestSlotEntry => ({
    chartKey: item.chart.chartKey,
    songId: item.chart.songId,
    title: item.chart.title,
    difficulty: item.chart.difficulty,
    difficultyCode: item.chart.difficultyCode,
    level: item.chart.level,
    constant: item.chart.constant,
    score: item.scoreObj.score,
    rank: getRankFromScore(item.scoreObj.score),
    singleRating: item.singleRating,
    isNewPool,
    slotIndex: idx + 1,
    inHighSlopeZone: isInHighSlopeZone(item.scoreObj.score),
    isFloorRisk: idx >= poolLimit - 5 || (poolFloor > 0 && item.singleRating - poolFloor <= 0.08),
    fullCombo: item.scoreObj.full_combo ?? null,
    clear: item.scoreObj.clear ?? null,
    jacketUrl: item.chart.jacketUrl,
    easePercentileSss: item.chart.ease?.easePercentiles.SSS ?? null,
  });

  const b30 = b30Raw.map((item, idx) => toSlot(item, idx, false, b30Floor, 30));
  const n20 = n20Raw.map((item, idx) => toSlot(item, idx, true, n20Floor, 20));

  const b30Sum = Number(b30.reduce((acc, s) => acc + s.singleRating, 0).toFixed(2));
  const n20Sum = Number(n20.reduce((acc, s) => acc + s.singleRating, 0).toFixed(2));
  const sum50 = Number((b30Sum + n20Sum).toFixed(2));

  const exactAverage = sum50 / 50;
  const totalRating = floor2(exactAverage);
  const b30Average = b30.length > 0 ? Number((b30Sum / 30).toFixed(4)) : 0;
  const n20Average = n20.length > 0 ? Number((n20Sum / 20).toFixed(4)) : 0;

  // Each +0.50 in sum50 increases totalRating by +0.01
  const sumCents = Math.round(sum50 * 100);
  const remainderCents = sumCents % 50;
  const neededCents = 50 - remainderCents;
  const singleGainForNextStep = Number((neededCents / 100).toFixed(2));
  const nextStepProgress = Number((remainderCents / 50).toFixed(4));

  return {
    currentVersion,
    totalRating,
    exactAverage: Number(exactAverage.toFixed(4)),
    b30,
    n20,
    b30Average,
    n20Average,
    b30Floor,
    n20Floor,
    b30Sum,
    n20Sum,
    singleGainForNextStep,
    nextStepProgress,
    unfilledB30Slots: Math.max(0, 30 - b30.length),
    unfilledN20Slots: Math.max(0, 20 - n20.length),
  };
}
