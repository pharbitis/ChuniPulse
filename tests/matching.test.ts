import { describe, it, expect } from 'vitest';
import {
  normalizeTitle,
  isChartReleasedCN,
  matchChunirecStat,
  matchWikiTagsForChart,
  matchesSearchQuery,
} from '../shared/matching.js';
import type { ChunirecChartStat, WikiTagEntry } from '../shared/types.js';

describe('Cross-source Title Normalization & Matching', () => {
  it('normalizes fullwidth, tildes, smart quotes, spaces, and case consistently', () => {
    expect(normalizeTitle('Ｃａｌｉｂｕｒｎｅ　～Story of the Legendary sword～')).toBe(
      normalizeTitle('Caliburne ~Story of the Legendary sword~')
    );
    expect(normalizeTitle('World’s End')).toBe(normalizeTitle("World's End"));
    expect(normalizeTitle('B.B.K.K.B.K.K.')).toBe('bbkkbkk');
    expect(normalizeTitle('初音ミクの消失')).toBe('初音ミクの消失');
  });

  it('determines CN release status accurately from release_date', () => {
    const now = new Date('2026-12-13T12:00:00Z');
    expect(isChartReleasedCN('2025-08-01', now)).toBe(true);
    expect(isChartReleasedCN('2026-12-13', now)).toBe(true);
    expect(isChartReleasedCN('2027-01-20', now)).toBe(false);
    expect(isChartReleasedCN(null, now)).toBe(false);
    expect(isChartReleasedCN(undefined, now)).toBe(false);
  });

  it('matches chunirec stat by normalized title and difficulty code', () => {
    const stats: ChunirecChartStat[] = [
      {
        title: 'Caliburne ～Story of the Legendary sword～',
        difficulty: 'MAS',
        level: '14',
        constant: 14.3,
        players: 12000,
        max: 120,
        sssPlus: 2400,
        sss: 5000,
        ssPlus: 7200,
        ss: 9500,
        s: 11500,
        aj: 1500,
        fc: 4000,
      },
      {
        title: 'Caliburne ～Story of the Legendary sword～',
        difficulty: 'ULT',
        level: '14+',
        constant: 14.9,
        players: 8000,
        max: 40,
        sssPlus: 800,
        sss: 2100,
        ssPlus: 3800,
        ss: 5500,
        s: 7400,
        aj: 400,
        fc: 1200,
      },
    ];

    const index = new Map<string, ChunirecChartStat>();
    for (const st of stats) {
      index.set(`${normalizeTitle(st.title)}::${st.difficulty}`, st);
    }

    const mas = matchChunirecStat('Caliburne ~Story of the Legendary sword~', 'MAS', index);
    expect(mas?.constant).toBe(14.3);
    const ult = matchChunirecStat('Caliburne ~Story of the Legendary sword~', 'ULT', index);
    expect(ult?.constant).toBe(14.9);
    expect(matchChunirecStat('Caliburne ~Story of the Legendary sword~', 'EXP', index)).toBeNull();
  });

  it('matches WIKIWIKI tendency entries respecting difficulty/level disambiguation', () => {
    const entries: WikiTagEntry[] = [
      {
        title: 'World Vanquisher',
        level: '13',
        difficulty: 'EXP',
        rawCategory: '4鍵',
        zhTag: '4键指押',
        groupId: 'keyboard',
      },
      {
        title: 'World Vanquisher',
        level: '15',
        difficulty: 'MAS',
        rawCategory: '物量',
        zhTag: '物量体力',
        groupId: 'stamina',
      },
      {
        title: 'Alcyone',
        level: '12',
        rawCategory: '4鍵',
        zhTag: '4键指押',
        groupId: 'keyboard',
      },
    ];

    const expMatches = matchWikiTagsForChart('World Vanquisher', 'EXP', '13', entries);
    expect(expMatches).toHaveLength(1);
    expect(expMatches[0].zhTag).toBe('4键指押');

    const masMatches = matchWikiTagsForChart('World Vanquisher', 'MAS', '15', entries);
    expect(masMatches).toHaveLength(1);
    expect(masMatches[0].zhTag).toBe('物量体力');

    const inferredMas = matchWikiTagsForChart('Alcyone', 'MAS', '12', entries);
    expect(inferredMas).toHaveLength(1);
    expect(inferredMas[0].zhTag).toBe('4键指押');
  });

  it('supports searching by song title, artist, designer, or Chinese alias', () => {
    expect(
      matchesSearchQuery('消逝', {
        title: '初音ミクの消失',
        artist: 'cosMo@暴走P',
        noteDesigner: 'Jack',
        aliases: ['初音未来的消失', '暴走消失'],
      })
    ).toBe(false);
    expect(
      matchesSearchQuery('消失', {
        title: '初音ミクの消失',
        artist: 'cosMo@暴走P',
        noteDesigner: 'Jack',
        aliases: ['初音未来的消失', '暴走消失'],
      })
    ).toBe(true);
    expect(
      matchesSearchQuery('暴走消失', {
        title: '初音ミクの消失',
        artist: 'cosMo@暴走P',
        noteDesigner: 'Jack',
        aliases: ['初音未来的消失', '暴走消失'],
      })
    ).toBe(true);
  });
});
