import { describe, it, expect } from 'vitest';
import { enrichCatalog, mapWikiCategoryToZh } from '../shared/features.js';
import type { ChunirecChartStat, LxnsCatalog, WikiTagEntry } from '../shared/types.js';

describe('Dual-Layer Chart Features & Bayesian Ease Engine', () => {
  it('maps Japanese WIKIWIKI tendency categories to Chinese labels and groups', () => {
    expect(mapWikiCategoryToZh('4鍵')).toEqual({ zhTag: '4键指押', groupId: 'keyboard' });
    expect(mapWikiCategoryToZh('タプスラ')).toEqual({ zhTag: '点划大滑', groupId: 'tap-slide' });
    expect(mapWikiCategoryToZh('ホールド＆スライド')).toEqual({ zhTag: 'HOLD&SLIDE', groupId: 'tap-slide' });
    expect(mapWikiCategoryToZh('布配置')).toEqual({ zhTag: '布配置', groupId: 'stamina' });
    expect(mapWikiCategoryToZh('インペリ配置')).toEqual({ zhTag: 'air键盘混打', groupId: 'reading-tech' });
    expect(mapWikiCategoryToZh('敷譜面')).toEqual({ zhTag: '敷铺面', groupId: 'reading-tech' });
    expect(mapWikiCategoryToZh('AIR読み替え')).toEqual({ zhTag: 'air换手', groupId: 'reading-tech' });
    expect(mapWikiCategoryToZh('微ズレ')).toEqual({ zhTag: 'zure', groupId: 'rhythm-soflan' });
    expect(mapWikiCategoryToZh('総合力（実力がついてきたら挑戦！）')).toEqual({ zhTag: '综合底力', groupId: 'stamina' });
    expect(mapWikiCategoryToZh('物量')).toEqual({ zhTag: '体力物量', groupId: 'stamina' });
    expect(mapWikiCategoryToZh('巻き込み回避')).toEqual({ zhTag: '防蹭', groupId: 'reading-tech' });
    expect(mapWikiCategoryToZh('ソフラン')).toEqual({ zhTag: '变速', groupId: 'rhythm-soflan' });
  });

  it('ranks higher SSS-rate charts as farm gems within the same constant cohort and shrinks tiny samples', () => {
    const catalog: LxnsCatalog = {
      syncedAt: '2026-12-13T00:00:00Z',
      versions: [{ id: 19, title: 'CHUNITHM X-VERSE', version: 24000 }],
      genres: [{ id: 5, genre: '原创' }],
      aliases: { 1: ['水曲一号'] },
      songs: [
        makeSong(1, 'Easy Farm Song', 180, 14.2, { total: 1400, tap: 850, hold: 150, slide: 150, air: 150, flick: 100 }),
        makeSong(2, 'Normal Song', 175, 14.2, { total: 1500, tap: 650, hold: 200, slide: 350, air: 200, flick: 100 }),
        makeSong(3, 'Hard Trap Song', 215, 14.2, { total: 2200, tap: 900, hold: 200, slide: 550, air: 350, flick: 200 }),
        makeSong(4, 'Tiny Sample Song', 170, 14.2, { total: 1450, tap: 600, hold: 250, slide: 300, air: 200, flick: 100 }),
      ],
    };

    const stats: ChunirecChartStat[] = [
      // Farm gem: 60% SSS
      { title: 'Easy Farm Song', difficulty: 'MAS', level: '14', constant: 14.2, players: 5000, max: 150, sssPlus: 1400, sss: 3000, ssPlus: 3900, ss: 4600, s: 4950, aj: 1300, fc: 2200 },
      // Standard: 30% SSS
      { title: 'Normal Song', difficulty: 'MAS', level: '14', constant: 14.2, players: 5000, max: 50, sssPlus: 600, sss: 1500, ssPlus: 2600, ss: 3800, s: 4800, aj: 600, fc: 1200 },
      // Hard trap: 10% SSS
      { title: 'Hard Trap Song', difficulty: 'MAS', level: '14', constant: 14.2, players: 5000, max: 5, sssPlus: 150, sss: 500, ssPlus: 1400, ss: 3200, s: 4500, aj: 80, fc: 300 },
      // Tiny sample (10 players, 8 SSS = 80% raw, should shrink heavily below Easy Farm Song's 60% with 5000 players)
      { title: 'Tiny Sample Song', difficulty: 'MAS', level: '14', constant: 14.2, players: 10, max: 0, sssPlus: 4, sss: 8, ssPlus: 9, ss: 10, s: 10, aj: 2, fc: 5 },
    ];

    const wikiTags: WikiTagEntry[] = [
      { title: 'Hard Trap Song', level: '14', difficulty: 'MAS', rawCategory: '物量', zhTag: '体力物量', groupId: 'stamina', comment: '高速体力曲' },
    ];

    const customTags = { '1:3': ['个人顺手'] };
    const { charts, chartMap } = enrichCatalog(catalog, stats, wikiTags, customTags, 24000);

    expect(charts).toHaveLength(4);
    const farm = chartMap.get('1:3')!;
    const trap = chartMap.get('3:3')!;
    const tiny = chartMap.get('4:3')!;

    expect(farm.ease).not.toBeNull();
    expect(trap.ease).not.toBeNull();
    expect(farm.ease!.easePercentiles.SSS).toBeGreaterThan(trap.ease!.easePercentiles.SSS);
    expect(farm.ease!.smoothedRates.SSS).toBeGreaterThan(tiny.ease!.smoothedRates.SSS);
    expect(farm.ease!.easeVerdict).toBe('farm');
    expect(trap.ease!.easeVerdict).toBe('trap');

    // Layer 1 quant tags & Layer 2 wiki/custom tags
    expect(farm.allTags.some((t) => t.source === 'custom' && t.label === '个人顺手')).toBe(true);
    expect(farm.quantTags.some((t) => t.id === 'q-tap')).toBe(true);
    expect(trap.quantTags.some((t) => t.id === 'q-high-bpm')).toBe(true);
    expect(trap.quantTags.some((t) => t.id === 'q-stamina')).toBe(true);
    expect(trap.allTags.some((t) => t.source === 'wiki' && t.label === '体力物量')).toBe(true);
  });
});

function makeSong(
  id: number,
  title: string,
  bpm: number,
  constant: number,
  notes: { total: number; tap: number; hold: number; slide: number; air: number; flick: number }
) {
  return {
    id,
    title,
    artist: 'Tester',
    genre: '原创',
    bpm,
    version: 24000,
    release_date: '2025-10-01',
    difficulties: [
      {
        difficulty: 3 as const,
        level: '14',
        level_value: constant,
        note_designer: 'Designer',
        version: 24000,
        release_date: '2025-10-01',
        notes,
      },
    ],
  };
}
