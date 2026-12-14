import { describe, it, expect } from 'vitest';
import {
  calculateSingleRating,
  calculateScoreTolerance,
  normalizeLxnsTrend,
  getRankFromScore,
  getTargetScoreForRank,
  getMinimumScoreForRating,
  computeBestsBreakdown,
  getRatingTier,
  isInHighSlopeZone,
} from '../shared/rating.js';
import type { EnrichedChart, PlayerScore } from '../shared/types.js';

describe('CHUNITHM Rating Engine (NEW ~ X-VERSE)', () => {
  it('calculates exact single-chart rating across all score thresholds', () => {
    const c = 14.2;
    expect(calculateSingleRating(c, 1010000)).toBe(16.35);
    expect(calculateSingleRating(c, 1009000)).toBe(16.35);
    expect(calculateSingleRating(c, 1008500)).toBe(16.3);
    expect(calculateSingleRating(c, 1007500)).toBe(16.2);
    // High-slope SS+ to SSS zone: +0.01 per 50 pts
    expect(calculateSingleRating(c, 1006250)).toBe(15.95);
    expect(calculateSingleRating(c, 1005050)).toBe(15.71);
    expect(calculateSingleRating(c, 1005049)).toBe(15.7);
    expect(calculateSingleRating(c, 1005000)).toBe(15.7);
    // SS to SS+: +0.01 per 100 pts
    expect(calculateSingleRating(c, 1002500)).toBe(15.45);
    expect(calculateSingleRating(c, 1000000)).toBe(15.2);
    // S to SS: +0.01 per 250 pts
    expect(calculateSingleRating(c, 987500)).toBe(14.7);
    expect(calculateSingleRating(c, 975000)).toBe(14.2);
    // Below S
    expect(calculateSingleRating(c, 925000)).toBe(11.2);
    expect(calculateSingleRating(c, 900000)).toBe(9.2);
    expect(calculateSingleRating(c, 800000)).toBe(4.6);
    expect(calculateSingleRating(c, 499999)).toBe(0);
  });

  it('never returns negative rating for low constants with low scores', () => {
    expect(calculateSingleRating(3.0, 900000)).toBe(0);
    expect(calculateSingleRating(4.0, 800000)).toBe(0);
  });

  it('maps scores to accurate rank labels and target scores', () => {
    expect(getRankFromScore(1009000)).toBe('SSS+');
    expect(getRankFromScore(1007500)).toBe('SSS');
    expect(getRankFromScore(1005000)).toBe('SS+');
    expect(getRankFromScore(1000000)).toBe('SS');
    expect(getRankFromScore(990000)).toBe('S+');
    expect(getRankFromScore(975000)).toBe('S');
    expect(getRankFromScore(950000)).toBe('AAA');
    expect(getTargetScoreForRank('SSS+')).toBe(1009000);
    expect(getTargetScoreForRank('SSS')).toBe(1007500);
    expect(getTargetScoreForRank('SS+')).toBe(1005000);
    expect(getTargetScoreForRank('SS')).toBe(1000000);
  });

  it('computes minimum score needed to hit a desired single rating', () => {
    expect(getMinimumScoreForRating(14.0, 16.0)).toBe(1007500);
    expect(getMinimumScoreForRating(14.0, 16.15)).toBe(1009000);
    expect(getMinimumScoreForRating(14.0, 15.75)).toBe(1006250);
    expect(getMinimumScoreForRating(14.0, 16.16)).toBeNull(); // exceeds c + 2.15
  });

  it('detects the high-slope SS+ to SSS zone correctly', () => {
    expect(isInHighSlopeZone(1005000)).toBe(true);
    expect(isInHighSlopeZone(1007499)).toBe(true);
    expect(isInHighSlopeZone(1007500)).toBe(false);
    expect(isInHighSlopeZone(1004999)).toBe(false);
  });

  it('computes B30 + N20 breakdown, total rating, floor values, and exact +0.01 step gap', () => {
    const chartMap = new Map<string, EnrichedChart>();
    const scores: PlayerScore[] = [];

    // 32 old charts (version 23000)
    for (let i = 1; i <= 32; i++) {
      const key = `${i}:3`;
      const constant = 14.0;
      const score = i <= 30 ? 1007500 : 1000000; // top 30 = 16.00 each
      chartMap.set(key, makeChart(i, 3, constant, 23000, false));
      scores.push({
        id: i,
        song_name: `Old ${i}`,
        level: '14',
        level_index: 3,
        score,
      });
    }

    // 20 new charts (version 24000) -> 19 charts at 16.00, 1 chart at 16.20 -> sum50 = 800.20 -> avg = 16.004 -> total = 16.00
    // Next +0.01 needs sum50 >= 800.50 -> singleGainForNextStep = 0.30
    for (let j = 1; j <= 20; j++) {
      const id = 100 + j;
      const key = `${id}:3`;
      const constant = j === 1 ? 14.2 : 14.0;
      chartMap.set(key, makeChart(id, 3, constant, 24000, true));
      scores.push({
        id,
        song_name: `New ${j}`,
        level: '14',
        level_index: 3,
        score: 1007500,
      });
    }

    const breakdown = computeBestsBreakdown(scores, chartMap, 24000);
    expect(breakdown.b30).toHaveLength(30);
    expect(breakdown.n20).toHaveLength(20);
    expect(breakdown.b30Average).toBeCloseTo(16.0, 4);
    expect(breakdown.n20Average).toBeCloseTo(16.01, 4);
    expect(breakdown.totalRating).toBe(16.0);
    expect(breakdown.b30Floor).toBe(16.0);
    expect(breakdown.n20Floor).toBe(16.0);
    expect(breakdown.singleGainForNextStep).toBeCloseTo(0.3, 2);
    expect(breakdown.nextStepProgress).toBeCloseTo(0.4, 2);
    expect(getRatingTier(17.05).id).toBe('rainbow-ex');
    expect(getRatingTier(16.25).id).toBe('rainbow');
  });

  it('calculates exact Attack, Miss, and Red Justice tolerance budgets for a target score', () => {
    // 1000-note chart: 1 RedJ = 10 pts, 1 ATTACK = 510 pts, 1 MISS = 1010 pts
    const sss = calculateScoreTolerance(1000, 1007500, 0);
    expect(sss).not.toBeNull();
    expect(sss!.pointsPerRedJustice).toBeCloseTo(10, 4);
    expect(sss!.pointsPerAttack).toBeCloseTo(510, 4);
    expect(sss!.pointsPerMiss).toBeCloseTo(1010, 4);
    // Allowed deduction = 2500 -> floor(2500/510)=4 ATTACK, floor(2500/1010)=2 MISS, floor(2500/10)=250 RedJ
    expect(sss!.maxAttack).toBe(4);
    expect(sss!.maxMiss).toBe(2);
    expect(sss!.maxRedJusticeOnly).toBe(250);

    // With 5% Red Justice assumption (50 RedJ = 500 pts deducted -> 2000 remaining)
    // floor(2000/510) = 3 ATTACK, floor(2000/1010) = 1 MISS
    const sssRealistic = calculateScoreTolerance(1000, 1007500, 0.05);
    expect(sssRealistic!.assumedRedJusticeCount).toBe(50);
    expect(sssRealistic!.maxAttack).toBe(3);
    expect(sssRealistic!.maxMiss).toBe(1);

    // 1,010,000 AJC allows 0 errors
    const maxScore = calculateScoreTolerance(2000, 1010000, 0);
    expect(maxScore!.maxAttack).toBe(0);
    expect(maxScore!.maxMiss).toBe(0);
    expect(maxScore!.maxRedJusticeOnly).toBe(0);

    // Invalid total notes returns null
    expect(calculateScoreTolerance(0, 1007500, 0)).toBeNull();
  });

  it('normalizes, deduplicates by day, and sorts LXNS RatingTrend points chronologically', () => {
    const raw = [
      { date: '2026-12-10T10:00:00Z', rating: 16.21, bests_rating: 16.35, new_bests_rating: 16.0 },
      { date: '2026-11-20', rating: 16.05, bests_rating: 16.2, new_bests_rating: 15.82 },
      { date: '2026-12-10T18:00:00Z', rating: 16.24, bests_rating: 16.38, new_bests_rating: 16.03 },
      { date: '2026-11-01', rating: 0, bests_rating: 0, new_bests_rating: 0 },
    ];
    const norm = normalizeLxnsTrend(raw);
    expect(norm).toHaveLength(2);
    expect(norm[0].date).toBe('2026-11-20');
    expect(norm[1].date).toBe('2026-12-10');
    expect(norm[1].rating).toBe(16.24);
  });
});

function makeChart(
  songId: number,
  difficulty: 3,
  constant: number,
  chartVersion: number,
  isNewPool: boolean
): EnrichedChart {
  return {
    chartKey: `${songId}:${difficulty}`,
    songId,
    title: `Song ${songId}`,
    artist: 'Artist',
    genre: '原创',
    bpm: 180,
    aliases: [],
    difficulty,
    difficultyCode: 'MAS',
    level: '14',
    constant,
    noteDesigner: 'Designer',
    songVersion: chartVersion,
    chartVersion,
    releaseDate: '2025-01-01',
    isReleasedCN: true,
    isNewPool,
    jacketUrl: `https://assets2.lxns.net/chunithm/jacket/${songId}.png`,
    notes: null,
    noteRatios: null,
    chunirec: null,
    ease: null,
    wikiTags: [],
    quantTags: [],
    customTags: [],
    allTags: [],
  };
}
