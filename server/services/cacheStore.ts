import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ChunirecCache,
  HistorySnapshot,
  LxnsCatalog,
  SavedConfig,
  WikiTagsCache,
} from '../../shared/types.js';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
const SNAPSHOTS_DIR = path.join(DATA_DIR, 'snapshots');

const PATHS = {
  songs: path.join(DATA_DIR, 'lxns-songs-cache.json'),
  chunirec: path.join(DATA_DIR, 'chunirec-cache.json'),
  wikiwiki: path.join(DATA_DIR, 'wikiwiki-tags-cache.json'),
  customTags: path.join(DATA_DIR, 'custom-tags.json'),
  config: path.join(DATA_DIR, 'config.json'),
  history: path.join(SNAPSHOTS_DIR, 'history.json'),
};

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(SNAPSHOTS_DIR, { recursive: true });
}

async function readJsonSafe<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await ensureDirs();
  const tmpPath = `${filePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tmpPath, filePath);
}

export async function loadSongsCache(): Promise<LxnsCatalog | null> {
  return readJsonSafe<LxnsCatalog>(PATHS.songs);
}

export async function saveSongsCache(catalog: LxnsCatalog): Promise<void> {
  await writeJsonAtomic(PATHS.songs, catalog);
}

export async function loadChunirecCache(): Promise<ChunirecCache | null> {
  return readJsonSafe<ChunirecCache>(PATHS.chunirec);
}

export async function saveChunirecCache(cache: ChunirecCache): Promise<void> {
  await writeJsonAtomic(PATHS.chunirec, cache);
}

export async function loadWikiCache(): Promise<WikiTagsCache | null> {
  return readJsonSafe<WikiTagsCache>(PATHS.wikiwiki);
}

export async function saveWikiCache(cache: WikiTagsCache): Promise<void> {
  await writeJsonAtomic(PATHS.wikiwiki, cache);
}

export async function loadCustomTags(): Promise<Record<string, string[]>> {
  return (await readJsonSafe<Record<string, string[]>>(PATHS.customTags)) ?? {};
}

export async function saveCustomTags(tags: Record<string, string[]>): Promise<void> {
  await writeJsonAtomic(PATHS.customTags, tags);
}

export async function loadSavedConfig(): Promise<SavedConfig> {
  return (await readJsonSafe<SavedConfig>(PATHS.config)) ?? {};
}

export async function saveConfig(config: SavedConfig): Promise<void> {
  await writeJsonAtomic(PATHS.config, config);
}

export async function loadHistorySnapshots(): Promise<HistorySnapshot[]> {
  return (await readJsonSafe<HistorySnapshot[]>(PATHS.history)) ?? [];
}

export async function appendHistorySnapshot(snapshot: HistorySnapshot): Promise<HistorySnapshot[]> {
  const existing = await loadHistorySnapshots();
  const next = [...existing, snapshot].slice(-60); // keep most recent 60 snapshots
  await writeJsonAtomic(PATHS.history, next);
  return next;
}

export async function deleteHistorySnapshot(id: string): Promise<HistorySnapshot[]> {
  const existing = await loadHistorySnapshots();
  const next = existing.filter((s) => s.id !== id);
  await writeJsonAtomic(PATHS.history, next);
  return next;
}
