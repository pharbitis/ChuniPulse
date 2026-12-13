import { matchesSearchQuery } from './matching.js';
import {
  calculateSingleRating,
  getRankFromScore,
  getTargetScoreForRank,
  isInHighSlopeZone,
} from './rating.js';
import type {
  BestsBreakdown,
  EnrichedChart,
  PlayerScore,
  RecommendationFilters,
  RecommendationItem,
  SkillDiagnosis,
  TargetRank,
} from './types.js';

const floor2 = (v: number): number => Math.floor(v * 100 + 1e-7) / 100;

export function pickDefaultTargetRank(totalRating: number): TargetRank {
  if (totalRating >= 16.85) return 'SSS+';
  if (totalRating >= 15.0) return 'SSS';
  if (totalRating >= 13.5) return 'SS+';
  return 'SS';
}

function computeChartAffinity(chart: EnrichedChart, diagnosis?: SkillDiagnosis | null): number {
  if (!diagnosis) return 0;

  let sum = 0;
  let count = 0;

  // Map radar dimensions (score 0..100, 50 = neutral) to -1..+1
  const radarMap = new Map(diagnosis.radar.map((d) => [d.id, (d.score - 50) / 50]));

  for (const tag of chart.quantTags) {
    if (tag.id === 'q-tap') {
      sum += radarMap.get('tap') ?? 0;
      count++;
    } else if (tag.id === 'q-slide') {
      sum += radarMap.get('slide') ?? 0;
      count++;
    } else if (tag.id === 'q-air') {
      sum += radarMap.get('air') ?? 0;
      count++;
    } else if (tag.id === 'q-flick') {
      sum += radarMap.get('flick') ?? 0;
      count++;
    } else if (tag.id === 'q-stamina') {
      sum += radarMap.get('stamina') ?? 0;
      count++;
    } else if (tag.id === 'q-high-bpm') {
      sum += radarMap.get('bpm') ?? 0;
      count++;
    }
  }

  const tagPerfMap = new Map(diagnosis.tagPerformance.map((tp) => [tp.tag, tp.avgResidual]));
  for (const w of chart.wikiTags) {
    const res = tagPerfMap.get(w.zhTag);
    if (res !== undefined) {
      sum += Math.max(-1, Math.min(1, res / 0.25));
      count++;
    }
  }

  if (count === 0) return 0;
  return Number(Math.max(-1, Math.min(1, sum / count)).toFixed(3));
}

function buildReasons(item: {
  chart: EnrichedChart;
  pool: 'b30' | 'n20';
  currentScore: number | null;
  targetRank: TargetRank;
  netSingleGain: number;
  estimatedTotalStepGain: number;
  scoreNeeded: number;
  inHighSlopeZone: boolean;
  easePercentile: number | null;
  affinityScore: number;
  unfilledPoolSlots: number;
}): string[] {
  const reasons: string[] = [];

  if (item.pool === 'n20' && item.unfilledPoolSlots > 0) {
    reasons.push(`新曲 N20 尚有 ${item.unfilledPoolSlots} 个空位，填入立涨`);
  }

  if (item.estimatedTotalStepGain >= 0.01) {
    reasons.push(`达 ${item.targetRank} 预计总分直接 +${item.estimatedTotalStepGain.toFixed(2)}`);
  } else if (item.netSingleGain > 0) {
    reasons.push(`单曲净增 +${item.netSingleGain.toFixed(2)}（进 ${item.pool.toUpperCase()}）`);
  }

  if (item.inHighSlopeZone && item.currentScore !== null) {
    reasons.push(`处 SS+→SSS 双倍斜率黄金区，仅差 ${item.scoreNeeded.toLocaleString()} 分`);
  } else if (item.currentScore !== null && item.scoreNeeded <= 3500 && item.scoreNeeded > 0) {
    reasons.push(`距离 ${item.targetRank} 仅差 ${item.scoreNeeded.toLocaleString()} 分`);
  }

  if (item.easePercentile !== null && item.chart.ease) {
    const rate = item.chart.ease.smoothedRates[item.targetRank];
    if (item.easePercentile >= 80) {
      reasons.push(`同定数 Top ${100 - item.easePercentile}% 水曲（日服 ${item.targetRank} 率 ${(rate * 100).toFixed(1)}%）`);
    } else if (item.easePercentile >= 60) {
      reasons.push(`同定数偏水（${item.targetRank} 率 ${(rate * 100).toFixed(1)}%）`);
    } else if (item.easePercentile < 20) {
      reasons.push(`⚠ 日服同定数偏难/诈称（仅后 ${item.easePercentile}%）`);
    }
  }

  if (item.affinityScore >= 0.25) {
    reasons.push('契合你的优势谱面特征');
  } else if (item.affinityScore <= -0.25) {
    reasons.push('命中你的薄弱谱面特征（适合专项补短）');
  }

  return reasons.slice(0, 3);
}

/**
 * Generates multi-track CHUNITHM rating recommendations combining exact B30/N20 math,
 * chunirec JP constant-cohort ease percentiles, and personal skill affinity.
 */
export function generateRecommendations(
  charts: EnrichedChart[],
  scores: PlayerScore[],
  bests: BestsBreakdown,
  filters: RecommendationFilters,
  diagnosis?: SkillDiagnosis | null
): RecommendationItem[] {
  const scoreMap = new Map<string, PlayerScore>();
  for (const s of scores) {
    const key = `${s.id}:${s.level_index}`;
    const existing = scoreMap.get(key);
    if (!existing || s.score > existing.score) {
      scoreMap.set(key, s);
    }
  }

  const b30Set = new Set(bests.b30.map((b) => b.chartKey));
  const n20Set = new Set(bests.n20.map((b) => b.chartKey));
  const sum50 = bests.b30Sum + bests.n20Sum;
  const targetScore = getTargetScoreForRank(filters.targetRank);
  const diffSet = new Set(filters.difficulties);

  // Determine a sensible "reachable" reference constant from player's current rating
  const referenceRating =
    bests.totalRating > 0
      ? bests.totalRating
      : Math.max(bests.b30Average, bests.n20Average, 14.0);
  const targetBonus =
    filters.targetRank === 'SSS+'
      ? 2.15
      : filters.targetRank === 'SSS'
      ? 2.0
      : filters.targetRank === 'SS+'
      ? 1.5
      : 1.0;
  const sweetSpotConstant = Math.max(10.0, referenceRating - targetBonus + 0.15);

  const results: RecommendationItem[] = [];

  for (const chart of charts) {
    // Track pool filtering
    if (filters.track === 'n20' && !chart.isNewPool) continue;
    if (filters.cnReleasedOnly && !chart.isReleasedCN) continue;
    if (chart.constant < filters.minConstant - 1e-6 || chart.constant > filters.maxConstant + 1e-6) continue;
    if (diffSet.size > 0 && !diffSet.has(chart.difficultyCode)) continue;
    if (filters.searchQuery.trim() && !matchesSearchQuery(filters.searchQuery, chart)) continue;

    if (filters.selectedTags.length > 0) {
      const chartTagLabels = new Set(chart.allTags.map((t) => t.label));
      const matchesAll = filters.selectedTags.every((t) => chartTagLabels.has(t));
      if (!matchesAll) continue;
    }

    const scoreObj = scoreMap.get(chart.chartKey) ?? null;
    const currentScore = scoreObj ? scoreObj.score : null;
    const currentRank = currentScore !== null ? getRankFromScore(currentScore) : null;
    const currentSingleRating =
      currentScore !== null ? calculateSingleRating(chart.constant, currentScore) : 0;

    const targetSingleRating = calculateSingleRating(chart.constant, targetScore);
    const pool: 'b30' | 'n20' = chart.isNewPool ? 'n20' : 'b30';
    const isAlreadyInPool = pool === 'n20' ? n20Set.has(chart.chartKey) : b30Set.has(chart.chartKey);
    const poolFloor = pool === 'n20' ? bests.n20Floor : bests.b30Floor;
    const unfilledPoolSlots = pool === 'n20' ? bests.unfilledN20Slots : bests.unfilledB30Slots;

    const effectiveBaseline = isAlreadyInPool ? currentSingleRating : poolFloor;
    const netSingleGain =
      currentScore !== null && currentScore >= targetScore
        ? 0
        : Number(Math.max(0, targetSingleRating - effectiveBaseline).toFixed(2));

    const scoreNeeded = currentScore !== null ? Math.max(0, targetScore - currentScore) : targetScore;
    const highSlope = currentScore !== null && isInHighSlopeZone(currentScore);

    // Track-specific inclusion rules
    if (filters.track === 'near-miss') {
      if (currentScore === null) continue;
      if (currentScore >= targetScore) continue;
      if (netSingleGain <= 0) continue;
      if (!highSlope && scoreNeeded > 6500) continue;
    } else if (filters.track === 'undiscovered') {
      if (filters.hideAlreadyAtTarget && currentScore !== null && currentScore >= targetScore) continue;
      if (netSingleGain <= 0) continue;
      // Focus on unplayed or charts not yet pushed near SSS
      if (currentScore !== null && currentScore >= 1005000 && !highSlope) continue;
    } else if (filters.track === 'n20') {
      if (filters.hideAlreadyAtTarget && currentScore !== null && currentScore >= targetScore) continue;
      if (netSingleGain <= 0 && unfilledPoolSlots === 0) continue;
    } else if (filters.track === 'farm-rank') {
      if (!chart.ease) continue;
      if (filters.hideAlreadyAtTarget && currentScore !== null && currentScore >= targetScore) continue;
    }

    const newTotal = floor2((sum50 + netSingleGain) / 50);
    const estimatedTotalStepGain = Number(Math.max(0, newTotal - bests.totalRating).toFixed(2));
    const exactTotalGain = Number((netSingleGain / 50).toFixed(4));
    const easePercentile = chart.ease ? chart.ease.easePercentiles[filters.targetRank] : null;
    const affinityScore = computeChartAffinity(chart, diagnosis);

    // Realistic reachability penalty when chart constant is far above player's comfort zone
    const overConstant = Math.max(0, chart.constant - (sweetSpotConstant + 0.4));
    const reachabilityFactor =
      filters.track === 'farm-rank' ? 1 : Math.max(0.2, 1 - overConstant * 0.45);

    const easeNorm = (easePercentile ?? 45) / 100; // 0..1
    const gainNorm = Math.min(1.5, netSingleGain / 0.6); // caps unfilled huge jumps gently

    let compositeScore = 0;
    if (filters.track === 'near-miss') {
      const closenessBonus = Math.max(0, 1 - scoreNeeded / 7500);
      const slopeBonus = highSlope ? 0.35 : 0;
      const stepTriggerBonus = netSingleGain >= bests.singleGainForNextStep ? 0.25 : 0;
      compositeScore =
        gainNorm * 0.4 +
        closenessBonus * 0.3 +
        easeNorm * 0.25 +
        slopeBonus +
        stepTriggerBonus +
        affinityScore * 0.1;
    } else if (filters.track === 'farm-rank') {
      compositeScore = easeNorm * 0.78 + gainNorm * 0.15 + affinityScore * 0.07;
    } else {
      // n20 & undiscovered: balance ease, net gain, reachability, and personal affinity
      const unplayedBonus = currentScore === null ? 0.08 : 0;
      const stepTriggerBonus = netSingleGain >= bests.singleGainForNextStep ? 0.12 : 0;
      compositeScore =
        (easeNorm * 0.48 + gainNorm * 0.36 + unplayedBonus + stepTriggerBonus + affinityScore * 0.14) *
        reachabilityFactor;
    }

    const reasons = buildReasons({
      chart,
      pool,
      currentScore,
      targetRank: filters.targetRank,
      netSingleGain,
      estimatedTotalStepGain,
      scoreNeeded,
      inHighSlopeZone: highSlope,
      easePercentile,
      affinityScore,
      unfilledPoolSlots,
    });

    results.push({
      chart,
      pool,
      currentScore,
      currentRank,
      currentSingleRating,
      targetRank: filters.targetRank,
      targetScore,
      targetSingleRating,
      netSingleGain,
      exactTotalGain,
      estimatedTotalStepGain,
      scoreNeeded,
      inHighSlopeZone: highSlope,
      easePercentile,
      affinityScore,
      compositeScore: Number(compositeScore.toFixed(4)),
      reasons,
    });
  }

  // Sort according to user strategy
  results.sort((a, b) => {
    switch (filters.sortBy) {
      case 'ease': {
        const ea = a.easePercentile ?? -1;
        const eb = b.easePercentile ?? -1;
        if (eb !== ea) return eb - ea;
        return b.netSingleGain - a.netSingleGain;
      }
      case 'gain': {
        if (b.netSingleGain !== a.netSingleGain) return b.netSingleGain - a.netSingleGain;
        return (b.easePercentile ?? -1) - (a.easePercentile ?? -1);
      }
      case 'strength': {
        const sa = a.compositeScore + a.affinityScore * 0.55;
        const sb = b.compositeScore + b.affinityScore * 0.55;
        return sb - sa;
      }
      case 'weakness': {
        const wa = a.compositeScore - a.affinityScore * 0.55;
        const wb = b.compositeScore - b.affinityScore * 0.55;
        return wb - wa;
      }
      case 'smart':
      default: {
        if (b.compositeScore !== a.compositeScore) return b.compositeScore - a.compositeScore;
        return (b.easePercentile ?? -1) - (a.easePercentile ?? -1);
      }
    }
  });

  const limit = filters.limit ?? 80;
  return results.slice(0, limit);
}
