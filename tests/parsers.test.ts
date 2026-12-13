import { describe, it, expect } from 'vitest';
import { parseChunirecRecordsHtml } from '../server/parsers/chunirecParser.js';
import { parseWikiwikiTendencyHtml } from '../server/parsers/wikiwikiParser.js';

describe('External HTML Parsers', () => {
  it('parses chunirec record stats table rows accurately', () => {
    const sampleHtml = `
      <table>
        <thead><tr><th>Song title</th></tr></thead>
        <tbody>
          <tr>
            <td><a href="https://db.chunirec.net/music/6a88218b1a936bd3" class="text-dark">B.B.K.K.B.K.K.</a></td>
            <td class="MAS">MAS</td>
            <td>12+</td>
            <td class="unknown-const"><span>12.5</span></td>
            <td>19525</td>
            <td data-val="913"></td>
            <td data-val="6425"></td>
            <td data-val="8928"></td>
            <td data-val="11223"></td>
            <td data-val="14407"></td>
            <td data-val="18532"></td>
            <td data-val="5593"></td>
            <td data-val="8586"></td>
            <td>VARIETY</td>
            <td>n</td>
            <td>BBKKBKK</td>
          </tr>
          <tr>
            <td><a href="https://db.chunirec.net/music/abc123">初音ミクの消失 &amp; Test</a></td>
            <td class="ULT">ULT</td>
            <td>15</td>
            <td><span>15.1</span></td>
            <td>1200</td>
            <td data-val="5"></td>
            <td data-val="120"></td>
            <td data-val="340"></td>
            <td data-val="580"></td>
            <td data-val="820"></td>
            <td data-val="1100"></td>
            <td data-val="90"></td>
            <td data-val="250"></td>
            <td>niconico</td>
            <td>a</td>
            <td>TEST</td>
          </tr>
        </tbody>
      </table>
    `;

    const rows = parseChunirecRecordsHtml(sampleHtml);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      title: 'B.B.K.K.B.K.K.',
      difficulty: 'MAS',
      level: '12+',
      constant: 12.5,
      players: 19525,
      max: 913,
      sssPlus: 6425,
      sss: 8928,
      ssPlus: 11223,
      ss: 14407,
      s: 18532,
      aj: 5593,
      fc: 8586,
      genre: 'VARIETY',
      dbUrl: 'https://db.chunirec.net/music/6a88218b1a936bd3',
    });
    expect(rows[1].title).toBe('初音ミクの消失 & Test');
    expect(rows[1].difficulty).toBe('ULT');
    expect(rows[1].constant).toBe(15.1);
  });

  it('parses WIKIWIKI tendency headings and practice song tables including explicit difficulties', () => {
    const sampleWikiHtml = `
      <h3 id="h3_1">4鍵 <a class="anchor">†</a></h3>
      <p>両手で2本ずつ指を用いる鍵盤配置のこと。</p>
      <table>
        <thead><tr><th>指標</th><th>曲名</th><th>Lv</th><th>解説・備考</th></tr></thead>
        <tbody>
          <tr>
            <td rowspan="2">初級</td>
            <td><a href="/chunithmwiki/Alcyone">Alcyone</a></td>
            <td>12</td>
            <td>4鍵の基本総合譜面。</td>
          </tr>
          <tr>
            <td><a href="/chunithmwiki/World%20Vanquisher">World Vanquisher</a> (EXP)</td>
            <td>13</td>
            <td>指押しの基礎練習に最適。</td>
          </tr>
        </tbody>
      </table>
      <h3 id="h3_2">タプスラ</h3>
      <table>
        <tbody>
          <tr>
            <td>上級</td>
            <td><a href="/chunithmwiki/Caliburne">Caliburne ～Story of the Legendary sword～</a> [ULT]</td>
            <td>14+</td>
            <td>高速タプスラ配置。</td>
          </tr>
        </tbody>
      </table>
    `;

    const entries = parseWikiwikiTendencyHtml(sampleWikiHtml);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      title: 'Alcyone',
      level: '12',
      rawCategory: '4鍵',
      zhTag: '4键指押',
      groupId: 'keyboard',
      tier: '初級',
    });
    expect(entries[1]).toMatchObject({
      title: 'World Vanquisher',
      difficulty: 'EXP',
      level: '13',
      tier: '初級',
    });
    expect(entries[2]).toMatchObject({
      title: 'Caliburne ～Story of the Legendary sword～',
      difficulty: 'ULT',
      level: '14+',
      rawCategory: 'タプスラ',
      zhTag: 'Tap-Slide大划',
      groupId: 'tap-slide',
    });
  });
});
