import { describe, it, expect } from 'vitest';
import { computeBestsBreakdown } from '../shared/rating.js';
import { analyzePlayerSkill } from '../shared/diagnosis.js';
import type { EnrichedChart, PlayerScore } from '../shared/types.js';

function makeDiagChart(opts: {
  id: number;
  constant: number;
  isNewPool?: boolean;
  bpm?: number;
  designer?: string;
  genre?: string;
  tapRatio?: number;
  slideRatio?: number;
  airRatio?: number;
  flickRatio?: number;
  totalNotes?: number;
  wikiTag?: string;
}): EnrichedChart {
  const total = opts.totalNotes ?? 1500;
  const tapR = opts.tapRatio ?? 0.48;
  const slideR = opts.slideRatio ?? 0.16;
  const airR = opts.airRatio ?? 0.12;
  const flickR = opts.flickRatio ?? 0.08;
  const holdR = Math.max(0.05, 1 - tapR - slideR - airR - flickR);

  const quantTags = [];
  if (tapR >= 0.56) quantTags.push({ id: 'q-tap', label: '偏键盘 / 高TAP', source: 'quant' as const });
  if (slideR >= 0.24) quantTags.push({ id: 'q-slide', label: '大划 / 高SLIDE', source: 'quant' as const });
  if (airR >= 0.18) quantTags.push({ id: 'q-air', label: '抬手 / 高AIR', source: 'quant' as const });
  if ((opts.bpm ?? 175) >= 200) quantTags.push({ id: 'q-high-bpm', label: '高速BPM', source: 'quant' as const });

  const wikiTags = opts.wikiTag
    ? [{ title: `Song ${opts.id}`, level: '14', difficulty: 'MAS' as const, rawCategory: opts.wikiTag, zhTag: opts.wikiTag, groupId: 'tap-slide' as const }]
    : [];

  return {
    chartKey: `${opts.id}:3`,
    songId: opts.id,
    title: `Song ${opts.id}`,
    artist: 'Artist',
    genre: opts.genre ?? '原创',
    bpm: opts.bpm ?? 175,
    aliases: [],
    difficulty: 3,
    difficultyCode: 'MAS',
    level: '14',
    constant: opts.constant,
    noteDesigner: opts.designer ?? 'Designer A',
    songVersion: opts.isNewPool ? 24000 : 23000,
    chartVersion: opts.isNewPool ? 24000 : 23000,
    releaseDate: '2025-10-01',
    isReleasedCN: true,
    isNewPool: opts.isNewPool ?? false,
    jacketUrl: `https://assets2.lxns.net/chunithm/jacket/${opts.id}.png`,
    notes: {
      total,
      tap: Math.round(total * tapR),
      hold: Math.round(total * holdR),
      slide: Math.round(total * slideR),
      air: Math.round(total * airR),
      flick: Math.round(total * flickR),
    },
    noteRatios: { tapRatio: tapR, holdRatio: holdR, slideRatio: slideR, airRatio: airR, flickRatio: flickR },
    chunirec: null,
    ease: {
      players: 4000,
      maxRate: 0.02,
      sssPlusRate: 0.15,
      sssRate: 0.4,
      ssPlusRate: 0.65,
      ssRate: 0.85,
      sRate: 0.96,
      ajRate: 0.12,
      fcRate: 0.35,
      smoothedRates: { SS: 0.85, 'SS+': 0.65, SSS: 0.4, 'SSS+': 0.15 },
      easePercentiles: { SS: 65, 'SS+': 65, SSS: 65, 'SSS+': 65 },
      cohortAvgRates: { SS: 0.8, 'SS+': 0.58, SSS: 0.34, 'SSS+': 0.12 },
      cohortSize: 20,
      easeVerdict: 'friendly',
      ajToSssRatio: 0.3,
      sssToSsRatio: 0.47,
    },
    wikiTags,
    quantTags,
    customTags: [],
    allTags: [...quantTags, ...wikiTags.map((w) => ({ id: `wiki:${w.rawCategory}`, label: w.zhTag, source: 'wiki' as const }))],
  };
}

describe('De-confounded Personal Skill Diagnosis Engine', () => {
  it('identifies TAP strength and SLIDE weakness cleanly using constant-controlled residuals', () => {
    const charts: EnrichedChart[] = [];
    const scores: PlayerScore[] = [];

    // 10 high-TAP 14.0 charts with strong SSS+ scores (1,008,800)
    for (let i = 1; i <= 10; i++) {
      charts.push(makeDiagChart({ id: i, constant: 14.0, tapRatio: 0.62, slideRatio: 0.08, designer: 'TapGod' }));
      scores.push({ id: i, song_name: `Song ${i}`, level: '14', level_index: 3, score: 1008800 });
    }
    // 10 balanced 14.0 charts at normal SSS (1,007,200)
    for (let i = 11; i <= 20; i++) {
      charts.push(makeDiagChart({ id: i, constant: 14.0, tapRatio: 0.46, slideRatio: 0.16, designer: 'NormalD' }));
      scores.push({ id: i, song_name: `Song ${i}`, level: '14', level_index: 3, score: 1007200 });
    }
    // 10 high-SLIDE 14.0 charts with weak SS scores (1,001,000) + wikiTag
    for (let i = 21; i <= 30; i++) {
      charts.push(
        makeDiagChart({
          id: i,
          constant: 14.0,
          tapRatio: 0.36,
          slideRatio: 0.30,
          designer: 'SlideDemon',
          wikiTag: 'Tap-Slide大划',
        })
      );
      scores.push({ id: i, song_name: `Song ${i}`, level: '14', level_index: 3, score: 1001000 });
    }
    // Unplayed SLIDE practice charts at 13.4 ~ 13.9
    for (let i = 31; i <= 35; i++) {
      charts.push(
        makeDiagChart({
          id: i,
          constant: 13.4 + (i - 31) * 0.1,
          tapRatio: 0.38,
          slideRatio: 0.28,
          wikiTag: 'Tap-Slide大划',
        })
      );
    }

    const chartMap = new Map(charts.map((c) => [c.chartKey, c]));
    const bests = computeBestsBreakdown(scores, chartMap, 24000);
    const diag = analyzePlayerSkill(charts, scores, bests);

    const tapDim = diag.radar.find((r) => r.id === 'tap')!;
    const slideDim = diag.radar.find((r) => r.id === 'slide')!;

    expect(tapDim.score).toBeGreaterThan(60);
    expect(slideDim.score).toBeLessThan(40);
    expect(diag.topDesigners[0]?.name).toBe('TapGod');
    expect(diag.weakDesigners[0]?.name).toBe('SlideDemon');
    expect(diag.tagPerformance.find((t) => t.tag === 'Tap-Slide大划')?.verdict).toBe('weakness');
    expect(diag.prescriptions.length).toBeGreaterThanOrEqual(2);
    // Weakness prescription should include graduated practice charts
    const slideRx = diag.prescriptions.find((p) => p.title.includes('滑键') || p.title.includes('大划') || p.title.includes('SLIDE'));
    expect(slideRx).toBeDefined();
    expect(slideRx!.practiceCharts.length).toBeGreaterThan(0);
  });
});
