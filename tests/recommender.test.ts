import { describe, it, expect } from 'vitest';
import { computeBestsBreakdown } from '../shared/rating.js';
import { generateRecommendations } from '../shared/recommender.js';
import type { EnrichedChart, PlayerScore, RecommendationFilters } from '../shared/types.js';

function makeChart(opts: {
  id: number;
  title: string;
  constant: number;
  isNewPool: boolean;
  isReleasedCN?: boolean;
  sssPercentile?: number;
  sssRate?: number;
}): EnrichedChart {
  const sssP = opts.sssPercentile ?? 50;
  const sssR = opts.sssRate ?? 0.35;
  return {
    chartKey: `${opts.id}:3`,
    songId: opts.id,
    title: opts.title,
    artist: 'Artist',
    genre: '原创',
    bpm: 180,
    aliases: [],
    difficulty: 3,
    difficultyCode: 'MAS',
    level: '14',
    constant: opts.constant,
    noteDesigner: 'Designer',
    songVersion: opts.isNewPool ? 24000 : 23000,
    chartVersion: opts.isNewPool ? 24000 : 23000,
    releaseDate: opts.isReleasedCN === false ? null : '2025-10-01',
    isReleasedCN: opts.isReleasedCN ?? true,
    isNewPool: opts.isNewPool,
    jacketUrl: `https://assets2.lxns.net/chunithm/jacket/${opts.id}.png`,
    notes: { total: 1500, tap: 750, hold: 150, slide: 250, air: 200, flick: 150 },
    noteRatios: { tapRatio: 0.5, holdRatio: 0.1, slideRatio: 0.167, airRatio: 0.133, flickRatio: 0.1 },
    chunirec: {
      title: opts.title,
      difficulty: 'MAS',
      level: '14',
      constant: opts.constant,
      players: 5000,
      max: 100,
      sssPlus: 700,
      sss: Math.round(5000 * sssR),
      ssPlus: 3500,
      ss: 4500,
      s: 4900,
      aj: 600,
      fc: 1800,
    },
    ease: {
      players: 5000,
      maxRate: 0.02,
      sssPlusRate: 0.14,
      sssRate: sssR,
      ssPlusRate: 0.7,
      ssRate: 0.9,
      sRate: 0.98,
      ajRate: 0.12,
      fcRate: 0.36,
      smoothedRates: { SS: 0.9, 'SS+': 0.7, SSS: sssR, 'SSS+': 0.14 },
      easePercentiles: { SS: sssP, 'SS+': sssP, SSS: sssP, 'SSS+': sssP },
      cohortAvgRates: { SS: 0.85, 'SS+': 0.6, SSS: 0.35, 'SSS+': 0.12 },
      cohortSize: 20,
      easeVerdict: sssP >= 75 ? 'farm' : sssP < 20 ? 'trap' : 'standard',
      ajToSssRatio: 0.35,
      sssToSsRatio: 0.5,
    },
    wikiTags: [],
    quantTags: [],
    customTags: [],
    allTags: [],
  };
}

describe('Multi-Track Recommendation Engine', () => {
  const baseFilters: RecommendationFilters = {
    track: 'undiscovered',
    targetRank: 'SSS',
    sortBy: 'smart',
    minConstant: 12.0,
    maxConstant: 15.5,
    difficulties: ['EXP', 'MAS', 'ULT'],
    selectedTags: [],
    cnReleasedOnly: true,
    hideAlreadyAtTarget: true,
    searchQuery: '',
    limit: 50,
  };

  it('prioritizes farm gems over traps at the same constant and filters unreleased CN charts', () => {
    const charts: EnrichedChart[] = [];
    const scores: PlayerScore[] = [];

    // Fill 30 B30 slots at 16.00 (constant 14.0, score 1,007,500)
    for (let i = 1; i <= 30; i++) {
      charts.push(makeChart({ id: i, title: `BaseOld ${i}`, constant: 14.0, isNewPool: false }));
      scores.push({ id: i, song_name: `BaseOld ${i}`, level: '14', level_index: 3, score: 1007500 });
    }
    // Fill 20 N20 slots at 15.80 (constant 13.8, score 1,007,500)
    for (let j = 1; j <= 20; j++) {
      const id = 100 + j;
      charts.push(makeChart({ id, title: `BaseNew ${j}`, constant: 13.8, isNewPool: true }));
      scores.push({ id, song_name: `BaseNew ${j}`, level: '13+', level_index: 3, score: 1007500 });
    }

    // Add unplayed old candidates: one farm 14.3, one trap 14.3, one unreleased CN 14.3
    charts.push(makeChart({ id: 201, title: 'Farm Gem 14.3', constant: 14.3, isNewPool: false, sssPercentile: 92, sssRate: 0.65 }));
    charts.push(makeChart({ id: 202, title: 'Trap Boss 14.3', constant: 14.3, isNewPool: false, sssPercentile: 8, sssRate: 0.08 }));
    charts.push(makeChart({ id: 203, title: 'JP Only 14.3', constant: 14.3, isNewPool: false, isReleasedCN: false, sssPercentile: 95, sssRate: 0.72 }));

    const chartMap = new Map(charts.map((c) => [c.chartKey, c]));
    const bests = computeBestsBreakdown(scores, chartMap, 24000);

    const recs = generateRecommendations(charts, scores, bests, {
      ...baseFilters,
      track: 'undiscovered',
      cnReleasedOnly: true,
    });

    expect(recs.some((r) => r.chart.songId === 203)).toBe(false);
    const idxFarm = recs.findIndex((r) => r.chart.songId === 201);
    const idxTrap = recs.findIndex((r) => r.chart.songId === 202);
    expect(idxFarm).toBeGreaterThanOrEqual(0);
    expect(idxTrap).toBeGreaterThan(idxFarm);
    expect(recs[idxFarm].netSingleGain).toBeCloseTo(0.3, 2);
  });

  it('surfaces high-slope SS+ to SSS near-miss charts accurately', () => {
    const charts: EnrichedChart[] = [];
    const scores: PlayerScore[] = [];

    for (let i = 1; i <= 30; i++) {
      charts.push(makeChart({ id: i, title: `Old ${i}`, constant: 14.0, isNewPool: false }));
      scores.push({ id: i, song_name: `Old ${i}`, level: '14', level_index: 3, score: i === 1 ? 1006000 : 1007500 });
    }
    const chartMap = new Map(charts.map((c) => [c.chartKey, c]));
    const bests = computeBestsBreakdown(scores, chartMap, 24000);

    const nearMiss = generateRecommendations(charts, scores, bests, {
      ...baseFilters,
      track: 'near-miss',
      targetRank: 'SSS',
    });

    expect(nearMiss).toHaveLength(1);
    expect(nearMiss[0].chart.songId).toBe(1);
    expect(nearMiss[0].inHighSlopeZone).toBe(true);
    expect(nearMiss[0].scoreNeeded).toBe(1500);
    expect(nearMiss[0].netSingleGain).toBeCloseTo(0.3, 2);
  });

  it('restricts n20 track strictly to current-version New 20 pool', () => {
    const charts: EnrichedChart[] = [
      makeChart({ id: 1, title: 'Old Gem', constant: 14.5, isNewPool: false, sssPercentile: 95 }),
      makeChart({ id: 2, title: 'New Gem', constant: 14.2, isNewPool: true, sssPercentile: 85 }),
    ];
    const chartMap = new Map(charts.map((c) => [c.chartKey, c]));
    const bests = computeBestsBreakdown([], chartMap, 24000);

    const n20Recs = generateRecommendations(charts, [], bests, {
      ...baseFilters,
      track: 'n20',
    });
    expect(n20Recs).toHaveLength(1);
    expect(n20Recs[0].chart.songId).toBe(2);
    expect(n20Recs[0].pool).toBe('n20');
  });
});
