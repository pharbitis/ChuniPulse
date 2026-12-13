import type { ChunirecChartStat, DifficultyCode } from '../../shared/types.js';

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, '')).trim();
}

function extractTdNumber(tdHtml: string): number {
  const dataValMatch = tdHtml.match(/data-val="(\d+)"/);
  if (dataValMatch) return Number(dataValMatch[1]);
  const cleaned = stripTags(tdHtml).replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

const VALID_DIFFS = new Set<DifficultyCode>(['BAS', 'ADV', 'EXP', 'MAS', 'ULT', 'WE']);

/**
 * Parses HTML from https://chunirec.net/stat/records/{exp,mas,ult} into typed chart stats.
 */
export function parseChunirecRecordsHtml(html: string): ChunirecChartStat[] {
  const tbodyMatch = html.match(/<tbody[\s\S]*?<\/tbody>/i);
  const body = tbodyMatch ? tbodyMatch[0] : html;
  const rows: ChunirecChartStat[] = [];

  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(body)) !== null) {
    const trContent = trMatch[1];
    const tds: string[] = [];
    const tdRegex = /<td[^>]*>[\s\S]*?<\/td>/gi;
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(trContent)) !== null) {
      tds.push(tdMatch[0]);
    }

    if (tds.length < 13) continue;

    const dbUrlMatch = tds[0].match(/href="(https:\/\/db\.chunirec\.net\/music\/[^"]+)"/i);
    const title = stripTags(tds[0]);
    const diffRaw = stripTags(tds[1]).toUpperCase() as DifficultyCode;
    if (!title || !VALID_DIFFS.has(diffRaw)) continue;

    const level = stripTags(tds[2]);
    const constStr = stripTags(tds[3]);
    const constant = Number(constStr);
    const players = extractTdNumber(tds[4]);

    if (!Number.isFinite(constant) || players < 0) continue;

    rows.push({
      title,
      difficulty: diffRaw,
      level,
      constant,
      players,
      max: extractTdNumber(tds[5]),
      sssPlus: extractTdNumber(tds[6]),
      sss: extractTdNumber(tds[7]),
      ssPlus: extractTdNumber(tds[8]),
      ss: extractTdNumber(tds[9]),
      s: extractTdNumber(tds[10]),
      aj: extractTdNumber(tds[11]),
      fc: extractTdNumber(tds[12]),
      genre: tds[13] ? stripTags(tds[13]) : undefined,
      dbUrl: dbUrlMatch ? dbUrlMatch[1] : undefined,
    });
  }

  return rows;
}
