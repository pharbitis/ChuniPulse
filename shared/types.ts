export type DifficultyIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type DifficultyCode = 'BAS' | 'ADV' | 'EXP' | 'MAS' | 'ULT' | 'WE';

export type TargetRank = 'SS' | 'SS+' | 'SSS' | 'SSS+';

export type RankLabel =
  | 'SSS+'
  | 'SSS'
  | 'SS+'
  | 'SS'
  | 'S+'
  | 'S'
  | 'AAA'
  | 'AA'
  | 'A'
  | 'BBB'
  | 'BB'
  | 'B'
  | 'C'
  | 'D';

export interface NoteCounts {
  total: number;
  tap: number;
  hold: number;
  slide: number;
  air: number;
  flick: number;
}

export interface SongDifficulty {
  difficulty: DifficultyIndex;
  level: string;
  level_value: number;
  note_designer: string;
  version: number;
  release_date?: string | null;
  notes?: NoteCounts | null;
}

export interface LxnsSong {
  id: number;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  version: number;
  release_date?: string | null;
  difficulties: SongDifficulty[];
}

export interface LxnsVersion {
  id: number;
  title: string;
  version: number;
}

export interface LxnsGenre {
  id: number;
  genre: string;
}

export interface LxnsAlias {
  song_id: number;
  aliases: string[];
}

export interface LxnsCatalog {
  songs: LxnsSong[];
  versions: LxnsVersion[];
  genres: LxnsGenre[];
  aliases: Record<number, string[]>;
  syncedAt: string;
}

export interface PlayerProfile {
  name: string;
  level: number;
  rating: number;
  rating_possession?: string;
  friend_code?: number;
  over_power?: number;
  over_power_progress?: number;
  total_play_count?: number;
  upload_time?: string;
  source: 'personal' | 'dev' | 'demo';
}

export interface PlayerScore {
  id: number;
  song_name: string;
  level: string;
  level_index: DifficultyIndex;
  score: number;
  rating?: number;
  over_power?: number;
  clear?: string | null;
  full_combo?: string | null;
  full_chain?: string | null;
  rank?: string | null;
  play_time?: string | null;
  upload_time?: string | null;
  last_played_time?: string | null;
}

export interface ChunirecChartStat {
  title: string;
  difficulty: DifficultyCode;
  level: string;
  constant: number;
  players: number;
  max: number;
  sssPlus: number;
  sss: number;
  ssPlus: number;
  ss: number;
  s: number;
  aj: number;
  fc: number;
  genre?: string;
  dbUrl?: string;
}

export interface ChunirecCache {
  syncedAt: string;
  sourceNote: string;
  stats: ChunirecChartStat[];
}

export type TendencyGroupId =
  | 'keyboard'
  | 'tap-slide'
  | 'stamina'
  | 'trill-stair'
  | 'jack'
  | 'reading-tech'
  | 'rhythm-soflan'
  | 'flick-scratch';

export interface WikiTagEntry {
  title: string;
  level: string;
  difficulty?: DifficultyCode;
  rawCategory: string;
  zhTag: string;
  groupId: TendencyGroupId;
  tier?: string;
  comment?: string;
}

export interface WikiTagsCache {
  syncedAt: string;
  entries: WikiTagEntry[];
}

export type QuantitativeTagId =
  | 'q-tap'
  | 'q-slide'
  | 'q-air'
  | 'q-flick'
  | 'q-stamina'
  | 'q-high-bpm'
  | 'q-trap-miss'
  | 'q-precision-cliff';

export interface ChartTagBadge {
  id: string;
  label: string;
  source: 'quant' | 'wiki' | 'custom';
  groupId?: TendencyGroupId;
  detail?: string;
}

export interface NoteCompositionRatios {
  tapRatio: number;
  holdRatio: number;
  slideRatio: number;
  airRatio: number;
  flickRatio: number;
}

export interface ChartEaseMetrics {
  players: number;
  maxRate: number;
  sssPlusRate: number;
  sssRate: number;
  ssPlusRate: number;
  ssRate: number;
  sRate: number;
  ajRate: number;
  fcRate: number;
  smoothedRates: Record<TargetRank, number>;
  easePercentiles: Record<TargetRank, number>;
  cohortAvgRates: Record<TargetRank, number>;
  cohortSize: number;
  easeVerdict: 'farm' | 'friendly' | 'standard' | 'hard' | 'trap';
  ajToSssRatio: number;
  sssToSsRatio: number;
}

export interface EnrichedChart {
  chartKey: string; // `${songId}:${difficulty}`
  songId: number;
  title: string;
  artist: string;
  genre: string;
  bpm: number;
  aliases: string[];
  difficulty: DifficultyIndex;
  difficultyCode: DifficultyCode;
  level: string;
  constant: number;
  noteDesigner: string;
  songVersion: number;
  chartVersion: number;
  releaseDate: string | null;
  isReleasedCN: boolean;
  isNewPool: boolean;
  jacketUrl: string;
  notes: NoteCounts | null;
  noteRatios: NoteCompositionRatios | null;
  chunirec: ChunirecChartStat | null;
  ease: ChartEaseMetrics | null;
  wikiTags: WikiTagEntry[];
  quantTags: ChartTagBadge[];
  customTags: string[];
  allTags: ChartTagBadge[];
}

export interface BestSlotEntry {
  chartKey: string;
  songId: number;
  title: string;
  difficulty: DifficultyIndex;
  difficultyCode: DifficultyCode;
  level: string;
  constant: number;
  score: number;
  rank: RankLabel;
  singleRating: number;
  isNewPool: boolean;
  slotIndex: number; // 1-based rank inside B30 or N20
  inHighSlopeZone: boolean;
  isFloorRisk: boolean;
  fullCombo?: string | null;
  clear?: string | null;
  jacketUrl: string;
  easePercentileSss: number | null;
}

export interface BestsBreakdown {
  currentVersion: number;
  totalRating: number;
  exactAverage: number;
  b30: BestSlotEntry[];
  n20: BestSlotEntry[];
  b30Average: number;
  n20Average: number;
  b30Floor: number;
  n20Floor: number;
  b30Sum: number;
  n20Sum: number;
  /** Minimum single-chart rating gain needed to increase Total Rating by +0.01 */
  singleGainForNextStep: number;
  /** Progress 0..1 towards the next +0.01 step */
  nextStepProgress: number;
  unfilledB30Slots: number;
  unfilledN20Slots: number;
}

export type RecommendationTrack = 'n20' | 'near-miss' | 'undiscovered' | 'farm-rank';

export type SortStrategy = 'smart' | 'ease' | 'gain' | 'strength' | 'weakness';

export interface RecommendationFilters {
  track: RecommendationTrack;
  targetRank: TargetRank;
  sortBy: SortStrategy;
  minConstant: number;
  maxConstant: number;
  difficulties: DifficultyCode[];
  selectedTags: string[];
  cnReleasedOnly: boolean;
  hideAlreadyAtTarget: boolean;
  searchQuery: string;
  limit?: number;
}

export interface RecommendationItem {
  chart: EnrichedChart;
  pool: 'b30' | 'n20';
  currentScore: number | null;
  currentRank: RankLabel | null;
  currentSingleRating: number;
  targetRank: TargetRank;
  targetScore: number;
  targetSingleRating: number;
  /** Net gain over current slot floor (or over current rating if already in B30/N20) */
  netSingleGain: number;
  /** Resulting total rating delta (could be 0.00 if < threshold, plus exact fraction) */
  exactTotalGain: number;
  estimatedTotalStepGain: number;
  scoreNeeded: number;
  inHighSlopeZone: boolean;
  easePercentile: number | null;
  affinityScore: number; // -1..+1 relative to player strengths
  compositeScore: number;
  reasons: string[];
}

export interface RadarDimension {
  id: 'tap' | 'slide' | 'air' | 'flick' | 'stamina' | 'bpm';
  label: string;
  shortLabel: string;
  score: number; // 0..100, 50 = player baseline
  residual: number; // raw avg rating residual
  sampleCount: number;
  description: string;
}

export interface TagPerformance {
  tag: string;
  source: 'wiki' | 'quant' | 'custom';
  avgResidual: number;
  avgScore: number;
  sampleCount: number;
  verdict: 'strength' | 'neutral' | 'weakness';
}

export interface ConstantBucketStat {
  constantLabel: string;
  minConstant: number;
  maxConstant: number;
  count: number;
  avgScore: number;
  maxScore: number;
  sssRate: number;
  ssPlusRate: number;
  avgSingleRating: number;
  inBestsCount: number;
}

export interface EntityAffinity {
  name: string;
  sampleCount: number;
  avgResidual: number;
  avgScore: number;
  bestTitle: string;
}

export interface CoachingPrescription {
  id: string;
  priority: 'high' | 'medium' | 'info';
  category: string;
  title: string;
  summary: string;
  evidence: string;
  practiceCharts: Array<{
    chart: EnrichedChart;
    currentScore: number | null;
    reason: string;
  }>;
}

export interface SkillDiagnosis {
  analyzedScoreCount: number;
  playstyle: {
    archetype: 'precision-solid' | 'limit-pusher' | 'balanced-climber' | 'early-explorer';
    label: string;
    summary: string;
    avgSssRatioInBests: number;
    avgConstantInBests: number;
    constantSpread: number;
  };
  b30VsN20Gap: number;
  radar: RadarDimension[];
  tagPerformance: TagPerformance[];
  constantBuckets: ConstantBucketStat[];
  scatterPoints: Array<{
    chartKey: string;
    title: string;
    constant: number;
    score: number;
    singleRating: number;
    pool: 'b30' | 'n20' | 'other';
  }>;
  topDesigners: EntityAffinity[];
  weakDesigners: EntityAffinity[];
  genreAffinities: EntityAffinity[];
  prescriptions: CoachingPrescription[];
}

export interface LxnsRatingTrendPoint {
  date: string;
  rating: number;
  bests_rating: number;
  selections_rating?: number;
  recents_rating?: number | null;
  new_bests_rating?: number | null;
}

export interface HistorySnapshot {
  id: string;
  capturedAt: string;
  playerName: string;
  source: 'personal' | 'dev' | 'demo';
  totalRating: number;
  b30Average: number;
  n20Average: number;
  scoreCount: number;
  topChanges?: Array<{
    chartKey: string;
    title: string;
    difficultyCode: DifficultyCode;
    oldScore: number | null;
    newScore: number;
    ratingDelta: number;
  }>;
}

export interface SavedConfig {
  personalToken?: string;
  devToken?: string;
  friendCode?: string;
  qq?: string;
  currentVersion?: number;
}
