import { useEffect, useMemo, useState } from 'react';
import { Award, Flame, Filter, Search, Sparkles, Zap } from 'lucide-react';
import { generateRecommendations } from '@shared/recommender';
import type {
  BestsBreakdown,
  DifficultyCode,
  EnrichedChart,
  PlayerScore,
  RecommendationTrack,
  SkillDiagnosis,
  SortStrategy,
  TargetRank,
} from '@shared/types';
import { ChartCard } from './ChartCard';

interface RecommendViewProps {
  charts: EnrichedChart[];
  scores: PlayerScore[];
  bests: BestsBreakdown;
  diagnosis: SkillDiagnosis;
  defaultTargetRank: TargetRank;
  onSelectChart: (chartKey: string) => void;
}

const TARGET_RANKS: TargetRank[] = ['SS', 'SS+', 'SSS', 'SSS+'];
const DIFF_OPTIONS: DifficultyCode[] = ['EXP', 'MAS', 'ULT'];

const QUANT_FILTER_TAGS = [
  '偏键盘 / 高TAP',
  '大划 / 高SLIDE',
  '抬手 / 高AIR',
  '划键 / 高FLICK',
  '大物量体力',
  '高速BPM',
  '易断连 / 防蹭注意',
  '准度断崖 / 爆发难',
];

const WIKI_HIGHLIGHT_TAGS = [
  '4键指押',
  '5键多指',
  'Tap-Slide大划',
  '物量体力',
  '楼梯',
  '基础交互',
  '单手交互',
  '交互纵连',
  '腕押纵连',
  '擦键技巧',
  'Flick划键',
  '认识难',
  '防蹭技巧',
  '跨手/交差',
  '变速',
  '节奏难',
];

export function RecommendView({
  charts,
  scores,
  bests,
  diagnosis,
  defaultTargetRank,
  onSelectChart,
}: RecommendViewProps) {
  const [track, setTrack] = useState<RecommendationTrack>('n20');
  const [targetRank, setTargetRank] = useState<TargetRank>(defaultTargetRank);
  const [sortBy, setSortBy] = useState<SortStrategy>('smart');

  useEffect(() => {
    setTargetRank(defaultTargetRank);
  }, [defaultTargetRank]);
  const [minConstant, setMinConstant] = useState(11.5);
  const [maxConstant, setMaxConstant] = useState(15.5);
  const [difficulties, setDifficulties] = useState<DifficultyCode[]>(['EXP', 'MAS', 'ULT']);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [cnReleasedOnly, setCnReleasedOnly] = useState(true);
  const [hideAlreadyAtTarget, setHideAlreadyAtTarget] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showTagTray, setShowTagTray] = useState(false);

  const commonFilterBase = useMemo(
    () => ({
      targetRank,
      sortBy,
      minConstant,
      maxConstant,
      difficulties,
      selectedTags,
      cnReleasedOnly,
      hideAlreadyAtTarget,
      searchQuery,
    }),
    [
      targetRank,
      sortBy,
      minConstant,
      maxConstant,
      difficulties,
      selectedTags,
      cnReleasedOnly,
      hideAlreadyAtTarget,
      searchQuery,
    ]
  );

  // Live counts for each of the 4 tracks
  const trackCounts = useMemo(() => {
    const countOf = (t: RecommendationTrack) =>
      generateRecommendations(charts, scores, bests, { ...commonFilterBase, track: t, limit: 500 }, diagnosis).length;
    return {
      n20: countOf('n20'),
      'near-miss': countOf('near-miss'),
      undiscovered: countOf('undiscovered'),
      'farm-rank': countOf('farm-rank'),
    };
  }, [charts, scores, bests, commonFilterBase, diagnosis]);

  const items = useMemo(
    () =>
      generateRecommendations(
        charts,
        scores,
        bests,
        { ...commonFilterBase, track, limit: 90 },
        diagnosis
      ),
    [charts, scores, bests, commonFilterBase, track, diagnosis]
  );

  const toggleDifficulty = (d: DifficultyCode) => {
    setDifficulties((prev) => {
      if (prev.includes(d)) {
        return prev.length > 1 ? prev.filter((x) => x !== d) : prev;
      }
      return [...prev, d];
    });
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const applyComfortRange = () => {
    const bonus = targetRank === 'SSS+' ? 2.15 : targetRank === 'SSS' ? 2.0 : targetRank === 'SS+' ? 1.5 : 1.0;
    const base = Math.max(11.0, (bests.totalRating || 15.0) - bonus);
    setMinConstant(Number(Math.max(10.0, base - 0.3).toFixed(1)));
    setMaxConstant(Number(Math.min(15.6, base + 0.5).toFixed(1)));
  };

  return (
    <div>
      {/* 4 Track Selector Cards */}
      <div className="track-grid">
        <button
          type="button"
          className={`track-btn ${track === 'n20' ? 'active' : ''}`}
          style={{ '--track-accent': 'var(--chuni-cyan)' } as React.CSSProperties}
          onClick={() => setTrack('n20')}
        >
          <div className="track-btn-top">
            <span className="track-btn-title">
              <Zap size={16} style={{ color: 'var(--chuni-cyan)' }} />
              N20 极速提分
            </span>
            <span className="track-btn-count">{trackCounts.n20}</span>
          </div>
          <div className="track-btn-desc">主攻当前版本新曲池，补空位或高水度换血最快</div>
        </button>

        <button
          type="button"
          className={`track-btn ${track === 'near-miss' ? 'active' : ''}`}
          style={{ '--track-accent': 'var(--chuni-gold)' } as React.CSSProperties}
          onClick={() => setTrack('near-miss')}
        >
          <div className="track-btn-top">
            <span className="track-btn-title">
              <Flame size={16} style={{ color: 'var(--chuni-gold)' }} />
              临门一脚 · 高斜率
            </span>
            <span className="track-btn-count">{trackCounts['near-miss']}</span>
          </div>
          <div className="track-btn-desc">锁定 SS+→SSS 双倍斜率黄金区与差一点出分的谱面</div>
        </button>

        <button
          type="button"
          className={`track-btn ${track === 'undiscovered' ? 'active' : ''}`}
          style={{ '--track-accent': 'var(--chuni-violet)' } as React.CSSProperties}
          onClick={() => setTrack('undiscovered')}
        >
          <div className="track-btn-top">
            <span className="track-btn-title">
              <Sparkles size={16} style={{ color: 'var(--chuni-violet)' }} />
              未打遗珠 / 综合推荐
            </span>
            <span className="track-btn-count">{trackCounts.undiscovered}</span>
          </div>
          <div className="track-btn-desc">综合预期收益、日服水度与个人强项挖掘未吃分宝藏曲</div>
        </button>

        <button
          type="button"
          className={`track-btn ${track === 'farm-rank' ? 'active' : ''}`}
          style={{ '--track-accent': 'var(--chuni-emerald)' } as React.CSSProperties}
          onClick={() => setTrack('farm-rank')}
        >
          <div className="track-btn-top">
            <span className="track-btn-title">
              <Award size={16} style={{ color: 'var(--chuni-emerald)' }} />
              日服水曲总榜
            </span>
            <span className="track-btn-count">{trackCounts['farm-rank']}</span>
          </div>
          <div className="track-btn-desc">按同定数 chunirec 达成率排行，自由查任意定数水曲</div>
        </button>
      </div>

      {/* Multi-dimensional Filter Deck */}
      <div className="filter-deck">
        <div className="filter-row">
          <div className="filter-group">
            <span className="filter-label">目标评级</span>
            <div className="seg-group">
              {TARGET_RANKS.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`seg-btn mono ${targetRank === r ? 'active' : ''}`}
                  onClick={() => setTargetRank(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <span className="filter-label">排序</span>
            <select
              className="select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortStrategy)}
            >
              <option value="smart">智能综合推荐</option>
              <option value="ease">日服最水优先</option>
              <option value="gain">单曲净增最高</option>
              <option value="strength">扬长推分（契合强项）</option>
              <option value="weakness">补短练图（针对弱项）</option>
            </select>
          </div>

          <div className="filter-group">
            <span className="filter-label">定数</span>
            <input
              type="number"
              className="input mono"
              style={{ width: 68 }}
              step="0.1"
              min="7.0"
              max="15.7"
              value={minConstant}
              onChange={(e) => setMinConstant(Number(e.target.value))}
            />
            <span style={{ color: 'var(--text-muted)' }}>–</span>
            <input
              type="number"
              className="input mono"
              style={{ width: 68 }}
              step="0.1"
              min="7.0"
              max="15.7"
              value={maxConstant}
              onChange={(e) => setMaxConstant(Number(e.target.value))}
            />
            <button type="button" className="chip" onClick={applyComfortRange}>
              舒适区
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setMinConstant(13.0);
                setMaxConstant(13.9);
              }}
            >
              13~13+
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setMinConstant(14.0);
                setMaxConstant(14.4);
              }}
            >
              14
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setMinConstant(14.5);
                setMaxConstant(14.9);
              }}
            >
              14+
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setMinConstant(15.0);
                setMaxConstant(15.7);
              }}
            >
              15+
            </button>
          </div>

          <div className="filter-group">
            <span className="filter-label">难度</span>
            {DIFF_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                className={`diff-badge ${d}`}
                style={{
                  cursor: 'pointer',
                  opacity: difficulties.includes(d) ? 1 : 0.32,
                }}
                onClick={() => toggleDifficulty(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-row" style={{ justifyContent: 'space-between' }}>
          <div className="filter-row" style={{ flex: 1 }}>
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 340 }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="text"
                className="input"
                style={{ width: '100%', paddingLeft: 30 }}
                placeholder="搜曲名 / 中文别名 / 曲师 / 谱师..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <button
              type="button"
              className={`btn ${showTagTray || selectedTags.length > 0 ? 'btn-cyan' : 'btn-ghost'}`}
              onClick={() => setShowTagTray((v) => !v)}
            >
              <Filter size={14} />
              谱面特征标签
              {selectedTags.length > 0 && <span className="mono">({selectedTags.length})</span>}
            </button>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={cnReleasedOnly}
                onChange={(e) => setCnReleasedOnly(e.target.checked)}
              />
              仅看国服已配信
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={hideAlreadyAtTarget}
                onChange={(e) => setHideAlreadyAtTarget(e.target.checked)}
              />
              隐藏已达 {targetRank}
            </label>
          </div>

          <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            展示 {items.length} 首谱面 · 点击卡片模拟分数与查看详情
          </span>
        </div>

        {/* Expandable Feature Tag Tray */}
        {showTagTray && (
          <div
            style={{
              paddingTop: 10,
              borderTop: '1px dashed var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className="filter-label" style={{ minWidth: 88 }}>
                量化特征 (全曲)
              </span>
              {QUANT_FILTER_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${selectedTags.includes(tag) ? 'active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className="filter-label" style={{ minWidth: 88 }}>
                WIKIWIKI 实战
              </span>
              {WIKI_HIGHLIGHT_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${selectedTags.includes(tag) ? 'active' : ''}`}
                  onClick={() => toggleTag(tag)}
                >
                  ★ {tag}
                </button>
              ))}
              {selectedTags.length > 0 && (
                <button
                  type="button"
                  className="chip"
                  style={{ color: 'var(--chuni-crimson)', borderColor: 'rgba(255,59,92,0.4)' }}
                  onClick={() => setSelectedTags([])}
                >
                  清空标签
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Results Grid */}
      {items.length === 0 ? (
        <div className="deck-panel" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>当前筛选条件下暂无匹配谱面</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            可以放宽定数区间、切换目标评级（例如调至 SSS+）或清空已选谱面标签再试。
          </div>
          <button
            type="button"
            className="btn btn-cyan"
            onClick={() => {
              setMinConstant(10.0);
              setMaxConstant(15.7);
              setSelectedTags([]);
              setSearchQuery('');
              setHideAlreadyAtTarget(false);
            }}
          >
            重置筛选条件
          </button>
        </div>
      ) : (
        <div className="cards-grid">
          {items.map((item, idx) => (
            <ChartCard key={item.chart.chartKey} item={item} index={idx} onSelect={onSelectChart} />
          ))}
        </div>
      )}
    </div>
  );
}
