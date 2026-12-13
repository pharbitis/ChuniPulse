import { enrichCatalog } from '../shared/features.js';
import {
  saveChunirecCache,
  saveSongsCache,
  saveWikiCache,
} from '../server/services/cacheStore.js';
import {
  fetchChunirecStatsLive,
  fetchLxnsCatalog,
  fetchWikiwikiTagsLive,
} from '../server/services/lxnsClient.js';

async function main() {
  console.log('1/3 Fetching LXNS CHUNITHM song catalog + notes + aliases...');
  const catalog = await fetchLxnsCatalog();
  await saveSongsCache(catalog);
  console.log(`    Saved ${catalog.songs.length} songs, ${Object.keys(catalog.aliases).length} alias entries.`);

  console.log('2/3 Fetching chunirec JP record stats (EXP / MAS / ULT)...');
  const chunirec = await fetchChunirecStatsLive();
  await saveChunirecCache(chunirec);
  console.log(`    Saved ${chunirec.stats.length} chunirec chart stats.`);

  console.log('3/3 Fetching CHUNITHM WIKIWIKI 33-category chart tendency tags...');
  const wikiwiki = await fetchWikiwikiTagsLive();
  await saveWikiCache(wikiwiki);
  console.log(`    Saved ${wikiwiki.entries.length} WIKIWIKI tendency entries.`);

  // Verify live cross-source match rate
  const { charts } = enrichCatalog(catalog, chunirec.stats, wikiwiki.entries, {}, 24000);
  const highDiffCharts = charts.filter((c) => c.difficulty >= 2);
  const matchedChunirec = highDiffCharts.filter((c) => c.chunirec !== null).length;
  const matchedWiki = highDiffCharts.filter((c) => c.wikiTags.length > 0).length;
  const cnReleased = highDiffCharts.filter((c) => c.isReleasedCN).length;
  const newPool = highDiffCharts.filter((c) => c.isNewPool && c.isReleasedCN).length;

  console.log('\n=== Cross-Source Enrichment Report (EXP/MAS/ULT) ===');
  console.log(`Total EXP/MAS/ULT charts: ${highDiffCharts.length}`);
  console.log(`CN released charts:       ${cnReleased}`);
  console.log(`X-VERSE New 20 pool (CN): ${newPool}`);
  console.log(`Matched chunirec stats:   ${matchedChunirec} (${((matchedChunirec / highDiffCharts.length) * 100).toFixed(1)}%)`);
  console.log(`Matched WIKIWIKI tags:    ${matchedWiki} charts`);
}

main().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
