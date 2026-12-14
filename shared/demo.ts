import type {
  EnrichedChart,
  HistorySnapshot,
  LxnsRatingTrendPoint,
  PlayerProfile,
  PlayerScore,
} from './types.js';
import { calculateSingleRating, getRankFromScore } from './rating.js';

/**
 * Deterministic PRNG (Mulberry32) so Demo Mode produces stable, repeatable scores
 * on top of the real CN LXNS catalog.
 */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a realistic ~16.25 Rating demo player on top of the REAL song catalog,
 * intentionally sculpted with recognizable strengths (high-TAP, high-BPM) and
 * weaknesses (high-SLIDE, high-AIR), several SS+->SSS near-misses, and a slightly
 * trailing N20 so every single recommendation track and diagnosis panel shines immediately.
 */
export function generateDemoPlayer(charts: EnrichedChart[]): {
  profile: PlayerProfile;
  scores: PlayerScore[];
  demoHistory: HistorySnapshot[];
  demoTrend: LxnsRatingTrendPoint[];
} {
  const rand = mulberry32(20261213);
  const released = charts.filter((c) => c.isReleasedCN && c.constant >= 11.5 && c.constant <= 15.2);

  // Pick ~210 old charts and ~22 new charts so N20 is slightly below B30 and has juicy upgrades
  const oldPool = released.filter((c) => !c.isNewPool);
  const newPool = released.filter((c) => c.isNewPool);

  const pickSubset = (pool: EnrichedChart[], targetCount: number) => {
    const scored = pool.map((c) => {
      // Favor 13.4 ~ 14.7 where a 16.25 player naturally plays most
      const dist = Math.abs(c.constant - 14.15);
      const weight = Math.exp(-dist * 1.1) + rand() * 0.45;
      return { c, weight };
    });
    scored.sort((a, b) => b.weight - a.weight);
    return scored.slice(0, Math.min(targetCount, scored.length)).map((x) => x.c);
  };

  const chosenOld = pickSubset(oldPool, 200);
  const chosenNew = pickSubset(newPool, 22);
  const chosen = [...chosenOld, ...chosenNew];

  const scores: PlayerScore[] = [];

  for (let idx = 0; idx < chosen.length; idx++) {
    const c = chosen[idx];
    const r = rand();

    // Base score declines smoothly as constant increases beyond ~14.2
    let base = 1007900 - (c.constant - 14.0) * 3400;

    // Ease factor from real chunirec stats
    if (c.ease) {
      base += (c.ease.easePercentiles.SSS - 50) * 38;
    }

    // Intentional realistic player archetype quirks (strong TAP/BPM, weak SLIDE/AIR)
    if (c.noteRatios) {
      if (c.noteRatios.tapRatio >= 0.52) base += 1800;
      if (c.noteRatios.slideRatio >= 0.21) base -= 3200;
      if (c.noteRatios.airRatio >= 0.16) base -= 2100;
      if (c.noteRatios.flickRatio >= 0.1) base -= 600;
    }
    if (c.bpm >= 200) base += 1300;
    if (c.isNewPool) base -= 950; // N20 slightly less grinded yet

    // Natural variance
    base += (r - 0.5) * 4400;

    // Deliberately place ~10 charts in the juicy 1,005,400 ~ 1,007,250 high-slope zone
    if (idx % 19 === 0 && c.constant >= 14.1 && c.constant <= 14.6) {
      base = 1005500 + Math.floor(rand() * 1750);
    }

    const score = Math.max(945000, Math.min(1009850, Math.round(base / 10) * 10));
    const singleRating = calculateSingleRating(c.constant, score);
    const fullCombo =
      score >= 1009200 ? 'alljustice' : score >= 1007800 && rand() > 0.35 ? 'fullcombo' : null;

    scores.push({
      id: c.songId,
      song_name: c.title,
      level: c.level,
      level_index: c.difficulty,
      score,
      rating: singleRating,
      clear: 'clear',
      full_combo: fullCombo,
      rank: getRankFromScore(score),
      last_played_time: '2026-12-12T14:30:00Z',
    });
  }

  const profile: PlayerProfile = {
    name: 'CHUNI_DEMO_1625',
    level: 74,
    rating: 16.25,
    rating_possession: 'rainbow',
    friend_code: 902026121300001,
    over_power: 72845.5,
    over_power_progress: 68.4,
    total_play_count: 1286,
    upload_time: new Date().toISOString(),
    source: 'demo',
  };

  // Sample historical curve for Demo Mode's History view
  const demoHistory: HistorySnapshot[] = [
    {
      id: 'demo-1',
      capturedAt: '2026-10-18T11:20:00Z',
      playerName: profile.name,
      source: 'demo',
      totalRating: 15.86,
      b30Average: 16.01,
      n20Average: 15.64,
      scoreCount: 165,
    },
    {
      id: 'demo-2',
      capturedAt: '2026-11-01T14:10:00Z',
      playerName: profile.name,
      source: 'demo',
      totalRating: 15.98,
      b30Average: 16.12,
      n20Average: 15.77,
      scoreCount: 184,
    },
    {
      id: 'demo-3',
      capturedAt: '2026-11-16T19:45:00Z',
      playerName: profile.name,
      source: 'demo',
      totalRating: 16.08,
      b30Average: 16.21,
      n20Average: 15.89,
      scoreCount: 198,
    },
    {
      id: 'demo-4',
      capturedAt: '2026-12-01T16:00:00Z',
      playerName: profile.name,
      source: 'demo',
      totalRating: 16.17,
      b30Average: 16.29,
      n20Average: 15.99,
      scoreCount: 211,
    },
  ];

  const demoTrend: LxnsRatingTrendPoint[] = [
    { date: '2026-10-12', rating: 15.81, bests_rating: 15.96, new_bests_rating: 15.58 },
    { date: '2026-10-20', rating: 15.87, bests_rating: 16.02, new_bests_rating: 15.64 },
    { date: '2026-10-28', rating: 15.93, bests_rating: 16.09, new_bests_rating: 15.69 },
    { date: '2026-11-05', rating: 15.99, bests_rating: 16.15, new_bests_rating: 15.75 },
    { date: '2026-11-15', rating: 16.05, bests_rating: 16.22, new_bests_rating: 15.79 },
    { date: '2026-11-24', rating: 16.1, bests_rating: 16.28, new_bests_rating: 15.83 },
    { date: '2026-12-03', rating: 16.14, bests_rating: 16.32, new_bests_rating: 15.87 },
    { date: '2026-12-13', rating: 16.17, bests_rating: 16.36, new_bests_rating: 15.9 },
  ];

  return { profile, scores, demoHistory, demoTrend };
}
