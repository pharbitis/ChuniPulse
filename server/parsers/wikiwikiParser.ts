import { mapWikiCategoryToZh } from '../../shared/features.js';
import type { DifficultyCode, WikiTagEntry } from '../../shared/types.js';
import { decodeHtmlEntities } from './chunirecParser.js';

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanHeading(raw: string): string {
  return stripTags(raw)
    .replace(/[†¶#]+$/g, '')
    .trim();
}

function parseTitleAndDiff(rawCell: string): { title: string; difficulty?: DifficultyCode } {
  const fullText = stripTags(rawCell);
  let difficulty: DifficultyCode | undefined;

  // Detect explicit difficulty markers like (EXP), [ULT], 【赤】, (赤), (黒), (MAS)
  const diffPattern = /[\(\[（【]\s*(BAS|ADV|EXP|MAS|ULT|EXPERT|MASTER|ULTIMA|赤|紫|黒)\s*[\)\]）】]/i;
  const diffMatch = fullText.match(diffPattern);
  if (diffMatch) {
    const token = diffMatch[1].toUpperCase();
    if (token === 'EXP' || token === 'EXPERT' || token === '赤') difficulty = 'EXP';
    else if (token === 'MAS' || token === 'MASTER' || token === '紫') difficulty = 'MAS';
    else if (token === 'ULT' || token === 'ULTIMA' || token === '黒') difficulty = 'ULT';
    else if (token === 'ADV') difficulty = 'ADV';
    else if (token === 'BAS') difficulty = 'BAS';
  }

  // Prefer the first <a> link text as song title if present (avoids trailing notes)
  const linkMatch = rawCell.match(/<a[^>]*>([\s\S]*?)<\/a>/i);
  let title = linkMatch ? stripTags(linkMatch[1]) : fullText;
  title = title.replace(diffPattern, '').trim();

  return { title, difficulty };
}

/**
 * Parses HTML from https://wikiwiki.jp/chunithmwiki/譜面傾向別おすすめ練習曲
 * extracting all 33 tendency categories and their curated practice songs.
 */
export function parseWikiwikiTendencyHtml(html: string): WikiTagEntry[] {
  const entries: WikiTagEntry[] = [];

  // Split document by <h3> section headings
  const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  const sections: Array<{ rawCategory: string; startIdx: number; endIdx: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = h3Regex.exec(html)) !== null) {
    const headingText = cleanHeading(match[1]);
    if (!headingText) continue;
    if (sections.length > 0) {
      sections[sections.length - 1].endIdx = match.index;
    }
    sections.push({
      rawCategory: headingText,
      startIdx: match.index + match[0].length,
      endIdx: html.length,
    });
  }

  for (const sec of sections) {
    // Ignore non-tendency meta headings like comments/footer
    if (/コメント|編集|メニュー|目次/.test(sec.rawCategory)) continue;

    const { zhTag, groupId } = mapWikiCategoryToZh(sec.rawCategory);
    const body = html.slice(sec.startIdx, sec.endIdx);
    const tableMatches = body.match(/<table[\s\S]*?<\/table>/gi);
    if (!tableMatches) continue;

    for (const tableHtml of tableMatches) {
      const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
      let trMatch: RegExpExecArray | null;
      let currentTier = '';
      let tierRowspanRemaining = 0;

      while ((trMatch = trRegex.exec(tableHtml)) !== null) {
        const rowHtml = trMatch[1];
        // Skip header rows
        if (/<th[\s>]/i.test(rowHtml)) continue;

        const cells: Array<{ html: string; rowspan: number }> = [];
        const tdRegex = /<td([^>]*)>([\s\S]*?)<\/td>/gi;
        let tdMatch: RegExpExecArray | null;
        while ((tdMatch = tdRegex.exec(rowHtml)) !== null) {
          const attrs = tdMatch[1];
          const rsMatch = attrs.match(/rowspan="?(\d+)"?/i);
          cells.push({
            html: tdMatch[2],
            rowspan: rsMatch ? Number(rsMatch[1]) : 1,
          });
        }

        if (cells.length < 2) continue;

        let titleCellHtml = '';
        let levelCellHtml = '';
        let commentCellHtml = '';

        // Standard WIKIWIKI columns: [指標(tier), 曲名(title), Lv(level), 解説(comment)]
        // When tier cell has rowspan > 1, subsequent rows omit column 0.
        if (tierRowspanRemaining > 0) {
          tierRowspanRemaining--;
          titleCellHtml = cells[0]?.html ?? '';
          levelCellHtml = cells[1]?.html ?? '';
          commentCellHtml = cells[2]?.html ?? '';
        } else if (cells.length >= 4) {
          currentTier = stripTags(cells[0].html);
          tierRowspanRemaining = Math.max(0, cells[0].rowspan - 1);
          titleCellHtml = cells[1].html;
          levelCellHtml = cells[2].html;
          commentCellHtml = cells[3].html;
        } else if (cells.length === 3) {
          // Could be [tier, title, lv] or [title, lv, comment]
          const c1Text = stripTags(cells[1].html);
          const c2Text = stripTags(cells[2].html);
          if (/^\d+\+?$/.test(c1Text)) {
            titleCellHtml = cells[0].html;
            levelCellHtml = cells[1].html;
            commentCellHtml = cells[2].html;
          } else if (/^\d+\+?$/.test(c2Text)) {
            currentTier = stripTags(cells[0].html);
            tierRowspanRemaining = Math.max(0, cells[0].rowspan - 1);
            titleCellHtml = cells[1].html;
            levelCellHtml = cells[2].html;
          } else {
            continue;
          }
        } else {
          continue;
        }

        const level = stripTags(levelCellHtml);
        if (!/^\d{1,2}\+?$/.test(level)) continue;

        const { title, difficulty } = parseTitleAndDiff(titleCellHtml);
        if (!title || title.length > 120) continue;

        const comment = stripTags(commentCellHtml).slice(0, 220);

        entries.push({
          title,
          level,
          difficulty,
          rawCategory: sec.rawCategory,
          zhTag,
          groupId,
          tier: currentTier || undefined,
          comment: comment || undefined,
        });
      }
    }
  }

  return entries;
}
